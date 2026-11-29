/* ============================================================
   MODO VIAGEM — o motor (sem tela)
   Regras combinadas com a Lidi:
   • o navio anda pelo que você FAZ na viagem (cada coisa = 1 carga;
     3 dias de hábito = 1; 20 páginas = 1);
   • a ilha (100%) é o planejado do período; coisa nova no meio da
     viagem afasta a ilha, mas o navio NUNCA volta;
   • desfazer em até 10 minutos foi engano: tira o crédito; depois
     disso o crédito fica e a coisa reaberta vira carga nova;
   • portos em 20/40/60/80% e a ilha em 100%; cada porto põe uma
     peça no barco; tempestade só muda o clima.
============================================================ */
(function (root) {
  const PORTS = [20, 40, 60, 80, 100];
  const UNDO_MS = 10 * 60 * 1000;
  const HAB_PACK = 3, PAGE_PACK = 20;

  // nomes que mudam a cada viagem (sorteio fixo por viagem)
  const PORT_NAMES = ['Baía do Café Frio', 'Enseada da Soneca', 'Porto do Primeiro Gole', 'Cabo da Prova Surpresa', 'Recife do Prazo Curto',
    'Praia do Boleto Pago', 'Farol da Lista Riscada', 'Ilhota do Áudio de 4 Minutos', 'Canal do Grupo da Sala', 'Atol das Abas Abertas',
    'Banco de Areia do Depois Eu Vejo', 'Estreito do Wi-Fi Fraco', 'Porto do Pão de Queijo', 'Baía do Pix Recebido', 'Cabo do Feriado Prolongado',
    'Enseada do Planner Novo', 'Golfo do Domingo à Noite', 'Lagoa da Segunda-Feira', 'Recanto do Cochilo de 20 Minutos', 'Porto da Planilha Colorida',
    'Baía do Post-it Amarelo', 'Cabo do Prazo Esticado', 'Enseada do Café Passado na Hora', 'Ponta do Lembrete Ignorado'];
  const ISLAND_NAMES = ['Ilha do Dever Cumprido', 'Ilha da Rede Armada', 'Ilha do Saldo Positivo', 'Ilha da Paz de Espírito', 'Ilha do Fim de Semana Livre',
    'Ilha da Lista Zerada', 'Ilha do Sono em Dia', 'Ilha do Café Quente', 'Ilha do Vento a Favor', 'Ilha do Pé na Areia', 'Ilha da Caixa de Entrada Vazia', 'Ilha do Mês Bem Vivido'];
  const rng = seed => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  function names(seed) {
    const r = rng(seed), pool = PORT_NAMES.slice(), ports = [];
    for (let i = 0; i < 4; i++) ports.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    return { ports, island: ISLAND_NAMES[Math.floor(r() * ISLAND_NAMES.length)] };
  }

  /* ---------------- datas ---------------- */
  const pad = n => String(n).padStart(2, '0');
  const lastOfMonth = iso => { const [y, m] = iso.split('-').map(Number); return `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`; };
  const dayDiff = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => (i === 1 ? x - 1 : +x))) - Date.UTC(...a.split('-').map((x, i) => (i === 1 ? x - 1 : +x)))) / 864e5);
  const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`; };
  // fim da viagem: mês certinho (1 mês a partir de hoje, terminando na véspera), até a véspera do salário, ou uma data
  function endFor(mode, today, { salaryEnd = null, date = null } = {}) {
    if (mode === 'salario' && salaryEnd) return salaryEnd;
    if (mode === 'data' && date && date > today) return date;
    if (mode === 'calendario') return lastOfMonth(today);
    const [y, m, d] = today.split('-').map(Number);
    const t = new Date(Date.UTC(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()) - 1));   // mesmo dia do mês seguinte, menos 1
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
  }

  /* ---------------- cargas (o que move o navio) ----------------
     data = { tasks, habits, txs, pagesRead, aOf(task) → 'estudos'|'projetos'|'leitura'|'pessoal'|'geral', fin: bool }
     voy  = { start, end, startTs, plan: { off: [], pages: n, habits: { id: dias } } } */
  function units(data, voy, today) {
    const { start, end, startTs = 0 } = voy, plan = voy.plan || {}, off = new Set(plan.off || []);
    const out = [];
    const inWin = d => d >= start && d <= end;
    (data.tasks || []).forEach(t => {
      if (t.deleted) return;
      const ala = data.aOf ? data.aOf(t) : 'geral';
      if (off.has(ala)) return;
      const doneIn = t.done && (t.doneAt || 0) >= startTs;
      const count = t.due ? (inWin(t.due) || (t.due < start && (!t.done || doneIn)) || (t.due > end && doneIn)) : doneIn;
      if (count) out.push({ key: 't:' + t.id, ala, label: t.title, done: !!t.done, kind: t.kind || 'tarefa' });
      (t.steps || []).forEach(s => {
        if (!s.date || s.date === t.due) return;
        if (inWin(s.date) || (s.date < start && !s.done)) out.push({ key: `s:${t.id}:${s.id}`, ala, label: s.label, done: !!s.done || !!t.done, kind: 'etapa' });
      });
    });
    if (data.fin && !off.has('fin')) (data.txs || []).forEach(x => {
      if (x.deleted || x.kind !== 'despesa' || x.envelope || x.status === 'cancelado') return;
      if (inWin(x.date) || (x.date < start && x.status === 'previsto')) out.push({ key: 'f:' + x.id, ala: 'fin', label: 'conta', done: x.status === 'realizado', kind: 'conta' });
    });
    if (!off.has('pessoal')) (data.habits || []).forEach(h => {
      const target = plan.habits?.[h.id]; if (!target) return;
      const last = today < end ? today : end;
      let n = 0; Object.keys(h.checks || {}).forEach(d => { if (h.checks[d] && d >= start && d <= last) n++; });
      const packs = Math.ceil(target / HAB_PACK), done = Math.min(packs, Math.floor(n / HAB_PACK));
      for (let k = 0; k < packs; k++) out.push({ key: `h:${h.id}:${k}`, ala: 'pessoal', label: h.name, done: k < done, kind: 'habito' });
    });
    if (!off.has('leitura') && plan.pages > 0) {
      const packs = Math.ceil(plan.pages / PAGE_PACK), done = Math.min(packs, Math.floor((data.pagesRead || 0) / PAGE_PACK));
      for (let k = 0; k < packs; k++) out.push({ key: `p:${k}`, ala: 'leitura', label: 'páginas', done: k < done, kind: 'paginas' });
    }
    // Expedições: cada desafio concluído durante a viagem é uma carga (só os feitos contam)
    (data.challenges || []).forEach(c => { if (c.doneAt && c.doneAt >= startTs && (!data.endTs || c.doneAt <= data.endTs)) out.push({ key: 'x:' + c.key, ala: 'expedicoes', label: 'desafio', done: true, kind: 'desafio' }); });
    // o que já estava feito quando o navio zarpou não conta (nem como carga, nem como entrega)
    const pre = new Set(voy.pre || []);
    return pre.size ? out.filter(u => !pre.has(u.key)) : out;
  }

  // atualiza o "livro de créditos" da viagem; devolve a viagem nova e o que aconteceu
  function tick(voy, list, now) {
    const credit = { ...(voy.credit || {}) }, reopen = { ...(voy.reopen || {}) };
    let changed = false;
    list.forEach(u => {
      if (u.done) {
        if (!credit[u.key]) { credit[u.key] = now; changed = true; }
        if (reopen[u.key] && !reopen[u.key].done) { reopen[u.key] = { ...reopen[u.key], done: true }; changed = true; }
      } else if (credit[u.key]) {
        if (reopen[u.key]) { if (reopen[u.key].done) { reopen[u.key] = { ...reopen[u.key], done: false }; changed = true; } }
        else if (now - credit[u.key] < UNDO_MS) { delete credit[u.key]; changed = true; }    // engano: desfez rapidinho
        else { reopen[u.key] = { at: now, done: false }; changed = true; }                 // reaberta depois: vira carga nova
      }
    });
    const p = progress({ ...voy, credit, reopen }, list);
    const events = [];
    const reached = (voy.reached || []).slice();
    PORTS.forEach((pt, i) => { if (p.shipPct >= pt && !reached.includes(pt)) { reached.push(pt); events.push({ k: pt === 100 ? 'ilha' : 'porto', pct: pt, i }); changed = true; } });
    if (voy.lastTotal != null && p.total > voy.lastTotal) events.push({ k: 'carga', n: p.total - voy.lastTotal });
    if (p.total !== voy.lastTotal || p.shipPct !== voy.best) changed = true;
    const next = { ...voy, credit, reopen, reached, best: p.shipPct, lastTotal: p.total, stage: reached.length };
    return { voy: next, events, changed, p };
  }

  function progress(voy, list) {
    const credit = voy.credit || {}, reopen = voy.reopen || {};
    const reopens = Object.values(reopen);
    const total = list.length + reopens.length;
    const done = list.filter(u => credit[u.key]).length + reopens.filter(r => r.done).length;
    const pct = total ? Math.min(100, done / total * 100) : 0;
    const shipPct = Math.max(pct, voy.best || 0);                       // o navio nunca volta
    const nextPort = PORTS.find(pt => pt > shipPct + 1e-9) ?? null;
    const need = nextPort == null ? 0 : Math.max(1, Math.ceil(nextPort / 100 * total - done));
    const byAla = {};
    list.forEach(u => { const a = (byAla[u.ala] = byAla[u.ala] || { total: 0, done: 0 }); a.total++; if (credit[u.key]) a.done++; });
    return { total, done, pct, shipPct, nextPort, need, byAla, left: total - done };
  }

  /* ---------------- clima ----------------
     só muda o céu; nunca mexe no navio */
  function weather({ lateTasks = 0, lateBills = 0, overspend = false, lowGrades = 0 }) {
    const causes = [];
    if (lateTasks) causes.push({ k: 'atraso', n: lateTasks });
    if (lateBills) causes.push({ k: 'conta', n: lateBills });
    if (overspend) causes.push({ k: 'gasto', n: 1 });
    if (lowGrades) causes.push({ k: 'nota', n: lowGrades });
    const weight = lateTasks + lateBills * 2 + (overspend ? 2 : 0) + lowGrades * 2;
    const level = weight === 0 ? 0 : weight <= 2 ? 1 : 2;
    return { level, causes, label: ['Céu limpo', 'Ventania', 'Tempestade'][level] };
  }

  const api = { PORTS, UNDO_MS, HAB_PACK, PAGE_PACK, names, endFor, units, tick, progress, weather, dayDiff, addDays, lastOfMonth };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.P = root.P || {}; root.P.voyageCore = api; }
})(typeof window !== 'undefined' ? window : null);
