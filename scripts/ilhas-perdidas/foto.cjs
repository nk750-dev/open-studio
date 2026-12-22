const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const [pagina, saida, ...poses] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 720, height: 1280 } });
  p.on('pageerror', (e) => console.log('ERRO', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
  await p.goto('file://' + process.cwd() + '/' + pagina); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 });
  for (const [i, pose] of poses.entries()) { const t0 = Date.now(); const u = await p.evaluate((x) => render(JSON.parse(x)), pose); console.log('quadro', Date.now() - t0, 'ms'); fs.writeFileSync(`${saida}${i}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }
  await b.close();
})();
