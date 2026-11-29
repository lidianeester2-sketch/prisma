/* ============================================================
   PRISMA — Painel geral e os mundos
   Painel geral = o resumo de tudo: o que fazer primeiro, a
   próxima aula, um cartão por mundo e a semana escrita por
   extenso (sem bolinhas misteriosas).
   Mundos = Estudos, Financeiro, Projetos, Leitura, Vida pessoal.
   Cada um tem a própria visão geral, agenda, itens e notas.
============================================================ */
(function () {
  const S = P.store, esc = P.esc;
  P.WORLDS = {
    estudos: { area: 'faculdade', label: 'Estudos', icon: '◆', k: 'est', items: 'Matérias', one: 'matéria' },
    projetos: { area: 'projetos', label: 'Projetos', icon: '▲', k: 'proj', items: 'Projetos', one: 'projeto' },
    leitura: { area: 'leituras', label: 'Leitura', icon: '●', k: 'lei', items: 'Livros', one: 'leitura' },
    pessoal: { area: 'pessoal', label: 'Vida pessoal', icon: '★', k: 'pes', items: 'Metas', one: 'meta' }
  };
  const AREA2W = { faculdade: 'estudos', projetos: 'projetos', leituras: 'leitura', pessoal: 'pessoal' };
  P.worldOfArea = a => AREA2W[a] || null;
  // mundos ligados, na ordem do menu (o Financeiro entra entre Estudos e Projetos)
  P.worldsOn = () => {
    const on = [];
    if (P.areasOn().includes('faculdade')) on.push('estudos');
    if (P.hasFin()) on.push('fin');
    ['projetos', 'leitura', 'pessoal'].forEach(w => { if (P.areasOn().includes(P.WORLDS[w].area)) on.push(w); });
    return on;
  };
  const WK = { fin: 'fin' };
  const kOf = w => (w === 'fin' ? 'fin' : P.WORLDS[w]?.k || 'geral');
  const labelOf = w => (w === 'fin' ? 'Financeiro' : P.WORLDS[w]?.label || '');
  const tag = w => (w ? `<span class="wtag t-${kOf(w)}">${labelOf(w)}</span>` : '');
  const dShort = iso => { const d = P.parse(iso); return `${P.DOW[d.getDay()].toLowerCase()}, ${d.getDate()}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const empty = (title, text, act = '', label = '') => `<div class="empty"><strong>${title}</strong><span>${text}</span>${act ? `<button class="btn ghost small" type="button" ${act}>${label}</button>` : ''}</div>`;
  const finOpen = () => P.hasFin() && P.fin && !P.fin.locked();
  // ícones de linha (mesmo traço em todo o app)
  const sv = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  P.IC = {
    painel: sv('<path d="M3.5 11.2 12 4.5l8.5 6.7"/><path d="M5.8 9.8V20h4.6v-5.4h3.2V20h4.6V9.8"/>'),
    estudos: sv('<path d="M3 5.5c3-1.2 6-1 9 1 3-2 6-2.2 9-1v13c-3-1.2-6-1-9 1-3-2-6-2.2-9-1z"/><path d="M12 6.5v13"/>'),
    fin: sv('<path d="M12 3v18"/><path d="M16.5 7.5c-.8-1.4-2.5-2-4.5-2-2.6 0-4.3 1.3-4.3 3.1 0 4.3 9 2.2 9 6.6 0 1.9-1.9 3.3-4.7 3.3-2.1 0-3.9-.7-4.8-2.2"/>'),
    projetos: sv('<path d="m12 3 9 4.6-9 4.6-9-4.6z"/><path d="m3 12 9 4.6 9-4.6"/><path d="m3 16.4 9 4.6 9-4.6"/>'),
    leitura: sv('<path d="M6 3.5h12v17l-6-4-6 4z"/>'),
    pessoal: sv('<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>'),
    cal: sv('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 9.8h17M8 3v4M16 3v4"/>'),
    flag: sv('<path d="M5 21V4"/><path d="M5 4.5h11l-2.2 3.6L16 11.7H5"/>'),
    list: sv('<rect x="5" y="4" width="14" height="17" rx="2.5"/><path d="M9 3h6v3H9z"/><path d="m9 13 2 2 4-4"/>'),
    pulse: sv('<path d="M3 12h4l2.5-6 4 12 2.5-6h5"/>'),
    chev: sv('<path d="m9 5.5 6.5 6.5L9 18.5"/>'),
    anchor: sv('<circle cx="12" cy="5" r="2"/><path d="M12 7v14M8 10h8M5 14a7 7 0 0 0 14 0"/><path d="m5 14-1.5 1.5M19 14l1.5 1.5"/>'),
    compass: sv('<circle cx="12" cy="12" r="9.5"/><path d="M15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6Z"/>'),
    helm: sv('<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2"/><path d="M12 1.5V10M12 14v8.5M1.5 12H10M14 12h8.5M4.6 4.6l6 6M19.4 19.4l-6-6M4.6 19.4l6-6M19.4 4.6l-6 6"/>')
  };

  /* ---------------- o que fazer primeiro ----------------
     urgência: 0 atrasado · 1 hoje · 2 amanhã ou prova/entrega em até 3 dias · 3 outros em até 3 dias */
  P.priorities = (area = null) => {
    const today = P.today(), d3 = P.addDays(today, 3);
    const out = [];
    const tasks = S.all('tasks').filter(t => !t.done && (!area || P.areaOf(t) === area));
    const withStep = new Set();
    tasks.forEach(t => (t.steps || []).forEach(s => {
      if (s.done || !s.date || s.date > today || s.date === t.due) return;
      withStep.add(t.id);
      out.push({ type: 'step', t, s, date: s.date, urg: s.date < today ? 0 : 1, world: P.worldOfArea(P.areaOf(t)) });
    }));
    tasks.forEach(t => {
      if (!t.due || t.due > d3) return;
      if (withStep.has(t.id) && t.due > today) return;      // a etapa de hoje já representa a tarefa
      const big = ['prova', 'entrega', 'trabalho'].includes(t.kind);
      const urg = t.due < today ? 0 : t.due === today ? 1 : (t.due === P.addDays(today, 1) || big) ? 2 : 3;
      out.push({ type: 'task', t, date: t.due, urg, big, world: P.worldOfArea(P.areaOf(t)) });
    });
    if (!area && finOpen()) {
      const tm = P.addDays(today, 1);
      P.fin.txs().filter(x => x.kind === 'despesa' && x.status === 'previsto' && !x.envelope && !x.noDue && x.date <= tm)
        .forEach(x => out.push({ type: 'bill', x, date: x.date, urg: x.date < today ? 0 : x.date === today ? 1 : 2, world: 'fin' }));
    }
    return out.sort((a, b) => a.urg - b.urg || a.date.localeCompare(b.date) || (b.big ? 1 : 0) - (a.big ? 1 : 0));
  };
  const whenPill = (date, urg) => {
    const n = P.daysUntil(date);
    const txt = n < 0 ? `atrasada ${-n}d` : n === 0 ? 'hoje' : n === 1 ? 'amanhã' : dShort(date);
    return `<span class="when-pill ${n <= 0 ? 'urg' : n <= 3 ? 'soon' : ''}">${P.IC.cal}${txt}</span>`;
  };
  const priRow = (p, i, showTag = true) => {
    if (p.type === 'bill') {
      const x = p.x;
      return `<li class="pri"><span class="pri-ico" aria-hidden="true">${P.IC.fin}</span>
        <button class="pri-main" type="button" data-act="go" data-to="fin-orcamento"><b>Pagar: ${esc(x.desc)}</b><span class="pri-meta">${showTag ? tag('fin') : ''}${whenPill(p.date, p.urg)}<span>${P.fin.money(x.amount)}</span></span></button></li>`;
    }
    const t = p.t, item = t.itemId && S.get('items', t.itemId);
    const steps = t.steps?.length ? `${t.steps.filter(s => s.done).length} de ${t.steps.length} etapas` : '';
    const title = p.type === 'step' ? p.s.label : (t.kind !== 'tarefa' ? (P.KINDS[t.kind]?.label || '') + ' · ' : '') + t.title;
    const meta = p.type === 'step' ? `etapa de “${esc(t.title)}” · entrega ${P.relDay(t.due)}` : [item ? esc(item.title) : '', steps].filter(Boolean).join(' · ');
    const check = p.type === 'step'
      ? `<button class="pri-check" type="button" data-act="toggleStep" data-id="${t.id}" data-step="${p.s.id}" aria-label="Concluir etapa ${esc(p.s.label)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`
      : `<button class="pri-check" type="button" data-act="toggleTask" data-id="${t.id}" aria-label="Concluir ${esc(t.title)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>`;
    return `<li class="pri">${check}
      <button class="pri-main" type="button" data-act="openTask" data-id="${t.id}"><b>${esc(title)}</b><span class="pri-meta">${showTag ? tag(p.world) : ''}${whenPill(p.date, p.urg)}${meta ? `<span>${meta}</span>` : ''}</span></button></li>`;
  };
  const priBlock = (list, { title = 'Faça primeiro', showTag = true, max = 3, area = null, world = null } = {}) => {
    const top = list.slice(0, max), rest = list.slice(max);
    return `<section class="card first" id="faca-primeiro"><div class="card-head"><span class="ch-ic" aria-hidden="true">${P.IC.list}</span><h2>${title}${P.voy?.on() && title === 'Faça primeiro' ? ' <small class="h-sub">ordens do dia</small>' : ''}</h2>${list.length ? `<span class="ch-count">${list.length} ${list.length === 1 ? 'tarefa' : 'tarefas'}</span>` : ''}</div>
      ${list.length ? `<ol class="pri-list">${top.map((p, i) => priRow(p, i + 1, showTag)).join('')}</ol>
        ${rest.length ? `<details class="pri-more"><summary>Ver mais ${rest.length}</summary><ol class="pri-list" start="${max + 1}">${rest.map((p, i) => priRow(p, i + max + 1, showTag)).join('')}</ol></details>` : ''}`
        : `<p class="calm">Nada urgente${area ? ' por aqui' : ''} nos próximos 3 dias. Bom momento para adiantar algo.</p>`}
      <form class="quick-add" data-form="quickTask">
        <input id="qa-today" name="t" autocomplete="off" placeholder="Nova tarefa… ex.: ler cap. 3 amanhã" aria-label="Nova tarefa${world ? ' em ' + labelOf(world) : ''}" data-area="${area || ''}">
        <button class="btn primary small" type="submit">Adicionar</button>
      </form></section>`;
  };

  /* ---------------- próxima aula ---------------- */
  const nowCard = () => {
    const nc = P.areasOn().includes('faculdade') ? P.nextClass() : null;
    if (!nc) return '';
    const st = P.minutes(nc.start), m = st - P.nowMinutes();
    const inTxt = nc.offset === 0 && m > 0 ? `começa em ${m >= 60 ? Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') : m + ' min'}` : nc.offset === 0 ? 'acontecendo agora' : '';
    return `<button class="card now-c" type="button" data-act="openItem" data-id="${nc.item.id}">
      <span class="eyebrow">${nc.offset === 0 ? 'Próxima aula · hoje' : nc.offset === 1 ? 'Próxima aula · amanhã' : 'Próxima aula · ' + P.DOW_LONG[P.parse(nc.day).getDay()]}</span>
      <span class="now-big">${esc(nc.start)}</span>
      <span class="now-t">${esc(nc.item.emoji || '')} ${esc(nc.item.title)}</span>
      <span class="now-m">${nc.end ? 'até ' + esc(nc.end) : ''}${nc.item.sub ? ' · ' + esc(nc.item.sub) : ''}</span>
      ${inTxt ? `<span class="now-pill">${inTxt}</span>` : ''}</button>`;
  };

  /* ---------------- mini cartões do Painel no celular: aula · hábito · portos ---------------- */
  P.miniRow = () => {
    const out = [], today = P.today();
    const nc = P.areasOn().includes('faculdade') ? P.nextClass() : null;
    if (nc) {
      const when = nc.offset === 0 ? 'Aula hoje' : nc.offset === 1 ? 'Aula amanhã' : 'Aula ' + P.DOW_LONG[P.parse(nc.day).getDay()].split('-')[0].slice(0, 3) + '.';
      out.push(`<button type="button" class="mini m-aula" data-act="openItem" data-id="${nc.item.id}"><span class="mini-h"><span class="mini-ic" aria-hidden="true">${P.IC.estudos}</span>${esc(when)}</span><b class="mini-big">${esc(nc.start)}</b><span class="mini-t">${esc(nc.item.title)}</span></button>`);
    }
    const habits = S.all('habits').sort((a, b) => a.order - b.order);
    if (habits.length) {
      const hb = habits.find(h => !h.checks?.[today]) || habits[0];
      const on = !!hb.checks?.[today], ws = P.weekStart(today);
      const week = Array.from({ length: 7 }, (_, i) => P.addDays(ws, i));
      const n = week.filter(d => d <= today && hb.checks?.[d]).length;
      out.push(`<button type="button" class="mini m-hab ${on ? 'on' : ''}" data-act="toggleHabit" data-id="${hb.id}" aria-pressed="${on}" aria-label="${esc(hb.name || hb.title || 'Hábito')}: ${on ? 'feito hoje' : 'marcar como feito hoje'} · ${n} de 7 dias nesta semana"><span class="mini-h"><span class="mini-ic" aria-hidden="true">${P.IC.pulse}</span>Hábito</span><b class="mini-name">${esc(hb.name || hb.title || '')}</b><span class="mini-dots" aria-hidden="true">${week.map(d => `<i class="${hb.checks?.[d] ? 'on' : ''} ${d === today ? 'today' : ''}"></i>`).join('')}</span><span class="mini-s">${on ? 'feito hoje ✓' : 'toque para marcar'}</span></button>`);
    } else out.push(`<button type="button" class="mini m-hab" data-act="manageHabits"><span class="mini-h"><span class="mini-ic" aria-hidden="true">${P.IC.pulse}</span>Hábito</span><b class="mini-name">Criar um hábito</b><span class="mini-s">pequenas rotinas</span></button>`);
    const v = P.voy?.on?.() ? P.voy.active() : null;
    if (v) {
      const n = (v.reached || []).filter(p => p < 100).length, wx = P.voy.weather();
      out.push(`<button type="button" class="mini m-port" data-act="voyDetails" aria-haspopup="dialog" aria-label="Portos: ${n} de 4 alcançados. ${esc(wx.label)}. Ver detalhes da viagem"><span class="mini-h"><span class="mini-ic" aria-hidden="true">${P.IC.anchor}</span>Portos</span><b class="mini-big">${n} de 4</b><span class="mini-s">${['☀️', '🌬️', '⛈️'][wx.level]} ${esc(wx.label.toLowerCase())}</span><span class="mini-chev" aria-hidden="true">${P.IC.chev}</span></button>`);
    }
    return out.length ? `<div class="mini-row n${out.length}" role="group" aria-label="Resumo do dia">${out.join('')}</div>` : '';
  };

  /* ---------------- hábitos ---------------- */
  P.habitsBlock = (title = 'Hábitos de hoje') => {
    const today = P.today(), wsDay = P.weekStart(today);
    const habits = S.all('habits').sort((a, b) => a.order - b.order);
    if (title === 'Hábitos de hoje' && habits.length === 1) title = 'Hábito do dia';
    return `<section class="card hab-card"><div class="card-head"><span class="ch-ic" aria-hidden="true">${P.IC.pulse}</span><h2>${title}</h2><button class="link" type="button" data-act="manageHabits">${habits.length ? 'Editar' : 'Criar'}</button></div>
      <div class="habits">${habits.length ? habits.map(hb => {
        const on = !!hb.checks?.[today];
        const week = Array.from({ length: 7 }, (_, i) => P.addDays(wsDay, i));
        const n = week.filter(d => d <= today && hb.checks?.[d]).length;
        return `<div class="hab-row"><button class="habit ${on ? 'on' : ''}" type="button" data-act="toggleHabit" data-id="${hb.id}" aria-pressed="${on}">
          <span class="habit-check"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
          <span class="habit-name">${esc(hb.name)}</span><span class="habit-count">${n} de 7 dias</span></button>
          <span class="hab-week" aria-hidden="true">${week.map(d => `<i class="${hb.checks?.[d] ? 'on' : ''} ${d === today ? 'today' : ''}"></i>`).join('')}</span></div>`;
      }).join('') : '<p class="calm">Pequenas rotinas mudam o mês inteiro.</p>'}</div></section>`;
  };

  /* ---------------- a semana, escrita ---------------- */
  // tudo o que acontece num dia (filtrado por área, se pedir)
  P.dayEntries = (iso, area = null) => {
    const out = [];
    const acad = !area || area === 'faculdade';
    if (acad && P.areasOn().includes('faculdade')) P.classesOn(iso).filter(c => !c.holiday).forEach(c => out.push({ k: 'aula', w: 'estudos', time: c.start, label: c.item.title, id: c.item.id, act: 'openItem' }));
    if (acad) S.all('events').filter(e => e.date === iso).forEach(e => out.push({ k: e.cat === 'prova' ? 'prova' : e.cat === 'feriado' ? 'feriado' : 'evento', w: 'estudos', label: e.title }));
    S.all('tasks').filter(t => !t.done && t.due === iso && (!area || P.areaOf(t) === area)).forEach(t => out.push({ k: t.kind === 'prova' ? 'prova' : ['entrega', 'trabalho'].includes(t.kind) ? 'entrega' : 'task', w: P.worldOfArea(P.areaOf(t)), label: t.title, id: t.id, act: 'openTask' }));
    S.all('tasks').filter(t => !t.done && (!area || P.areaOf(t) === area)).forEach(t => (t.steps || []).filter(s => !s.done && s.date === iso && s.date !== t.due).forEach(s => out.push({ k: 'step', w: P.worldOfArea(P.areaOf(t)), label: `${s.label} (${t.title})`, id: t.id, act: 'openTask' })));
    if (!area && finOpen()) P.fin.txs().filter(x => x.kind === 'despesa' && x.status === 'previsto' && !x.envelope && !x.noDue && x.date === iso).forEach(x => out.push({ k: 'bill', w: 'fin', label: 'Conta: ' + x.desc, act: 'go', to: 'fin-orcamento' }));
    const order = { aula: 0, prova: 1, entrega: 2, evento: 3, feriado: 3, bill: 4, task: 5, step: 6 };
    return out.sort((a, b) => order[a.k] - order[b.k] || (a.time || '').localeCompare(b.time || ''));
  };
  const KLABEL = { prova: 'Prova', entrega: 'Entrega', feriado: 'Feriado' };
  const entry = e => {
    const inner = `<span class="ev-dot d-${e.k === 'prova' ? 'prova' : kOf(e.w)}" aria-hidden="true"></span><span>${e.time ? `<b class="ev-time">${esc(e.time)}</b> · ` : ''}${KLABEL[e.k] ? `<b>${KLABEL[e.k]}</b> · ` : ''}${e.k === 'aula' ? 'Aula ' : ''}${esc(e.label)}</span>`;
    return e.act ? `<button type="button" class="ev" data-act="${e.act}" ${e.id ? `data-id="${e.id}"` : ''} ${e.to ? `data-to="${e.to}"` : ''}>${inner}</button>` : `<span class="ev">${inner}</span>`;
  };
  const weekList = (area = null, days = 7) => {
    const today = P.today();
    return `<div class="wk-list">${Array.from({ length: days }, (_, i) => {
      const iso = P.addDays(today, i), d = P.parse(iso), list = P.dayEntries(iso, area), wkend = d.getDay() === 0 || d.getDay() === 6;
      return `<div class="wk-day ${i === 0 ? 'today' : ''} ${list.length ? '' : 'free'}"><div class="wk-d">${P.DOW[d.getDay()]} ${d.getDate()}${i === 0 ? '<small>hoje</small>' : i === 1 ? '<small>amanhã</small>' : ''}</div>
        <div class="wk-items">${list.length ? list.map(entry).join('') : `<span class="calm">${wkend ? 'livre' : 'nada marcado'}</span>`}</div></div>`;
    }).join('')}</div>`;
  };
  // colunas por dia (computador); no celular vira lista
  const weekCols = (area = null) => {
    const today = P.today();
    return `<div class="wk-cols">${Array.from({ length: 7 }, (_, i) => {
      const iso = P.addDays(today, i), d = P.parse(iso), list = P.dayEntries(iso, area);
      return `<div class="wk-col ${i === 0 ? 'today' : ''} ${list.length ? '' : 'free'}"><div class="wk-h">${P.DOW[d.getDay()]} ${d.getDate()}${i === 0 ? '<small>hoje</small>' : ''}</div><div class="wk-blks">
        ${list.map(e => `<${e.act ? 'button type="button"' : 'div'} class="blk b-${e.k}" ${e.act ? `data-act="${e.act}"` : ''} ${e.id ? `data-id="${e.id}"` : ''}>${e.time ? `<b>${esc(e.time)}</b> ` : ''}${KLABEL[e.k] ? `<b>${KLABEL[e.k].toUpperCase()}</b> ` : ''}${esc(e.label)}</${e.act ? 'button' : 'div'}>`).join('') || '<span class="calm">—</span>'}</div></div>`;
    }).join('')}</div>`;
  };

  /* ---------------- cartões dos mundos ---------------- */
  const worldCard = w => {
    const today = P.today();
    let k = '', l = '', to = w;
    if (w === 'estudos') {
      const lim = P.addDays(today, 14);
      const provas = S.all('tasks').filter(t => !t.done && t.kind === 'prova' && t.due >= today && t.due <= lim && P.areaOf(t) === 'faculdade').length + S.all('events').filter(e => e.cat === 'prova' && e.date >= today && e.date <= lim).length;
      const nc = P.nextClass();
      const open = S.all('tasks').filter(t => !t.done && P.areaOf(t) === 'faculdade').length;
      k = provas ? `${provas} prova${provas > 1 ? 's' : ''}` : `${open} tarefa${open === 1 ? '' : 's'}`;
      l = [provas ? 'nos próximos 14 dias' : 'em aberto', nc ? `aula ${nc.offset === 0 ? 'hoje' : nc.offset === 1 ? 'amanhã' : P.DOW_LONG[P.parse(nc.day).getDay()]} às ${nc.start}` : ''].filter(Boolean).join(' · ');
    } else if (w === 'fin') {
      to = 'fin';
      if (!finOpen()) { k = '🔒'; l = 'protegido pelo PIN · toque para abrir'; }
      else {
        const s = P.fin.snap();
        k = P.fin.money(s.canSpend);
        const ac = P.fin.acordos?.() || [];
        const dv = ac.length ? P.debtCore.overview(ac, today) : null;
        l = `posso gastar até ${P.fin.date(s.cycle.nextPay)}${dv && dv.activeCount ? ` · dívidas ${String(Math.round(dv.pct * 10) / 10).replace('.', ',')}% quitadas` : ''}`;
      }
    } else {
      const area = P.WORLDS[w].area;
      const items = S.all('items').filter(i => i.area === area);
      const act = items.filter(P.isActive).sort((a, b) => (b.touchedAt || b.updatedAt) - (a.touchedAt || a.updatedAt));
      const nx = S.all('tasks').filter(t => !t.done && t.due && P.areaOf(t) === area).sort((a, b) => a.due.localeCompare(b.due))[0];
      if (w === 'leitura') {
        const goal = S.settings().reading || {}, pages = P.pagesOn(today);
        k = goal.daily ? `${pages} de ${goal.daily}` : `${act.length} lendo`;
        l = goal.daily ? 'páginas hoje' + (act[0] ? ' · ' + act[0].title : '') : act[0] ? act[0].title : 'nenhum livro em andamento';
      } else if (w === 'pessoal') {
        const ws = P.weekScore();
        const hab = ws.hTotal ? Math.round(ws.hDone / ws.hTotal * 100) : null;
        k = hab !== null ? `${hab}%` : `${act.length} meta${act.length === 1 ? '' : 's'}`;
        l = hab !== null ? `dos hábitos da semana em dia · ${act.length} meta${act.length === 1 ? '' : 's'}` : 'em andamento';
      } else {
        k = act[0] ? act[0].title : `${act.length} ativos`;
        l = nx ? `próxima: ${nx.title} (${P.relDay(nx.due)})` : `${act.length} projeto${act.length === 1 ? '' : 's'} ativo${act.length === 1 ? '' : 's'}`;
      }
    }
    return `<button class="wcard w-${kOf(w)}" type="button" data-act="go" data-to="${to}">
      <span class="wc-ic" aria-hidden="true">${P.IC[w]}</span>
      <span class="wc-name">${labelOf(w)}</span>${P.voy?.sub(w) ? `<span class="wc-sub">${P.voy.sub(w)}</span>` : ''}
      <span class="wc-k">${esc(k)}</span><span class="wc-l">${esc(l)}</span><span class="wc-chev" aria-hidden="true">${P.IC.chev}</span></button>`;
  };

  /* ============================================================
     PAINEL GERAL
  ============================================================ */
  P.views.painel = () => {
    const now = new Date(), h = now.getHours(), name = (S.settings().name || '').split(' ')[0];
    const greet = h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const pri = P.priorities();
    const urgent = pri.filter(p => p.urg <= 1).length;
    const lede = urgent ? `${urgent} coisa${urgent > 1 ? 's' : ''} pede${urgent > 1 ? 'm' : ''} sua atenção hoje. Comece pela primeira.` : pri.length ? 'Nada vence hoje. Dá para adiantar o que vem aí.' : 'Nada urgente nos próximos 3 dias. Que paz.';
    const worlds = P.worldsOn();
    const cab = P.voy?.cabin();   // modo viagem: mapa, barco e clima
    const side = [P.exp?.painelCard?.() || '', nowCard(), S.all('habits').length ? P.habitsBlock() : '', cab?.side || ''].filter(Boolean).join('');
    const dateTxt = `${P.DOW_LONG[now.getDay()]}, ${now.getDate()} de ${P.MONTHS[now.getMonth()]}`;
    return `
    <header class="page-head hello ${cab ? 'voy-head' : ''}">
      ${P.art.head()}
      <span class="head-date"><span class="hd-ic" aria-hidden="true">${P.IC.cal}</span>${cab ? 'Diário de bordo · ' : ''}${dateTxt}</span><h1>${cab ? P.voy.greet(name) : greet + (name ? ', ' + esc(name) : '')}<span class="h1-star" aria-hidden="true">✦</span></h1>${P.phrase ? '' : `<p class="lede big">${lede}</p>`}${P.phrase ? `<p class="hello-quip">“${esc(P.phrase())}”</p>` : ''}
      <a class="head-helm" href="#ajustes" aria-label="Ajustes">${P.IC.helm}</a></header>
    ${cab ? cab.card : ''}
    <div class="pg-grid ${side ? '' : 'solo'}">${priBlock(pri)}${P.miniRow()}${side ? `<div class="pg-side">${side}</div>` : ''}</div>
    ${worlds.length ? `<div class="wcards n${worlds.length}" role="group" aria-label="Seus mundos">${worlds.map(worldCard).join('')}</div>` : ''}
    <section class="card"><div class="card-head"><h2>Sua semana</h2><span class="count">tudo junto</span><button class="link" type="button" data-act="go" data-to="agenda">Agenda completa →</button></div>${weekList()}</section>`;
  };

  /* ============================================================
     UM MUNDO
  ============================================================ */
  P.ui.wtab = P.ui.wtab || {};
  const TABS = w => [['geral', 'Visão geral'], ['agenda', 'Agenda'], ['itens', P.WORLDS[w].items], ['notas', 'Notas']];
  const worldHead = (w, lede) => `<header class="page-head world-head w-${kOf(w)}"><span class="head-date"><span aria-hidden="true">${P.WORLDS[w].icon}</span> ${P.voy?.sub(w) || 'mundo'}</span><h1>${P.WORLDS[w].label}</h1>${lede ? `<p class="lede big">${lede}</p>` : ''}</header>
    <div class="seg wtabs w-${kOf(w)}" role="tablist" aria-label="Partes de ${P.WORLDS[w].label}">${TABS(w).map(([k, l]) => `<button type="button" role="tab" aria-selected="${(P.ui.wtab[w] || 'geral') === k}" class="seg-btn ${(P.ui.wtab[w] || 'geral') === k ? 'on' : ''}" data-act="worldTab" data-w="${w}" data-v="${k}">${l}</button>`).join('')}</div>`;

  const worldView = w => () => {
    const W = P.WORLDS[w], area = W.area, tab = P.ui.wtab[w] || 'geral', today = P.today();
    if (tab === 'agenda') return worldHead(w) + P.views.agenda({ area });
    if (tab === 'itens') return worldHead(w) + P.views.areas({ area });
    if (tab === 'notas') return worldHead(w) + P.views.notas({ area });
    const pri = P.priorities(area);
    const items = S.all('items').filter(i => i.area === area);
    const active = items.filter(P.isActive).sort((a, b) => (b.touchedAt || b.updatedAt) - (a.touchedAt || a.updatedAt));
    const tasks = S.all('tasks').filter(t => !t.done && P.areaOf(t) === area);
    const nextOf = id => tasks.filter(t => t.itemId === id && t.due).sort((a, b) => a.due.localeCompare(b.due))[0];
    const itemsBlock = `<div class="card-head"><h2>${W.items} em andamento</h2><button class="link" type="button" data-act="worldTab" data-w="${w}" data-v="itens">Ver todos →</button></div>
      ${active.length ? `<div class="subj-grid">${active.slice(0, 8).map(it => { const nx = nextOf(it.id), pct = P.pct(it); return `<button type="button" class="subj" data-act="openItem" data-id="${it.id}" style="--c:${P.color(it.color)}"><b>${esc(it.emoji || '')} ${esc(it.title)}</b><span>${nx ? `${P.KINDS[nx.kind]?.label || 'Tarefa'} ${P.relDay(nx.due)}: ${esc(nx.title)}` : pct !== null ? `${pct}% concluído` : 'sem prazo marcado'}</span>${pct !== null ? `<i class="subj-bar"><i style="width:${pct}%"></i></i>` : ''}</button>`; }).join('')}</div>`
        : empty(`Nenhum${W.one === 'meta' || W.one === 'matéria' || W.one === 'leitura' ? 'a' : ''} ${W.one} em andamento.`, 'Crie para acompanhar o progresso e os prazos aqui.', `data-act="capture" data-type="item" data-area="${area}"`, `+ ${W.one}`)}`;

    if (w === 'estudos') {
      const lim = P.addDays(today, 30);
      const exams = [...tasks.filter(t => ['prova', 'entrega', 'trabalho'].includes(t.kind) && t.due && t.due >= today && t.due <= lim).map(t => ({ t, date: t.due, title: `${P.KINDS[t.kind].label} · ${t.title}`, item: t.itemId && S.get('items', t.itemId) })),
        ...S.all('events').filter(e => e.cat === 'prova' && e.date >= today && e.date <= lim).map(e => ({ date: e.date, title: e.title }))].sort((a, b) => a.date.localeCompare(b.date));
      const provas = exams.filter(x => !x.t || x.t.kind === 'prova');
      const lede = provas.length ? `${provas.length} prova${provas.length > 1 ? 's' : ''} nos próximos 30 dias. A mais perto é ${P.relDay(provas[0].date)}.` : 'Nenhuma prova nos próximos 30 dias.';
      const examRow = x => { const n = P.daysUntil(x.date), st = x.t?.steps || [], done = st.filter(s => s.done).length;
        return `<${x.t ? `button type="button" data-act="openTask" data-id="${x.t.id}"` : 'div'} class="exam"><span class="cd ${n <= 3 ? 'urg' : n <= 10 ? 'soon' : ''}"><b>${n === 0 ? 'hoje' : n}</b>${n === 0 ? '' : `<small>dia${n > 1 ? 's' : ''}</small>`}</span>
          <span class="exam-main"><b>${esc(x.title)}</b><span class="pri-meta">${dShort(x.date)}${x.item ? ' · ' + esc(x.item.title) : ''}${st.length ? ` · ${done} de ${st.length} etapas` : ''}</span>${st.length ? `<i class="subj-bar"><i style="width:${Math.round(done / st.length * 100)}%"></i></i>` : ''}</span></${x.t ? 'button' : 'div'}>`; };
      return `${worldHead(w, lede)}
      <div class="pg-grid w2">
        <div class="pg-side">${nowCard()}<section class="card"><div class="card-head"><h2>Provas e entregas</h2></div>${exams.length ? `<div class="exams">${exams.slice(0, 6).map(examRow).join('')}</div>` : '<p class="calm">Nada nos próximos 30 dias.</p>'}
          <button class="link" type="button" data-act="capture" data-type="prazo" data-area="faculdade">+ Prova ou entrega</button></section></div>
        <div class="pg-side">${priBlock(pri, { title: 'Prioridades dos estudos', showTag: false, max: 4, area, world: w })}</div>
      </div>
      <section class="card"><div class="card-head"><h2>Esta semana</h2><button class="link" type="button" data-act="worldTab" data-w="estudos" data-v="agenda">Agenda do mês →</button></div>${weekCols(area)}</section>
      <section class="card">${itemsBlock}</section>`;
    }

    // Projetos, Leitura e Vida pessoal
    const lede = w === 'projetos' ? `${active.length} projeto${active.length === 1 ? '' : 's'} ativo${active.length === 1 ? '' : 's'}${tasks.length ? ` · ${tasks.length} tarefa${tasks.length === 1 ? '' : 's'} em aberto` : ''}.`
      : w === 'leitura' ? `${items.filter(i => i.status === 'lendo').length} lendo · ${items.filter(i => i.status === 'quero').length} na fila · ${P.finishedThisYear().length} concluída${P.finishedThisYear().length === 1 ? '' : 's'} em ${new Date().getFullYear()}.`
      : `${active.length} meta${active.length === 1 ? '' : 's'} em andamento${S.all('habits').length ? ` · ${S.all('habits').length} hábito${S.all('habits').length === 1 ? '' : 's'}` : ''}.`;
    const extra = w === 'leitura' ? P.readingBlock().replace('<section class="block">', '<section class="card">').replace('block-head', 'card-head') : w === 'pessoal' ? P.habitsBlock('Hábitos') : '';
    return `${worldHead(w, lede)}
      <div class="pg-grid w2">
        <div class="pg-side">${priBlock(pri, { title: `Prioridades de ${W.label.toLowerCase()}`, showTag: false, max: 4, area, world: w })}${extra}</div>
        <section class="card"><div class="card-head"><h2>Esta semana</h2><button class="link" type="button" data-act="worldTab" data-w="${w}" data-v="agenda">Agenda →</button></div>${weekList(area)}</section>
      </div>
      <section class="card">${itemsBlock}</section>`;
  };
  Object.keys(P.WORLDS).forEach(w => { P.views[w] = worldView(w); });

  /* ---------------- menu "Mais" (celular) ---------------- */
  P.moreSheet = () => P.sheet({
    title: 'Mais', kicker: 'Zarpa',
    render: () => {
      const on = P.worldsOn();
      const hidden = on.filter(w => !P.tabWorlds().includes(w));
      const link = (to, ic, l, k = 'geral', nick = '') => `<button type="button" class="row as-btn more-row" data-act="go" data-to="${to}"><span class="more-ic t-${k}" aria-hidden="true">${ic}</span><span class="row-main as-text"><span class="row-title">${l}</span>${nick ? `<span class="row-sub more-nick">${nick}</span>` : ''}</span><span aria-hidden="true">›</span></button>`;
      return `<div class="list">${hidden.map(w => link(w === 'fin' ? 'fin' : w, w === 'fin' ? '$' : P.WORLDS[w].icon, labelOf(w), kOf(w), P.voy?.sub(w) || '')).join('')}
        ${P.exp ? link('expedicoes', '🧭', 'Expedições') : ''}
        ${P.voy?.on() ? link('estaleiro', '⚓', 'Estaleiro · sua frota') : ''}
        ${P.hasPrisma() ? link('agenda', '▦', 'Agenda completa') + link('areas', '▤', 'Todas as pastas') + link('notas', '✎', 'Todas as notas') : ''}
        ${link('ajustes', P.IC.helm, 'Ajustes')}</div>`;
    },
    mount: api => P.$$('[data-act="go"]', api.body).forEach(b => b.addEventListener('click', () => api.close()))
  });
  // na barra de baixo: Painel + até 3 mundos + Mais
  P.tabWorlds = () => P.worldsOn().slice(0, 3);

  /* ---------------- menus (lateral e barra de baixo) ---------------- */
  const ICON = { painel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-7 9 7"/><path d="M5 9.5V20h14V9.5"/></svg>' };
  const navIc = w => `<i class="nv-ic t-${w === 'painel' ? 'geral' : kOf(w)}">${P.IC[w] || ICON.painel}</i>`;
  const FIN_SUB = [['fin', 'Painel'], ['fin-orcamento', 'Orçamento'], ['fin-lanc', 'Lançamentos'], ['fin-relatorio', 'Relatório'], ['fin-espelho', 'Espelho do mês'], ['fin-dividas', 'Minhas Dívidas'], ['fin-assistente', 'Assistente']];
  P.renderNav = route => {
    const on = P.worldsOn();
    const isOn = r => (r === 'fin' ? route.startsWith('fin') : r === route);
    const side = P.$('#nav-main');
    if (side) side.innerHTML = `${P.hasPrisma() ? `<a href="#painel" data-nav="painel" class="${route === 'painel' ? 'on' : ''}" ${route === 'painel' ? 'aria-current="page"' : ''}>${navIc('painel')}<span class="nv-t">Painel geral${P.voy?.sub('painel') ? `<small>${P.voy.sub('painel')}</small>` : ''}</span></a>` : ''}
      ${P.hasPrisma() && P.voy?.on() ? `<a href="#estaleiro" data-nav="estaleiro" class="${route === 'estaleiro' ? 'on' : ''}" ${route === 'estaleiro' ? 'aria-current="page"' : ''}><i class="nv-ic t-geral">${P.IC.anchor}</i><span class="nv-t">Estaleiro<small>sua frota de navios</small></span></a>` : ''}
      ${P.hasPrisma() && P.exp ? `<a href="#expedicoes" data-nav="expedicoes" class="${route.startsWith('expedic') ? 'on' : ''}" ${route.startsWith('expedic') ? 'aria-current="page"' : ''}><i class="nv-ic t-geral">${P.IC.compass || P.IC.anchor}</i><span class="nv-t">Expedições<small>suas jornadas</small></span></a>` : ''}
      ${on.length ? `<div class="nav-lbl">${P.voy?.on() ? 'Alas do navio' : 'Seus mundos'}</div>` : ''}
      ${on.map(w => `<a href="#${w}" data-nav="${w}" class="${isOn(w) ? 'on' : ''}" ${isOn(w) && !route.startsWith('fin-') ? 'aria-current="page"' : ''}>${navIc(w)}<span class="nv-t">${labelOf(w)}${P.voy?.sub(w) ? `<small>${P.voy.sub(w)}</small>` : ''}</span></a>
        ${w === 'fin' && route.startsWith('fin') ? `<div class="nav-sub">${FIN_SUB.slice(1).map(([r, l]) => `<a href="#${r}" data-nav="${r}" class="${route === r ? 'on' : ''}" ${route === r ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</div>` : ''}`).join('')}`;
    const tb = P.$('#tabbar');
    if (tb) {
      const tabs = (P.hasPrisma() ? ['painel'] : []).concat(P.tabWorlds());
      const moreOn = !tabs.some(isOn) && route !== 'ajustes' ? true : false;
      tb.style.setProperty('--n', tabs.length + 1);
      tb.innerHTML = tabs.map(w => `<a href="#${w}" data-nav="${w}" class="${isOn(w) ? 'on' : ''}" ${isOn(w) ? 'aria-current="page"' : ''}>${navIc(w)}<span>${w === 'painel' ? 'Painel' : w === 'fin' ? 'Finanças' : labelOf(w)}</span></a>`).join('')
        + `<button type="button" class="${moreOn ? 'on' : ''}" data-act="moreMenu"><i class="nv-ic t-geral" aria-hidden="true">⋯</i><span>Mais</span></button>`;
    }
  };
  // sub-menu do Financeiro no celular (no topo das telas de finanças)
  P.finSubnav = route => `<nav class="fin-subnav" aria-label="Telas do Financeiro">${FIN_SUB.map(([r, l]) => `<a href="#${r}" class="chip ${route === r ? 'on' : ''}" ${route === r ? 'aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;

  Object.assign(P.actions, {
    worldTab: el => { const w = el.dataset.w; P.ui.wtab[w] = el.dataset.v; P.saveUI(); if (location.hash !== '#' + w) P.go(w); else { P.render(); window.scrollTo(0, 0); } },
    moreMenu: () => P.moreSheet()
  });
})();
