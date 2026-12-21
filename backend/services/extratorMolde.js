// ============================================================
// extratorMolde.js — "Engenharia reversa" de um vídeo de referência
// Devolve a receita: gancho, blocos com tempo, velocidade da fala,
// mudanças visuais por minuto, pausas e chamada final.
// Com IA ligada, também explica por que funciona e gera um molde genérico.
// ============================================================
import path from 'path';
import { spawn } from 'child_process';
import { config } from '../config.js';
import { carregarFalas } from './falas.js';
import { duracaoVideo, rodar } from './exec.js';
import { iaLigada, pedirJSON } from './claude.js';

const CHAMADA = /(comenta|comente|segue|siga|salva|salve|link|bio|parte 2|compartilh|manda pra|marca alguém|inscrev|curte|deixa o like|コメント|フォロー)/i;

/**
 * Mudanças visuais: lê o vídeo em miniatura (32×56, cinza, 6 quadros/s) e mede
 * quanto cada quadro difere do anterior. Pega corte seco E transição animada
 * (o detector de cena comum perde as animadas).
 * @returns {number[]} segundos em que a imagem muda de verdade
 */
function mudancasVisuais(arquivo) {
  return new Promise((ok, falha) => {
    const W = 32, H = 56, FPS = 6, tam = W * H;
    const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-i', arquivo, '-an', '-vf', `fps=${FPS},scale=${W}:${H},format=gray`, '-f', 'rawvideo', '-']);
    const partes = [];
    ff.stdout.on('data', (d) => partes.push(d));
    ff.on('error', falha);
    ff.on('close', () => {
      const buf = Buffer.concat(partes);
      const n = Math.floor(buf.length / tam);
      const dif = [];
      for (let i = 1; i < n; i++) {
        let s = 0;
        for (let k = 0; k < tam; k++) s += Math.abs(buf[i * tam + k] - buf[(i - 1) * tam + k]);
        dif.push(s / tam);
      }
      if (!dif.length) return ok([]);
      const media = dif.reduce((a, b) => a + b, 0) / dif.length;
      const desvio = Math.sqrt(dif.reduce((a, b) => a + (b - media) ** 2, 0) / dif.length);
      const limiar = Math.max(4, media + desvio); // acima do "movimento normal" do vídeo
      const tempos = [];
      dif.forEach((d, i) => {
        const t = (i + 1) / FPS;
        if (d > limiar && (!tempos.length || t - tempos.at(-1) >= 0.7)) tempos.push(Number(t.toFixed(2)));
      });
      ok(tempos);
    });
  });
}

