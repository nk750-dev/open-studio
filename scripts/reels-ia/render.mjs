// render.mjs — Renderiza os Reels com o Remotion e finaliza no FFmpeg em qualidade máxima
// Uso: node render.mjs quadros 1 2    (prévia: 1 quadro por cena)
//      node render.mjs video 1 2 3    (vídeo final em saida/)
import path from 'path';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { bundle } from '@remotion/bundler';
import { selectComposition, renderMedia, renderStill } from '@remotion/renderer';

const AQUI = path.dirname(new URL(import.meta.url).pathname);
const BROWSER = process.env.REMOTION_BROWSER || '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const [modo, ...dias] = process.argv.slice(2);
fs.mkdirSync(path.join(AQUI, 'saida'), { recursive: true });
const serveUrl = await bundle({ entryPoint: path.join(AQUI, 'src/index.ts'), publicDir: path.join(AQUI, 'public') });
for (const d of dias.map(Number)) {
  const props = JSON.parse(fs.readFileSync(path.join(AQUI, `props/d${d}.json`), 'utf8'));
  const comp = await selectComposition({ serveUrl, id: 'Reel', inputProps: props, browserExecutable: BROWSER });
  if (modo === 'quadros') {
    for (const [i, c] of props.cenas.entries()) {
      const frame = Math.min(comp.durationInFrames - 1, Math.round(((c.inicio + c.fim) / 2) * 30));
      await renderStill({ composition: comp, serveUrl, output: path.join(AQUI, `saida/d${d}_c${i}.jpg`), frame, inputProps: props, browserExecutable: BROWSER, imageFormat: 'jpeg', jpegQuality: 90 });
    }
    console.log('quadros dia', d); continue;
  }
  const t0 = Date.now();
  const bruto = path.join(AQUI, `saida/d${d}_bruto.mov`);
  // intermediário quase sem perda (ProRes 4444) para não perder qualidade antes do FFmpeg
  await renderMedia({ composition: comp, serveUrl, codec: 'prores', proResProfile: '4444', outputLocation: bruto, inputProps: props, browserExecutable: BROWSER, concurrency: 4, muted: true, imageFormat: 'png' });
  const final = path.join(AQUI, `saida/Reel dia ${d}.mp4`);
  // FFmpeg em qualidade máxima para Instagram: H.264 High, CRF 14, preset slower, 1080x1920 30 fps, AAC 320k, -14 LUFS
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', bruto, '-i', path.join(AQUI, `public/d${d}/audio.wav`),
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slower', '-crf', '14', '-profile:v', 'high', '-level', '4.2', '-pix_fmt', 'yuv420p',
    '-x264-params', 'aq-mode=3:deblock=-1,-1', '-maxrate', '25M', '-bufsize', '50M', '-r', '30', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=9', '-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest', '-movflags', '+faststart', final]);
  fs.rmSync(bruto);
  console.log(`dia ${d} pronto em ${Math.round((Date.now() - t0) / 1000)}s -> ${final}`);
}
