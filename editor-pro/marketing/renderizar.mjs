// ============================================================
// marketing/renderizar.mjs — Renderiza os vídeos do Remotion
//   node renderizar.mjs demos   → cenas de demonstração em public/demos/
//   node renderizar.mjs promo   → o comercial em saida/editor-pro-comercial.mp4
//   node renderizar.mjs plataforma → comercial v2 (vertical e horizontal) em saida/plataforma-*.mp4
// Se você tiver um Chrome "headless shell" instalado, aponte com a variável
// REMOTION_BROWSER; senão, o Remotion baixa um sozinho na primeira vez.
// ============================================================
import { execFileSync } from 'child_process';
import fs from 'fs';

const navegador = process.env.REMOTION_BROWSER ? ['--browser-executable', process.env.REMOTION_BROWSER] : [];
const remotion = (args) => execFileSync('npx', ['remotion', ...args, ...navegador, '--log=error'], { stdio: 'inherit' });

if (process.argv[2] === 'demos') {
  fs.mkdirSync('public/demos', { recursive: true });
  for (const c of ['Aurora', 'Bokeh', 'PorDoSol']) remotion(['render', 'src/index.jsx', c, `public/demos/${c}.mp4`, '--crf=18']);
  remotion(['still', 'src/index.jsx', 'PorDoSol', 'public/demos/retrato.png', '--frame=100']);
} else if (['reel', 'fabrica'].includes(process.argv[2])) {
  const [cena, nome, extra] = process.argv[2] === 'reel' ? ['Reel', 'reel-claude', []] : ['Fabrica', 'fabrica', [`--gl=${process.env.REMOTION_GL || 'angle'}`]];
  fs.mkdirSync('saida', { recursive: true });
  remotion(['render', 'src/index.jsx', cena, `saida/${nome}-bruto.mp4`, '--crf=16', '--audio-bitrate=320k', ...extra]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', `saida/${nome}-bruto.mp4`, '-c:v', 'copy', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', `saida/${nome}.mp4`]);
  fs.rmSync(`saida/${nome}-bruto.mp4`);
} else if (process.argv[2] === 'plataforma') {
  fs.mkdirSync('saida', { recursive: true });
  remotion(['render', 'src/index.jsx', 'Plataforma', 'saida/plataforma-vertical.mp4', '--crf=17', '--audio-bitrate=256k']);
  remotion(['render', 'src/index.jsx', 'PlataformaWide', 'saida/plataforma-horizontal.mp4', '--crf=17', '--audio-bitrate=256k']);
} else {
  fs.mkdirSync('saida', { recursive: true });
  remotion(['render', 'src/index.jsx', 'Promo', 'saida/editor-pro-comercial.mp4', '--crf=17', '--audio-bitrate=256k']);
}
console.log('Pronto!');
