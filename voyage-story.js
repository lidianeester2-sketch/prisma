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
  Y.ending = pct => ENDS.find(e => pct < e.max) || ENDS[ENDS.length - 1];

  /* ---------------- cenas desenhadas ---------------- */
  const SKY = { pordosol: ['var(--sc-sky1)', 'var(--sc-sky2)'], dia: ['var(--sc-day1)', 'var(--sc-day2)'], cinza: ['var(--sc-fog1)', 'var(--sc-fog2)'] };
  Y.scene = (kind, stage, { pop = 0, w = 320, h = 190 } = {}) => {
    const sky = kind === 'neblina' ? SKY.cinza : kind === 'cais' || kind === 'porto' ? SKY.dia : SKY.pordosol;
    const id = 'sc' + Math.random().toString(36).slice(2, 7);
    const shipAt = { cais: [150, 132, 0], areia: [150, 128, -10], porto: [170, 136, 0], neblina: [150, 134, 0], trave: [120, 136, 0], chegou: [128, 136, 0], mar: [150, 136, 0], ilha: [118, 136, 0] }[kind] || [150, 136, 0];
    const island = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="8" rx="56" ry="18" style="fill:var(--sc-sand)"/><ellipse cx="0" cy="3" rx="38" ry="13" style="fill:var(--sc-green)"/><path d="M6 0 C 6 -18, 10 -30, 14 -36" stroke="#7a5230" stroke-width="4" fill="none"/><path d="M14 -36 c-14 -2 -22 6 -24 10 M14 -36 c12 -6 22 0 24 6 M14 -36 c-4 -10 -14 -12 -20 -10 M14 -36 c8 -10 18 -8 22 -4" style="stroke:var(--sc-green2)" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
    const extra = {
      cais: '<g fill="#8a5a36"><rect x="20" y="128" width="110" height="9" rx="2"/><rect x="34" y="128" width="6" height="40"/><rect x="74" y="128" width="6" height="40"/><rect x="114" y="128" width="6" height="40"/></g><path d="M120 128 q14 -4 30 4" stroke="#5a3a20" stroke-width="2" fill="none"/>',
      areia: '<ellipse cx="160" cy="150" rx="110" ry="16" style="fill:var(--sc-sand2)"/><ellipse cx="160" cy="146" rx="70" ry="9" style="fill:var(--sc-sand3)"/>',
      porto: '<g><rect x="20" y="96" width="34" height="36" fill="#f3e3c8"/><path d="M16 98 l21 -16 l21 16z" fill="#c9512b"/><rect x="60" y="104" width="28" height="28" fill="#fbeee3"/><path d="M56 106 l18 -13 l18 13z" fill="#16535d"/><rect x="0" y="130" width="110" height="8" fill="#8a5a36"/></g>',
      trave: island(270, 128, .8),
      chegou: island(236, 126, 1.1) + '<g fill="#f6b25a"><path d="M60 40 l3 -7 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3z"/><path d="M290 30 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2z"/></g>',
      ilha: island(236, 126, 1.1),
      mar: '<g opacity=".8"><rect x="250" y="102" width="10" height="34" fill="#fbeee3"/><path d="M246 104 l9 -14 l9 14z" fill="#ee6a45"/><circle cx="255" cy="96" r="3" fill="#ffe27a"/></g>'
    }[kind] || '';
    const fog = kind === 'neblina' ? '<g fill="#ffffff" opacity=".72"><ellipse cx="70" cy="118" rx="90" ry="20"/><ellipse cx="250" cy="110" rx="110" ry="22"/><ellipse cx="170" cy="150" rx="150" ry="18"/></g>' : '';
    const [sx, sy, rot] = shipAt;
    return `<svg class="voy-sc sc-${kind}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:${sky[0]}"/><stop offset="1" style="stop-color:${sky[1]}"/></linearGradient></defs>
      <rect width="${w}" height="${h}" fill="url(#${id})"/>
      ${kind === 'neblina' ? '' : '<circle cx="230" cy="92" r="40" style="fill:var(--sc-sun)" opacity=".92"/>'}
      ${['cais', 'porto'].includes(kind) ? '' : '<path d="M60 40 q8 -7 16 0 q8 -7 16 0" style="stroke:var(--sc-ink)" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".7"/>'}
      <path d="M0 132 C 60 118, 120 140, 190 128 S 280 116, 320 124 L 320 190 L 0 190 Z" style="fill:var(--sc-w1)"/>
      ${extra}
      <g transform="translate(${sx} ${sy}) rotate(${rot}) scale(1.05)">${Y.shipSVG(stage, { pop })}</g>
      <path d="M0 152 C 70 140, 140 160, 210 148 S 290 140, 320 146 L 320 190 L 0 190 Z" style="fill:var(--sc-w2)"/>
      <path d="M0 172 C 80 162, 160 180, 240 170 S 300 166, 320 168 L 320 190 L 0 190 Z" style="fill:var(--sc-w3)"/>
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
        <div class="arrive-scene">${Y.scene(isle ? 'chegou' : 'mar', stage, { pop: stage })}</div>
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
        <div class="arrive-scene">${Y.scene(e.k, v.finalStage || 0)}</div>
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
    P.sheet({ title: `Viagem ${v.n} · ${v.dest}`, kicker: active ? 'diário de bordo · em viagem' : `diário de bordo · ${e.t.toLowerCase()}`, wide: true,
      render: () => `<div class="diary">
        <div class="voy-map-wrap">${Y.mapSVG(v, { shipPct: active ? (v.best || 0) : pct }, { level: active ? (v.wx || 0) : 0, label: '' })}</div>
        <div class="arrive-stats"><div><b>${pct}%</b><span>${active ? 'até agora' : 'da viagem'}</span></div><div><b>${(v.reached || []).filter(p => p < 100).length} de 4</b><span>portos</span></div><div><b>${storms}</b><span>tempestade${storms === 1 ? '' : 's'}</span></div><div><b>${dBR(v.start)}–${dBR(v.end)}</b><span>período</span></div></div>
        <div class="block-head sub"><h3>Linha do tempo</h3></div>
        <ol class="dv-timeline diary-tl">${log.map(l => `<li class="k-${l.k}"><span class="tl-ico" aria-hidden="true">${ICO[l.k] || '•'}</span><div><small class="faint">${fmtAt(l.at)} · ${LBL[l.k] || ''}</small><p>${esc(l.text || '')}</p></div></li>`).join('') || '<li><div><p>Nada registrado ainda.</p></div></li>'}</ol>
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
        <span class="ship-sc">${Y.scene(active ? 'mar' : e.k, active ? (v.stage || 0) : (v.finalStage || 0))}</span>
        <span class="ship-info"><span class="ship-n">Viagem ${v.n}${active ? ' · <b>em viagem</b>' : ''}</span><b class="ship-dest">${esc(v.dest)}</b>
        <span class="ship-state">${active ? `${pct}% até agora` : `${e.t} · ${pct}%`}</span><span class="ship-dates">${dBR(v.start)} a ${dBR(v.end)}</span>
        <span class="voy-bar"><i style="width:${pct}%"></i></span></span></button>`;
    };
    return `<header class="page-head world-head w-yard"><span class="head-date"><span aria-hidden="true">⚓</span> sua frota</span><h1>Estaleiro</h1><p class="lede big">${all.length ? `${all.length} viage${all.length === 1 ? 'm' : 'ns'} · ${islands} ilha${islands === 1 ? '' : 's'} alcançada${islands === 1 ? '' : 's'} · ${cargas} cargas entregues` : 'Cada viagem deixa um navio aqui.'}</p></header>
      ${all.length ? `<div class="ship-grid">${all.map(card).join('')}</div>`
        : `<div class="empty"><strong>O estaleiro está vazio.</strong><span>Zarpe sua primeira viagem: quando ela terminar, o navio fica guardado aqui, com o diário de bordo.</span><button class="btn primary small" type="button" data-act="voyPlan">Planejar a viagem ⛵</button></div>`}`;
  };
  P.mounts = P.mounts || {};
  P.mounts.estaleiro = root => { P.$$('[data-voy]', root).forEach(b => b.onclick = () => Y.diary(b.dataset.voy)); };

  Object.assign(P.actions, { voyDiary: () => { const v = Y.active(); if (v) Y.diary(v.id); } });
})();
