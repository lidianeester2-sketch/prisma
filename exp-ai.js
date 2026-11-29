/* ============================================================
   ZARPA — Expedições (entrega 4): a IA propõe, você decide
   • sugestões de destino e caminhos para territórios digitados;
   • a rota (5 a 12 Paradas) a partir das respostas da partida.
   Fluxo: aviso de privacidade (uma vez) → "traçando…" → revisão
   (renomear, tirar, reordenar, pedir outra) → Zarpar. Nada é salvo
   sem a pessoa confirmar. Materiais vêm como "onde procurar".
============================================================ */
(function () {
  const S = P.store, E = P.expCore, X = P.exp, esc = P.esc;
  const ACK = 'prisma2:expAiOk';
  // mesma função do Assistente (o ID que estiver em Assistente → Ajustes, ou o padrão)
  const fnId = () => { const ls = P.ls.get('prisma2:aiCfg', null)?.fn; return ls && ls !== 'prisma-assistente' ? ls : P.CONFIG?.aiFunction || ls || 'prisma-assistente'; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  X.aiReady = () => !!(P.sync?.user?.());

  // chamada com limite de tempo (a função do Appwrite tem o dela; aqui damos uma folga)
  const call = (payload, ms = 45000) => Promise.race([
    P.sync.execute(fnId(), payload),
    new Promise(res => setTimeout(() => res({ ok: false, erro: 'A IA demorou demais para responder. Tente de novo em instantes.' }), ms))
  ]).catch(e => ({ ok: false, erro: e?.code === 404 || /could not be found/i.test(e?.message || '') ? `Não achei a função da IA no Appwrite (ID “${fnId()}”). Em Financeiro → Assistente → ajustes (o leme), coloque o ID da função do Assistente.` : e?.message || 'Não consegui falar com a IA agora.' }));

  // aviso de privacidade: aparece uma vez, antes da primeira chamada
  const consent = () => new Promise(resolve => {
    if (P.ls.get(ACK, false)) return resolve(true);
    let ok = false;
    P.sheet({ title: 'Antes de chamar a IA', kicker: 'expedições',
      render: () => `<div class="xai-consent"><p>Para sugerir a rota, o Zarpa envia à IA (Google Gemini) <b>só o território, o destino e as respostas</b> da sua partida. Seu nome, e-mail e os outros dados do app não vão junto.</p>
        <p>No plano gratuito do Gemini, o Google pode usar esse conteúdo para melhorar o serviço. Por isso, evite escrever informações pessoais nas respostas.</p>
        <p>A IA só sugere: você revisa tudo antes de zarpar, e os materiais vêm como “onde procurar”, nunca como link inventado.</p>
        <div class="form-actions"><button class="btn ghost" type="button" data-no>Agora não</button><button class="btn primary" type="button" data-yes>Entendi, pode chamar</button></div></div>`,
      mount: api => { api.body.querySelector('[data-yes]').onclick = () => { ok = true; P.ls.set(ACK, true); api.close(); }; api.body.querySelector('[data-no]').onclick = () => api.close(); },
      onClose: () => resolve(ok) });
  });

  /* ---------------- sugestões para um território digitado ---------------- */
  X.aiOptions = async territorio => {
    if (!X.aiReady() || !(await consent())) return null;
    const r = await call({ modo: 'opcoes', territorio }, 30000);
    if (!r.ok) { P.toast(r.erro || 'A IA não respondeu agora.'); return null; }
    const o = E.parseJSON(r.texto);
    if (o?.recusa) { P.toast(String(o.recusa).slice(0, 200)); return null; }
    const v = E.validaOpcoes(o);
    if (!v) P.toast('A IA não trouxe boas sugestões agora. Siga com as opções gerais.');
    return v;
  };

  /* ---------------- traçar a rota ---------------- */
  const shipLoader = () => `<div class="xai-load" role="status" aria-live="polite">
      <svg class="xai-ship" viewBox="-60 -80 120 110" aria-hidden="true">${P.art?.ship ? P.art.ship(5, {}) : ''}<path d="${P.art?.wave ? P.art.wave(-60, 60, 22, 3, 40, 0, 30) : ''}" style="fill:var(--sc-w2)" opacity=".5"/></svg>
      <p class="xai-load-t hand">Traçando sua rota…</p><p class="xai-load-s">A IA está olhando o mapa. Leva alguns segundos.</p></div>`;

  X.aiRoute = async (expId, pedido = '') => {
    const e = S.get('exp', expId); if (!e) return;
    if (!X.aiReady()) { P.toast('Entre na sua conta em Ajustes para a IA traçar a rota.'); return; }
    if (X.paradas(expId).length) { P.toast('Esta expedição já tem rota.'); return; }
    if (!(await consent())) return;
    let api0;
    P.sheet({ title: 'Traçar a rota', kicker: esc(e.destino), render: () => shipLoader(), mount: api => { api0 = api; } });
    const payload = { modo: 'rota', territorio: e.territorio, destino: e.destino, partida: (E.PARTIDAS.find(p => p.key === e.partida)?.label || ''), interesses: e.interesses || [], minSemana: E.perWeek(e.disponibilidade), pedido };
    let r = await call(payload);
    let v = r.ok ? E.validaRota(r.texto) : null;
    if (r.ok && !v.ok && !v.recusa) { r = await call(payload); v = r.ok ? E.validaRota(r.texto) : null; }   // veio quebrada: uma nova tentativa
    if (!api0 || !P.openSheets.includes(api0)) return;   // a pessoa fechou enquanto esperava
    if (!r.ok || !v?.ok) {
      const msg = !r.ok ? r.erro : v.erro;
      api0.body.innerHTML = `<div class="xai-err"><p><b>${v?.recusa ? 'A IA não traçou essa rota.' : 'Não deu para traçar a rota agora.'}</b></p><p>${esc(msg || '')}</p>
        <div class="form-actions"><button class="btn ghost" type="button" data-hand>Traçar à mão</button>${v?.recusa ? '' : '<button class="btn primary" type="button" data-retry>Tentar de novo</button>'}</div></div>`;
      api0.body.querySelector('[data-retry]')?.addEventListener('click', () => { api0.close(); setTimeout(() => X.aiRoute(expId, pedido), 250); });
      api0.body.querySelector('[data-hand]').onclick = () => { api0.close(); setTimeout(() => X.stopForm(), 250); };
      return;
    }
    api0.close();
    setTimeout(() => review(expId, v), 240);
  };

  /* ---------------- revisão: nada vale antes de você aprovar ---------------- */
  function review(expId, v) {
    const e = S.get('exp', expId);
    let list = v.paradas.map(p => ({ ...p, _k: uid() }));
    let open = null;
    const tot = () => list.reduce((n, p) => n + (p.minutos || 0), 0);
    P.sheet({ title: 'Sua rota proposta', kicker: `revise antes de zarpar · ${esc(e.destino)}`, wide: true, cls: 'xai-rev',
      render: () => `<div class="xai-r">
        ${v.resumo ? `<p class="xai-sum hand">${esc(v.resumo)}</p>` : ''}
        <p class="xai-meta">${list.length} paradas${tot() ? ` · cerca de ${E.fmtMin(tot())} de estudo` : ''}${E.perWeek(e.disponibilidade) && tot() ? ` · umas ${Math.max(1, Math.round(tot() / E.perWeek(e.disponibilidade)))} semana(s) no seu ritmo` : ''}</p>
        <ol class="xai-list">${list.map((p, i) => `<li class="xai-it ${open === p._k ? 'open' : ''}">
          <span class="xai-n" aria-hidden="true">${i + 1}</span>
          <div class="xai-body"><label class="sr-only" for="xn-${p._k}">Nome da parada ${i + 1}</label><input id="xn-${p._k}" class="xai-name" data-name="${p._k}" maxlength="80" value="${esc(p.nome)}">
            <p class="xai-obj">${esc(p.objetivo || p.descricao)}</p>
            <button type="button" class="link xai-more" data-open="${p._k}" aria-expanded="${open === p._k}">${open === p._k ? 'Esconder detalhes' : `Ver detalhes · ${p.conteudos.length} conteúdo${p.conteudos.length === 1 ? '' : 's'}${p.minutos ? ` · ${E.fmtMin(p.minutos)}` : ''}`}</button>
            ${open === p._k ? `<div class="xai-det">${p.descricao ? `<p>${esc(p.descricao)}</p>` : ''}${p.conteudos.length ? `<p><b>Conteúdos:</b> ${p.conteudos.map(esc).join(' · ')}</p>` : ''}
              ${p.materiais.length ? `<p><b>Materiais de bordo:</b></p><ul>${p.materiais.map(m => `<li>${esc(X.CATS.find(c => c[0] === m.cat)?.[1] || 'Outros')}: ${esc(m.titulo)}${m.autor ? ` (${esc(m.autor)})` : ''}</li>`).join('')}</ul>` : ''}
              ${p.desafios.length ? `<p><b>Desafios de bordo:</b></p><ul>${p.desafios.map(d => `<li>${esc(d.enunciado)}</li>`).join('')}</ul>` : ''}</div>` : ''}</div>
          <div class="xai-tools"><button class="icon-btn" type="button" data-up="${p._k}" aria-label="Mover a parada ${i + 1} para antes" ${i ? '' : 'disabled'}>↑</button><button class="icon-btn" type="button" data-down="${p._k}" aria-label="Mover a parada ${i + 1} para depois" ${i < list.length - 1 ? '' : 'disabled'}>↓</button><button class="icon-btn" type="button" data-rm="${p._k}" aria-label="Tirar a parada ${i + 1} da rota">✕</button></div></li>`).join('')}</ol>
        <details class="xai-again"><summary>Pedir outra rota</summary><form data-again class="form"><label class="field"><span class="field-label">O que mudar? <small class="faint">(opcional)</small></span><input name="p" maxlength="300" placeholder="Ex.: mais prática, menos teoria"></label><div class="form-actions"><button class="btn ghost" type="submit">Pedir outra</button></div></form></details>
        <p class="xai-note">Os materiais de bordo e os desafios de cada parada são preparados pela IA quando você abrir a parada, com mais cuidado um por um. Depois de zarpar, tudo continua editável.</p>
        <div class="form-actions"><button class="btn primary xai-go" type="button" data-go ${list.length ? '' : 'disabled'}>Zarpar com esta rota</button></div></div>`,
      mount: api => {
        const B = api.body;
        B.querySelector('[data-again]').onsubmit = ev => { ev.preventDefault(); const pd = ev.target.p.value.trim(); api.close(); setTimeout(() => X.aiRoute(expId, pd), 250); };
        if (B._r) return; B._r = true;
        B.addEventListener('input', ev => { const k = ev.target.dataset.name; if (k) { const p = list.find(x => x._k === k); if (p) p.nome = ev.target.value; } });
        B.addEventListener('click', ev => {
          const b = ev.target.closest('button'); if (!b) return;
          const idx = k => list.findIndex(x => x._k === k);
          if (b.dataset.open) { open = open === b.dataset.open ? null : b.dataset.open; api.refresh(); B.querySelector(`[data-open="${b.dataset.open}"]`)?.focus(); return; }
          if (b.dataset.up || b.dataset.down) { const k = b.dataset.up || b.dataset.down, i = idx(k), j = i + (b.dataset.up ? -1 : 1); [list[i], list[j]] = [list[j], list[i]]; api.refresh(); B.querySelector(`[data-${b.dataset.up ? 'up' : 'down'}="${k}"]:not([disabled])`)?.focus(); return; }
          if (b.dataset.rm) { list.splice(idx(b.dataset.rm), 1); api.refresh(); return; }
          if ('go' in b.dataset) {
            const names = list.map(p => p.nome.trim());
            if (names.some(n => !n)) return P.toast('Toda parada precisa de um nome.');
            if (X.paradas(expId).length) { api.close(); return P.toast('Esta expedição já tem rota.'); }
            const ids = list.map(() => 'xp' + uid());
            list.forEach((p, i) => S.put('exp_parada', { id: ids[i], expId, ordem: i + 1, nome: p.nome.trim(), objetivo: p.objetivo, descricao: p.descricao, conteudos: p.conteudos, minutos: p.minutos,
              materiais: p.materiais.map(m => ({ id: 'm' + uid(), cat: m.cat, titulo: m.titulo, autor: m.autor, descricao: m.descricao, busca: m.busca, link: '', visto: false, ia: true })),
              desafios: p.desafios.map(d => ({ id: 'd' + uid(), tipo: d.tipo, enunciado: d.enunciado, resposta: '', feito: false })), concluida: false, ia: true, detalhada: false }));
            setTimeout(() => X.aiDetail(ids[0]), 400);   // já prepara a primeira parada enquanto a pessoa olha a rota
            S.put('exp', { ...S.get('exp', expId), status: 'navegando', zarpouEm: Date.now(), rotaIA: true, rotaResumo: v.resumo || '' });
            api.close(); P.toast('Sua expedição começou.');
          }
        });
      } });
  }


  /* ---------------- materiais e desafios de uma parada (um pedido por parada) ---------------- */
  const det = X._det = {};   // id da parada → 'loading' | mensagem de erro
  const refresh = () => P.openSheets.forEach(sh => sh.refreshOnChange && sh.refresh());
  X.aiDetail = async (stopId, { mais = false } = {}) => {
    const p = S.get('exp_parada', stopId); if (!p || det[stopId] === 'loading') return;
    if (!X.aiReady() || !P.ls.get(ACK, false)) return;
    const e = S.get('exp', p.expId); if (!e) return;
    det[stopId] = 'loading'; refresh();
    const r = await call({ modo: 'detalhar', territorio: e.territorio, destino: e.destino, partida: (E.PARTIDAS.find(x => x.key === e.partida)?.label || ''), interesses: e.interesses || [], minSemana: E.perWeek(e.disponibilidade),
      parada: { nome: p.nome, objetivo: p.objetivo, descricao: p.descricao, conteudos: p.conteudos || [] }, rota: X.ordered(p.expId).map(x => x.nome), jaTem: (p.materiais || []).map(m => m.titulo) }, 40000);
    const v = r.ok ? E.validaDetalhe(r.texto) : { ok: false, erro: r.erro };
    const cur = S.get('exp_parada', stopId); if (!cur) { delete det[stopId]; return; }
    if (!v.ok) { det[stopId] = v.erro || 'A IA não respondeu agora.'; refresh(); return; }
    delete det[stopId];
    const have = new Set((cur.materiais || []).map(m => E.norm(m.titulo)));
    const novos = v.materiais.filter(m => !have.has(E.norm(m.titulo))).map(m => ({ id: 'm' + uid(), ...m, link: '', visto: false, ia: true }));
    const haveD = new Set((cur.desafios || []).map(d => E.norm(d.enunciado)));
    const novosD = mais && (cur.desafios || []).length >= 3 ? [] : v.desafios.filter(d => !haveD.has(E.norm(d.enunciado))).map(d => ({ id: 'd' + uid(), ...d, resposta: '', feito: false }));
    S.put('exp_parada', { ...cur, materiais: (cur.materiais || []).concat(novos), desafios: (cur.desafios || []).concat(novosD), detalhada: true });
    if (mais) P.toast(novos.length ? `${novos.length} materia${novos.length === 1 ? 'l novo' : 'is novos'} a bordo.` : 'A IA não achou materiais diferentes desta vez.');
  };
  // abrir uma parada traçada pela IA que ainda não foi preparada
  X.aiAuto = stopId => { const p = S.get('exp_parada', stopId); if (p?.ia && !p.detalhada && !det[stopId]) X.aiDetail(stopId); };
  // aviso no topo das abas Materiais e Desafios
  X.detBox = (p, tab) => {
    const st = det[p.id];
    if (st === 'loading') return `<div class="xdet load" role="status"><span class="xdet-dot" aria-hidden="true"></span>A IA está preparando os ${tab === 'materiais' ? 'materiais de bordo' : 'desafios de bordo'} desta parada…</div>`;
    if (st) return `<div class="xdet err"><span>${esc(st)}</span><button class="link" type="button" data-act="expDetail" data-id="${p.id}">Tentar de novo</button></div>`;
    if (p.ia && p.detalhada && tab === 'materiais' && X.aiReady()) return `<button class="link xdet-more" type="button" data-act="expDetailMore" data-id="${p.id}">✦ Pedir mais materiais à IA</button>`;
    if (p.ia && !p.detalhada && !X.aiReady()) return '<div class="xdet">Entre na sua conta para a IA preparar esta parada. Você também pode adicionar materiais à mão.</div>';
    return '';
  };

  Object.assign(P.actions, { expDetail: el => X.aiDetail(el.dataset.id), expDetailMore: el => X.aiDetail(el.dataset.id, { mais: true }), expAI: () => { const id = P.ui.expCur; if (id) X.aiRoute(id); } });
})();
