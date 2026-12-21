// ============================================================
// moldes.js — Banco de moldes de roteiro (estruturas + ganchos)
// 13 estruturas de vídeo curto + 88 fórmulas de gancho = 101 moldes.
// Cada vídeo que nasce de um molde guarda o id dele; quando você anota
// as views no Histórico, o molde ganha "testado: N posts, média X views".
// ============================================================

// ---------- ESTRUTURAS (o esqueleto do vídeo) ----------
// blocos: [nome, segundos aproximados, o que dizer, frase fixa (opcional)]
// ganchos: categorias de gancho que combinam com a estrutura (usadas no sorteio)
export const ESTRUTURAS = [
  {
    id: 'tres-fatos', ganchos: ['Curiosidade', 'Número', 'Impacto'], nome: '3 fatos que ninguém conta', uso: 'Curiosidades, nichos de fatos, páginas dark', duracao: '30–45 s',
    blocos: [['Gancho', 3, 'Promessa de algo escondido sobre o tema'], ['Promessa', 2, 'Segura até o fim', 'E o terceiro muda tudo.'], ['Fato 1', 8, 'O mais fácil de entender'],
      ['Fato 2', 8, 'O mais estranho'], ['Fato 3', 10, 'O mais forte, que justifica o gancho'], ['Chamada', 3, 'Pergunta para comentar ou "segue para a parte 2"']],
  },
  {
    id: 'bastidor', ganchos: ['Contradição', 'Prova'], nome: 'Bastidor do processo (mostro como faço)', uso: 'Vender serviço/produto mostrando o trabalho', duracao: '40–60 s',
    blocos: [['Gancho', 3, 'Contradição: "trabalha enquanto eu durmo", "faço X sem Y"'], ['Promessa', 2, 'Anuncia a demonstração', 'Vou te mostrar como.'],
      ['Etapa 1', 7, 'Primeiro passo, com um número concreto'], ['Etapa 2', 7, 'Segundo passo'], ['Etapa 3', 7, 'Terceiro passo'],
      ['Virada', 5, 'O resultado chegando (o "de manhã está pronto")'], ['Prova', 5, '"Este vídeo saiu daí"'], ['Chamada', 4, 'Seguir, salvar ou link na bio']],
  },
  {
    id: 'mito-verdade', ganchos: ['Alerta', 'Segredo'], nome: 'Mito × verdade', uso: 'Educação, saúde, finanças, ciência', duracao: '30–45 s',
    blocos: [['Gancho', 3, 'O mito que todo mundo repete'], ['Quebra', 3, 'Quebra o mito', 'Só que isso não é verdade.'], ['Explicação', 12, 'Por que não é bem assim'],
      ['Prova', 8, 'Dado, estudo ou exemplo'], ['Virada', 5, 'O que fazer no lugar'], ['Chamada', 3, '"Manda pra quem acredita nisso"']],
  },
  {
    id: 'erro-comum', ganchos: ['Alerta', 'Número'], nome: 'Você está fazendo isso errado', uso: 'Dicas, tutoriais, nichos de hábito', duracao: '25–40 s',
    blocos: [['Gancho', 3, '"Para de fazer X assim"'], ['Erro', 6, 'Mostra o erro que quase todos cometem'], ['Consequência', 6, 'O que esse erro custa'],
      ['Jeito certo', 10, 'Passo a passo do certo'], ['Resultado', 5, 'Como fica depois'], ['Chamada', 3, '"Salva pra não esquecer"']],
  },
  {
    id: 'tutorial', ganchos: ['Número', 'Segredo'], nome: 'Tutorial relâmpago (resultado primeiro)', uso: 'Como fazer, receitas, ferramentas', duracao: '20–40 s',
    blocos: [['Resultado', 3, 'Mostra o resultado final logo de cara'], ['Passo 1', 6, ''], ['Passo 2', 6, ''], ['Passo 3', 6, ''],
      ['Dica bônus', 5, 'O detalhe que ninguém fala'], ['Chamada', 3, '"Salva e testa hoje"']],
  },
  {
    id: 'pov', ganchos: ['História'], nome: 'POV / história curta', uso: 'Entretenimento, humor, histórias', duracao: '20–45 s',
    blocos: [['Situação', 3, '"POV: ..."'], ['Conflito', 8, 'O problema aparece'], ['Tensão', 8, 'Piora'], ['Reviravolta', 8, 'O inesperado'],
      ['Lição', 5, 'O que fica'], ['Chamada', 3, '"Já aconteceu com você?"']],
  },
  {
    id: 'comparacao', ganchos: ['Comparação'], nome: 'A × B (qual é melhor?)', uso: 'Reviews, produtos, escolhas', duracao: '30–45 s',
    blocos: [['Gancho', 3, '"A ou B? A resposta vai te surpreender"'], ['Critério 1', 8, ''], ['Critério 2', 8, ''], ['Critério 3', 8, ''],
      ['Veredito', 5, 'Quem vence e para quem'], ['Chamada', 3, '"Comenta qual você usa"']],
  },
  {
    id: 'ranking', ganchos: ['Número', 'Impacto'], nome: 'Top 5 (contagem regressiva)', uso: 'Listas, curiosidades, recomendações', duracao: '35–55 s',
    blocos: [['Gancho', 3, '"O número 1 é inacreditável"'], ['5º', 6, ''], ['4º', 6, ''], ['3º', 7, ''], ['2º', 7, ''], ['1º', 10, 'O melhor, com detalhe'],
      ['Chamada', 3, '"Qual você colocaria no topo?"']],
  },
  {
    id: 'serie', ganchos: ['Série', 'História'], nome: 'Série em partes (gancho de continuação)', uso: 'Histórias longas, episódios, cortes', duracao: '30–60 s',
    blocos: [['Gancho', 3, '"Parte 1: ..." com a pergunta central'], ['Contexto', 10, ''], ['Desenvolvimento', 15, ''],
      ['Gancho final', 5, 'Corta na hora mais tensa'], ['Chamada', 3, '"Parte 2 amanhã, segue pra não perder"']],
  },
  {
    id: 'noticia', ganchos: ['Impacto', 'Curiosidade'], nome: 'Acabou de acontecer (notícia)', uso: 'Tendências, tecnologia, novidades', duracao: '25–40 s',
    blocos: [['Gancho', 3, '"Isso acabou de acontecer"'], ['O que é', 7, ''], ['Por que importa', 8, ''], ['O que muda pra você', 8, ''],
      ['Chamada', 3, '"Segue pra ficar sabendo antes"']],
  },
  {
    id: 'pergunta', ganchos: ['Pergunta'], nome: 'Pergunta polêmica + resposta', uso: 'Opinião, debate, engajamento nos comentários', duracao: '20–35 s',
    blocos: [['Pergunta', 3, 'Uma pergunta que divide opiniões'], ['Resposta curta', 4, 'Toma partido'], ['Argumento', 10, ''], ['Exemplo', 8, ''],
      ['Chamada', 3, '"Concorda? Comenta"']],
  },
  {
    id: 'desafio', ganchos: ['Pergunta', 'Número'], nome: 'Teste rápido (você sabia?)', uso: 'Quiz, curiosidades, educação', duracao: '20–35 s',
    blocos: [['Desafio', 3, '"Só 1% acerta isso"'], ['Pergunta', 5, ''], ['Pausa', 3, 'Dá tempo para pensar', 'Pensa aí…'], ['Resposta', 6, ''], ['Explicação', 8, ''],
      ['Chamada', 3, '"Acertou? Comenta"']],
  },
  {
    id: 'transformacao', ganchos: ['Prova'], nome: 'Antes × depois', uso: 'Resultados, casos, transformação', duracao: '25–45 s',
    blocos: [['Depois', 3, 'Mostra o resultado primeiro'], ['Antes', 6, 'Como era'], ['O que mudou', 12, 'Os 2–3 passos'], ['Prova', 6, 'Número ou imagem'],
      ['Chamada', 3, '"Quer o passo a passo? Segue"']],
  },
];

