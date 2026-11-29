/* ============================================================
   MODO VIAGEM — a tela (entrega 1)
   Cabine (Painel geral) com o mapa, o barco sendo montado,
   o clima e o "planejar viagem". Cada acontecimento fica
   guardado na viagem (coleção "viagem", criptografada na
   nuvem) para alimentar o Estaleiro depois.
============================================================ */
(function () {
  const S = P.store, V = P.voyageCore, esc = P.esc;
  const now = () => Date.now();
  const dBR = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');

  const cfg = () => ({ on: true, title: null, mode: 'mes', ...(S.settings().voyage || {}) });
  const setCfg = ch => S.setSettings({ voyage: { ...cfg(), ...ch } });
  const isA = () => cfg().title !== 'capitao';                 // capitã (padrão) ou capitão
  const P_ = P.voy = {};
  P_.on = () => cfg().on !== false && P.hasPrisma();
  P_.active = () => S.all('viagem').find(v => v.status === 'ativa') || null;
  P_.all = () => S.all('viagem').sort((a, b) => (a.startTs || 0) - (b.startTs || 0));
  P_.capt = () => (isA() ? 'capitã' : 'capitão');
  // apelidos das alas (subtítulo pequeno, o nome claro continua)
  P_.sub = key => (!P_.on() ? '' : ({ painel: `cabine ${isA() ? 'da capitã' : 'do capitão'}`, estudos: 'biblioteca de bordo', fin: 'cofre do contramestre', projetos: 'sala de mapas', leitura: `biblioteca ${isA() ? 'da capitã' : 'do capitão'}`, pessoal: 'convés' })[key] || '');
  const ALA = { estudos: 'Estudos', projetos: 'Projetos', fin: 'Financeiro', leitura: 'Leitura', pessoal: 'Vida pessoal', geral: 'Soltas', expedicoes: 'Expedições' };

  /* ---------------- dados para o motor ---------------- */
  const pagesIn = (start, end) => { let n = 0; const last = P.today() < end ? P.today() : end; for (let d = start; d <= last; d = P.addDays(d, 1)) n += P.pagesOn(d) || 0; return n; };
  const data = voy => ({
    tasks: S.all('tasks'), habits: S.all('habits'), txs: P.hasFin() && P.fin ? P.fin.txs() : [], fin: P.hasFin(),
    pagesRead: voy ? pagesIn(voy.start, voy.end) : 0, aOf: t => P.worldOfArea(P.areaOf(t)) || 'geral',
    challenges: S.all('exp_parada').filter(p => !p.deleted).flatMap(p => (p.desafios || []).filter(d => d.feito && d.feitoEm).map(d => ({ key: p.id + ':' + d.id, doneAt: d.feitoEm }))),
    endTs: voy ? Date.parse(voy.end + 'T23:59:59') : 0
  });
  const compute = voy => { const list = V.units(data(voy), voy, P.today()); const r = V.tick(voy, list, now()); return { ...r, list }; };

  /* ---------------- clima ---------------- */
  P_.weather = () => {
    const today = P.today();
    const lateTasks = S.all('tasks').filter(t => !t.done && t.due && t.due < today).length;
    let lateBills = 0, overspend = false;
    if (P.hasFin() && P.fin) {
      lateBills = P.fin.txs().filter(x => x.kind === 'despesa' && x.status === 'previsto' && !x.envelope && !x.noDue && x.date < today).length;
      try { const w = P.fin.snap().week; overspend = !!(w && w.limit > 0 && w.spent > w.limit); } catch (e) {}
    }
    return V.weather({ lateTasks, lateBills, overspend });
  };
  const causeTxt = (wx, open) => wx.causes.map(c => c.k === 'atraso' ? `${c.n} tarefa${c.n > 1 ? 's' : ''} atrasada${c.n > 1 ? 's' : ''}` : c.k === 'conta' ? (open ? `${c.n} conta${c.n > 1 ? 's' : ''} vencida${c.n > 1 ? 's' : ''} no Cofre` : 'mar agitado no Cofre') : c.k === 'gasto' ? (open ? 'gasto acima do planejado na semana' : 'mar agitado no Cofre') : `${c.n} nota baixa`);
  const finOpen = () => P.hasFin() && P.fin && !P.fin.locked();

  /* ---------------- o diário (acontecimentos) ---------------- */
  const addLog = (voy, k, text, extra = {}) => ({ ...voy, log: (voy.log || []).concat([{ at: now(), k, text, ...extra }]) });

  // grava créditos e acontecimentos (roda depois de qualquer mudança nos dados)
  P_.tick = () => {
    if (!P.hasPrisma()) return;   // desligado, a viagem continua sendo registrada (só não aparece)
    let voy = P_.active(); if (!voy) return;
    const r = compute(voy); let v = r.voy, changed = r.changed;
    r.events.forEach(e => {
      if (e.k === 'porto') { const name = voy.ports[e.i]; v = addLog(v, 'porto', P_.say('porto', { porto: name, pct: e.pct, peca: PARTS[e.i + 1], seed: voy.seed + e.i }), { pct: e.pct }); P_.queue({ voyId: voy.id, k: 'porto', pct: e.pct, i: e.i }); }
      if (e.k === 'ilha') { v = addLog(v, 'ilha', P_.say('ilha', { dest: voy.dest, seed: voy.seed }), { pct: 100 }); P_.queue({ voyId: voy.id, k: 'ilha', pct: 100, i: 4 }); }
      if (e.k === 'carga') {
        const last = (v.log || [])[v.log.length - 1];
        if (last && last.k === 'carga' && P.iso(last.at) === P.today()) { const n = (last.n || 0) + e.n; v = { ...v, log: v.log.slice(0, -1).concat([{ ...last, at: now(), n, text: P_.say('carga', { n, seed: voy.seed + n }) }]) }; }
        else v = addLog(v, 'carga', P_.say('carga', { n: e.n, seed: voy.seed + e.n }), { n: e.n });
      }
    });
    // clima: só registra quando muda
    const wx = P_.weather();
    if ((voy.wx ?? 0) !== wx.level) {
      v = { ...v, wx: wx.level }; changed = true;
      v = wx.level > (voy.wx ?? 0) ? addLog(v, 'tempestade', P_.say(wx.level === 2 ? 'tempestade' : 'ventania', { causas: causeTxt(wx, false).join(', '), seed: now() }), { level: wx.level }) : wx.level === 0 ? addLog(v, 'calmaria', P_.say('calmaria', { seed: now() })) : v;
    }
    if (changed) S.put('viagem', v);
    setTimeout(() => P_.flush?.(), 400);
  };
  S.on(P.debounce(info => { if (!info?.col || info.col !== 'viagem') P_.tick(); }, 700));

  /* ---------------- desenhos ---------------- */
  const PARTS = ['o casco', 'o mastro', 'a vela', 'o leme e a cabine', 'a bandeira', 'o acabamento final'];
  // o barco, montado até a etapa "stage" (0 = só o casco … 5 = completo). Proa para a direita.
  // o navio (desenho em voyage-art.js); look = cores e enfeites deste navio
  P_.shipSVG = (stage = 0, { pop = 0, look = null } = {}) => P.art.ship(stage, look || cfg().look || {}, { pop });
  P_.look = v => (v && v.look) || cfg().look || {};
  P_.PARTS = ['o casco', 'o mastro', 'a vela', 'o leme e a cabine', 'a bandeira', 'o acabamento final'];

  const W = 1000, H = 240;
  const pt = t => [60 + t * 820, 112 + 38 * Math.sin(t * Math.PI * 2.1 + 0.5)];
  const pathTo = t1 => { let d = ''; for (let i = 0; i <= 80; i++) { const t = t1 * i / 80; const [x, y] = pt(t); d += (i ? ' L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); } return d; };
  const wrap = (s, n = 18) => { const w = s.split(' '), out = ['']; w.forEach(x => { if ((out[out.length - 1] + ' ' + x).trim().length > n) out.push(x); else out[out.length - 1] = (out[out.length - 1] + ' ' + x).trim(); }); return out; };
  const SEA = [['var(--sc-sea1)', 'var(--sc-sea2)'], ['var(--sc-sea1b)', 'var(--sc-sea2b)'], ['var(--sc-sea1c)', 'var(--sc-sea2c)']];
  P_.mapSVG = (voy, p, wx) => {
    const t = Math.min(1, p.shipPct / 100), [sx, sy] = pt(t), lvl = wx.level;
    const ports = V.PORTS.slice(0, 4).map((pc, i) => { const [x, y] = pt(pc / 100), on = (voy.reached || []).includes(pc);
      return `<g class="port ${on ? 'on' : ''}"><circle cx="${x}" cy="${y}" r="10" style="fill:${on ? 'var(--sc-route)' : 'var(--sc-port)'};stroke:var(--sc-route)" stroke-width="3"/>${on ? `<path d="M${x - 4} ${y} l3 3 l6 -6" stroke="#fff" stroke-width="2.4" fill="none"/>` : ''}
        <text class="map-lbl" x="${x}" y="${y + 34}" text-anchor="middle">${wrap(voy.ports[i]).map((l, k) => `<tspan x="${x}" dy="${k ? 15 : 0}">${esc(l)}</tspan>`).join('')}<tspan class="map-pct" x="${x}" dy="15">${pc}%</tspan></text></g>`; }).join('');
    const [ix, iy] = pt(1);
    const sky = lvl === 0 ? P.art.sun(930, 46, 26) + P.art.cloud(820, 40, .9) + P.art.birds(640, 28, .9)
      : lvl === 1 ? P.art.cloud(900, 40, 1.1) + P.art.cloud(760, 30, .8) + P.art.wind(620, 40)
      : P.art.rain(W, 90, 6) + P.art.cloud(900, 38, 1.2, 1) + P.art.cloud(740, 30, 1, 1) + P.art.kraken(560, 210, 1.3);
    return `<svg class="voy-map" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa da viagem: o navio está em ${Math.floor(p.shipPct)}% do caminho até a ${esc(voy.dest)}. ${(voy.reached || []).filter(x => x < 100).length} de 4 portos alcançados. ${wx.label}.">
      <defs><linearGradient id="voy-sea" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:${SEA[lvl][0]}"/><stop offset="1" style="stop-color:${SEA[lvl][1]}"/></linearGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#voy-sea)"/>
      <g stroke="#ffffff" stroke-width="2" fill="none" opacity=".55">${[[60, 40], [330, 210], [520, 30], [700, 215], [180, 215], [800, 70]].map(([x, y]) => `<path d="M${x} ${y} q12 -6 24 0 t24 0"/>`).join('')}</g>
      ${sky}
      <path d="${pathTo(1)}" fill="none" style="stroke:var(--sc-route2)" stroke-width="4" stroke-dasharray="2 12" stroke-linecap="round"/>
      ${t > 0 ? `<path d="${pathTo(t)}" fill="none" style="stroke:var(--sc-route)" stroke-width="6" stroke-linecap="round"/>` : ''}
      <circle cx="${pt(0)[0]}" cy="${pt(0)[1]}" r="8" style="fill:var(--sc-route)"/>
      ${ports}
      ${P.art.island(ix, iy + 8, 1.05)}
      <text class="map-lbl island-lbl" x="${ix}" y="${iy + 52}" text-anchor="middle">${wrap(voy.dest, 22).map((l, k) => `<tspan x="${ix}" dy="${k ? 15 : 0}">${esc(l)}</tspan>`).join('')}</text>
      <g transform="translate(${sx} ${sy + 4}) scale(.95)">${P_.shipSVG(voy.stage || 0, { look: P_.look(voy) })}</g>
    </svg>`;
  };

  /* ---------------- Cabine (Painel geral) ---------------- */
  P_.greet = name => `Bons ventos, ${P_.capt()}${name ? ' ' + esc(name) : ''}`;
  const pctTxt = v => `${Math.floor(v)}%`;
  P_.cabin = () => {
    if (!P_.on()) return null;
    const voy = P_.active(), today = P.today();
    if (!voy) return { card: `<section class="card voy-card voy-start"><div class="voy-start-in"><div>${`<svg viewBox="-50 -70 100 92" class="voy-start-ship" aria-hidden="true">${P_.shipSVG(0)}</svg>`}</div>
      <div><span class="eyebrow">Modo viagem</span><h2>${P_.all().length ? 'Hora de zarpar de novo' : 'Vamos zarpar?'}</h2><p class="calm">Escolha quanto tempo dura a viagem e confira o que vai a bordo. Cada coisa feita leva o navio mais perto da ilha, e cada porto põe uma peça no seu barco.</p>
      <div class="form-actions" style="justify-content:flex-start"><button class="btn primary" type="button" data-act="voyPlan">Planejar a viagem ⛵</button><button class="link" type="button" data-act="voyHow">Como funciona</button></div></div></div></section>`, side: '' };
    const r = compute(voy), p = r.p, wx = P_.weather();
    const ended = today > voy.end, landed = p.shipPct >= 100;
    const daysLeft = Math.max(0, V.dayDiff(today, voy.end) + 1);
    const nextName = p.nextPort == null ? null : p.nextPort === 100 ? voy.dest : voy.ports[V.PORTS.indexOf(p.nextPort)];
    const top = ended ? `<div class="voy-next end"><b>A viagem chegou ao fim (${dBR(voy.end)}).</b> O navio parou em ${pctTxt(p.shipPct)}. Encerrar ou esticar mais uns dias?
        <div class="form-actions" style="justify-content:flex-start;margin-top:8px"><button class="btn primary small" type="button" data-act="voyEnd">Encerrar e zarpar de novo</button><button class="btn ghost small" type="button" data-act="voyExtend" data-d="3">+3 dias</button><button class="btn ghost small" type="button" data-act="voyExtend" data-d="7">+7 dias</button></div></div>`
      : landed ? `<div class="voy-next"><b>Chegamos à ${esc(voy.dest)}! 🏝️</b>Viagem completa. Dá para seguir até ${dBR(voy.end)} ou atracar já e zarpar de novo.<div class="form-actions" style="justify-content:flex-start;margin-top:8px"><button class="btn primary small" type="button" data-act="voyEnd">Atracar e zarpar de novo</button></div></div>`
      : `<div class="voy-next"><b>Próximo porto: ${esc(nextName)} (${p.nextPort}%)</b>Faltam ${p.need} carga${p.need > 1 ? 's' : ''} (tarefas, etapas, contas, hábitos ou páginas). O barco ganha ${PARTS[(voy.stage || 0) + 1] || 'o acabamento'}.</div>`;
    const routeList = `<ol class="voy-route" aria-label="Portos desta viagem">${V.PORTS.map((pc, i) => { const on = (voy.reached || []).includes(pc), nm = pc === 100 ? voy.dest : voy.ports[i], nx = pc === p.nextPort; return `<li class="${on ? 'on' : ''} ${nx ? 'next' : ''}"><span aria-hidden="true">${on ? '✓' : nx ? '▸' : '·'}</span>${esc(nm)} <small>${pc}%${on ? ' · alcançado' : nx ? ' · próximo' : ''}</small></li>`; }).join('')}</ol>`;
    const open = !!P.ls.get('prisma2:voyOpen', false);
    const st = ended ? ['fim', 'Viagem no fim'] : landed ? ['ilha', 'Chegou à ilha'] : wx.level === 2 ? ['tormenta', 'Mar agitado'] : ['ok', 'Em andamento'];
    const COMPASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M15.8 8.2 13.4 13.4 8.2 15.8 10.6 10.6Z"/></svg>';
    const card = `<section class="card voy-card v2">
      <div class="voy-body">
        <div class="voy-l">
          <div class="voy-top"><span class="voy-title"><span aria-hidden="true">${P.IC?.flag || '⚑'}</span>Viagem atual</span><span class="voy-badge st-${st[0]}"><i aria-hidden="true"></i>${st[1]}</span></div>
          <h2 class="voy-dest">${esc(voy.dest)}</h2>
          <div class="voy-pctrow"><b>${pctTxt(p.shipPct)}</b><span class="voy-bar" role="img" aria-label="${pctTxt(p.shipPct)} da viagem"><i style="width:${Math.min(100, p.shipPct)}%"></i></span></div>
          <div class="voy-info">
            <span class="vi"><span class="vi-ic" aria-hidden="true">${P.IC?.cal || ''}</span><span>Até <b>${dBR(voy.end)}</b>${ended ? '' : ` (${daysLeft} dia${daysLeft === 1 ? '' : 's'})`}</span></span>
            <span class="vi"><span class="vi-ic" aria-hidden="true">${P.IC?.anchor || '⚓'}</span><span>${p.nextPort && !ended ? `Próximo porto: <b>${esc(nextName)}</b> <span class="vi-need">· faltam ${p.need}</span>` : `<b>${p.done} de ${p.total}</b> cargas entregues`}</span></span>
          </div>
        </div>
        <div class="voy-strip-wrap">${P.art.strip(voy, p, wx, P_.look(voy))}</div>
      </div>
      ${ended || landed ? top : ''}
      <button class="voy-details" type="button" data-act="voyDetails" aria-haspopup="dialog"><span class="vd-ic" aria-hidden="true">${COMPASS}</span><span class="vd-t">Ver detalhes da viagem</span><span class="vd-chev" aria-hidden="true">${P.IC?.chev || '›'}</span></button>
    </section>`;
    const wxIco = ['☀️', '🌬️', '⛈️'][wx.level];
    const side = `<section class="card voy-wx lv${wx.level}"><div class="wx-ico" aria-hidden="true">${wxIco}</div><div><h2>Clima: ${wx.label.toLowerCase()}</h2>
      ${wx.level === 0 ? '<p class="calm">Nada atrasado, nada vencido. Vento a favor.</p>' : `<p class="calm">O navio não volta por causa disso. Para o mar acalmar:</p><ul>${causeTxt(wx, finOpen()).map(c => `<li>${esc(c)}</li>`).join('')}</ul>`}</div></section>`;
    // navio ancorado (dias sem abrir o app): uma vez, sem culpa
    const anc = P.ls.get('prisma2:anchored', null);
    const ancHtml = anc && anc.date === today ? `<section class="card voy-anchor"><span aria-hidden="true">⚓</span><div><b>O navio ficou ancorado ${anc.days} dias.</b><p class="calm">Acontece. Descansar também é rota. Seu progresso está todo aqui, do jeito que você deixou.</p></div><button class="icon-btn" type="button" data-act="voyAnchorOk" aria-label="Fechar aviso">✕</button></section>` : '';
    return { card: ancHtml + card, side };
  };

  /* ---------------- planejar viagem (propor e ajustar) ---------------- */
  P_.plan = () => {
    const cur = P_.active(), c = cfg(), today = P.today();
    const salEnd = P.hasFin() && P.fin ? (() => { try { return P.fin.snap().cycle.end; } catch (e) { return null; } })() : null;
    const st = { title: c.title || 'capita', mode: cur?.mode || c.mode || 'mes', date: cur?.mode === 'data' ? cur.end : (c.date || ''), dest: cur?.dest || '', off: (cur?.plan?.off || []).slice(), pages: cur?.plan?.pages ?? null, habits: { ...(cur?.plan?.habits || {}) } };
    const seed = cur?.seed || Math.floor(Math.random() * 1e9);
    const nm = cur ? { ports: cur.ports, island: cur.dest } : V.names(seed);
    if (!st.dest) st.dest = nm.island;
    const endOf = () => (cur && st.mode === cur.mode && st.mode !== 'data' ? cur.end : V.endFor(st.mode, cur?.start || today, { salaryEnd: salEnd, date: st.date }));
    const days = () => Math.max(1, V.dayDiff(cur?.start || today, endOf()) + 1);
    const habits = S.all('habits').sort((a, b) => a.order - b.order);
    const goal = S.settings().reading || {};
    if (st.pages == null) st.pages = P.areasOn().includes('leituras') && goal.daily ? goal.daily * days() : 0;
    habits.forEach(h => { if (st.habits[h.id] == null) st.habits[h.id] = Math.max(3, Math.round(days() * 0.6)); });
    const draft = () => ({ start: cur?.start || today, end: endOf(), startTs: cur?.startTs || now(), plan: { off: st.off, pages: st.pages, habits: st.habits } });
    P.sheet({ title: cur ? 'Ajustar a viagem' : 'Planejar a viagem', kicker: 'modo viagem', wide: true,
      render: () => {
        const d = draft(), all = V.units(data(d), { ...d, plan: { pages: st.pages, habits: st.habits } }, today);
        const by = {}; all.forEach(u => { (by[u.ala] = by[u.ala] || 0); by[u.ala]++; });
        const on = V.units(data(d), d, today).length;
        const alas = Object.keys(by).sort((a, b) => Object.keys(ALA).indexOf(a) - Object.keys(ALA).indexOf(b));
        return `<form class="form voy-plan">
          ${cur ? '' : `<div class="field"><span class="field-label" id="vp-t">Como o navio te chama?</span><div class="chips compact" role="group" aria-labelledby="vp-t">${[['capita', 'Capitã'], ['capitao', 'Capitão']].map(([k, l]) => `<button type="button" class="chip ${st.title === k ? 'on' : ''}" aria-pressed="${st.title === k}" data-vt="${k}">${l}</button>`).join('')}</div></div>`}
          <div class="field"><span class="field-label" id="vp-d">Quanto tempo dura a viagem?</span><div class="chips compact" role="group" aria-labelledby="vp-d">
            <button type="button" class="chip ${st.mode === 'mes' ? 'on' : ''}" aria-pressed="${st.mode === 'mes'}" data-vm="mes">Um mês certinho</button>
            ${salEnd ? `<button type="button" class="chip ${st.mode === 'salario' ? 'on' : ''}" aria-pressed="${st.mode === 'salario'}" data-vm="salario">Até o próximo salário</button>` : ''}
            <button type="button" class="chip ${st.mode === 'data' ? 'on' : ''}" aria-pressed="${st.mode === 'data'}" data-vm="data">Até uma data</button></div>
            ${st.mode === 'data' ? `<input type="date" name="date" min="${P.addDays(today, 1)}" value="${st.date || ''}" aria-label="Data de chegada" style="margin-top:8px">` : ''}
            <span class="hint">Chegada prevista: ${P.fmtDate(endOf())} · ${days()} dias.</span></div>
          <label class="field"><span class="field-label">Destino (a ilha)</span><input name="dest" value="${esc(st.dest)}" maxlength="40"></label>
          <div class="field"><span class="field-label">O que vai a bordo</span>
            <div class="list voy-cargo">${alas.length ? alas.map(a => `<label class="row check-row"><input type="checkbox" data-ala="${a}" ${st.off.includes(a) ? '' : 'checked'}><span class="row-main as-text"><span class="row-title">${ALA[a]}${P_.sub(a) ? ` <small class="faint">· ${P_.sub(a)}</small>` : ''}</span><span class="row-meta">${by[a]} carga${by[a] > 1 ? 's' : ''}${a === 'fin' ? ' (contas e parcelas do período)' : a === 'leitura' ? ' (20 páginas = 1)' : a === 'pessoal' ? ' (3 dias de hábito = 1)' : ''}</span></span></label>`).join('') : '<p class="calm">Ainda não há nada planejado para o período. Cadastre tarefas, provas ou hábitos e elas entram na viagem.</p>'}</div></div>
          ${P.areasOn().includes('leituras') ? `<label class="field"><span class="field-label">Meta de páginas na viagem</span><input name="pages" type="number" min="0" step="10" value="${st.pages}"><span class="hint">0 = Leitura não entra. ${goal.daily ? `Sua meta diária (${goal.daily}) × ${days()} dias = ${goal.daily * days()}.` : ''}</span></label>` : ''}
          ${habits.length ? `<div class="field"><span class="field-label">Dias de hábito na viagem</span>${habits.map(h => `<label class="row-fields hb-row"><span>${esc(h.name)}</span><input type="number" min="0" max="${days()}" data-hab="${h.id}" value="${st.habits[h.id]}" aria-label="Dias de ${esc(h.name)}"></label>`).join('')}<span class="hint">Sugestão: 60% dos dias. 0 = esse hábito não entra.</span></div>` : ''}
          <div class="voy-sum"><b>${on} carga${on === 1 ? '' : 's'} até a ilha</b><span>Coisa nova que aparecer no caminho entra na viagem e afasta um pouco a ilha. O navio nunca volta.</span></div>
          <p class="form-error" hidden></p>
          <div class="form-actions"><button class="btn primary" type="submit">${cur ? 'Salvar ajustes' : 'Zarpar ⛵'}</button></div></form>`;
      },
      mount: api => {
        const f = api.body.querySelector('form');
        const keep = () => { st.dest = f.dest.value; if (f.pages) st.pages = Math.max(0, parseInt(f.pages.value || '0', 10)); P.$$('[data-hab]', api.body).forEach(i => { st.habits[i.dataset.hab] = Math.max(0, parseInt(i.value || '0', 10)); }); if (f.date) st.date = f.date.value; };
        P.$$('[data-vt]', api.body).forEach(b => b.onclick = () => { keep(); st.title = b.dataset.vt; api.refresh(); });
        P.$$('[data-vm]', api.body).forEach(b => b.onclick = () => { keep(); st.mode = b.dataset.vm; api.refresh(); });
        P.$$('[data-ala]', api.body).forEach(c => c.onchange = () => { keep(); const a = c.dataset.ala; st.off = c.checked ? st.off.filter(x => x !== a) : st.off.concat([a]); api.refresh(); });
        f.addEventListener('change', e => { if (e.target.name === 'pages' || e.target.dataset.hab || e.target.name === 'date') { keep(); api.refresh(); } });
        f.onsubmit = e => {
          e.preventDefault(); keep();
          const err = m => { const p = api.body.querySelector('.form-error'); p.textContent = m; p.hidden = false; };
          if (st.mode === 'data' && !(st.date > today)) return err('Escolha uma data de chegada depois de hoje.');
          if (!st.dest.trim()) return err('Dê um nome para a ilha.');
          setCfg({ title: st.title, mode: st.mode, date: st.mode === 'data' ? st.date : null });
          const end = endOf(), plan = { off: st.off, pages: st.pages, habits: st.habits };
          let v;
          if (cur) {
            v = { ...cur, end, mode: st.mode, dest: st.dest.trim(), plan };
            const ch = []; if (end !== cur.end) ch.push(`chegada para ${dBR(end)}`); if (v.dest !== cur.dest) ch.push(`destino: ${v.dest}`);
            v = addLog(v, 'ajuste', `Viagem ajustada${ch.length ? ': ' + ch.join(', ') : ''}.`);
          } else {
            v = { id: 'v' + now().toString(36), n: P_.all().length + 1, seed, start: today, startTs: now(), end, mode: st.mode, dest: st.dest.trim(), ports: nm.ports, plan, status: 'ativa', credit: {}, reopen: {}, reached: [], best: 0, stage: 0, wx: P_.weather().level, log: [], look: cfg().look || null };
            v.pre = V.units(data(v), v, today).filter(u => u.done).map(u => u.key);   // já estava feito antes de zarpar
            v = addLog(v, 'zarpou', P_.say('zarpou', { dest: v.dest, data: dBR(end), seed: v.seed }));
          }
          const r = compute(v); v = { ...r.voy, lastTotal: r.p.total };
          S.put('viagem', v);
          api.close(); P.toast(cur ? 'Viagem ajustada.' : `⛵ Soltem as amarras! Rumo à ${v.dest}, ${P_.capt()}.`);
          if (location.hash !== '#painel') P.go('painel');
        };
      } });
  };

  P_.how = () => P.sheet({ title: 'Como o navio anda', kicker: 'modo viagem',
    render: () => `<div class="voy-how">
      <p>Cada coisa que você <b>faz</b> durante a viagem é uma carga entregue, e o navio anda:</p>
      <ul><li>tarefa, prova, entrega ou etapa feita = 1</li><li>conta ou parcela paga = 1</li><li>3 dias de hábito = 1</li><li>20 páginas lidas = 1</li></ul>
      <p><b>A ilha</b> é tudo o que estava planejado para o período. Se algo novo aparece no caminho, ele entra na viagem e a ilha fica um pouco mais longe, mas <b>o navio nunca volta</b>.</p>
      <p><b>Desfez sem querer?</b> Em até 10 minutos, o navio entende que foi engano. Depois disso, o que você conquistou fica, e a coisa reaberta vira uma carga nova.</p>
      <p><b>Portos</b> em 20%, 40%, 60% e 80%: cada um põe uma peça no barco (mastro, vela, leme e cabine, bandeira). Na ilha, o barco ganha o acabamento final.</p>
      <p><b>Clima:</b> coisas atrasadas, contas vencidas e gastos acima do planejado trazem vento ou tempestade. Isso só muda o céu: o navio não perde nada.</p>
      <p><b>Dias sem abrir o app:</b> o navio fica ancorado esperando você. Sem perder nada.</p></div>
      <div class="form-actions"><button class="btn primary" type="button" data-ok>Entendi</button></div>`,
    mount: api => { api.body.querySelector('[data-ok]').onclick = () => api.close(); } });

  // fim de viagem: encerra (vai para o Estaleiro) e abre o planejamento da próxima
  P_.end = () => {
    const v = P_.active(); if (!v) return;
    const r = compute(v);
    let done = { ...r.voy, status: 'encerrada', endedAt: now(), finalPct: Math.floor(r.p.shipPct), finalStage: r.voy.stage, finalDone: r.p.done, finalTotal: r.p.total };
    done = addLog(done, 'fim', P_.say('fim', { pct: Math.floor(r.p.shipPct), dest: v.dest, seed: v.seed }));
    S.put('viagem', done);
    if (P_.endSheet) P_.endSheet(done.id); else setTimeout(P_.plan, 400);
  };
  P_.extend = n => { const v = P_.active(); if (!v) return; const end = P.addDays(v.end < P.today() ? P.today() : v.end, n); S.put('viagem', addLog({ ...v, end }, 'ajuste', `Viagem esticada até ${dBR(end)}.`)); P.toast(`Mais ${n} dias de viagem.`); };

  // navio ancorado: guarda quando o app foi aberto pela última vez (neste aparelho)
  P_.boot = () => {
    const today = P.today(), last = P.ls.get('prisma2:lastOpen', null);
    if (last && last < today) { const gap = V.dayDiff(last, today) - 1; const v = P_.active(); if (gap >= 2 && v && P_.on()) { P.ls.set('prisma2:anchored', { days: gap, date: today }); S.put('viagem', addLog(v, 'ancorado', P_.say('ancorado', { n: gap, seed: gap }))); } }
    P.ls.set('prisma2:lastOpen', today);
    setTimeout(P_.tick, 1200);
  };


  /* ---------------- detalhes da viagem: uma página do diário de bordo ---------------- */
  P_.details = () => {
    const voy = P_.active(); if (!voy) return;
    P.sheet({ title: 'Diário de bordo', kicker: `viagem ${voy.n} · rumo à ${esc(voy.dest)}`, wide: true, cls: 'paper-sheet', live: true,
      render: () => {
        const v = P_.active() || voy, r = compute(v), p = r.p, wx = P_.weather(), today = P.today();
        const ended = today > v.end, landed = p.shipPct >= 100;
        const daysLeft = Math.max(0, V.dayDiff(today, v.end) + 1);
        const nextName = p.nextPort == null ? null : p.nextPort === 100 ? v.dest : v.ports[V.PORTS.indexOf(p.nextPort)];
        const capt = P_.capt();
        const note = ended ? `A viagem chegou ao fim em ${dBR(v.end)}. O navio parou em ${pctTxt(p.shipPct)}.`
          : landed ? `Chegamos à ${v.dest}! Dá pra seguir até ${dBR(v.end)} ou atracar já.`
          : `Faltam ${p.need} carga${p.need > 1 ? 's' : ''} até ${nextName}. Lá o barco ganha ${PARTS[(v.stage || 0) + 1] || 'o acabamento'}.`;
        const route = V.PORTS.map((pc, i) => { const on = (v.reached || []).includes(pc), nm = pc === 100 ? v.dest : v.ports[i], nx = pc === p.nextPort;
          return `<li class="${on ? 'on' : ''} ${nx ? 'next' : ''}"><span class="pr-mk" aria-hidden="true">${on ? '✓' : nx ? '➜' : '○'}</span><span class="pr-n">${esc(nm)}</span><span class="pr-p">${pc}%${on ? ' · alcançado' : nx ? ' · próximo' : ''}</span></li>`; }).join('');
        return `<div class="logbook">
          <p class="hand lg-date">${P.DOW_LONG[new Date().getDay()]}, ${new Date().getDate()} de ${P.MONTHS[new Date().getMonth()]}</p>
          <p class="hand lg-entry">Querido diário, ${capt.endsWith('ão') ? 'o' : 'a'} ${capt} segue rumo à <b>${esc(v.dest)}</b>. ${esc(note)}</p>
          <div class="lg-map">${P_.mapSVG(v, p, wx)}${P.art.strip(v, p, wx, P_.look(v))}</div>
          <div class="lg-stats">
            <div><b class="hand">${pctTxt(p.shipPct)}</b><span>do caminho</span></div>
            <div><b class="hand">${p.done}/${p.total}</b><span>cargas</span></div>
            <div><b class="hand">${ended ? 'fim' : daysLeft + (daysLeft === 1 ? ' dia' : ' dias')}</b><span>até ${dBR(v.end)}</span></div>
            <div><b class="hand">${['☀️', '🌬️', '⛈️'][wx.level]}</b><span>${esc(wx.label.toLowerCase())}</span></div>
          </div>
          <h3 class="hand lg-h">Rota</h3>
          <ol class="lg-route">${route}</ol>
          ${ended || landed ? `<div class="form-actions" style="justify-content:flex-start">${ended ? '<button class="btn primary small" type="button" data-act="voyEnd">Encerrar e zarpar de novo</button><button class="btn ghost small" type="button" data-act="voyExtend" data-d="3">+3 dias</button><button class="btn ghost small" type="button" data-act="voyExtend" data-d="7">+7 dias</button>' : '<button class="btn primary small" type="button" data-act="voyEnd">Atracar e zarpar de novo</button>'}</div>` : ''}
          <div class="lg-links">
            <button type="button" class="lg-link" data-act="voyDiary"><span aria-hidden="true">📖</span>Diário completo</button>
            <button type="button" class="lg-link" data-act="voyShip"><span aria-hidden="true">🎨</span>Enfeitar o navio</button>
            <button type="button" class="lg-link" data-act="voyPlan"><span aria-hidden="true">🧭</span>Ajustar a viagem</button>
            <button type="button" class="lg-link" data-act="voyHow"><span aria-hidden="true">❓</span>Como o navio anda</button>
            <a class="lg-link" href="#estaleiro"><span aria-hidden="true">⚓</span>Estaleiro</a>
          </div>
        </div>`;
      },
      mount: api => { P.$$('a.lg-link', api.body).forEach(a => a.addEventListener('click', () => api.close())); }
    });
  };

  /* ---------------- enfeitar o navio (cores grátis, enfeites especiais Premium) ---------------- */
  P_.shipSheet = (voyId) => {
    const target = voyId ? S.get('viagem', voyId) : P_.active();
    const A = P.art;
    const ships = P_.all().filter(v => v.status === 'encerrada').length;
    const st = { hull: '', sail: '', flag: '', extras: [], ...(P_.look(target) || {}) };
    st.extras = (st.extras || []).slice();
    const sw = (k, list) => `<div class="field"><span class="field-label" id="sh-${k}">${{ hull: 'Casco', sail: 'Velas', flag: 'Bandeira' }[k]}</span><div class="ship-sw" role="group" aria-labelledby="sh-${k}">${list.map(([c, l]) => `<button type="button" class="sw-b ${st[k] === c ? 'on' : ''}" aria-pressed="${st[k] === c}" data-k="${k}" data-c="${c}"><i style="background:${c || `var(--sc-${k === 'hull' ? 'hull' : k === 'sail' ? 'sail' : 'flag'})`}"></i>${l}</button>`).join('')}</div></div>`;
    P.sheet({ title: 'Enfeitar o navio', kicker: target ? `viagem ${target.n} · ${esc(target.dest)}` : 'próximas viagens', wide: true,
      render: () => `<div class="ship-edit">
        <div class="ship-prev"><svg viewBox="-70 -84 140 112" aria-hidden="true"><ellipse cx="0" cy="22" rx="60" ry="5" style="fill:var(--sc-w2)" opacity=".35"/>${A.ship(5, st)}</svg><small class="calm">Mostrando o navio completo. Na viagem, ele vai sendo montado a cada porto.</small></div>
        <div>${sw('hull', A.HULLS)}${sw('sail', A.SAILS)}${sw('flag', A.FLAGS)}
          <div class="field"><span class="field-label">Enfeites especiais <span class="prem-tag">⭐ Premium</span></span>
            <p class="calm small" style="margin:0 0 6px">Cada viagem encerrada libera um enfeite. Você tem ${ships} navio${ships === 1 ? '' : 's'} no Estaleiro.</p>
            <div class="ship-ex">${A.EXTRAS.map(e => { const lock = ships < e.need, on = st.extras.includes(e.k); return `<button type="button" class="chip ${on ? 'on' : ''}" ${lock ? 'disabled' : ''} aria-pressed="${on}" data-ex="${e.k}">${lock ? '🔒 ' : ''}${e.l}${lock ? ` <small>(${e.need} navio${e.need > 1 ? 's' : ''})</small>` : ''}</button>`; }).join('')}</div></div>
          <div class="form-actions"><button class="btn primary" type="button" data-save>Salvar</button></div></div></div>`,
      mount: api => {
        const re = () => { api.rerender ? api.rerender() : null; };
        api.body.addEventListener('click', ev => {
          const b = ev.target.closest('button'); if (!b) return;
          if (b.dataset.k) { st[b.dataset.k] = b.dataset.c; }
          else if (b.dataset.ex) { if (!P.premium?.gate('navio')) return; const k = b.dataset.ex; st.extras = st.extras.includes(k) ? st.extras.filter(x => x !== k) : st.extras.concat([k]); }
          else if ('save' in b.dataset) {
            const look = { hull: st.hull, sail: st.sail, flag: st.flag, extras: st.extras };
            setCfg({ look });
            if (target) S.put('viagem', { ...target, look });
            P.toast('Navio enfeitado. ⛵'); api.close(); P.render(); return;
          } else return;
          // atualiza a prévia e os botões sem fechar
          api.body.querySelector('.ship-prev svg').innerHTML = `<ellipse cx="0" cy="22" rx="60" ry="5" style="fill:var(--sc-w2)" opacity=".35"/>${A.ship(5, st)}`;
          P.$$('[data-k]', api.body).forEach(x => { const on = st[x.dataset.k] === x.dataset.c; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
          P.$$('[data-ex]', api.body).forEach(x => { const on = st.extras.includes(x.dataset.ex); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
        });
      } });
  };

  Object.assign(P.actions, {
    voyShip: el => P_.shipSheet(el?.dataset?.voy),
    voyPlan: () => P_.plan(),
    voyHow: () => P_.how(),
    voyToggle: () => P_.details(),
    voyDetails: () => P_.details(),
    voyEnd: async () => { const v = P_.active(); if (!v) return; if (await P.ask(`Encerrar a viagem rumo à ${v.dest}? O navio vai para o Estaleiro do jeito que está e começamos outra.`, 'Encerrar viagem', false)) P_.end(); },
    voyExtend: el => P_.extend(+el.dataset.d),
    voyAnchorOk: () => { P.ls.del('prisma2:anchored'); P.render(); },
    voyOn: el => { setCfg({ on: el.dataset.v === '1' }); P.render(); P.renderNav?.(location.hash.slice(1) || 'painel'); },
    voyTitle: el => { setCfg({ title: el.dataset.v }); P.render(); }
  });
})();
