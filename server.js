const express = require('express');
const multer = require('multer');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.static(__dirname));
app.use(express.json());

const upload = multer({ dest: 'uploads/' });
if (!fs.existsSync('uploads')) fs.mkdirSync('uploads');
if (!fs.existsSync('saved')) fs.mkdirSync('saved');

app.post('/compress', upload.single('video'), (req, res) => {
  if (!req.file) return res.json({ error: 'No file' });
  const input = req.file.path;
  const targetMB = parseFloat(req.body.targetMB) || 10;
  const output = path.join('saved', Date.now() + '.mp4');

  // Get duration
  exec(`ffprobe -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "${input}"`, (err, stdout) => {
    const duration = parseFloat(stdout) || 10;
    // target bitrate - 10% for audio
    const totalBitrate = (targetMB * 8 * 1000) / duration; // kbps
    const videoBitrate = Math.max(200, Math.floor(totalBitrate * 0.9));

    // FAST: veryfast + threads 4
    const cmd = `ffmpeg -y -i "${input}" -c:v libx264 -preset veryfast -threads 4 -b:v ${videoBitrate}k -maxrate ${videoBitrate}k -bufsize ${videoBitrate * 2}k -c:a aac -b:a 128k -movflags +faststart "${output}"`;

    exec(cmd, (err2) => {
      try { fs.unlinkSync(input); } catch(e) {}
      if (err2) {
        console.log('FFMPEG ERROR:', err2);
        return res.json({ error: 'Failed' });
      }
      const stats = fs.statSync(output);
      res.json({ file: '/' + output.replace(/\\/g, '/'), sizeMB: (stats.size / 1024 / 1024).toFixed(2) });
    });
  });
});

app.get('/download', (req, res) => {
  const f = req.query.f;
  if (!f || !fs.existsSync(f)) return res.send('Not found');
  res.download(f);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', ()=>console.log('VEYXX running on port '+PORT));