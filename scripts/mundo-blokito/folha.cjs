// Folha de contato: 3 quadros de cada cena (para revisar rápido)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const eps = process.argv.slice(2).map(Number);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', (m) => (m.type() === 'error' || /semana2/.test(m.text())) && console.log('CONSOLE', m.text().slice(0, 300)));
  p.on('pageerror', (e) => console.log('ERRO', e.message));
  await p.goto('file://' + process.cwd() + '/render.html'); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 });
  fs.mkdirSync('folha', { recursive: true });
  for (const ep of eps) for (let i = 0; i < 6; i++) for (const t of [1.5, 5, 8.5]) {
    try { const u = await p.evaluate(([e, i, t]) => desenhar(e, i, t), [ep, i, t]); fs.writeFileSync(`folha/e${String(ep).padStart(2, '0')}c${i + 1}t${t}.jpg`, Buffer.from(u.split(',')[1], 'base64')); }
    catch (e) { console.log(`ERRO ep${ep} cena${i + 1} t${t}:`, e.message.slice(0, 200)); }
  }
  await b.close();
})();
