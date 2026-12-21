// Grava cada roteiro: quadros do motor (30 fps) + narração -> MP4 1080x1920
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs'); const { spawn } = require('child_process');
const FPS = 30;
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-web-security'] }); const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto('file://' + path.resolve('motor.html'));
  const DIR = process.argv[2] || 'brutos';
  const imgs = [...fs.readdirSync('capas').map((f) => 'capas/' + f), ...fs.readdirSync('telas').filter((f) => f.endsWith('.png')).map((f) => 'telas/' + f), 'marca/avatar.png', 'guia/capa-1.png'];
  await p.evaluate(async (l) => { await carregarImagens(l); await document.fonts.ready; }, imgs);
  const nomes = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
  for (const nome of nomes) {
    const rot = JSON.parse(fs.readFileSync(`${DIR}/${nome}.json`, 'utf8'));
    await p.evaluate((r) => carregar(r), rot);
    const total = Math.ceil(rot.duracao * FPS);
    const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', `${DIR}/${nome}.wav`,
      '-vf', 'scale=1080:1920:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', `${DIR}/${nome}.mp4`]);
    ff.stderr.on('data', (d) => process.stdout.write(d));
    const t0 = Date.now();
    for (let i = 0; i < total; i++) {
      const url = await p.evaluate((t) => { desenhar(t); return quadro(); }, i / FPS);
      const buf = Buffer.from(url.split(',')[1], 'base64');
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    console.log(`${nome}: ${total} quadros em ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  await b.close();
})();
