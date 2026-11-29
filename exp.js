/* ============================================================
   ZARPA — Expedições (entrega 1)
   • tela Expedições: em andamento, concluídas, estado vazio;
   • questionário em 6 etapas, uma pergunta por tela, com voltar
     e editar; as perguntas mudam com o território;
   • as respostas ficam salvas na expedição (status "rota a traçar")
     para a rota ser traçada depois. Nada de dado inventado.
============================================================ */
(function () {
  const S = P.store, E = P.expCore, esc = P.esc;
  const X = P.exp = {};
  const DRAFT = 'prisma2:expDraft';

  X.all = () => S.all('exp').filter(e => !e.deleted).sort((a, b) => (b.criadaEm || 0) - (a.criadaEm || 0));
  X.ativas = () => X.all().filter(E.ativa);
  X.concluidas = () => X.all().filter(e => e.status === 'concluida').sort((a, b) => (b.concluidaEm || 0) - (a.concluidaEm || 0));
  X.paradas = id => S.all('exp_parada').filter(p => p.expId === id && !p.deleted);
  const partidaTxt = k => (E.PARTIDAS.find(p => p.key === k)?.label || '').replace(/\.$/, '');

  /* ---------------- desenho discreto: rosa dos ventos ---------------- */
  const rose = (cls = 'exp-rose') => `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" stroke-width="1" opacity=".35"/>
    <circle cx="60" cy="60" r="40" fill="none" stroke="currentColor" stroke-width=".8" stroke-dasharray="1.5 4" opacity=".45"/>
    <path d="M60 8 L66 54 L60 60 L54 54 Z" fill="currentColor" opacity=".9"/><path d="M60 112 L54 66 L60 60 L66 66 Z" fill="currentColor" opacity=".35"/>
    <path d="M8 60 L54 54 L60 60 L54 66 Z" fill="currentColor" opacity=".35"/><path d="M112 60 L66 66 L60 60 L66 54 Z" fill="currentColor" opacity=".35"/>
    <path d="M24 24 L57 57 M96 24 L63 57 M24 96 L57 63 M96 96 L63 63" stroke="currentColor" stroke-width="1" opacity=".35"/>
    <circle cx="60" cy="60" r="3.2" fill="currentColor"/><text x="60" y="6" text-anchor="middle" font-size="9" font-weight="700" fill="currentColor" opacity=".8">N</text></svg>`;

  /* ---------------- a tela Expedições ---------------- */
  const card = e => {
    const pr = E.progress(X.paradas(e.id));
    const st = e.status === 'rota' ? 'rota' : e.status;
    const meta = e.status === 'rota' ? 'Rota a traçar' : e.status === 'concluida' ? `Concluída${e.concluidaEm ? ' em ' + P.fmtDate(P.iso(e.concluidaEm)) : ''}` : `${E.STATUS[e.status] || ''} · ${pr.feitas} de ${pr.total} paradas`;
    return `<button type="button" class="exp-card st-${st}" data-act="expOpen" data-id="${e.id}">
      <span class="exp-card-t"><span class="exp-terr">${esc(e.territorio)}</span><b class="exp-dest">${esc(e.destino)}</b></span>
      <span class="exp-card-m"><span class="exp-meta">${esc(meta)}</span>${e.status === 'rota' ? '' : `<span class="exp-prog" role="img" aria-label="${pr.pct}% da rota"><i style="width:${pr.pct}%"></i></span><span class="exp-pct">${pr.pct}%</span>`}</span>
      <span class="exp-chev" aria-hidden="true">${P.IC?.chev || '›'}</span></button>`;
  };

  P.views.expedicoes = () => {
    const ativas = X.ativas(), feitas = X.concluidas();
    const draft = P.ls.get(DRAFT, null);
    const hasDraft = draft && E.stepOk('territorio', draft);
    return `<header class="page-head exp-head">${rose('exp-rose head-rose')}
        <h1>Expedições</h1>
        <p class="exp-phrase">Todo destino começa com uma partida.</p>
        <p class="lede">Escolha o que deseja explorar e prepare sua próxima jornada de conhecimento.</p></header>
      <div class="exp-cta"><button class="btn primary exp-new" type="button" data-act="expNew">Preparar nova expedição</button>
        ${hasDraft ? `<button class="link" type="button" data-act="expNew">Continuar preparando: ${esc(E.ctx(draft.territorio).nome)}</button>` : ''}</div>
      ${!ativas.length && !feitas.length ? `<section class="exp-empty">${rose('exp-rose empty-rose')}
          <h2>O mar ainda está em branco.</h2>
          <p>Quando você preparar uma expedição, ela aparece aqui com o caminho percorrido.</p></section>` : ''}
      ${ativas.length ? `<section class="exp-sec"><h2 class="exp-sec-h">Em andamento <span class="count">${ativas.length}</span></h2><div class="exp-list">${ativas.map(card).join('')}</div></section>` : ''}
      ${feitas.length ? `<section class="exp-sec"><h2 class="exp-sec-h">Concluídas <span class="count">${feitas.length}</span></h2><div class="exp-list done">${feitas.map(card).join('')}</div></section>` : ''}`;
  };

  /* ---------------- uma expedição (nesta etapa: as respostas guardadas) ---------------- */
  X.open = id => {
    const e0 = S.get('exp', id); if (!e0) return;
    P.sheet({ title: e0.destino, kicker: `expedição · ${esc(e0.territorio)}`, wide: true, live: true,
      render: () => {
        const e = S.get('exp', id) || e0;
        const disp = E.dispTxt(e.disponibilidade);
        return `<div class="exp-detail">
          <div class="exp-status st-${e.status}"><i aria-hidden="true"></i>${esc(E.STATUS[e.status] || '')}</div>
          <dl class="exp-sum">
            <div><dt>Território</dt><dd>${esc(e.territorio)}</dd></div>
            <div><dt>Destino</dt><dd>${esc(e.destino)}</dd></div>
            <div><dt>Ponto de partida</dt><dd>${esc(partidaTxt(e.partida))}</dd></div>
            <div><dt>Caminhos</dt><dd class="exp-tags">${(e.interesses || []).map(i => `<span class="tagpill">${esc(i)}</span>`).join('')}</dd></div>
            <div><dt>Disponibilidade</dt><dd>${esc(disp)}</dd></div>
          </dl>
          ${e.status === 'rota' ? `<div class="exp-norota">${rose('exp-rose mini-rose')}<p><b>A rota ainda não foi traçada.</b> Suas respostas estão guardadas para isso.</p></div>` : ''}
          <div class="form-actions split"><button class="btn ghost danger-t" type="button" data-del>Excluir</button><span class="grow"></span><button class="btn primary" type="button" data-edit>Editar respostas</button></div>
        </div>`;
      },
      mount: api => {
        api.body.querySelector('[data-edit]').onclick = () => { api.close(); setTimeout(() => X.wizard(id), 230); };
        api.body.querySelector('[data-del]').onclick = async () => {
          const e = S.get('exp', id);
          if (!(await P.ask(`Excluir a expedição “${e.destino}”? As respostas dela somem deste aparelho e da sua conta.`, 'Excluir', true))) return;
          const undo = S.remove('exp', id); api.close(); P.toast('Expedição excluída.', { undo });
        };
      } });
  };

  /* ---------------- questionário: uma pergunta por tela ---------------- */
  const LABEL = ['Território', 'Destino', 'Ponto de partida', 'Caminhos', 'Disponibilidade', 'Preparação final'];
  const DIA = [15, 30, 45, 60, 90], SEMANA = [60, 120, 180, 300, 480], DIAS = [3, 5, 7];

  X.wizard = (editId = null) => {
    const base = editId ? S.get('exp', editId) : null;
    const d = base ? JSON.parse(JSON.stringify({ territorio: base.territorio, destino: base.destino, partida: base.partida, interesses: base.interesses || [], proprios: base.proprios || [], disponibilidade: base.disponibilidade }))
      : { interesses: [], proprios: [], disponibilidade: { modo: 'dia', min: 0, dias: 7 }, ...(P.ls.get(DRAFT, null) || {}) };
    d.disponibilidade = d.disponibilidade || { modo: 'dia', min: 0, dias: 7 };
    let step = base ? 5 : (P.ls.get(DRAFT, null)?.step || 0);
    const save = () => { if (!base) P.ls.set(DRAFT, { ...d, step }); };

    const chipsHtml = (list, on, attr) => list.map(v => `<button type="button" class="chip exp-chip ${on(v) ? 'on' : ''}" aria-pressed="${!!on(v)}" ${attr}="${esc(v)}">${esc(v)}</button>`).join('');

    // território digitado: se a IA já sugeriu opções para ele, usamos as dela
    const ctxOf = t => { const c = E.ctx(t); const ai = d.aiOpts; return !c.known && ai && E.norm(ai.terr) === E.norm(t) ? { ...c, destinos: ai.destinos, interesses: ai.interesses, niveis: ai.niveis.length === 4 ? ai.niveis : c.niveis, fromAI: true } : c; };
    const body = () => {
      const c = ctxOf(d.territorio);
      switch (E.STEPS[step]) {
        case 'territorio': {
          const custom = d.territorio && !E.TERRITORIOS.some(t => t.label === d.territorio) ? d.territorio : '';
          return `<h2 class="wz-q" tabindex="-1">Qual território você deseja explorar?</h2><p class="wz-sub">Escolha uma sugestão ou escreva o seu.</p>
            <div class="chips wz-chips" role="group" aria-label="Territórios sugeridos">${chipsHtml(E.TERRITORIOS.map(t => t.label), v => d.territorio === v, 'data-terr')}</div>
            <label class="field wz-field"><span class="field-label">Outro território</span><input type="text" maxlength="60" data-in="terr" value="${esc(custom)}" placeholder="Ex.: jardinagem, música, nutrição" autocomplete="off"></label>`;
        }
        case 'destino':
          return `<h2 class="wz-q" tabindex="-1">Onde você deseja chegar?</h2><p class="wz-sub">${esc(c.destinoSub)}</p>
            <label class="field wz-field"><span class="field-label">Seu destino</span><textarea rows="3" maxlength="160" data-in="dest" placeholder="Escreva com as suas palavras">${esc(d.destino || '')}</textarea></label>
            <p class="wz-hint">${c.fromAI ? 'Ideias sugeridas pela IA para esse território:' : 'Ou comece por uma ideia:'}</p>
            <div class="chips wz-chips" role="group" aria-label="Ideias de destino">${chipsHtml(c.destinos, v => d.destino === v, 'data-dest')}</div>
            ${!c.known && !c.fromAI && X.aiReady?.() ? '<button class="link wz-ai" type="button" data-aiopts>✦ Pedir à IA sugestões para esse território</button>' : ''}`;
        case 'partida':
          return `<h2 class="wz-q" tabindex="-1">De onde estamos partindo?</h2><p class="wz-sub">Sobre ${esc(c.nome.charAt(0).toLowerCase() + c.nome.slice(1))}, hoje você está em qual ponto?</p>
            <div class="wz-opts" role="radiogroup" aria-label="Ponto de partida">${E.PARTIDAS.map((p, i) => `<button type="button" role="radio" class="wz-opt ${d.partida === p.key ? 'on' : ''}" aria-checked="${d.partida === p.key}" data-part="${p.key}"><span class="wz-dot" aria-hidden="true"></span><span><b>${esc(p.label)}</b>${c.niveis[i] ? `<small>${esc(c.niveis[i])}</small>` : ''}</span></button>`).join('')}</div>`;
        case 'interesses': {
          const list = [...c.interesses, ...(d.proprios || []).filter(v => !c.interesses.includes(v))];
          return `<h2 class="wz-q" tabindex="-1">Que caminhos despertam seu interesse?</h2><p class="wz-sub">${esc(c.interesseSub)}</p>
            <div class="chips wz-chips" role="group" aria-label="Caminhos">${chipsHtml(list, v => (d.interesses || []).includes(v), 'data-int')}</div>
            <form class="wz-add" data-addint><label class="field wz-field"><span class="field-label">Outro caminho</span><input type="text" maxlength="40" data-in="int" placeholder="Escreva e toque em Incluir" autocomplete="off"></label><button class="btn ghost small" type="submit">Incluir</button></form>`;
        }
        case 'disponibilidade': {
          const dp = d.disponibilidade, dia = dp.modo === 'dia', opts = dia ? DIA : SEMANA;
          return `<h2 class="wz-q" tabindex="-1">Quanto tempo você tem para essa jornada?</h2><p class="wz-sub">Um tempo que caiba na sua rotina de verdade.</p>
            <div class="seg wz-seg" role="tablist" aria-label="Como prefere contar"><button type="button" role="tab" class="seg-btn ${dia ? 'on' : ''}" aria-selected="${dia}" data-modo="dia">Por dia</button><button type="button" role="tab" class="seg-btn ${!dia ? 'on' : ''}" aria-selected="${!dia}" data-modo="semana">Por semana</button></div>
            <div class="chips wz-chips" role="group" aria-label="Tempo ${dia ? 'por dia' : 'por semana'}">${opts.map(m => `<button type="button" class="chip exp-chip ${dp.min === m ? 'on' : ''}" aria-pressed="${dp.min === m}" data-min="${m}">${E.fmtMin(m)}</button>`).join('')}</div>
            <label class="field wz-field wz-num"><span class="field-label">Outro tempo (em minutos ${dia ? 'por dia' : 'por semana'})</span><input type="number" inputmode="numeric" min="5" max="${dia ? 600 : 3000}" data-in="min" value="${opts.includes(dp.min) || !dp.min ? '' : dp.min}"></label>
            ${dia ? `<p class="wz-hint">Quantos dias por semana?</p><div class="chips wz-chips" role="group" aria-label="Dias por semana">${DIAS.map(n => `<button type="button" class="chip exp-chip ${(dp.dias || 7) === n ? 'on' : ''}" aria-pressed="${(dp.dias || 7) === n}" data-dias="${n}">${n === 7 ? 'todos os dias' : n + ' dias'}</button>`).join('')}</div>` : ''}
            <p class="wz-total" aria-live="polite">${E.perWeek(dp) ? `Isso dá cerca de <b>${E.fmtMin(E.perWeek(dp))} por semana</b>.` : ''}</p>`;
        }
        default: {
          const row = (i, k, v) => `<div class="wz-row"><dt>${k}</dt><dd><span>${v}</span><button type="button" class="link" data-goto="${i}" aria-label="Editar ${k.toLowerCase()}">Editar</button></dd></div>`;
          return `<h2 class="wz-q" tabindex="-1">Estamos prontos para zarpar?</h2><p class="wz-sub">Confira o rumo antes de soltar as amarras.</p>
            <dl class="wz-review">
              ${row(0, 'Território', esc(c.nome))}
              ${row(1, 'Destino', esc(d.destino || ''))}
              ${row(2, 'Ponto de partida', esc(partidaTxt(d.partida)))}
              ${row(3, 'Caminhos', (d.interesses || []).map(esc).join(', '))}
              ${row(4, 'Disponibilidade', esc(E.dispTxt(d.disponibilidade)))}
            </dl>
            <p class="wz-hint">${base ? 'As mudanças valem para esta expedição.' : 'Suas respostas ficam guardadas para traçar a rota.'}</p>`;
        }
      }
    };

    P.sheet({ title: base ? 'Editar expedição' : 'Nova expedição', kicker: 'preparando a partida', wide: true, cls: 'exp-wiz',
      render: () => `<div class="wz">
        <div class="wz-prog"><span class="wz-step" aria-live="polite">Etapa ${step + 1} de 6 · ${LABEL[step]}</span>
          <span class="wz-bar" aria-hidden="true">${LABEL.map((_, i) => `<i class="${i < step ? 'done' : i === step ? 'cur' : ''}"></i>`).join('')}</span></div>
        <div class="wz-body">${body()}</div>
        <div class="wz-foot">${step ? '<button class="btn ghost" type="button" data-back>Voltar</button>' : '<span></span>'}
          <button class="btn primary" type="button" data-next ${E.stepOk(E.STEPS[step], d) ? '' : 'disabled'}>${step === 5 ? (base ? 'Salvar mudanças' : 'Traçar minha rota') : 'Continuar'}</button></div></div>`,
      mount: api => {
        const B = api.body;
        const go = n => { step = Math.max(0, Math.min(5, n)); save(); api.refresh(); B.querySelector('.wz-q')?.focus(); };
        const ready = () => { const b = B.querySelector('[data-next]'); if (b) b.disabled = !E.stepOk(E.STEPS[step], d); };
        const totals = () => { const t = B.querySelector('.wz-total'); if (t) t.innerHTML = E.perWeek(d.disponibilidade) ? `Isso dá cerca de <b>${E.fmtMin(E.perWeek(d.disponibilidade))} por semana</b>.` : ''; };
        const setTerr = v => {
          const before = ctxOf(d.territorio).nome, after = ctxOf(v).nome;
          d.territorio = v;
          // trocou de território: caminhos sugeridos do anterior saem, os escritos por você ficam
          if (before !== after) { const c = ctxOf(v); d.interesses = (d.interesses || []).filter(x => c.interesses.includes(x) || (d.proprios || []).includes(x)); }
        };
        if (!B._wz) { B._wz = true;
        B.addEventListener('click', ev => {
          const t = ev.target.closest('button'); if (!t) return;
          if ('next' in t.dataset) { if (step < 5) return go(step + 1); return finish(); }
          if ('back' in t.dataset) return go(step - 1);
          if (t.dataset.goto) return go(+t.dataset.goto);
          if ('aiopts' in t.dataset) { t.disabled = true; t.textContent = 'Consultando a IA…'; X.aiOptions(d.territorio).then(o => { if (o) { d.aiOpts = { terr: d.territorio, ...o }; save(); } api.refresh(); }); return; }
          if (t.dataset.terr) { setTerr(t.dataset.terr); save(); api.refresh(); B.querySelector(`[data-terr="${CSS.escape(t.dataset.terr)}"]`)?.focus(); return; }
          if (t.dataset.dest) { d.destino = t.dataset.dest; save(); api.refresh(); B.querySelector(`[data-dest="${CSS.escape(t.dataset.dest)}"]`)?.focus(); return; }
          if (t.dataset.part) { d.partida = t.dataset.part; save(); api.refresh(); B.querySelector(`[data-part="${t.dataset.part}"]`)?.focus(); return; }
          if (t.dataset.int) { const v = t.dataset.int; d.interesses = d.interesses.includes(v) ? d.interesses.filter(x => x !== v) : d.interesses.concat([v]); t.classList.toggle('on'); t.setAttribute('aria-pressed', d.interesses.includes(v)); save(); ready(); return; }
          if (t.dataset.modo) { d.disponibilidade = { modo: t.dataset.modo, min: 0, dias: 7 }; save(); api.refresh(); B.querySelector(`[data-modo="${t.dataset.modo}"]`)?.focus(); return; }
          if (t.dataset.min) { d.disponibilidade.min = +t.dataset.min; save(); api.refresh(); B.querySelector(`[data-min="${t.dataset.min}"]`)?.focus(); return; }
          if (t.dataset.dias) { d.disponibilidade.dias = +t.dataset.dias; save(); api.refresh(); B.querySelector(`[data-dias="${t.dataset.dias}"]`)?.focus(); }
        });
        B.addEventListener('input', ev => {
          const k = ev.target.dataset.in;
          if (k === 'terr') { const v = ev.target.value; if (v.trim()) setTerr(v.trim()); else d.territorio = ''; B.querySelectorAll('[data-terr]').forEach(c => { const on = c.dataset.terr === d.territorio; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); }
          if (k === 'dest') { d.destino = ev.target.value; B.querySelectorAll('[data-dest]').forEach(c => { const on = c.dataset.dest === d.destino; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); }
          if (k === 'min') { const m = Math.round(+ev.target.value || 0); d.disponibilidade.min = m > 0 ? m : 0; B.querySelectorAll('[data-min]').forEach(c => { c.classList.remove('on'); c.setAttribute('aria-pressed', 'false'); }); totals(); }
          save(); ready();
        });
        B.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.matches('input[data-in="terr"], input[data-in="min"]')) { ev.preventDefault(); B.querySelector('[data-next]:not([disabled])')?.click(); } });
        }
        const add = B.querySelector('[data-addint]');
        if (add) add.onsubmit = ev => { ev.preventDefault(); const inp = add.querySelector('input'); const v = inp.value.trim().replace(/\s+/g, ' '); if (!v) return; d.proprios = [...new Set([...(d.proprios || []), v])]; if (!d.interesses.includes(v)) d.interesses.push(v); save(); api.refresh(); B.querySelector('[data-in="int"]')?.focus(); };
        function finish() {
          if (!E.stepOk('resumo', d)) return;
          if (!base && X.ativas().length >= 1 && !P.premium?.gate('expedicoes')) return;
          const c = ctxOf(d.territorio);
          const rec = { territorio: c.nome, territorioKey: c.key, destino: d.destino.trim(), partida: d.partida, interesses: d.interesses.slice(), proprios: (d.proprios || []).slice(), disponibilidade: { ...d.disponibilidade, dias: d.disponibilidade.modo === 'dia' ? (d.disponibilidade.dias || 7) : undefined } };
          if (base) { S.put('exp', { ...base, ...rec, editadaEm: Date.now() }); P.toast('Expedição atualizada.'); }
          else {
            P.ls.del(DRAFT); const nr = S.put('exp', { ...rec, status: 'rota', criadaEm: Date.now() });
            api.close(); X.go(nr.id);
            // com a IA disponível, a rota começa a ser traçada na hora (a pessoa revisa antes de zarpar)
            if (X.aiReady?.()) setTimeout(() => X.aiRoute(nr.id), 350); else P.toast('Expedição preparada. Suas respostas estão guardadas para traçar a rota.');
            return;
          }
          api.close(); if (location.hash !== '#expedicoes') P.go('expedicoes');
        }
        if (!B._wzf) { B._wzf = true; setTimeout(() => B.querySelector('.wz-q')?.focus({ preventScroll: true }), 60); }
      } });
  };

  Object.assign(P.actions, {
    expNew: () => X.wizard(),
    expOpen: el => X.open(el.dataset.id),
    goExp: () => P.go('expedicoes')
  });
})();
