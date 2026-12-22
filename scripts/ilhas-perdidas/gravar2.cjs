// Grava episódios verticais (720x1280, 30 fps, 15 s) -> saida/epNN_video.mp4 (sem som)
const { chromium } = require('playwright'); const fs = require('fs'); const { spawn, execFileSync } = require('child_process');
const ARGS = ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
(async () => {
  const modo = process.argv[2]; const eps = process.argv.slice(3).map(Number);
  fs.mkdirSync('saida', { recursive: true });
  const b = await chromium.launch({ args: ARGS });
  const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto('file://' + process.cwd() + '/render2.html'); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 });
  for (const ep of eps) {
    const n = 'saida/ep' + String(ep).padStart(2, '0');
    if (modo === 'info') { fs.writeFileSync(n + '.json', JSON.stringify(await p.evaluate((e) => info(e), ep))); continue; }
    if (modo === 'folha') { // 1 quadro no meio de cada plano
      const pl = (await p.evaluate((e) => info(e), ep)).planos; let ini = 0, k = 0;
      for (const fim of pl) { for (const t of [ini + 0.2, (ini + fim) / 2]) { const u = await p.evaluate(([e, t]) => desenhar(e, t), [ep, t]); fs.writeFileSync(`${n}_f${k++}.jpg`, Buffer.from(u.split(',')[1], 'base64')); } ini = fim; }
      continue;
    }
    if (fs.existsSync(n + '_env.json')) await p.evaluate((e) => usarVozes(e), JSON.parse(fs.readFileSync(n + '_env.json')));
    const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', n + '_video.mp4']);
    const t0 = Date.now();
    for (let f = 0; f < 450; f++) {
      const u = await p.evaluate(([e, t]) => desenhar(e, t), [ep, f / 30]);
      if (!ff.stdin.write(Buffer.from(u.split(',')[1], 'base64'))) await new Promise((r) => ff.stdin.once('drain', r));
    }
    ff.stdin.end(); await new Promise((r) => ff.on('close', r));
    console.log(n, 'ok em', Math.round((Date.now() - t0) / 1000), 's');
  }
  await b.close();
})();