// ---------- GANCHOS (a primeira frase) ----------
// {tema} vira o assunto do vídeo. Categoria ajuda a variar entre posts.
const G = (categoria, lista) => lista.map((formula) => ({ categoria, formula }));
export const GANCHOS = [
  ...G('Curiosidade', ['Ninguém te conta isso sobre {tema}', 'Existe um detalhe sobre {tema} que muda tudo', 'Eu descobri uma coisa sobre {tema} e não consigo esquecer',
    'O que ninguém sabe sobre {tema}', 'Isso sobre {tema} parece mentira, mas é real', 'A parte de {tema} que não aparece em lugar nenhum',
    '{tema}: o segredo está no detalhe', 'Você nunca mais vai ver {tema} do mesmo jeito']),
  ...G('Contradição', ['Eu faço {tema} sem fazer nada', '{tema} enquanto eu durmo', 'Parei de me esforçar com {tema} e melhorou',
    'O pior conselho sobre {tema} é o mais famoso', 'Fiz tudo errado em {tema} e deu certo', 'Quanto menos você faz {tema}, melhor fica',
    '{tema} não é o que você pensa', 'Todo mundo faz {tema} ao contrário']),
  ...G('Número', ['3 coisas sobre {tema} que ninguém te conta', '5 erros de {tema} que todo mundo comete', 'Em 30 segundos você vai entender {tema}',
    '1 coisa sobre {tema} que vale mais que um curso', '7 dias testando {tema}: o resultado', '99% das pessoas erram isso em {tema}',
    'A regra dos 3 segundos de {tema}', '10 anos de {tema} em 1 minuto']),
  ...G('Segredo', ['O segredo de {tema} que os profissionais escondem', 'Isso deveria ser proibido em {tema}', 'Me pediram pra não contar isso sobre {tema}',
    'O truque de {tema} que parece trapaça', 'A técnica de {tema} que ninguém ensina de graça', 'Depois que eu entendi isso, {tema} ficou fácil',
    'Ninguém mostra o bastidor de {tema}', 'O atalho de {tema} que eu queria saber antes']),
  ...G('Alerta', ['Pare de fazer isso em {tema} agora', 'Cuidado com {tema}: ninguém te avisa disso', 'Se você faz {tema} assim, está perdendo dinheiro',
    'O erro de {tema} que custa caro', 'Antes de tentar {tema}, assiste isso', 'Esse detalhe em {tema} pode te prejudicar',
    'Ninguém fala do lado ruim de {tema}', '{tema}: o que dá errado em 9 de cada 10 casos']),
  ...G('Pergunta', ['Você sabia disso sobre {tema}?', 'Por que ninguém fala sobre isso em {tema}?', 'E se {tema} fosse o contrário do que te ensinaram?',
    'Você aguentaria {tema} por 1 minuto?', 'Quanto você apostaria que sabe {tema}?', 'Qual é a parte mais difícil de {tema}?',
    'Você faria {tema} sabendo disso?', 'Já parou pra pensar em {tema}?']),
  ...G('História', ['POV: você descobre a verdade sobre {tema}', 'Isso aconteceu comigo por causa de {tema}', 'A história de {tema} que parece filme',
    'Foi assim que {tema} mudou tudo', 'Ninguém acreditou quando eu contei sobre {tema}', 'Tudo começou com {tema}',
    'O dia em que eu entendi {tema}', 'Essa história de {tema} tem um final inesperado']),
  ...G('Prova', ['Esse vídeo foi feito com {tema}', 'Testei {tema} por 7 dias: olha o resultado', 'Os números de {tema} não mentem',
    'Fiz {tema} ao vivo pra você ver', 'Antes e depois de {tema}', 'Isso é o que {tema} fez em 30 dias',
    'O resultado de {tema} me surpreendeu', 'Provei que {tema} funciona']),
  ...G('Comparação', ['{tema}: barato × caro, qual vale?', 'Iniciante × profissional em {tema}', 'Como todo mundo faz {tema} × como deveria ser',
    '{tema} em 2016 × hoje', 'O jeito fácil × o jeito certo de {tema}', 'Brasil × mundo em {tema}',
    'O que você acha de {tema} × o que realmente é', '{tema}: expectativa × realidade']),
  ...G('Série', ['Parte 1: a verdade sobre {tema}', 'Episódio 1 de {tema}: começa aqui', 'Dia 1 tentando {tema}',
    'Não pula: a parte 2 de {tema} é pior', 'Série {tema}: o que ninguém conta', 'Última parte de {tema}: o final',
    'Vou contar {tema} em 3 partes', '{tema}: capítulo 1']),
  ...G('Impacto', ['Isso é a coisa mais absurda sobre {tema}', '{tema} parece impossível, mas aconteceu', 'Isso mudou como eu vejo {tema}',
    'O fato sobre {tema} que me deixou sem dormir', 'Não tem como explicar {tema} sem arrepiar', '{tema}: isso não deveria existir',
    'O lado sombrio de {tema}', 'A coisa mais assustadora sobre {tema}']),
].map((g, i) => ({ id: `g${String(i + 1).padStart(2, '0')}`, ...g }));

