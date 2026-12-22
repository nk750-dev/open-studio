// Grava episódios inteiros: 6 cenas x 300 quadros (30 fps) -> raw/epNN.mp4 (sem áudio)
const { chromium } = require('playwright'); const fs = require('fs'); const { spawn } = require('child_process');
(async () => {
  const eps = process.argv.slice(2).map(Number);
  fs.mkdirSync('raw', { recursive: true });
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto('file://' + process.cwd() + '/render.html'); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 });
  for (const ep of eps) {
    const nome = 'raw/ep' + String(ep).padStart(2, '0');
    if (fs.existsSync(nome + '.mp4')) { console.log('já existe', nome); continue; }
    fs.writeFileSync(nome + '.json', JSON.stringify(await p.evaluate((e) => info(e), ep), null, 1));
    const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', nome + '.tmp.mp4']);
    const t0 = Date.now();
    for (let i = 0; i < 6; i++) for (let f = 0; f < 300; f++) {
      const u = await p.evaluate(([e, i, t, tr]) => desenhar(e, i, t, tr), [ep, i, f / 30, i > 0 && f === 0]);
      if (!ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    fs.renameSync(nome + '.tmp.mp4', nome + '.mp4');
    console.log(nome, 'ok em', Math.round((Date.now() - t0) / 1000), 's');
  }
  await b.close();
})();