// Pausas (silêncio) e volume médio
async function audioInfo(arquivo) {
  let saida = '';
  try {
    await rodar('ffmpeg', ['-hide_banner', '-nostats', '-i', arquivo, '-af', 'silencedetect=n=-35dB:d=0.35,ebur128', '-f', 'null', '-'], { onLinha: (l) => (saida += l + '\n') });
  } catch { /* vídeo sem áudio */ }
  const inicios = [...saida.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
  const fins = [...saida.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
  const pausas = inicios.map((ini, i) => ({ ini, fim: fins[i] ?? ini })).filter((p) => p.fim > p.ini);
  const lufs = [...saida.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].map((m) => Number(m[1])).at(-1) ?? null;
  return { pausas, lufs };
}

// Junta frases em blocos de pelo menos ~4 s (o "esqueleto" do vídeo)
function blocosDaFala(falas, duracao) {
  const blocos = [];
  let atual = null;
  for (const f of falas) {
    if (!atual) atual = { ini: f.inicio, fim: f.fim, texto: f.texto };
    else { atual.fim = f.fim; atual.texto += ' ' + f.texto; }
    const fechaFrase = /[.!?…。！？]$/.test(f.texto.trim());
    // o gancho é curto (fecha na 1ª frase); os outros blocos têm pelo menos ~4 s
    const minimo = blocos.length === 0 ? 1.2 : 4;
    if (atual.fim - atual.ini >= minimo && fechaFrase) { blocos.push(atual); atual = null; }
  }
  if (atual) blocos.push(atual);
  return blocos.map((b, i) => {
    const nome = i === 0 ? 'Gancho' : i === blocos.length - 1 && CHAMADA.test(b.texto) ? 'Chamada' : `Bloco ${i}`;
    return { nome, ini: Number(b.ini.toFixed(1)), fim: Number(Math.min(b.fim, duracao).toFixed(1)), texto: b.texto.trim() };
  });
}

/**
 * @param {object} midia  item da tabela "midias"
 * @param {function} atualizar  (progresso 0–100, mensagem)
 */
export async function extrairMolde(midia, atualizar = () => {}) {
  const arquivo = path.join(config.paths.midias, midia.arquivo);
  atualizar(5, 'Medindo o vídeo…');
  const duracao = midia.duracao || (await duracaoVideo(arquivo));
  atualizar(15, 'Detectando as mudanças de cena…');
  const mudancas = await mudancasVisuais(arquivo);
  atualizar(50, 'Ouvindo o ritmo do áudio…');
  const { pausas, lufs } = await audioInfo(arquivo);
  const { falas } = carregarFalas(midia);

  const palavras = falas.reduce((n, f) => n + String(f.texto).split(/\s+/).filter(Boolean).length, 0);
  const tempoPausado = pausas.reduce((t, p) => t + (p.fim - p.ini), 0);
  const blocos = falas.length ? blocosDaFala(falas, duracao) : [];
  const gancho = (blocos[0]?.texto || falas.filter((f) => f.inicio < 3.5).map((f) => f.texto).join(' ')).trim();
  // chamada: a última frase dos 10 s finais que pede uma ação (comentar, seguir, salvar…)
  const fim = [...falas].reverse().find((f) => f.inicio > duracao - 10 && CHAMADA.test(f.texto))?.texto?.trim() || '';
  const intervalos = mudancas.map((t, i) => t - (mudancas[i - 1] ?? 0));

  const molde = {
    titulo: midia.titulo,
    duracao: Number(duracao.toFixed(1)),
    temFala: falas.length > 0,
    gancho: gancho || null,
    chamada: CHAMADA.test(fim) ? fim : null,
    palavrasPorSegundo: palavras && duracao ? Number((palavras / duracao).toFixed(2)) : null,
    mudancasPorMinuto: duracao ? Math.round((mudancas.length / duracao) * 60) : 0,
    tempoMedioPorCena: intervalos.length ? Number((intervalos.reduce((a, b) => a + b, 0) / intervalos.length).toFixed(1)) : null,
    primeiraMudanca: mudancas[0] ?? null,
    pausaPercentual: duracao ? Number(((tempoPausado / duracao) * 100).toFixed(1)) : 0,
    volumeLUFS: lufs,
    mudancas,
    blocos,
    dicas: [],
  };

  // Leitura automática (sem IA): compara com o que costuma reter em vídeo curto
  const d = molde.dicas;
  const br = (v) => String(v).replace('.', ','); // número no jeito brasileiro (1,9)
  if (molde.primeiraMudanca !== null && molde.primeiraMudanca > 3) d.push('A imagem demora mais de 3 s para mudar: um corte ou zoom no começo segura mais gente.');
  if (molde.tempoMedioPorCena && molde.tempoMedioPorCena <= 3) d.push(`Ritmo rápido: uma cena nova a cada ${br(molde.tempoMedioPorCena)} s. Copie esse ritmo.`);
  if (molde.palavrasPorSegundo && molde.palavrasPorSegundo >= 2.8) d.push(`Fala acelerada (${br(molde.palavrasPorSegundo)} palavras/s): narração sem respiros. Remova silêncios na edição.`);
  if (molde.pausaPercentual < 3) d.push('Quase sem silêncio: o áudio não deixa a pessoa "respirar" e sair.');
  if (molde.chamada) d.push(`Termina com chamada: "${molde.chamada.slice(0, 80)}".`);
  else if (molde.temFala) d.push('Não achei chamada no fim: peça para comentar, salvar ou seguir.');
  if (molde.volumeLUFS !== null && molde.volumeLUFS < -18) d.push(`Áudio baixo (${br(molde.volumeLUFS)} LUFS). O padrão das redes é perto de −14.`);
  if (!molde.temFala) d.push('Este vídeo não tem legenda/transcrição na biblioteca: envie o .srt ou transcreva para extrair o roteiro também.');

  if (iaLigada() && molde.temFala) {
    atualizar(70, 'A IA está estudando o roteiro…');
    try {
      molde.ia = await pedirJSON({
        esforco: 'medium',
        sistema: 'Você é estrategista de vídeos curtos virais. Analise a estrutura de um vídeo de referência para que outra pessoa possa reaproveitar a FÓRMULA (não o conteúdo).',
        pedido: JSON.stringify({
          duracao: molde.duracao, palavras_por_segundo: molde.palavrasPorSegundo, mudancas_de_cena_por_minuto: molde.mudancasPorMinuto,
          falas: falas.map((f) => ({ ini: Number(f.inicio.toFixed(1)), texto: f.texto })).slice(0, 200),
          formato_resposta: {
            tipo_de_gancho: 'ex.: contradição, curiosidade, número…', gancho_generico: 'fórmula com {tema} no lugar do assunto',
            blocos: [{ nome: 'nome curto', segundos: 0, objetivo: 'o que esse bloco faz, sem falar do assunto específico' }],
            gatilhos: ['gatilhos mentais usados'], por_que_funciona: ['3 a 5 motivos'], o_que_melhorar: ['2 a 4 pontos'],
          },
        }),
      });
    } catch (e) {
      molde.dicas.push(`A IA não respondeu agora (${e.message}). A análise acima é a automática.`);
    }
  }
  atualizar(100, 'Molde extraído');
  return { molde };
}
