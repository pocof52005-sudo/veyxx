const express = require('express');
const multer = require('multer');
const { exec } = require('child_process');
const fs = require('fs');
const app = express();
const upload = multer({ dest: 'uploads/' });
app.use(express.static(__dirname));

function getDuration(input){
  return new Promise((resolve)=>{
    exec(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${input}"`, (e, out)=>{
      resolve(parseFloat(out) || 0);
    });
  });
}

app.post('/compress', upload.single('video'), async (req, res)=>{
  try{
    const input = req.file.path;
    const targetMB = parseFloat(req.body.targetMB) || 20;
    const resOpt = req.body.res || 'original';
    const duration = await getDuration(input);
    if(!fs.existsSync('saved')) fs.mkdirSync('saved');
    const output = `saved/${Date.now()}.mp4`;
    let totalKbps = Math.max(300, Math.floor((targetMB * 8192 / duration) - 128));
    let scale = '';
    if(resOpt==='1080') scale='-vf "scale=-2:1080"';
    if(resOpt==='720') scale='-vf "scale=-2:720"';
    if(resOpt==='480') scale='-vf "scale=-2:480"';
    const cmd = `ffmpeg -y -i "${input}" ${scale} -c:v libx264 -preset medium -b:v ${totalKbps}k -maxrate ${totalKbps}k -bufsize ${totalKbps*2}k -c:a aac -b:a 128k -movflags +faststart "${output}"`;
    console.log('CMD:', cmd, 'duration:', duration);
    exec(cmd, (err, stdout, stderr)=>{
      fs.unlinkSync(input);
      if(err){ console.log(stderr?.slice(-1000)); return res.json({error:'Encode failed'}); }
      const outSize = fs.statSync(output).size / 1024 / 1024;
      const origMB = req.file.size / 1024 / 1024;
      const saved = Math.max(0, Math.round((1 - outSize/origMB)*100));
      res.json({ file: output, outMB: outSize.toFixed(2), saved });
    });
  }catch(e){ res.json({error: String(e)}); }
});

app.get('/videos', (req,res)=>{
  if(!fs.existsSync('saved')) return res.json([]);
  res.json(fs.readdirSync('saved').filter(f=>f.endsWith('.mp4')));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', ()=>console.log('VEYXX running on port '+PORT));