// ============================================================
// scripts/iniciar-tudo.mjs — Liga o Open Studio (porta 3000) e o Editor PRO (porta 3001) juntos
//   npm run tudo   →   abra http://localhost:3001
// Para desligar os dois: Ctrl + C neste terminal.
// ============================================================
import { spawn } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const servicos = [
  ['Open Studio', path.join(raiz, 'backend', 'server.js'), raiz],
  ['Editor PRO ', path.join(raiz, 'editor-pro', 'backend', 'server.js'), path.join(raiz, 'editor-pro')],
];
const filhos = servicos.map(([nome, arquivo, pasta]) => {
  const p = spawn(process.execPath, [arquivo], { cwd: pasta, stdio: ['ignore', 'pipe', 'pipe'] });
  const mostrar = (d) => String(d).split('\n').filter(Boolean).forEach((l) => console.log(`[${nome}] ${l}`));
  p.stdout.on('data', mostrar);
  p.stderr.on('data', mostrar);
  p.on('exit', (c) => console.log(`[${nome}] desligou (código ${c}).`));
  return p;
});
console.log('\n  ➜  Abra no navegador: http://localhost:3001\n');
const sair = () => { filhos.forEach((p) => p.kill()); process.exit(0); };
process.on('SIGINT', sair);
process.on('SIGTERM', sair);
