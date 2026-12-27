// ============================================================
// servicos/zip.js — Junta vários arquivos num .zip, enviando aos poucos (stream)
// Sem biblioteca extra. Vídeos já são comprimidos, então só "empacotamos" (método STORE):
// rápido e sem gastar processador. Limite do formato simples: 4 GB no total.
// ============================================================
import fs from 'fs';
import zlib from 'zlib';

// CRC32 (a "impressão digital" que o zip exige). Node 20.15+ já tem pronto; senão, calculamos.
const TABELA = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = zlib.crc32 || ((buf, crc = 0) => { let c = ~crc >>> 0; for (const b of buf) c = TABELA[(c ^ b) & 0xff] ^ (c >>> 8); return ~c >>> 0; });

function dataDos(d = new Date()) {
  return { hora: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia: ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
}

/**
 * Escreve um zip em "saida" (ex.: a resposta do Express).
 * @param arquivos [{ caminho, nome }]
 */
export async function enviarZip(saida, arquivos) {
  const total = arquivos.reduce((t, a) => t + fs.statSync(a.caminho).size, 0);
  if (total > 0xfffffff0) throw Object.assign(new Error('Passa de 4 GB: baixe em partes menores.'), { status: 400 });
  const escrever = (buf) => new Promise((ok) => (saida.write(buf) ? ok() : saida.once('drain', ok)));
  const central = [];
  let posicao = 0;
  const { hora, dia } = dataDos();
  for (const a of arquivos) {
    const nome = Buffer.from(a.nome, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0808, 6); // bit 3: tamanhos no fim · bit 11: nome em UTF-8
    local.writeUInt16LE(0, 8); local.writeUInt16LE(hora, 10); local.writeUInt16LE(dia, 12);
    local.writeUInt16LE(nome.length, 26);
    await escrever(Buffer.concat([local, nome]));
    let crc = 0;
    let tam = 0;
    for await (const pedaco of fs.createReadStream(a.caminho, { highWaterMark: 1 << 20 })) {
      crc = crc32(pedaco, crc);
      tam += pedaco.length;
      await escrever(pedaco);
    }
    const desc = Buffer.alloc(16);
    desc.writeUInt32LE(0x08074b50, 0); desc.writeUInt32LE(crc >>> 0, 4); desc.writeUInt32LE(tam, 8); desc.writeUInt32LE(tam, 12);
    await escrever(desc);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(0x0808, 8); c.writeUInt16LE(0, 10);
    c.writeUInt16LE(hora, 12); c.writeUInt16LE(dia, 14); c.writeUInt32LE(crc >>> 0, 16); c.writeUInt32LE(tam, 20); c.writeUInt32LE(tam, 24);
    c.writeUInt16LE(nome.length, 28); c.writeUInt32LE(posicao, 42);
    central.push(Buffer.concat([c, nome]));
    posicao += 30 + nome.length + tam + 16;
  }
  const dir = Buffer.concat(central);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(central.length, 8); fim.writeUInt16LE(central.length, 10);
  fim.writeUInt32LE(dir.length, 12); fim.writeUInt32LE(posicao, 16);
  await escrever(Buffer.concat([dir, fim]));
  saida.end();
}
