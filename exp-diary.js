/* ============================================================
   ZARPA — Expedições (entrega 3): Seu diário de bordo
   Registros de cada expedição, opcionalmente ligados a uma Parada.
   Seis perguntas guiam a escrita; só as respondidas aparecem.
   Ficam na coleção exp_diario (sincroniza com a sua conta).
============================================================ */
(function () {
  const S = P.store, X = P.exp, esc = P.esc;
  const uid = () => Math.random().toString(36).slice(2, 10);
  const CAMPOS = [
    ['aprendi', 'O que aprendi?'],
    ['chamou', 'O que mais chamou minha atenção?'],
    ['descobertas', 'Quais foram minhas descobertas?'],
    ['duvidas', 'Quais dúvidas surgiram?'],
    ['ideias', 'Que ideias tive?'],
    ['aplicar', 'Como posso aplicar esse conhecimento?']
  ];
  X.DIARIO = CAMPOS;
  X.diario = expId => S.all('exp_diario').filter(r => r.expId === expId && !r.deleted).sort((a, b) => (b.criadoEm || 0) - (a.criadoEm || 0));
  const filled = r => CAMPOS.filter(([k]) => String(r[k] || '').trim());
  const dataTxt = ts => { const d = new Date(ts); return `${d.getDate()} de ${P.MONTHS[d.getMonth()]}${d.getFullYear() !== new Date().getFullYear() ? ' de ' + d.getFullYear() : ''}`; };
  const stopName = id => { const p = id && S.get('exp_parada', id); return p && !p.deleted ? p.nome : ''; };
  let filtro = null;   // parada escolhida no filtro da lista (some ao sair da tela)

  /* ---------------- bloco na página da expedição ---------------- */
  P.views.expDiaryBlock = e => {
    const all = X.diario(e.id);
    const stops = [...new Set(all.map(r => r.paradaId).filter(id => stopName(id)))];
    if (filtro && !stops.includes(filtro)) filtro = null;
    const list = filtro ? all.filter(r => r.paradaId === filtro) : all;
    return `<section class="exp-sec xdi">
      <div class="xdi-h"><div><h2 class="xdi-t">Seu diário de bordo</h2><p class="xdi-d">Registre descobertas, ideias e aprendizados encontrados pelo caminho.</p></div>
        <button class="btn primary small" type="button" data-act="expDiaryNew">Novo registro</button></div>
      ${stops.length > 1 ? `<div class="chips compact" role="group" aria-label="Filtrar registros por parada"><button type="button" class="chip ${!filtro ? 'on' : ''}" aria-pressed="${!filtro}" data-act="expDiaryFilter" data-id="">Todos</button>${stops.map(id => `<button type="button" class="chip ${filtro === id ? 'on' : ''}" aria-pressed="${filtro === id}" data-act="expDiaryFilter" data-id="${id}">${esc(stopName(id))}</button>`).join('')}</div>` : ''}
      ${list.length ? `<ul class="xdi-list">${list.map(r => { const f = filled(r), first = f[0]; return `<li><button type="button" class="xdi-card" data-act="expDiaryOpen" data-id="${r.id}">
          <span class="xdi-date hand">${dataTxt(r.criadoEm)}</span>${stopName(r.paradaId) ? `<span class="xdi-stop">${esc(stopName(r.paradaId))}</span>` : ''}
          ${first ? `<span class="xdi-q">${esc(first[1])}</span><span class="xdi-a hand">${esc(String(r[first[0]]).slice(0, 180))}</span>` : ''}
          <span class="xdi-n">${f.length} de 6 perguntas</span></button></li>`; }).join('')}</ul>`
        : `<p class="xdi-empty hand">${all.length ? 'Nenhum registro nesta parada.' : 'Página em branco. O primeiro registro pode ser curto.'}</p>`}
    </section>`;
  };

  /* ---------------- escrever / editar ---------------- */
  X.diaryForm = (expId, { id = null, paradaId = null } = {}) => {
    const r0 = id ? S.get('exp_diario', id) : null;
    const e = S.get('exp', expId); if (!e) return;
    const stops = X.ordered(expId);
    const pid = r0 ? r0.paradaId : paradaId;
    P.sheet({ title: r0 ? 'Editar registro' : 'Novo registro', kicker: `diário de bordo · ${esc(e.destino)}`, wide: true, cls: 'paper-sheet xdi-sheet',
      render: () => `<form class="xdi-form" data-f>
        ${stops.length ? `<label class="field xdi-sel"><span class="field-label">Parada <small class="faint">(opcional)</small></span><select name="parada"><option value="">Toda a expedição</option>${stops.map((p, i) => `<option value="${p.id}" ${pid === p.id ? 'selected' : ''}>Parada ${i + 1} · ${esc(p.nome)}</option>`).join('')}</select></label>` : ''}
        ${CAMPOS.map(([k, q]) => `<label class="xdi-f"><span class="xdi-fq">${q}</span><textarea name="${k}" rows="2" maxlength="3000" class="hand">${esc(r0?.[k] || '')}</textarea></label>`).join('')}
        <div class="form-actions split">${r0 ? '<button class="btn ghost danger-t" type="button" data-del>Excluir</button>' : ''}<span class="grow"></span><button class="btn primary" type="submit">Guardar no diário</button></div></form>`,
      mount: api => {
        const f = api.body.querySelector('[data-f]');
        const grow = t => { t.style.height = 'auto'; t.style.height = Math.min(420, t.scrollHeight + 2) + 'px'; };
        f.querySelectorAll('textarea').forEach(t => { grow(t); t.addEventListener('input', () => grow(t)); });
        setTimeout(() => f.querySelector('textarea')?.focus({ preventScroll: true }), 80);
        f.onsubmit = ev => {
          ev.preventDefault();
          const data = Object.fromEntries(CAMPOS.map(([k]) => [k, f[k].value.trim()]));
          if (!Object.values(data).some(Boolean)) return P.toast('Responda pelo menos uma pergunta.');
          const rec = { ...(r0 || { id: 'dr' + uid(), expId, criadoEm: Date.now() }), ...data, paradaId: f.parada ? (f.parada.value || null) : null, editadoEm: Date.now() };
          S.put('exp_diario', rec); api.close(); P.toast(r0 ? 'Registro atualizado.' : 'Registro guardado no diário de bordo.');
        };
        const d = api.body.querySelector('[data-del]');
        if (d) d.onclick = async () => { if (!(await P.ask('Excluir este registro do diário?', 'Excluir', true))) return; const u = S.remove('exp_diario', r0.id); api.close(); P.openSheets.filter(s => s.el.querySelector('.xdi-view')).forEach(s => s.close()); P.toast('Registro excluído.', { undo: u }); };
      } });
  };

  /* ---------------- ler um registro (página do diário) ---------------- */
  X.diaryView = id => {
    const r0 = S.get('exp_diario', id); if (!r0) return;
    P.sheet({ title: dataTxt(r0.criadoEm), kicker: 'diário de bordo', wide: true, cls: 'paper-sheet', live: true,
      render: api => {
        const r = S.get('exp_diario', id); if (!r || r.deleted) { setTimeout(() => api.close(), 0); return ''; }
        const sn = stopName(r.paradaId);
        return `<article class="notepad xdi-view">
          <div class="np-date hand">${sn ? `Parada: ${esc(sn)}` : 'Toda a expedição'}${r.editadoEm && r.editadoEm - r.criadoEm > 60000 ? ` · editado em ${dataTxt(r.editadoEm)}` : ''}</div>
          ${filled(r).map(([k, q]) => `<section class="xdi-sec"><h3 class="xdi-vq">${q}</h3><div class="np-text hand">${esc(r[k]).split(/\n{2,}/).map(b => `<p>${b.replace(/\n/g, '<br>')}</p>`).join('')}</div></section>`).join('')}
        </article>
        <div class="form-actions split"><button class="btn ghost danger-t" type="button" data-del>Excluir</button><span class="grow"></span><button class="btn primary" type="button" data-edit>✎ Editar</button></div>`;
      },
      mount: api => {
        const r = S.get('exp_diario', id);
        api.body.querySelector('[data-edit]')?.addEventListener('click', () => { api.close(); setTimeout(() => X.diaryForm(r.expId, { id }), 230); });
        api.body.querySelector('[data-del]')?.addEventListener('click', async () => { if (!(await P.ask('Excluir este registro do diário?', 'Excluir', true))) return; const u = S.remove('exp_diario', id); api.close(); P.toast('Registro excluído.', { undo: u }); });
      } });
  };

  Object.assign(P.actions, {
    expDiaryNew: () => { const id = P.ui.expCur; if (id) X.diaryForm(id); },
    expDiaryOpen: el => X.diaryView(el.dataset.id),
    expDiaryFilter: el => { filtro = el.dataset.id || null; P.render(); },
    expDiaryStop: el => X.diaryForm(el.dataset.exp, { paradaId: el.dataset.id })
  });
  addEventListener('hashchange', () => { if (location.hash !== '#expedicao') filtro = null; });
})();
