/* ============================================================
   ZARPA — Expedições: o motor (sem tela)
   Territórios sugeridos com perguntas próprias, reconhecimento
   de temas digitados, rascunho do questionário e cálculo de
   progresso. Funções puras: rodam no app e nos testes (node).
============================================================ */
(function (root) {
  const T = (key, label, alias, destinos, interesses, niveis) => ({ key, label, alias, destinos, interesses, niveis });

  // Cada território tem destinos, caminhos (interesses) e exemplos de nível próprios.
  const TERRITORIOS = [
    T('empreendedorismo', 'Empreendedorismo', ['empreender', 'negocio', 'negocios', 'startup', 'empresa', 'abrir empresa', 'mei'],
      ['Tirar uma ideia de negócio do papel', 'Validar se minha ideia tem clientes', 'Organizar o negócio que já tenho', 'Montar um plano de negócios'],
      ['Validação de ideias', 'Modelo de negócio', 'Finanças da empresa', 'Vendas', 'Marketing para pequenos negócios', 'Formalização e MEI', 'Atendimento ao cliente', 'Casos de empreendedores'],
      ['Nunca abri nem planejei um negócio', 'Sei o que é público-alvo e proposta de valor', 'Já planejei ou vendi algo por conta própria', 'Tenho um negócio e quero crescer']),
    T('educacao-financeira', 'Educação financeira', ['financas', 'financeira', 'dinheiro', 'investir', 'investimento', 'orcamento', 'dividas', 'poupar'],
      ['Organizar meu orçamento do mês', 'Sair das dívidas com um plano', 'Montar uma reserva de emergência', 'Entender os primeiros investimentos'],
      ['Orçamento pessoal', 'Dívidas e juros', 'Reserva de emergência', 'Renda fixa', 'Planejamento de metas', 'Cartão de crédito', 'Impostos do dia a dia', 'Hábitos de consumo'],
      ['Não acompanho para onde vai meu dinheiro', 'Anoto gastos, mas sem plano', 'Tenho orçamento e alguma reserva', 'Já invisto e quero ir além']),
    T('comunicacao', 'Comunicação', ['comunicar', 'falar em publico', 'oratoria', 'escrita', 'escrever', 'apresentacao', 'storytelling'],
      ['Falar em público com segurança', 'Escrever textos claros e persuasivos', 'Apresentar ideias no trabalho', 'Contar histórias que prendem'],
      ['Oratória', 'Escrita clara', 'Storytelling', 'Apresentações', 'Escuta ativa', 'Comunicação não violenta', 'Feedback', 'Negociação'],
      ['Travo quando preciso falar ou escrever', 'Me viro, mas sem técnica', 'Comunico bem em situações conhecidas', 'Já comunico bem e quero refinar']),
    T('marketing', 'Marketing', ['marketing digital', 'redes sociais', 'instagram', 'publicidade', 'branding', 'marca', 'trafego', 'conteudo'],
      ['Planejar conteúdo para redes sociais', 'Construir uma marca forte', 'Entender métricas e resultados', 'Criar campanhas que vendem'],
      ['Branding', 'Conteúdo para redes', 'Copywriting', 'Métricas e dados', 'Tráfego pago', 'Pesquisa de público', 'Campanhas', 'Tendências e cultura'],
      ['Nunca estudei marketing', 'Conheço os conceitos básicos', 'Já fiz campanhas ou conteúdo', 'Trabalho com marketing e quero me aprofundar']),
    T('tecnologia', 'Tecnologia', ['programacao', 'programar', 'codigo', 'software', 'site', 'app', 'dados', 'computacao', 'web'],
      ['Aprender a programar do zero', 'Criar meu primeiro site ou app', 'Trabalhar com análise de dados', 'Entender como a tecnologia funciona'],
      ['Lógica de programação', 'Desenvolvimento web', 'Banco de dados', 'Análise de dados', 'Automação', 'Segurança digital', 'Ferramentas no-code', 'Carreira em tecnologia'],
      ['Nunca escrevi uma linha de código', 'Já mexi em algo, sem entender bem', 'Programo ou analiso dados no básico', 'Trabalho com tecnologia e quero me aprofundar']),
    T('ia', 'Inteligência artificial', ['inteligencia artificial', 'ai', 'machine learning', 'chatgpt', 'llm', 'prompt', 'automacao com ia'],
      ['Usar IA para trabalhar melhor', 'Entender como a IA funciona', 'Criar automações com IA', 'Pensar nos impactos éticos da IA'],
      ['Uso no dia a dia', 'Escrita de prompts', 'Como os modelos funcionam', 'Automação com IA', 'IA para criação', 'Ética e riscos', 'IA nos negócios', 'Ferramentas e tendências'],
      ['Nunca usei uma IA de propósito', 'Uso de vez em quando, sem técnica', 'Uso bastante e quero resultados melhores', 'Já crio soluções com IA']),
    T('lideranca', 'Liderança', ['lider', 'gestao', 'gerir', 'equipe', 'time', 'chefe', 'coordenar', 'gestor'],
      ['Liderar minha primeira equipe', 'Dar e receber feedback melhor', 'Conduzir reuniões e decisões', 'Desenvolver as pessoas do meu time'],
      ['Feedback', 'Delegação', 'Gestão de conflitos', 'Reuniões eficazes', 'Tomada de decisão', 'Motivação de equipes', 'Gestão do tempo', 'Cultura e confiança'],
      ['Nunca liderei ninguém', 'Lidero projetos, mas não pessoas', 'Já lidero uma equipe pequena', 'Lidero há tempo e quero evoluir']),
    T('criatividade', 'Criatividade', ['criativo', 'criar', 'ideias', 'inovacao', 'design thinking', 'bloqueio criativo'],
      ['Ter ideias com mais facilidade', 'Criar um hábito criativo', 'Sair do bloqueio criativo', 'Usar criatividade no trabalho'],
      ['Geração de ideias', 'Design thinking', 'Hábitos criativos', 'Referências e repertório', 'Escrita criativa', 'Criatividade em equipe', 'Projetos pessoais', 'Inovação'],
      ['Acho que não sou uma pessoa criativa', 'Tenho ideias, mas não sigo em frente', 'Crio com frequência, sem método', 'Criatividade já é meu trabalho']),
    T('fotografia', 'Fotografia', ['foto', 'fotos', 'fotografar', 'camera', 'celular', 'lightroom', 'edicao de fotos'],
      ['Fotografar melhor com o celular', 'Dominar o modo manual da câmera', 'Editar fotos com estilo próprio', 'Montar um portfólio'],
      ['Composição', 'Luz natural', 'Retrato', 'Modo manual', 'Edição', 'Fotografia de produto', 'Fotografia de rua', 'Portfólio'],
      ['Só tiro fotos no automático', 'Conheço regra dos terços e luz', 'Fotografo no manual às vezes', 'Fotografo bem e quero estilo próprio']),
    T('desenvolvimento-pessoal', 'Desenvolvimento pessoal', ['autoconhecimento', 'habitos', 'produtividade', 'disciplina', 'foco', 'organizacao', 'rotina'],
      ['Criar hábitos que se mantêm', 'Organizar melhor meu tempo', 'Conhecer meus pontos fortes', 'Definir metas para o ano'],
      ['Hábitos', 'Produtividade', 'Autoconhecimento', 'Metas', 'Foco e atenção', 'Inteligência emocional', 'Rotina e descanso', 'Leitura e estudo'],
      ['Quero começar, mas não sei por onde', 'Já tentei alguns métodos', 'Tenho rotina e quero ajustar', 'Já me organizo bem e quero ir além']),
    T('idiomas', 'Idiomas', ['ingles', 'espanhol', 'frances', 'italiano', 'alemao', 'japones', 'lingua', 'idioma'],
      ['Conversar no dia a dia', 'Entender séries e músicas sem legenda', 'Usar o idioma no trabalho', 'Me preparar para uma viagem'],
      ['Conversação', 'Escuta', 'Vocabulário', 'Gramática', 'Pronúncia', 'Leitura', 'Escrita', 'Cultura'],
      ['Não sei quase nada', 'Entendo frases simples', 'Me comunico com alguma dificuldade', 'Falo bem e quero fluência']),
    T('ciencia', 'Ciência', ['cientifico', 'fisica', 'quimica', 'biologia', 'astronomia', 'pesquisa', 'metodo cientifico'],
      ['Entender o método científico', 'Aprender astronomia por curiosidade', 'Ler pesquisas com senso crítico', 'Explicar ciência de forma simples'],
      ['Método científico', 'Astronomia', 'Biologia', 'Física do dia a dia', 'Química do cotidiano', 'Leitura de pesquisas', 'Divulgação científica', 'História da ciência'],
      ['Ciência nunca foi meu forte', 'Lembro o básico da escola', 'Leio sobre ciência com frequência', 'Tenho formação e quero aprofundar']),
    T('historia', 'História', ['historico', 'brasil', 'guerra', 'antiguidade', 'civilizacoes', 'idade media'],
      ['Entender a história do Brasil', 'Conhecer civilizações antigas', 'Entender os conflitos do século 20', 'Ligar o passado às notícias de hoje'],
      ['História do Brasil', 'Antiguidade', 'Idade Média', 'Guerras mundiais', 'História da arte', 'Biografias', 'Movimentos sociais', 'História contemporânea'],
      ['Lembro pouco da escola', 'Conheço os grandes fatos', 'Leio história por conta própria', 'Estudo história e quero me aprofundar']),
    T('arte', 'Arte', ['desenho', 'pintura', 'ilustracao', 'artes', 'aquarela', 'museu', 'historia da arte'],
      ['Aprender a desenhar', 'Começar a pintar', 'Entender e apreciar obras de arte', 'Criar um projeto artístico'],
      ['Desenho', 'Pintura', 'Cor', 'História da arte', 'Arte contemporânea', 'Ilustração digital', 'Escultura e artesanato', 'Visitar museus'],
      ['Nunca desenhei nem pintei', 'Faço por diversão, sem técnica', 'Pratico com alguma técnica', 'Já faço arte e quero evoluir'])
  ];

  const PARTIDAS = [
    { key: 'zero', label: 'Estou começando do zero.' },
    { key: 'basico', label: 'Conheço alguns conceitos básicos.' },
    { key: 'intermediario', label: 'Tenho conhecimento intermediário.' },
    { key: 'avancado', label: 'Já tenho experiência e quero me aprofundar.' }
  ];

  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

  // tema digitado → território conhecido (quando dá para reconhecer)
  function match(text) {
    const n = norm(text); if (!n) return null;
    const exact = TERRITORIOS.find(t => norm(t.label) === n || t.key === n.replace(/ /g, '-'));
    if (exact) return exact;
    const words = ' ' + n + ' ';
    let best = null, score = 0;
    TERRITORIOS.forEach(t => [t.label, ...t.alias].forEach(a => { const an = norm(a); if (an && words.includes(' ' + an + ' ') && an.length > score) { best = t; score = an.length; } }));
    return best;
  }

  // Perguntas que mudam com o território. Tema digitado e não reconhecido: perguntas
  // com o nome do tema e opções gerais (sem inventar conteúdo específico).
  function ctx(territorio) {
    const t = match(territorio);
    const nome = (t ? t.label : String(territorio || '').trim()) || 'esse território';
    const low = nome.charAt(0).toLowerCase() + nome.slice(1);
    if (t) return { key: t.key, nome, known: true, destinos: t.destinos, interesses: t.interesses, niveis: t.niveis,
      destinoSub: `Em ${low}, o que seria chegar lá?`, interesseSub: `Escolha quantos quiser. Dá para incluir outros.` };
    return { key: null, nome, known: false,
      destinos: [`Entender os fundamentos de ${low}`, `Aplicar ${low} em um projeto meu`, `Usar ${low} no trabalho`, `Ensinar ${low} para alguém`],
      interesses: ['Fundamentos', 'Conceitos-chave', 'Ferramentas', 'Casos reais', 'Projetos práticos', 'Tendências', 'Carreira', 'Ética e impactos'],
      niveis: ['', '', '', ''],
      destinoSub: `Em ${low}, o que seria chegar lá?`, interesseSub: 'Escolha quantos quiser. Dá para escrever os seus.' };
  }

  // disponibilidade → minutos por semana
  const perWeek = d => (!d || !(d.min > 0) ? 0 : d.modo === 'dia' ? d.min * (d.dias || 7) : d.min);
  const fmtMin = m => (m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m / 60}h`);
  const dispTxt = d => (!d || !(d.min > 0) ? '' : d.modo === 'dia' ? `${fmtMin(d.min)} por dia${d.dias && d.dias < 7 ? `, ${d.dias} dias por semana` : ''}` : `${fmtMin(d.min)} por semana`);

  // cada etapa do questionário está pronta para seguir?
  const STEPS = ['territorio', 'destino', 'partida', 'interesses', 'disponibilidade', 'resumo'];
  function stepOk(step, d) {
    d = d || {};
    switch (step) {
      case 'territorio': return norm(d.territorio).length >= 2;
      case 'destino': return String(d.destino || '').trim().length >= 3;
      case 'partida': return PARTIDAS.some(p => p.key === d.partida);
      case 'interesses': return Array.isArray(d.interesses) && d.interesses.length > 0;
      case 'disponibilidade': return perWeek(d.disponibilidade) > 0;
      case 'resumo': return STEPS.slice(0, 5).every(s => stepOk(s, d));
      default: return false;
    }
  }

  /* Progresso de uma expedição (usado quando a rota existir).
     Cada Parada vale o mesmo; dentro dela, os desafios concluídos andam até 80%
     e marcar a parada como concluída fecha os 100%. Sem paradas: 0%. */
  function progress(paradas) {
    const list = (paradas || []).filter(p => !p.removida);
    if (!list.length) return { pct: 0, feitas: 0, total: 0, desafios: 0, desafiosFeitos: 0, atual: null };
    let sum = 0, desafios = 0, feitos = 0;
    list.forEach(p => {
      const ds = p.desafios || [], df = ds.filter(x => x.feito).length;
      desafios += ds.length; feitos += df;
      sum += p.concluida ? 1 : ds.length ? 0.8 * df / ds.length : 0;
    });
    const ord = list.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
    return { pct: Math.round(sum / list.length * 100), feitas: list.filter(p => p.concluida).length, total: list.length, desafios, desafiosFeitos: feitos, atual: ord.find(p => !p.concluida) || null };
  }

  const STATUS = { rota: 'Rota a traçar', navegando: 'Navegando', pausada: 'Pausada', concluida: 'Destino alcançado' };
  const ativa = e => e && !e.deleted && e.status !== 'concluida';

  const api = { TERRITORIOS, PARTIDAS, STEPS, STATUS, norm, match, ctx, perWeek, fmtMin, dispTxt, stepOk, progress, ativa };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.P = root.P || {}; root.P.expCore = api; }
})(typeof window !== 'undefined' ? window : null);
