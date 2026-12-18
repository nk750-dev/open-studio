// ============================================================
// scheduler.js — Agendador automático
// A cada 30 segundos olha a lista de agendamentos.
// Se chegou a hora de algum, chama o publicador.
// ============================================================
import { db } from '../db.js';
import { publicar } from './publisher.js';

let rodando = false; // trava: evita duas verificações ao mesmo tempo

async function verificar() {
  if (rodando) return;
  rodando = true;
  try {
    const agora = new Date();
    // Pega só os que estão "agendado" e cuja hora já chegou
    const vencidos = db
      .listar('agendamentos')
      .filter((a) => a.status === 'agendado' && new Date(a.dataHora) <= agora);

    for (const ag of vencidos) {
      const pagina = db.buscar('paginas', ag.paginaId);
      const video = db.buscar('videos', ag.videoId);
      try {
        if (!pagina || !video) throw new Error('Página ou vídeo foi apagado.');
        const r = await publicar({ agendamento: ag, pagina, video });
        db.atualizar('agendamentos', ag.id, { status: 'publicado', resultado: r.detalhe });
        db.log('publicacao', `"${video.nome}" publicado em ${pagina.nome} (${r.modo})`);
      } catch (e) {
        db.atualizar('agendamentos', ag.id, { status: 'erro', resultado: e.message });
        db.log('erro', `Falha ao publicar agendamento ${ag.id}: ${e.message}`);
      }
    }
  } finally {
    rodando = false;
  }
}

export function iniciarAgendador() {
  verificar();                       // verifica já ao ligar
  setInterval(verificar, 30_000);    // e depois a cada 30 segundos
  console.log('⏰ Agendador ligado (verifica a cada 30s)');
}
