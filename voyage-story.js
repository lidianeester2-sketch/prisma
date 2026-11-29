/* ============================================================
   MODO VIAGEM — entrega 2: a personalidade da viagem
   • mensagens com humor (debochado e carinhoso: zoa as tarefas,
     nunca a pessoa);
   • tela de chegada em cada porto, com a peça nova encaixando;
   • tela de fim de viagem com o jeito que o navio terminou;
   • Estaleiro: um navio por viagem;
   • diário de bordo de cada navio (mapa + linha do tempo).
============================================================ */
(function () {
  const S = P.store, V = P.voyageCore, Y = P.voy, esc = P.esc;
  const dBR = iso => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
  const pick = (arr, seed) => arr[Math.abs(Math.floor(seed || 0)) % arr.length];
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => (v[k] ?? ''));

  /* ---------------- falas do navio ---------------- */
  const SAY = {
    zarpou: ['Soltem as amarras! Rumo à {dest}, chegada prevista em {data}.', 'Zarpamos rumo à {dest}. O mar não sabe o que vem por aí. Chegada: {data}.', 'Âncora levantada, café na mão. Destino: {dest}, até {data}.'],
    porto: ['Terra à vista! {porto} nos recebeu com café passado e zero julgamento. O barco ganhou {peca}.',
      'Atracamos em {porto} ({pct}%). A tripulação desceu, tirou foto e voltou correndo: ainda tem mar pela frente. Ganhamos {peca}.',
      '{pct}% da viagem! Quem disse que não ia dar está fingindo que nunca disse. Chegamos em {porto} e o barco ganhou {peca}.',
      'Chegamos em {porto}. O mar tentou, o boleto tentou, a preguiça tentou. Ninguém conseguiu. Peça nova: {peca}.',
      'Parada em {porto}. As pendências ficaram enjoadas e desceram aqui. O barco agradece: ganhou {peca}.'],
    ilha: ['TERRA FIRME! {dest}! O navio está inteiro, a tripulação está orgulhosa e o caos ficou para trás, boiando no mar.',
      'CHEGAMOS À {dest}! Pode tirar o sapato, pisar na areia e fingir que foi fácil. Não foi. Por isso vale tanto.',
      '{dest} à vista e conquistada! Viagem completa. Se tivesse trilha sonora, agora seria a parte dos violinos.'],
    carga: ['Carga nova a bordo: +{n}. A ilha deu uns passinhos para trás, mas o navio continua firme onde estava.',
      '+{n} na carga. O porão reclamou, mas aguenta. A ilha ficou um tiquinho mais longe.',
      'Embarcaram mais {n} itens. Navio de responsa é assim: cabe mais um sempre.'],
    ventania: ['Ventania: {causas}. Nada que derrube o navio, só despenteia.', 'Vento forte no convés: {causas}. Segura o chapéu e ajusta a rota.'],
    tempestade: ['Tempestade armando: {causas}. Ninguém afunda por isso, mas vale fechar as escotilhas.', 'Céu fechou: {causas}. Respira, resolve um de cada vez e o mar acalma.'],
    calmaria: ['O mar acalmou. Pode tirar o casaco.', 'Céu limpo de novo. A tempestade foi embora sem nem se despedir.', 'Calmaria. O navio até cochilou um pouco.'],
    ancorado: ['O navio ficou ancorado {n} dias. Descansar também é rota. Seguimos viagem.', 'Ancoramos {n} dias para olhar o horizonte. Pronto, voltamos.'],
    fim: ['Viagem encerrada em {pct}%. O navio foi descansar no Estaleiro.'],
    fimIlha: ['Atracamos na {dest}. Viagem completa, navio inteiro, capitania orgulhosa.']
  };
  Y.say = (k, v = {}) => fill(pick(k === 'fim' && v.pct >= 100 ? SAY.fimIlha : SAY[k] || [''], v.seed), v);

  /* ---------------- como o navio terminou ---------------- */
  const ENDS = [
    { max: 20, k: 'cais', t: 'Ficou no cais', m: 'Nem soltou as amarras. Às vezes o mar é que não estava pra peixe.' },
    { max: 40, k: 'areia', t: 'Encalhado no banco de areia', m: 'Saiu, viu o mar e resolveu tomar sol. Respeitamos.' },
    { max: 60, k: 'porto', t: 'Preso no porto', m: 'Parou pra abastecer e se apegou ao lugar. Acontece com os melhores navios.' },
    { max: 80, k: 'neblina', t: 'Perdido na neblina', m: 'Já tinha passado da metade quando a neblina chegou. Dava pra ver a ilha de longe.' },
    { max: 100, k: 'trave', t: 'Bateu na trave', m: 'Atracou na ilha vizinha. Dava pra ver o destino de lá. Na próxima, é dele.' },
    { max: 101, k: 'chegou', t: 'Chegou!', m: 'Navio inteiro, bandeira no alto e o nome do destino pintado no casco.' }
  ];
  const TAG = { cais: 'no cais', areia: 'encalhado', porto: 'no porto', neblina: 'na neblina', trave: 'na trave', chegou: 'chegou!' };
  Y.ending = pct => ENDS.find(e => pct < e.max) || ENDS[ENDS.length - 1];

  /* ---------------- cenas desenhadas ---------------- */
  const SKY = { pordosol: ['var(--sc-sky1)', 'var(--sc-sky2)'], dia: ['var(--sc-day1)', 'var(--sc-day2)'], cinza: ['var(--sc-fog1)', 'var(--sc-fog2)'] };
  Y.scene = (kind, stage, { pop = 0, w = 320, h = 190, look = null } = {}) => {
    const A = P.art;
    const sky = kind === 'neblina' ? SKY.cinza : kind === 'cais' || kind === 'porto' ? SKY.dia : SKY.pordosol;
    const id = 'sc' + Math.random().toString(36).slice(2, 7);
    const shipAt = { cais: [158, 140, 0], areia: [150, 134, -9], porto: [178, 142, 0], neblina: [150, 140, 0], trave: [118, 142, 0], chegou: [118, 142, 0], mar: [140, 142, 0], ilha: [118, 142, 0] }[kind] || [150, 142, 0];
    const extra = {
      cais: '<g style="fill:var(--sc-trunk)"><rect x="14" y="132" width="116" height="8" rx="2"/><rect x="28" y="132" width="6" height="40" rx="2"/><rect x="70" y="132" width="6" height="40" rx="2"/><rect x="112" y="132" width="6" height="40" rx="2"/></g><path d="M124 134 q14 -6 30 4" fill="none" style="stroke:var(--sc-trunk)" stroke-width="2"/>',
      areia: '<path d="M30 168 C 80 140, 230 138, 296 168 Z" style="fill:var(--sc-sand2)"/><path d="M80 158 C 120 146, 200 146, 240 158 Z" style="fill:var(--sc-sand3)"/>',
      porto: '<g><rect x="18" y="98" width="36" height="38" rx="2" style="fill:var(--sc-cabin)"/><path d="M13 100 l23 -17 l23 17z" style="fill:var(--sc-flag)"/><rect x="31" y="116" width="10" height="20" rx="2" style="fill:var(--sc-trunk)"/><rect x="62" y="106" width="30" height="30" rx="2" style="fill:var(--sc-sail)"/><path d="M58 108 l19 -14 l19 14z" style="fill:var(--sc-w3)"/><rect x="70" y="114" width="8" height="7" rx="1" style="fill:var(--sc-window)"/><rect x="0" y="134" width="116" height="8" rx="2" style="fill:var(--sc-trunk)"/></g>',
      trave: A.island(272, 138, .82),
      chegou: A.island(240, 136, 1.15) + '<g style="fill:var(--sc-gold)"><path d="M60 46 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3z"/><path d="M290 28 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2z"/><path d="M196 30 l2 -4 l2 4 l4 2 l-4 2 l-2 4 l-2 -4 l-4 -2z"/></g>',
      ilha: A.island(240, 136, 1.15),
      mar: '<g opacity=".85"><path d="M252 136 L256 100 L266 100 L270 136 Z" style="fill:var(--sc-sail)"/><rect x="253" y="110" width="16" height="5" style="fill:var(--sc-flag)"/><rect x="254" y="122" width="15" height="5" style="fill:var(--sc-flag)"/><path d="M251 100 h20 l-10 -10 z" style="fill:var(--sc-w3)"/><circle cx="261" cy="96" r="5" style="fill:var(--sc-gold)" opacity=".35"/></g>'
    }[kind] || '';
    const fog = kind === 'neblina' ? '<g fill="#ffffff" opacity=".72"><ellipse cx="70" cy="122" rx="90" ry="20"/><ellipse cx="250" cy="112" rx="110" ry="22"/><ellipse cx="170" cy="156" rx="150" ry="18"/></g>' : '';
    const [sx, sy, rot] = shipAt;
    const sea = A.sea(w, h, 132, { amp: 5, span: .55 });
    return `<svg class="voy-sc sc-${kind}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:${sky[0]}"/><stop offset="1" style="stop-color:${sky[1]}"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#${id})"/>
      ${kind === 'neblina' ? '' : A.rays(kind === 'chegou' || kind === 'ilha' ? 196 : 232, 112, 190)}
      ${kind === 'neblina' ? '' : A.sun(kind === 'chegou' || kind === 'ilha' ? 196 : 232, 112, 42)}
      ${['mar', 'chegou', 'ilha', 'trave', 'areia'].includes(kind) ? A.far(30, 132, 70, .35) + A.far(118, 132, 40, .25) : ''}
      ${kind === 'neblina' ? '' : A.cloud(70, 44, .9, .8) + A.cloud(262, 30, .7, .7)}
      ${['cais', 'porto', 'neblina'].includes(kind) ? '' : A.birds(110, 56, .8)}
      ${['trave', 'chegou', 'ilha', 'mar'].includes(kind) ? extra : ''}
      ${sea}
      ${kind === 'neblina' ? '' : A.glint(kind === 'chegou' || kind === 'ilha' ? 196 : 232, 138, 60)}${A.sparkles(w, 150, 182, 9, kind.length)}
      ${['trave', 'chegou', 'ilha', 'mar'].includes(kind) ? '' : extra}
      <g transform="translate(${sx} ${sy}) rotate(${rot}) scale(1.05)">${Y.shipSVG(stage, { pop, look })}</g>
      <path d="${A.wave(0, w, 170, 4, 120, 2.4, h)}" style="fill:var(--sc-w3)"/>
      ${fog}
    </svg>`;
  };

  /* ---------------- fila de chegadas (uma tela por porto) ---------------- */
  const QK = 'prisma2:arrivals';
  Y.queue = a => { const q = P.ls.get(QK, []); if (!q.some(x => x.voyId === a.voyId && x.pct === a.pct)) P.ls.set(QK, q.concat([a])); };
  Y.flush = () => {
    if (!Y.on() || P.openSheets.length || document.body.classList.contains('onboarding')) return;
    const q = P.ls.get(QK, []); if (!q.length) return;
    const a = q[0]; P.ls.set(QK, q.slice(1));
    const v = S.get('viagem', a.voyId); if (!v) return Y.flush();
    Y.arrival(v, a);
  };

  const confetti = n => { try { P.fin?.confetti?.(n); } catch (e) {} };
  Y.arrival = (v, a) => {
    const isle = a.k === 'ilha', stage = isle ? 5 : a.i + 1;
    const log = (v.log || []).filter(l => l.k === a.k && l.pct === a.pct).pop();
    const msg = log?.text || Y.say(a.k, { porto: v.ports[a.i], pct: a.pct, peca: Y.PARTS[stage], dest: v.dest, seed: v.seed + a.i });
    const total = v.lastTotal || 0, done = Math.round((v.best || 0) / 100 * total);
    const nextPct = V.PORTS.find(p => p > a.pct), nextName = nextPct === 100 ? v.dest : nextPct ? v.ports[V.PORTS.indexOf(nextPct)] : null;
    P.sheet({ title: isle ? `${v.dest}!` : 'Terra à vista!', kicker: isle ? 'viagem completa' : `${a.pct}% da viagem · ${esc(v.ports[a.i])}`,
      render: () => `<div class="arrive-sh ${isle ? 'isle' : ''}">
        <div class="arrive-scene">${Y.scene(isle ? 'chegou' : 'mar', stage, { pop: stage, look: Y.look(v) })}</div>
        <p class="arrive-msg">${esc(msg)}</p>
        <div class="arrive-part"><span aria-hidden="true">✦</span> O barco ganhou <b>${Y.PARTS[stage]}</b></div>
        <div class="arrive-stats"><div><b>${done}</b><span>cargas entregues</span></div><div><b>${(v.reached || []).filter(p => p < 100).length} de 4</b><span>portos</span></div><div><b>${nextName ? esc(nextName) : '🏝️'}</b><span>${nextName ? 'próxima parada' : 'destino alcançado'}</span></div></div>
        <div class="form-actions"><button class="btn primary arrive-btn" type="button" data-go>${isle ? 'Comemorar! 🎉' : 'Seguir viagem ⛵'}</button></div></div>`,
      mount: api => { api.body.querySelector('[data-go]').onclick = () => { if (isle) confetti(2); api.close(); setTimeout(Y.flush, 500); }; },
      onClose: () => setTimeout(Y.flush, 500) });
    setTimeout(() => confetti(isle ? 2.2 : 0.8), 350);
  };

  // fim de viagem: como o navio terminou + zarpar de novo
  Y.endSheet = id => {
    const v = S.get('viagem', id); if (!v) return;
    const e = Y.ending(v.finalPct || 0);
    P.sheet({ title: e.t, kicker: `viagem ${v.n} · rumo à ${esc(v.dest)}`,
      render: () => `<div class="arrive-sh end-${e.k}">
        <div class="arrive-scene">${Y.scene(e.k, v.finalStage || 0, { look: Y.look(v) })}</div>
        <p class="arrive-msg">${esc(e.m)}</p>
        <div class="arrive-stats"><div><b>${v.finalPct || 0}%</b><span>da viagem</span></div><div><b>${v.finalDone || 0}</b><span>cargas entregues</span></div><div><b>${(v.reached || []).filter(p => p < 100).length} de 4</b><span>portos</span></div></div>
        <p class="calm small" style="text-align:center">O navio foi para o Estaleiro, com o diário de bordo desta viagem.</p>
        <div class="form-actions split"><button class="btn ghost" type="button" data-yard>Ver o Estaleiro</button><span class="grow"></span><button class="btn primary" type="button" data-again>Zarpar de novo ⛵</button></div></div>`,
      mount: api => {
        api.body.querySelector('[data-again]').onclick = () => { api.close(); setTimeout(Y.plan, 300); };
        api.body.querySelector('[data-yard]').onclick = () => { api.close(); P.go('estaleiro'); };
      } });
    if (e.k === 'chegou') setTimeout(() => confetti(2), 350);
  };

  /* ---------------- diário de bordo de um navio ---------------- */
  const ICO = { zarpou: '⛵', porto: '⚓', ilha: '🏝️', carga: '📦', tempestade: '⛈️', calmaria: '☀️', ancorado: '💤', ajuste: '🧭', fim: '🏁', conquista: '💸' };
  const LBL = { zarpou: 'Saída', porto: 'Porto', ilha: 'Ilha', carga: 'Carga nova', tempestade: 'Mar agitado', calmaria: 'Calmaria', ancorado: 'Ancorado', ajuste: 'Ajuste de rota', fim: 'Atracação', conquista: 'Conquista no Cofre' };
  const fmtAt = ts => { const d = new Date(ts); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };
  Y.diary = id => {
    const v = S.get('viagem', id); if (!v) return;
    const active = v.status === 'ativa';
    const finOpen = P.hasFin() && P.fin && !P.fin.locked();
    // conquistas das Dívidas que aconteceram durante a viagem entram no diário
    const endTs = v.endedAt || Date.now();
    const conq = S.all('fin_conq').filter(q => !q.silent && q.at && Date.parse(q.at) >= (v.startTs || 0) && Date.parse(q.at) <= endTs)
      .map(q => ({ at: Date.parse(q.at), k: 'conquista', text: finOpen ? q.text : 'Uma conquista no Cofre do contramestre. Destranque o Financeiro para ler.' }));
    const log = (v.log || []).concat(conq).sort((a, b) => a.at - b.at);
    const pct = active ? Math.floor(v.best || 0) : (v.finalPct || 0);
    const e = Y.ending(pct);
    const storms = log.filter(l => l.k === 'tempestade').length;
    P.sheet({ title: `Viagem ${v.n} · ${v.dest}`, kicker: active ? 'diário de bordo · em viagem' : `diário de bordo · ${e.t.toLowerCase()}`, wide: true, cls: 'paper-sheet',
      render: () => `<div class="diary">
        <div class="voy-map-wrap">${Y.mapSVG(v, { shipPct: active ? (v.best || 0) : pct }, { level: active ? (v.wx || 0) : 0, label: '' })}</div>
        <div class="arrive-stats"><div><b>${pct}%</b><span>${active ? 'até agora' : 'da viagem'}</span></div><div><b>${(v.reached || []).filter(p => p < 100).length} de 4</b><span>portos</span></div><div><b>${storms}</b><span>tempestade${storms === 1 ? '' : 's'}</span></div><div><b>${dBR(v.start)}–${dBR(v.end)}</b><span>período</span></div></div>
        <div class="block-head sub"><h3>Linha do tempo</h3></div>
        <ol class="dv-timeline diary-tl">${log.map(l => `<li class="k-${l.k}"><span class="tl-ico" aria-hidden="true">${ICO[l.k] || '•'}</span><div><small class="faint">${fmtAt(l.at)} · ${LBL[l.k] || ''}</small><p class="hand">${esc(l.text || '')}</p></div></li>`).join('') || '<li><div><p>Nada registrado ainda.</p></div></li>'}</ol>
      </div>` });
  };

  /* ---------------- ESTALEIRO (a coleção de navios) ---------------- */
  P.views.estaleiro = () => {
    const all = Y.all().slice().reverse();
    const done = all.filter(v => v.status === 'encerrada');
    const islands = done.filter(v => (v.finalPct || 0) >= 100).length;
    const cargas = all.reduce((t, v) => t + (v.status === 'encerrada' ? (v.finalDone || 0) : Math.round((v.best || 0) / 100 * (v.lastTotal || 0))), 0);
    const card = v => {
      const active = v.status === 'ativa', pct = active ? Math.floor(v.best || 0) : (v.finalPct || 0), e = Y.ending(pct);
      return `<button type="button" class="ship-card ${active ? 'active' : ''}" data-voy="${v.id}">
        <span class="ship-sc">${P.art.bottle(Y.scene(active ? 'mar' : e.k, active ? (v.stage || 0) : (v.finalStage || 0), { look: Y.look(v) }), active ? 'em viagem' : TAG[e.k] || '')}</span>
        <span class="ship-info"><span class="ship-n">Viagem ${v.n}${active ? ' · <b>em viagem</b>' : ''}</span><b class="ship-dest">${esc(v.dest)}</b>
        <span class="ship-state">${active ? `${pct}% até agora` : `${e.t} · ${pct}%`}</span><span class="ship-dates">${dBR(v.start)} a ${dBR(v.end)}</span>
        <span class="voy-bar"><i style="width:${pct}%"></i></span></span></button>`;
    };
    return `<header class="page-head world-head w-yard"><span class="head-date"><span aria-hidden="true">⚓</span> sua frota</span><h1>Estaleiro</h1><p class="lede big">${all.length ? `${all.length} viage${all.length === 1 ? 'm' : 'ns'} · ${islands} ilha${islands === 1 ? '' : 's'} alcançada${islands === 1 ? '' : 's'} · ${cargas} cargas entregues` : 'Cada viagem deixa um navio aqui.'}</p></header>
      ${Y.active() ? `<div class="yard-actions"><button class="btn primary small" type="button" data-act="voyShip">🎨 Enfeitar o navio</button></div>` : ''}
      ${all.length ? `<div class="ship-grid">${all.map(card).join('')}</div>`
        : `<div class="empty"><strong>O estaleiro está vazio.</strong><span>Zarpe sua primeira viagem: quando ela terminar, o navio fica guardado aqui, com o diário de bordo.</span><button class="btn primary small" type="button" data-act="voyPlan">Planejar a viagem ⛵</button></div>`}`;
  };
  P.mounts = P.mounts || {};
  P.mounts.estaleiro = root => { P.$$('[data-voy]', root).forEach(b => b.onclick = () => Y.diary(b.dataset.voy)); };

  Object.assign(P.actions, { voyDiary: () => { const v = Y.active(); if (v) Y.diary(v.id); } });
})();