// Chamadas para o fim (variam o pedido: comentar, salvar, seguir)
export const CHAMADAS = [
  'Segue para a parte 2.', 'Salva para não esquecer.', 'Comenta o que você achou.', 'Manda para alguém que precisa ver isso.',
  'Segue que amanhã tem mais.', 'Qual parte te surpreendeu mais? Comenta.',
];

// Sorteia um gancho que combine com a estrutura
export function sortearGancho(estrutura) {
  const opcoes = GANCHOS.filter((g) => !estrutura?.ganchos || estrutura.ganchos.includes(g.categoria));
  return opcoes[Math.floor(Math.random() * opcoes.length)] || GANCHOS[0];
}

export const totalMoldes = () => ESTRUTURAS.length + GANCHOS.length;
export const aplicarTema = (formula, tema) => {
  const t = formula.replaceAll('{tema}', String(tema || 'isso').trim());
  return t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1); // frase sempre começa com maiúscula
};

/**
 * Roteiro SEM IA: encaixa o gancho e os seus pontos nos blocos da estrutura.
 * Cada linha de "pontos" vira o texto de um bloco do meio (na ordem).
 */
export function roteiroOffline({ tema, estrutura, gancho, pontos = [], chamada }) {
  const falas = [];
  const meio = estrutura.blocos.slice(1, -1);
  const resto = [...pontos];
  falas.push({ bloco: estrutura.blocos[0][0], texto: aplicarTema(gancho.formula, tema) });
  for (const [nome, , dica, fixo] of meio) {
    if (fixo) { falas.push({ bloco: nome, texto: fixo }); continue; } // frase pronta: não gasta seus pontos
    const texto = resto.shift();
    falas.push({ bloco: nome, texto: texto || `[${nome}: ${dica || 'escreva aqui'}]` });
  }
  // pontos que sobraram entram antes da chamada
  for (const extra of resto) falas.push({ bloco: 'Extra', texto: extra });
  falas.push({ bloco: estrutura.blocos.at(-1)[0], texto: chamada || CHAMADAS[0] });
  return falas;
}
