FROM node:20
RUN apt-get update && apt-get install -y ffmpeg && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN mkdir -p saved uploads
EXPOSE 3000
CMD ["node", "server.js"]