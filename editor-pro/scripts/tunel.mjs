// ============================================================
// scripts/tunel.mjs — Endereço público FIXO para o editor (login das redes e n8n)
// ------------------------------------------------------------
// O túnel rápido do cloudflared muda de endereço toda vez que liga, e aí era preciso
// trocar o "endereço de retorno" na Meta, no Google e no TikTok. Com um túnel FIXO,
// o endereço é sempre o mesmo: configura uma vez e pronto.
//
// Escolha UM jeito no arquivo editor-pro/.env (passo a passo em docs/TUNEL-FIXO.md):
//   TUNEL=ngrok        TUNEL_URL=seu-nome.ngrok-free.app      (grátis, mais fácil)
//   TUNEL=cloudflare   TUNEL_NOME=editor-pro  TUNEL_URL=editor.seudominio.com   (precisa de um domínio)
//
// Uso:  npm run tunel   (com o editor já ligado em outro terminal)
// Ele também grava sozinho a "URL pública" nas Configurações do editor.
// ============================================================
import { spawn } from 'child_process';
import { config } from '../backend/config.js';
import { mudarDocumento } from '../backend/servicos/banco.js';

const tipo = String(process.env.TUNEL || '').toLowerCase();
const dominio = String(process.env.TUNEL_URL || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
const porta = config.porta;

function parar(msg) {
  console.error(`\n  ⚠  ${msg}\n  Veja o passo a passo em editor-pro/docs/TUNEL-FIXO.md\n`);
  process.exit(1);
}
if (!['ngrok', 'cloudflare'].includes(tipo)) parar('Defina TUNEL=ngrok ou TUNEL=cloudflare no arquivo editor-pro/.env');
if (!dominio) parar('Defina TUNEL_URL no arquivo editor-pro/.env (ex.: TUNEL_URL=meu-editor.ngrok-free.app)');
if (tipo === 'cloudflare' && !process.env.TUNEL_NOME) parar('Defina TUNEL_NOME (o nome do túnel que você criou no cloudflared).');

// 1) Grava a URL pública nas configurações (os endereços de retorno passam a usar ela)
const url = `https://${dominio}`;
mudarDocumento('publicacao-config', {}, (c) => { c.urlPublica = url; });
console.log(`\n  🌐  URL pública fixa: ${url}`);
console.log(`  ↩  Endereço de retorno do Instagram: ${url}/api/contas/instagram/retorno`);
console.log(`  ↩  Endereço de retorno do YouTube:   ${url}/api/contas/youtube/retorno`);
console.log(`  ↩  Endereço de retorno do TikTok:    ${url}/api/contas/tiktok/retorno\n`);

// 2) Liga o túnel
const [programa, args] = tipo === 'ngrok'
  ? ['ngrok', ['http', `--url=${dominio}`, String(porta)]]
  : ['cloudflared', ['tunnel', '--url', `http://localhost:${porta}`, 'run', process.env.TUNEL_NOME]];
const proc = spawn(programa, args, { stdio: 'inherit' });
proc.on('error', (e) => parar(e.code === 'ENOENT' ? `Não achei o programa "${programa}". Instale seguindo o passo 1 do guia.` : e.message));
proc.on('exit', (c) => process.exit(c ?? 0));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => proc.kill(s));
