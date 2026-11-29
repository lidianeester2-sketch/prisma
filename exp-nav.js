/* ============================================================
   ZARPA — Expedições (entrega 2): dentro da expedição
   • rota com Paradas (traçada à mão nesta fase; a IA vem depois);
   • cada Parada em abas: Visão · Materiais de bordo · Desafios;
   • progresso automático, parada atual, pendências;
   • pausar, retomar, finalizar, editar destino e disponibilidade.
   Nada muda no planejamento sem a pessoa ver e confirmar.
============================================================ */
(function () {
  const S = P.store, E = P.expCore, X = P.exp, esc = P.esc;
  const uid = () => Math.random().toString(36).slice(2, 10);

  const CATS = [
    ['livros', 'Livros', '📚'], ['cursos', 'Cursos', '🎓'], ['artigos', 'Artigos', '📰'], ['videos', 'Vídeos', '▶️'],
    ['podcasts', 'Podcasts', '🎧'], ['pesquisas', 'Pesquisas', '🔎'], ['documentarios', 'Documentários', '🎬'], ['outros', 'Outros materiais', '📎']
  ];
  const CAT = Object.fromEntries(CATS.map(([k, l, i]) => [k, { l, i }]));
  const TIPOS = ['Analisar uma empresa', 'Resolver um problema', 'Pesquisar um mercado', 'Comparar estratégias', 'Desenvolver um projeto', 'Responder perguntas', 'Realizar um estudo de caso', 'Outra atividade'];
  X.CATS = CATS; X.TIPOS = TIPOS;

  // link verificável: só http(s), mostra o domínio antes de abrir
  const cleanLink = v => { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//i.test(v)) v = 'https://' + v; try { const u = new URL(v); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null; } catch (e) { return null; } };
  const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };

  X.ordered = id => X.paradas(id).sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  X.go = id => { P.ui.expCur = id; P.saveUI(); P.go('expedicao'); };
  const cur = () => { const e = P.ui.expCur && S.get('exp', P.ui.expCur); return e && !e.deleted ? e : null; };
  const putStop = p => S.put('exp_parada', { ...p, editadaEm: Date.now() });

  // a expedição começa quando a primeira parada entra na rota
  const startIfNeeded = e => { if (e.status === 'rota') { S.put('exp', { ...e, status: 'navegando', zarpouEm: Date.now() }); P.toast('Sua expedição começou.'); } };

  /* ---------------- a página da expedição ---------------- */
  const roseSmall = '<svg class="exp-rose mini-rose" viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".4"/><path d="M60 8 L66 54 L60 60 L54 54 Z" fill="currentColor"/><path d="M60 112 L54 66 L60 60 L66 66 Z M8 60 L54 54 L60 60 L54 66 Z M112 60 L66 66 L60 60 L66 54 Z" fill="currentColor" opacity=".35"/><circle cx="60" cy="60" r="4" fill="currentColor"/></svg>';

  P.views.expedicao = () => {
    const e = cur();
    if (!e) { setTimeout(() => P.go('expedicoes'), 0); return ''; }
    const ps = X.ordered(e.id), pr = E.progress(ps);
    const pend = ps.filter(p => !p.concluida).reduce((n, p) => n + (p.desafios || []).filter(d => !d.feito).length, 0);
    const rota = ps.length ? `<ol class="xr-route" aria-label="Paradas da rota">${ps.map((p, i) => {
        const ds = p.desafios || [], df = ds.filter(d => d.feito).length, atual = pr.atual?.id === p.id;
        return `<li class="xr-stop ${p.concluida ? 'done' : ''} ${atual ? 'cur' : ''}"><span class="xr-mk" aria-hidden="true">${p.concluida ? '✓' : i + 1}</span>
          <button type="button" class="xr-btn" data-act="expStop" data-id="${p.id}"><span class="xr-n">Parada ${i + 1}${atual && e.status !== 'concluida' ? ' · <b>atual</b>' : ''}</span><span class="xr-t">${esc(p.nome)}</span>
          <span class="xr-m">${p.concluida ? 'concluída' : ds.length ? `${df} de ${ds.length} desafio${ds.length > 1 ? 's' : ''}` : 'sem desafios ainda'}${(p.materiais || []).length ? ` · ${(p.materiais || []).length} materia${(p.materiais || []).length > 1 ? 'is' : 'l'}` : ''}</span></button></li>`; }).join('')}</ol>` : '';
    const status = E.STATUS[e.status] || '';
    return `<header class="page-head exp-head xp-head">
        <button class="xp-back" type="button" data-act="goExp">‹ Expedições</button>
        <span class="head-date">${esc(e.territorio)}</span>
        <h1>${esc(e.destino)}</h1>
        <p class="lede">${esc(status)} · ${esc(E.dispTxt(e.disponibilidade))}</p>
        <button class="icon-btn xp-menu" type="button" data-act="expMenu" aria-label="Opções da expedição" aria-haspopup="dialog">⋯</button></header>
      ${ps.length ? `<section class="xp-prog card">
          <div class="xp-pct"><b>${pr.pct}%</b><span>da rota</span></div>
          <span class="xp-bar" role="img" aria-label="${pr.pct}% da rota"><i style="width:${pr.pct}%"></i></span>
          <p class="xp-meta">${pr.feitas} de ${pr.total} paradas · ${pr.desafiosFeitos} de ${pr.desafios} desafios${pend ? ` · <b>${pend} pendente${pend > 1 ? 's' : ''}</b>` : ''}</p>
          ${ritmoTxt(e, ps)}
          ${e.status === 'concluida' ? '<p class="xp-note">Destino alcançado. Uma nova jornada pode começar.</p>'
            : e.status === 'pausada' ? `<div class="xp-actions"><button class="btn primary" type="button" data-act="expResume">Retomar expedição</button></div>`
            : pr.atual ? `<div class="xp-actions"><button class="btn primary" type="button" data-act="expContinue" data-id="${pr.atual.id}">Continuar de onde parei</button><span class="xp-next">${esc(pr.atual.nome)}</span></div>`
            : `<div class="xp-actions"><button class="btn primary" type="button" data-act="expFinish">Finalizar expedição</button><span class="xp-next">Todas as paradas foram concluídas.</span></div>`}
        </section>` : `<section class="xp-prog card xp-empty">${roseSmall}<div><b>A rota ainda não foi traçada.</b><p>Suas respostas estão guardadas. Você pode traçar as paradas agora, do seu jeito.</p>
          <div class="xp-actions">${X.aiReady?.() ? '<button class="btn primary" type="button" data-act="expAI">Traçar com a IA</button><button class="btn ghost" type="button" data-act="expStopNew">Traçar à mão</button>' : '<button class="btn primary" type="button" data-act="expStopNew">Traçar à mão</button>'}</div>
          ${X.aiReady?.() ? '' : '<p class="xp-aihint">Para a IA propor a rota, entre na sua conta em Ajustes.</p>'}</div></section>`}
      ${ps.length ? `<section class="exp-sec"><h2 class="exp-sec-h">Rota <span class="count">${ps.length}</span></h2>${rota}
        ${e.status !== 'concluida' ? '<button class="link xr-add" type="button" data-act="expStopNew">+ Adicionar parada</button>' : ''}</section>` : ''}
      ${X.cartaBlock ? X.cartaBlock(e) : ''}
      ${P.views.expDiaryBlock ? P.views.expDiaryBlock(e) : ''}`;
  };

  // ritmo: quanto falta no tempo que a pessoa tem, e se está em dia
  const ritmoTxt = (e, ps) => {
    if (e.status === 'concluida' || e.status === 'rota') return '';
    const r = E.ritmo(ps, e.disponibilidade, e.zarpouEm); if (!r || !r.falta) return '';
    const sem = r.semanas <= 1 ? 'cerca de 1 semana' : `cerca de ${Math.round(r.semanas)} semanas`;
    const st = e.status === 'pausada' ? '' : r.status === 'adiantada' ? ' Você está adiantada, vento a favor.' : r.status === 'atrasada' ? ' O ritmo ficou para trás; dá para recalcular a rota no menu.' : r.status === 'em dia' ? ' Você está em dia.' : '';
    return `<p class="xp-ritmo"><span aria-hidden="true">⏳</span> No seu ritmo, faltam ${sem}.${st}</p>`;
  };

  /* ---------------- menu da expedição ---------------- */
  X.menu = () => {
    const e = cur(); if (!e) return;
    const it = (act, ic, l, sub = '') => `<button type="button" class="row as-btn more-row" data-m="${act}"><span class="more-ic" aria-hidden="true">${ic}</span><span class="row-main as-text"><span class="row-title">${l}</span>${sub ? `<span class="row-sub more-nick">${sub}</span>` : ''}</span><span aria-hidden="true">›</span></button>`;
    P.sheet({ title: 'Expedição', kicker: esc(e.territorio),
      render: () => `<div class="list">
        ${it('destino', '🧭', 'Editar destino')}
        ${it('disp', '⏳', 'Atualizar disponibilidade', esc(E.dispTxt(e.disponibilidade)))}
        ${X.aiReady?.() && e.status !== 'concluida' && X.paradas(e.id).some(p => !p.concluida) ? it('recalc', '✦', 'Recalcular a rota', 'a IA ajusta o que falta; você revisa') : ''}
        ${it('respostas', '📋', 'Ver respostas da partida')}
        ${e.status === 'navegando' ? it('pausar', '⚓', 'Pausar expedição', 'ancora sem perder nada') : ''}
        ${e.status === 'pausada' ? it('retomar', '⛵', 'Retomar expedição') : ''}
        ${e.status === 'concluida' ? it('reabrir', '⛵', 'Reabrir expedição') : e.status !== 'rota' ? it('finalizar', '🏁', 'Finalizar expedição') : ''}
        ${it('excluir', '🗑️', 'Excluir expedição')}</div>`,
      mount: api => api.body.addEventListener('click', ev => {
        const b = ev.target.closest('[data-m]'); if (!b) return;
        const m = b.dataset.m; api.close();
        setTimeout(() => ({ recalc: () => X.aiRecalc?.(e.id), destino: editDestino, disp: editDisp, respostas: () => X.open(e.id), pausar: pause, retomar: resume, reabrir: resume, finalizar: finish, excluir: del })[m]?.(), 230);
      }) });
  };

  function editDestino() {
    const e = cur(); if (!e) return;
    const has = X.paradas(e.id).length;
    P.sheet({ title: 'Editar destino', kicker: esc(e.territorio),
      render: () => `<form class="form" data-f><label class="field"><span class="field-label">Onde você deseja chegar?</span><textarea name="d" rows="3" maxlength="160" required>${esc(e.destino)}</textarea></label>
        ${has ? '<p class="hint">As paradas continuam como estão. Se o novo destino pedir outro caminho, você ajusta a rota quando quiser.</p>' : ''}
        <div class="form-actions"><button class="btn primary" type="submit">Salvar destino</button></div></form>`,
      mount: api => { api.body.querySelector('[data-f]').onsubmit = ev => { ev.preventDefault(); const v = ev.target.d.value.trim(); if (v.length < 3) return P.toast('Escreva o destino.'); S.put('exp', { ...cur(), destino: v }); api.close(); P.toast('Destino atualizado.');
          if (has && X.aiReady?.() && X.paradas(cur().id).some(p => !p.concluida)) setTimeout(async () => { if (await P.ask('Quer que a IA proponha ajustes nas paradas que faltam para o novo destino? Você revisa antes de valer.', 'Propor ajustes', false)) X.aiRecalc?.(cur().id, 'O destino mudou para: ' + v); }, 500);
        }; } });
  }

  function editDisp() {
    const e = cur(); if (!e) return;
    const d = { modo: 'dia', min: 30, dias: 7, ...(e.disponibilidade || {}) };
    P.sheet({ title: 'Atualizar disponibilidade', kicker: esc(e.destino),
      render: () => `<form class="form" data-f>
        <div class="field"><span class="field-label" id="dp-m">Como prefere contar?</span><div class="seg" role="tablist" aria-labelledby="dp-m"><button type="button" role="tab" class="seg-btn ${d.modo === 'dia' ? 'on' : ''}" aria-selected="${d.modo === 'dia'}" data-modo="dia">Por dia</button><button type="button" role="tab" class="seg-btn ${d.modo === 'semana' ? 'on' : ''}" aria-selected="${d.modo === 'semana'}" data-modo="semana">Por semana</button></div></div>
        <label class="field"><span class="field-label">Minutos ${d.modo === 'dia' ? 'por dia' : 'por semana'}</span><input name="min" type="number" inputmode="numeric" min="5" max="3000" value="${d.min || ''}" required></label>
        ${d.modo === 'dia' ? `<label class="field"><span class="field-label">Dias por semana</span><input name="dias" type="number" inputmode="numeric" min="1" max="7" value="${d.dias || 7}" required></label>` : ''}
        <p class="hint">A rota não muda sozinha: só o ritmo esperado.</p>
        <div class="form-actions"><button class="btn primary" type="submit">Salvar</button></div></form>`,
      mount: api => {
        api.body.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { d.modo = b.dataset.modo; api.refresh(); });
        api.body.querySelector('[data-f]').onsubmit = ev => { ev.preventDefault(); const min = Math.round(+ev.target.min.value || 0); if (!(min > 0)) return P.toast('Informe os minutos.'); const nd = { modo: d.modo, min, dias: d.modo === 'dia' ? Math.min(7, Math.max(1, Math.round(+ev.target.dias?.value || 7))) : undefined }; S.put('exp', { ...cur(), disponibilidade: nd }); api.close(); P.toast(`Disponibilidade: ${E.dispTxt(nd)}.`); };
      } });
  }

  function pause() { const e = cur(); if (!e) return; S.put('exp', { ...e, status: 'pausada', pausadaEm: Date.now() }); P.toast('Expedição pausada. Ancorada, com tudo guardado.'); }
  function resume() {
    const e = cur(); if (!e) return;
    if (e.status === 'concluida' && X.ativas().length >= 1 && !P.premium?.gate('expedicoes')) return;
    S.put('exp', { ...e, status: X.paradas(e.id).length ? 'navegando' : 'rota', concluidaEm: e.status === 'concluida' ? null : e.concluidaEm });
    P.toast('Sua rota continua de onde você parou.');
  }
  async function finish() {
    const e = cur(); if (!e) return;
    const left = X.paradas(e.id).filter(p => !p.concluida).length;
    if (!(await P.ask(left ? `Ainda ${left === 1 ? 'falta 1 parada' : `faltam ${left} paradas`}. Finalizar a expedição mesmo assim? Nada é apagado, e dá para reabrir depois.` : 'Todas as paradas foram concluídas. Finalizar a expedição?', 'Finalizar', false))) return;
    S.put('exp', { ...cur(), status: 'concluida', concluidaEm: Date.now() });
    P.toast('Destino alcançado. Uma nova jornada pode começar.');
    if (X.aiReady?.() && !cur().carta) setTimeout(() => X.aiCarta?.(e.id), 900);
    if (!left) setTimeout(() => P.fin?.confetti?.(1.4), 200);
  }
  async function del() {
    const e = cur(); if (!e) return;
    if (!(await P.ask(`Excluir a expedição “${e.destino}”? As paradas, materiais e desafios dela também saem.`, 'Excluir', true))) return;
    const undos = [S.remove('exp', e.id), ...X.paradas(e.id).map(p => S.remove('exp_parada', p.id)), ...S.all('exp_diario').filter(r => r.expId === e.id && !r.deleted).map(r => S.remove('exp_diario', r.id))];
    P.go('expedicoes'); P.toast('Expedição excluída.', { undo: () => undos.forEach(u => u && u()) });
  }

  /* ---------------- criar / editar uma parada ---------------- */
  X.stopForm = (stopId = null) => {
    const e = cur(); if (!e) return;
    const p = stopId ? S.get('exp_parada', stopId) : null;
    P.sheet({ title: p ? 'Editar parada' : 'Nova parada', kicker: esc(e.destino), wide: true,
      render: () => `<form class="form" data-f>
        <label class="field"><span class="field-label">Nome da parada</span><input name="nome" maxlength="80" required value="${esc(p?.nome || '')}" placeholder="Ex.: Luz e composição"></label>
        <label class="field"><span class="field-label">Objetivo de aprendizagem</span><input name="obj" maxlength="160" value="${esc(p?.objetivo || '')}" placeholder="Ao final, eu consigo…"></label>
        <label class="field"><span class="field-label">Descrição <small class="faint">(opcional)</small></span><textarea name="desc" rows="3" maxlength="600">${esc(p?.descricao || '')}</textarea></label>
        <label class="field"><span class="field-label">Conteúdos <small class="faint">(um por linha)</small></span><textarea name="cont" rows="4" maxlength="1200" placeholder="Regra dos terços&#10;Luz lateral">${esc((p?.conteudos || []).join('\n'))}</textarea></label>
        <div class="form-actions split">${p ? '<button class="btn ghost danger-t" type="button" data-del>Excluir parada</button>' : ''}<span class="grow"></span><button class="btn primary" type="submit">${p ? 'Salvar' : 'Adicionar à rota'}</button></div></form>`,
      mount: api => {
        const f = api.body.querySelector('[data-f]');
        f.onsubmit = ev => {
          ev.preventDefault();
          const nome = f.nome.value.trim(); if (!nome) return P.toast('Dê um nome à parada.');
          const data = { nome, objetivo: f.obj.value.trim(), descricao: f.desc.value.trim(), conteudos: f.cont.value.split('\n').map(s => s.trim()).filter(Boolean) };
          if (p) { putStop({ ...S.get('exp_parada', p.id), ...data }); api.close(); P.toast('Parada salva.'); return; }
          const ord = X.ordered(e.id); const id = 'xp' + uid();
          putStop({ id, expId: e.id, ordem: (ord.at(-1)?.ordem || 0) + 1, ...data, materiais: [], desafios: [], concluida: false });
          startIfNeeded(cur()); api.close();
          setTimeout(() => X.stop(id), 260);
        };
        const d = api.body.querySelector('[data-del]');
        if (d) d.onclick = async () => { if (!(await P.ask(`Excluir a parada “${p.nome}”? Materiais e desafios dela também saem.`, 'Excluir', true))) return; const u = S.remove('exp_parada', p.id); P.openSheets.slice().forEach(s => s.close()); P.toast('Parada excluída.', { undo: u }); };
      } });
  };

  /* ---------------- levar a parada para a agenda ---------------- */
  const taskOf = p => { const t = p.taskId && S.get('tasks', p.taskId); return t && !t.deleted ? t : null; };
  const agendaBtn = p => { if (p.concluida) return ''; const t = taskOf(p); return t ? `<button class="link" type="button" data-act="expAgenda" data-id="${p.id}">📅 Na agenda: ${t.due ? P.fmtDate(t.due) : 'sem data'}</button>` : `<button class="link" type="button" data-act="expAgenda" data-id="${p.id}">📅 Levar para a agenda</button>`; };
  X.toAgenda = stopId => {
    const p = S.get('exp_parada', stopId); if (!p) return; const e = S.get('exp', p.expId); const t0 = taskOf(p);
    P.sheet({ title: t0 ? 'Parada na agenda' : 'Levar para a agenda', kicker: esc(p.nome),
      render: () => `<form class="form" data-f><label class="field"><span class="field-label">Em que dia você navega por esta parada?</span><input type="date" name="d" required value="${t0?.due || P.today()}" min="${P.today()}"></label>
        <p class="hint">Vira uma tarefa com etapas (os materiais que faltam ver e os desafios abertos). Ela aparece no Painel, na agenda e nos lembretes.</p>
        <div class="form-actions split">${t0 ? '<button class="btn ghost danger-t" type="button" data-rm>Tirar da agenda</button>' : ''}<span class="grow"></span><button class="btn primary" type="submit">${t0 ? 'Salvar data' : 'Levar para a agenda'}</button></div></form>`,
      mount: api => {
        api.body.querySelector('[data-f]').onsubmit = ev => {
          ev.preventDefault(); const due = ev.target.d.value; if (!due) return;
          const cur = S.get('exp_parada', stopId), tk = taskOf(cur);
          if (tk) { S.put('tasks', { ...tk, due, steps: (tk.steps || []).map(st => ({ ...st, date: st.done ? st.date : due })) }); api.close(); P.toast(`Parada marcada para ${P.fmtDate(due)}.`); return; }
          const steps = [...(cur.materiais || []).filter(m => !m.visto).slice(0, 4).map(m => ({ id: P.uid(), label: `Ver: ${m.titulo}`, date: due, done: false })),
            ...(cur.desafios || []).filter(d => !d.feito).map(d => ({ id: P.uid(), label: `Desafio: ${d.enunciado.slice(0, 70)}${d.enunciado.length > 70 ? '…' : ''}`, date: due, done: false }))];
          const t = S.put('tasks', { title: `${cur.nome} · ${e?.territorio || 'Expedição'}`, kind: 'tarefa', due, done: false, steps, area: null, expId: cur.expId, paradaId: cur.id, notes: `Parada da expedição “${e?.destino || ''}”.` });
          putStop({ ...S.get('exp_parada', stopId), taskId: t.id }); api.close(); P.toast(`Parada na agenda: ${P.fmtDate(due)}.`);
        };
        const rm = api.body.querySelector('[data-rm]');
        if (rm) rm.onclick = () => { const cur = S.get('exp_parada', stopId), tk = taskOf(cur); if (tk) S.remove('tasks', tk.id); putStop({ ...cur, taskId: null }); api.close(); P.toast('Parada tirada da agenda.'); };
      } });
  };

  const move = (id, dir) => {
    const e = cur(); const ord = X.ordered(e.id); const i = ord.findIndex(p => p.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= ord.length) return;
    const a = ord[i], b = ord[j]; putStop({ ...a, ordem: b.ordem }); putStop({ ...b, ordem: a.ordem });
  };

  /* ---------------- uma parada: abas para não mostrar tudo de uma vez ---------------- */
  X.stop = (id, tab = 'visao') => {
    let t = tab;
    const ui = { addMat: false, addDes: false, editMat: null, filtro: 'todos' };
    P.sheet({ title: S.get('exp_parada', id)?.nome || 'Parada', kicker: 'parada', wide: true, live: true, cls: 'xs-sheet',
      render: api => {
        const p = S.get('exp_parada', id); if (!p || p.deleted) { setTimeout(() => api.close(), 0); return ''; }
        api.setTitle(p.nome);
        const e = S.get('exp', p.expId), ord = X.ordered(p.expId), idx = ord.findIndex(x => x.id === id);
        const ds = p.desafios || [], ms = p.materiais || [];
        const tabs = [['visao', 'Visão'], ['materiais', `Materiais${ms.length ? ' · ' + ms.length : ''}`], ['desafios', `Desafios${ds.length ? ' · ' + ds.filter(d => d.feito).length + '/' + ds.length : ''}`]];
        const head = `<div class="xs-top"><span class="xs-n">Parada ${idx + 1} de ${ord.length}</span>${p.concluida ? '<span class="xs-done">✓ concluída</span>' : ''}</div>
          <div class="seg xs-tabs" role="tablist" aria-label="Partes da parada">${tabs.map(([k, l]) => `<button type="button" role="tab" class="seg-btn ${t === k ? 'on' : ''}" aria-selected="${t === k}" data-tab="${k}">${l}</button>`).join('')}</div>`;
        let body = '';
        if (t === 'visao') {
          body = `<div class="xs-vis">
            ${p.objetivo ? `<div class="xs-obj"><span class="xs-lbl">Objetivo</span><p>${esc(p.objetivo)}</p></div>` : ''}
            ${p.descricao ? `<p class="xs-desc">${esc(p.descricao).replace(/\n/g, '<br>')}</p>` : ''}
            ${(p.conteudos || []).length ? `<div><span class="xs-lbl">Conteúdos</span><ul class="xs-cont">${p.conteudos.map(c => `<li>${esc(c)}</li>`).join('')}</ul></div>` : ''}
            ${!p.objetivo && !p.descricao && !(p.conteudos || []).length ? '<p class="calm">Sem descrição ainda.</p>' : ''}
            <div class="xs-tools">${agendaBtn(p)}<button class="link" type="button" data-act="expDiaryStop" data-exp="${p.expId}" data-id="${p.id}">✎ Registrar no diário</button><button class="link" type="button" data-edit>Editar parada</button>${idx > 0 ? '<button class="link" type="button" data-move="-1">Mover para antes</button>' : ''}${idx < ord.length - 1 ? '<button class="link" type="button" data-move="1">Mover para depois</button>' : ''}</div></div>`;
        } else if (t === 'materiais') {
          const used = CATS.filter(([k]) => ms.some(m => m.cat === k));
          const list = ui.filtro === 'todos' ? ms : ms.filter(m => m.cat === ui.filtro);
          body = `<div class="xs-mats">${X.detBox ? X.detBox(p, 'materiais') : ''}
            ${used.length > 1 ? `<div class="chips compact" role="group" aria-label="Filtrar por categoria"><button type="button" class="chip ${ui.filtro === 'todos' ? 'on' : ''}" aria-pressed="${ui.filtro === 'todos'}" data-filt="todos">Todos</button>${used.map(([k, l]) => `<button type="button" class="chip ${ui.filtro === k ? 'on' : ''}" aria-pressed="${ui.filtro === k}" data-filt="${k}">${l}</button>`).join('')}</div>` : ''}
            ${list.length ? `<ul class="xm-list">${list.map(m => `<li class="xm ${m.visto ? 'seen' : ''}">
              <button type="button" class="xm-check" data-seen="${m.id}" aria-pressed="${!!m.visto}" aria-label="${m.visto ? 'Marcar como não visto' : 'Marcar como visto'}: ${esc(m.titulo)}">${m.visto ? '✓' : ''}</button>
              <div class="xm-main"><span class="xm-cat">${CAT[m.cat]?.i || '📎'} ${CAT[m.cat]?.l || 'Outros materiais'}</span><b class="xm-t">${esc(m.titulo)}</b>${m.autor ? `<span class="xm-a">${esc(m.autor)}</span>` : ''}${m.descricao ? `<p class="xm-d">${esc(m.descricao)}</p>` : ''}
                <span class="xm-acts">${m.link ? `<a class="xm-link" href="${esc(m.link)}" target="_blank" rel="noopener noreferrer">Abrir · ${esc(host(m.link))} ↗</a>` : m.busca ? `<a class="xm-link" href="${esc(E.buscaUrl(m))}" target="_blank" rel="noopener noreferrer">Procurar ↗</a><span class="xm-ia">${m.confianca === 'alta' ? 'indicação da IA · confira antes de usar' : 'sugestão do que procurar'}</span>` : ''}<button class="link" type="button" data-medit="${m.id}">Editar</button></span></div></li>`).join('')}</ul>` : `<p class="calm">${ms.length ? 'Nada nessa categoria.' : 'Nenhum material ainda. Adicione livros, vídeos, artigos ou o que for útil nesta parada.'}</p>`}
            ${ui.addMat || ui.editMat ? matForm(ms.find(m => m.id === ui.editMat)) : '<button class="btn ghost" type="button" data-addmat>+ Adicionar material</button>'}</div>`;
        } else {
          body = `<div class="xs-des">${X.detBox ? X.detBox(p, 'desafios') : ''}
            ${ds.length ? ds.map((d, i) => `<article class="xd ${d.feito ? 'done' : ''}"><div class="xd-h"><span class="xd-tipo">${esc(d.tipo || 'Desafio')}</span>${d.feito ? '<span class="xd-ok">✓ concluído</span>' : ''}</div>
              <p class="xd-q">${esc(d.enunciado)}</p>
              <label class="field"><span class="field-label">Sua resposta</span><textarea rows="4" maxlength="4000" data-resp="${d.id}" placeholder="Anote o que fez, o que encontrou, o que concluiu">${esc(d.resposta || '')}</textarea></label>
              ${X.commentBox ? X.commentBox(p, d) : ''}
              <div class="xd-f"><button class="link danger-t" type="button" data-ddel="${d.id}">Excluir</button><span class="grow"></span>${X.aiReady?.() ? `<button class="btn ghost small" type="button" data-act="expComment" data-stop="${p.id}" data-id="${d.id}">✦ ${d.comentario ? 'Novo comentário' : 'Pedir comentário'}</button>` : ''}<button class="btn ${d.feito ? 'ghost' : 'primary'} small" type="button" data-dok="${d.id}">${d.feito ? 'Desmarcar' : 'Marcar como concluído'}</button></div></article>`).join('') : '<p class="calm">Nenhum desafio ainda. Um desafio é uma atividade prática: analisar, resolver, pesquisar, criar.</p>'}
            ${ui.addDes ? `<form class="form xd-new" data-desf><label class="field"><span class="field-label">Tipo</span><select name="tipo">${TIPOS.map(x => `<option>${x}</option>`).join('')}</select></label>
              <label class="field"><span class="field-label">O que fazer</span><textarea name="enun" rows="3" maxlength="600" required placeholder="Ex.: Analise o Instagram de uma marca que você admira e liste 3 decisões de conteúdo"></textarea></label>
              <div class="form-actions"><button class="btn ghost" type="button" data-cancel>Cancelar</button><button class="btn primary" type="submit">Adicionar desafio</button></div></form>` : '<button class="btn ghost" type="button" data-adddes>+ Adicionar desafio</button>'}</div>`;
        }
        const foot = e?.status === 'concluida' ? '' : p.concluida ? '<div class="xs-foot"><button class="btn ghost" type="button" data-reopen>Reabrir parada</button></div>'
          : `<div class="xs-foot"><button class="btn primary" type="button" data-conclude>Concluir parada</button></div>`;
        return `<div class="xs">${head}<div class="xs-body" role="tabpanel">${body}</div>${foot}</div>`;
      },
      mount: api => {
        const B = api.body;
        const p0 = () => S.get('exp_parada', id);
        const save = ch => putStop({ ...p0(), ...ch });
        const f = B.querySelector('[data-matf]');
        if (f) f.onsubmit = ev => {
          ev.preventDefault();
          const titulo = f.tit.value.trim(); if (!titulo) return P.toast('Escreva o título do material.');
          const link = cleanLink(f.link.value); if (link === null) return P.toast('Esse link não parece válido. Confira o endereço.');
          const m = { cat: f.cat.value, titulo, autor: f.aut.value.trim(), descricao: f.desc.value.trim(), link };
          const ms = (p0().materiais || []).slice();
          if (ui.editMat) { const i = ms.findIndex(x => x.id === ui.editMat); if (i >= 0) ms[i] = { ...ms[i], ...m }; } else ms.push({ id: 'm' + uid(), visto: false, ...m });
          ui.addMat = false; ui.editMat = null; save({ materiais: ms }); P.toast('Material salvo.');
        };
        const df = B.querySelector('[data-desf]');
        if (df) df.onsubmit = ev => { ev.preventDefault(); const en = df.enun.value.trim(); if (!en) return; ui.addDes = false; save({ desafios: (p0().desafios || []).concat([{ id: 'd' + uid(), tipo: df.tipo.value, enunciado: en, resposta: '', feito: false }]) }); P.toast('Desafio adicionado.'); };
        if (B._xs) return; B._xs = true;
        X.aiAuto?.(id);   // parada traçada pela IA e ainda sem materiais/desafios: a IA prepara agora
        B.addEventListener('click', async ev => {
          const b = ev.target.closest('button'); if (!b) return;
          const p = p0(); if (!p) return;
          if (b.dataset.tab) { t = b.dataset.tab; api.refresh(); B.querySelector(`[data-tab="${t}"]`)?.focus(); return; }
          if ('edit' in b.dataset) return X.stopForm(id);
          if (b.dataset.move) return move(id, +b.dataset.move);
          if (b.dataset.filt) { ui.filtro = b.dataset.filt; api.refresh(); return; }
          if ('addmat' in b.dataset) { ui.addMat = true; api.refresh(); B.querySelector('[data-matf] input')?.focus(); return; }
          if (b.dataset.medit) { ui.editMat = b.dataset.medit; api.refresh(); B.querySelector('[data-matf] input')?.focus(); return; }
          if ('mdel' in b.dataset) { const ms = (p.materiais || []).filter(m => m.id !== ui.editMat); ui.editMat = null; save({ materiais: ms }); P.toast('Material removido.'); return; }
          if ('cancel' in b.dataset) { ui.addMat = false; ui.addDes = false; ui.editMat = null; api.refresh(); return; }
          if (b.dataset.seen) { save({ materiais: (p.materiais || []).map(m => m.id === b.dataset.seen ? { ...m, visto: !m.visto } : m) }); return; }
          if ('adddes' in b.dataset) { ui.addDes = true; api.refresh(); B.querySelector('[data-desf] textarea')?.focus(); return; }
          if (b.dataset.dok) {
            const ds = (p.desafios || []).map(d => d.id === b.dataset.dok ? { ...d, resposta: B.querySelector(`[data-resp="${d.id}"]`)?.value ?? d.resposta, feito: !d.feito, feitoEm: !d.feito ? Date.now() : null } : d);
            save({ desafios: ds }); startIfNeeded(S.get('exp', p.expId));
            if (ds.find(d => d.id === b.dataset.dok).feito) P.toast('Desafio concluído.');
            return;
          }
          if (b.dataset.ddel) { if (!(await P.ask('Excluir este desafio e a sua resposta?', 'Excluir', true))) return; save({ desafios: (p.desafios || []).filter(d => d.id !== b.dataset.ddel) }); return; }
          if ('conclude' in b.dataset) {
            const open = (p.desafios || []).filter(d => !d.feito).length;
            if (open && !(await P.ask(`${open === 1 ? 'Um desafio ainda está aberto' : `${open} desafios ainda estão abertos`}. Concluir a parada mesmo assim?`, 'Concluir', false))) return;
            save({ concluida: true, concluidaEm: Date.now() }); startIfNeeded(S.get('exp', p.expId));
            { const tk = taskOf(p); if (tk && !tk.done) S.put('tasks', { ...tk, done: true, doneAt: Date.now() }); }
            const next = X.ordered(p.expId).find(x => !x.concluida);
            P.toast('Parada concluída. Seguimos viagem.');
            api.close();
            if (next) setTimeout(() => P.toast('Uma nova parada espera por você.'), 1800);
            else setTimeout(finish, 600);
            return;
          }
          if ('reopen' in b.dataset) { save({ concluida: false, concluidaEm: null }); P.toast('Parada reaberta.'); }
        });
        // respostas dos desafios: salvam sozinhas enquanto você escreve
        let tm = null;
        B.addEventListener('input', ev => {
          const k = ev.target.dataset.resp; if (!k) return;
          clearTimeout(tm); const v = ev.target.value;
          tm = setTimeout(() => { const p = p0(); if (!p) return; putStop({ ...p, desafios: (p.desafios || []).map(d => d.id === k ? { ...d, resposta: v } : d) }); }, 600);
        });
      } });
  };

  function matForm(m) {
    return `<form class="form xm-form" data-matf>
      <label class="field"><span class="field-label">Categoria</span><select name="cat">${CATS.map(([k, l]) => `<option value="${k}" ${m?.cat === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span class="field-label">Título</span><input name="tit" maxlength="140" required value="${esc(m?.titulo || '')}"></label>
      <label class="field"><span class="field-label">Autor ou responsável <small class="faint">(opcional)</small></span><input name="aut" maxlength="100" value="${esc(m?.autor || '')}"></label>
      <label class="field"><span class="field-label">Descrição <small class="faint">(opcional)</small></span><textarea name="desc" rows="2" maxlength="400">${esc(m?.descricao || '')}</textarea></label>
      <label class="field"><span class="field-label">Link <small class="faint">(opcional)</small></span><input name="link" type="text" inputmode="url" autocapitalize="off" spellcheck="false" maxlength="500" value="${esc(m?.link || '')}" placeholder="https://"></label>
      <div class="form-actions split">${m ? '<button class="btn ghost danger-t" type="button" data-mdel>Remover</button>' : ''}<span class="grow"></span><button class="btn ghost" type="button" data-cancel>Cancelar</button><button class="btn primary" type="submit">Salvar material</button></div></form>`;
  }

  /* ---------------- cartão no Painel geral ---------------- */
  X.painelCard = () => {
    const list = X.ativas().filter(e => e.status !== 'pausada').sort((a, b) => (a.status === 'navegando' ? 0 : 1) - (b.status === 'navegando' ? 0 : 1)).slice(0, 2);
    if (!list.length) return '';
    return `<section class="card exp-pcard"><div class="card-head"><span class="ch-ic" aria-hidden="true">${P.IC?.compass || '🧭'}</span><h2>${list.length > 1 ? 'Expedições' : 'Expedição'}</h2><a class="link" href="#expedicoes">Ver todas</a></div>
      ${list.map(e => { const pr = E.progress(X.ordered(e.id)); return `<button type="button" class="exp-prow" data-act="expOpen" data-id="${e.id}">
        <span class="exp-terr">${esc(e.territorio)}</span><b class="exp-prow-t">${esc(e.destino)}</b>
        ${e.status === 'rota' ? '<span class="exp-prow-m">Rota a traçar</span>' : `<span class="exp-prow-bar" role="img" aria-label="${pr.pct}% da rota"><i style="width:${pr.pct}%"></i></span><span class="exp-prow-m">${pr.pct}% · ${pr.atual ? 'próxima parada: ' + esc(pr.atual.nome) : 'todas as paradas feitas'}</span>`}</button>`; }).join('')}</section>`;
  };

  Object.assign(P.actions, {
    expOpen: el => X.go(el.dataset.id),
    expMenu: () => X.menu(),
    expStop: el => X.stop(el.dataset.id),
    expStopNew: () => X.stopForm(),
    expContinue: el => { P.toast('Sua rota continua de onde você parou.'); X.stop(el.dataset.id); },
    expResume: () => resume(),
    expAgenda: el => X.toAgenda(el.dataset.id),
    expFinish: () => finish()
  });
})();
