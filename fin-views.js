/* ============================================================
   FINANCEIRO+ — telas: Painel, Orçamento, Lançamentos, Mais
   e a tela de PIN.
============================================================ */
(function () {
  const S = P.store, C = P.finCore, F = P.fin, esc = P.esc;
  P.mounts = P.mounts || {};
  P.ui.finKind = P.ui.finKind || 'all';
  P.ui.finStatus = P.ui.finStatus || 'all';
  P.ui.finPeriod = P.ui.finPeriod || 'ciclo';

  // "vence 10/11", "venceu 02/11", "até 06/12" (sem data definida) ou "teto · usado X de Y"
  const envTxt = t => { const u = C.envUsed(t, F.txs()); return `teto do ciclo · usado ${F.money(u)} de ${F.money(t.amount)}${u > t.amount ? ` · <b class="st-pendente">passou ${F.money(u - t.amount)}</b>` : ''}`; };
  const dueTxt = (t, today) => t.envelope ? envTxt(t)
    : t.noDue ? `sem data · até ${F.date(t.date)}` : t.date < today ? `<b class="st-pendente">venceu</b> ${F.date(t.date)}` : `vence ${F.date(t.date)}`;
  const cert = c => `<span class="cert cert-${c}">${c}</span>`;
  const bar = (pct, tone = '') => `<div class="bar ${tone}"><div style="width:${Math.max(0, Math.min(100, pct))}%"></div></div>`;

  const txRow = t => {
    const st = F.status(t), cat = F.cat(t.categoryId), acc = F.acc(t.accountId), to = F.acc(t.toAccountId);
    const sign = t.kind === 'receita' || (t.kind === 'ajuste' && t.sign !== 'saida') ? 1 : t.kind === 'transferencia' ? 0 : -1;
    const meta = t.kind === 'transferencia' ? `${acc?.name || '?'} → ${to?.name || '?'}` : [cat?.name, acc?.name, t.kind === 'despesa' ? F.METHODS[t.method] : null].filter(Boolean).join(' · ');
    return `<button type="button" class="row as-btn fin-row st-row-${st}" data-act="finTx" data-id="${t.id}">
      <span class="fin-dot k-${t.kind}" aria-hidden="true"></span>
      <span class="row-main as-text"><span class="row-title">${esc(t.desc)}</span><span class="row-meta">${esc(meta)}${st !== 'realizado' ? ` · <b class="st-${st}">${(F.STATUS_LABEL[st] || st)}</b>` : ''}${t.certainty === 'estimado' ? ' · estimado' : ''}</span></span>
      <span class="fin-amt ${sign > 0 ? 'in' : ''} ${st === 'cancelado' ? 'cancel' : ''}">${sign === 0 ? F.money(t.amount) : F.money(sign * t.amount, { plus: sign > 0 })}</span>
    </button>`;
  };

  /* ---------------- PIN ---------------- */
  const lockView = () => {
    const first = !F.hasPin();
    return `<div class="pin-screen">
      <img src="icon-192.png" alt="" width="56" height="56">
      <h1>Financeiro+</h1>
      <p class="lede">${first ? 'Crie um PIN de 4 dígitos para proteger esta parte do Zarpa.' : 'Digite seu PIN.'}</p>
      <form class="pin-form" data-pin>
        <input id="fin-pin" name="pin" type="password" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" placeholder="••••" aria-label="PIN" required>
        ${first ? '<input id="fin-pin2" name="pin2" type="password" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" placeholder="repita" aria-label="Repita o PIN" required>' : ''}
        <p class="form-error" hidden></p>
        <button class="btn primary" type="submit">${first ? 'Criar PIN' : 'Entrar'}</button>
      </form>
      ${first ? '<p class="hint">O PIN fica só neste aparelho.</p>' : '<button class="link" type="button" data-forgot>Esqueci o PIN</button>'}
      <button class="link quiet-link" type="button" data-act="switchSpace">← Voltar ao Zarpa</button>
    </div>`;
  };
  const lockMount = root => {
    const f = root.querySelector('[data-pin]'); if (!f) return;
    const err = m => { const p = f.querySelector('.form-error'); p.textContent = m; p.hidden = false; };
    setTimeout(() => root.querySelector('#fin-pin')?.focus(), 50);
    const pin = root.querySelector('#fin-pin');
    if (F.hasPin()) pin.oninput = () => { if (pin.value.length === 4) f.requestSubmit(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const v = f.pin.value;
      if (!/^\d{4}$/.test(v)) return err('O PIN tem 4 números.');
      if (!F.hasPin()) {
        if (v !== f.pin2.value) return err('Os dois PINs não são iguais.');
        await F.setPin(v); P.render(); return;
      }
      const r = await F.checkPin(v);
      if (r.ok) { P.render(); return; }
      f.pin.value = '';
      err(r.wait ? `Muitas tentativas. Espere ${r.wait} segundos.` : `PIN incorreto. ${r.left} tentativa${r.left === 1 ? '' : 's'} antes de uma pausa.`);
    };
    const fg = root.querySelector('[data-forgot]');
    if (fg) fg.onclick = async () => {
      const logged = !!P.sync?.user();
      const msg = logged
        ? 'Para proteger seus dados, isto apaga o PIN e os dados financeiros DESTE aparelho e sai da sua conta. Eles continuam na nuvem: entre de novo em Ajustes → Sincronização (com a sua senha) e eles voltam. Depois você cria um PIN novo.'
        : 'Você não está com a sincronização ligada, então os dados financeiros existem só neste aparelho. Isto apaga o PIN E esses dados, sem volta. Continuar?';
      if (!(await P.ask(msg, logged ? 'Apagar e sair' : 'Apagar tudo'))) return;
      await F.forgotPin(); P.toast('PIN apagado.'); P.go('ajustes');
    };
  };

  /* ============================================================
     PAINEL
  ============================================================ */
  P.views.fin = () => {
    F.ensureSeeds();
    let s = F.snap(); F.ensureOccurrences(s.cycle.start, s.cycle.end); s = F.snap();
    const st = S.settings(), today = P.today();
    const h = new Date().getHours(), greet = h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const prof = F.profile();
    const needsOpening = F.accounts().filter(a => a.openingSet === false);
    const tone = s.canSpend < 0 ? 'bad' : s.canSpend < prof.income * 0.05 ? 'warn' : 'ok';
    const endTxt = F.date(s.cycle.end);
    const overdue = s.committedItems.filter(t => t.date < today && !t.envelope);

    // alertas (no máximo 3, sem julgamento)
    const alerts = [];
    if (s.canSpend < 0) alerts.push(['bad', `O dinheiro disponível não cobre as contas até ${endTxt}. Faltam ${F.money(-s.canSpend)}. Vale olhar as contas previstas e ver o que pode esperar.`]);
    if (overdue.length) alerts.push(['warn', `${overdue.length} conta${overdue.length > 1 ? 's' : ''} já venceu e continua como prevista. Se já pagou, é só marcar como paga.`]);
    if (s.week && s.week.spent > s.week.limit && !(s.week.ackOver >= s.week.spent)) alerts.push(['warn', `${s.week.label === 'Ciclo inteiro' ? 'O dia a dia do ciclo' : s.week.label} passou ${F.money(s.week.spent - s.week.limit)} do previsto. Dá para decidir o que fazer com o excesso.`]);
    if (s.daysLeft > 0 && s.daysLeft <= 7) alerts.push(['info', `Faltam ${s.daysLeft} dia${s.daysLeft === 1 ? '' : 's'} para o salário (${F.date(s.cycle.nextPay)}). Se ele cair antes, dá para iniciar o ciclo novo no mesmo dia.`]);
    if (s.cycle.projected && s.cycle.start <= today && C.diffDays(s.cycle.start, today) <= 5 && !F.txs().some(t => t.categoryId === 'cat-salario' && t.status === 'realizado' && t.date >= s.cycle.start)) alerts.push(['info', `O salário estava previsto para ${F.date(s.cycle.start)}. Quando cair, registre para montar o plano do ciclo.`]);
    const lastConc = S.all('fin_conc').sort((a, b) => b.date.localeCompare(a.date))[0];
    if (F.txs().length > 5 && (!lastConc || C.diffDays(lastConc.date, today) > 7)) alerts.push(['info', 'Faz mais de uma semana que você não confere o saldo com o banco. Leva 30 segundos.']);

    return `
    <header class="page-head big-head fin-head">
      <span class="head-date">${P.DOW_LONG[new Date().getDay()]}, ${new Date().getDate()} de ${P.MONTHS[new Date().getMonth()]} · ciclo ${F.date(s.cycle.start)}–${endTxt}</span>
      <div class="fin-title-row"><h1>Finanças</h1>
        <div class="fin-tools"><button class="icon-btn" type="button" data-act="finHide" aria-label="${F.hidden() ? 'Mostrar valores' : 'Esconder valores'}">${F.hidden() ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'}</button><button class="icon-btn" type="button" data-act="finLock" aria-label="Bloquear"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></button></div></div>
    </header>

    ${needsOpening.length ? `<section class="block onboard"><div class="block-head"><h2>Comece por aqui</h2></div>
      <ol class="steps">
        <li><button type="button" class="link" data-act="finAccount" data-id="${needsOpening[0].id}">Informe o saldo de hoje da conta ${esc(needsOpening[0].name)}</button></li>
        <li><button type="button" class="link" data-act="finRecs">Cadastre suas contas fixas</button> (aluguel, luz, academia, assinaturas)</li>
        <li>Quando o salário cair, lance em <b>+ Lançar</b> e o app monta o plano do ciclo</li>
      </ol></section>` : ''}

    <section class="fin-hero tone-${tone}">${P.art?.vault ? `<span class="hero-art" aria-hidden="true">${P.art.vault()}</span>` : ''}
      <span class="eyebrow">Quanto posso gastar até ${endTxt}</span>
      <div class="fin-big">${F.money(s.canSpend)}</div>
      <div class="fin-sub">${s.canSpend > 0 ? `≈ ${F.money(s.perDay)} por dia · ` : ''}${s.daysLeft} dia${s.daysLeft === 1 ? '' : 's'} até o salário (${F.date(s.cycle.nextPay)})</div>

      <details class="calc">
        <summary>Como calculei</summary>
        <div class="calc-table">
          <div><span>Saldo real nas contas do disponível ${cert('confirmado')}</span><b>${F.money(s.real)}</b></div>
          <div><span>− Reservado (reserva de segurança do ciclo)</span><b>${F.money(-s.reserved)}</b></div>
          <div><span>− Comprometido até ${endTxt} (${s.committedItems.length} conta${s.committedItems.length === 1 ? '' : 's'}) ${s.committedItems.some(t => t.certainty === 'estimado') ? cert('estimado') : ''}</span><b>${F.money(-s.committed)}</b></div>
          <div class="calc-total"><span>= Posso gastar</span><b>${F.money(s.canSpend)}</b></div>
        </div>
        ${s.toReceive ? `<p class="hint">A receber até lá, não incluído: ${F.money(s.toReceive)}.</p>` : ''}
        <ul class="premissas">${s.premissas.map(p => `<li>${esc(p)}</li>`).join('')}</ul>
      </details>
    </section>
    <div class="smart-grid two" role="group" aria-label="Contas">
      <button type="button" class="smart k-ok" data-act="finAccounts"><span class="sm-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/></svg></span><b>${F.money(s.real)}</b><small>Nas contas</small></button>
      <button type="button" class="smart k-orange" data-act="go" data-to="fin-orcamento"><span class="sm-ico"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg></span><b>${F.money(s.committed)}</b><small>Contas até o salário</small></button>
    </div>
    <button type="button" class="mir-entry" data-act="finMirror"><span><b>Espelho do mês</b><small>Como o mês termina, limite do cartão e “e se eu comprar?”</small></span><span aria-hidden="true">›</span></button>
    ${F.debtEntry ? F.debtEntry() : ''}

    <div class="cols">
      <section class="block main-col">
        <div class="block-head"><h2>${F.blockSize(s.weeks) === 0 ? 'Dia a dia' : F.blk(s.weeks).One}</h2>${s.week ? `<span class="faint small">${F.date(s.week.start)}–${F.date(s.week.end)}</span>` : ''}<button class="link" type="button" data-act="go" data-to="fin-orcamento">Orçamento →</button></div>
        ${F.blockSeg()}
        ${s.week ? `<div class="week-card ${s.week.spent > s.week.limit ? 'over' : ''}">
            <div class="week-nums"><div><span>Gasto</span><b>${F.money(s.week.spent)}</b></div><div><span>Limite</span><b>${F.money(s.week.limit)}</b></div><div><span>${s.week.spent > s.week.limit ? 'Passou' : 'Restam'}</span><b>${F.money(Math.abs(s.week.limit - s.week.spent))}</b></div></div>
            ${bar(s.week.limit ? s.week.spent / s.week.limit * 100 : 100, s.week.spent > s.week.limit ? 'over' : '')}
            <p class="hint">${s.week.label} · só gastos do dia a dia</p></div>`
          : `<div class="empty"><strong>Sem plano do ciclo ainda.</strong><span>Quando o salário cair, lance em + Lançar e o app monta o plano do ciclo${F.blockDaysPref() ? ' dividido ' + (F.blockDaysPref() === 14 ? 'por quinzena' : 'por semana') : ''}.</span></div>`}

        ${(() => {
          const showNext = s.daysLeft <= 7 || !s.committedItems.length;
          let next = [];
          if (showNext) { const nx = F.cycleAt(1); F.ensureOccurrences(nx.start, nx.end); next = F.summary({ start: nx.start, end: nx.end }).pending.filter(t => !t.envelope || t.remaining); next.cycle = nx; }
          const row = t => `<div class="row fin-row ${t.date < today && !t.noDue ? 'late' : ''}">
            <button type="button" class="row-main" data-act="finTx" data-id="${t.id}"><span class="row-title">${esc(t.desc)}</span><span class="row-meta">${dueTxt(t, today)}${t.certainty === 'estimado' ? ' · estimado' : ''}</span></button>
            <span class="fin-amt">${F.money(t.remaining ?? t.amount)}</span>${t.envelope ? '' : `<button class="btn ghost small" type="button" data-act="finPay" data-id="${t.id}" aria-label="Pagar ${esc(t.desc)}, ${F.money(t.remaining ?? t.amount)}">Pagar</button>`}</div>`;
          const nTotal = next.reduce((a, t) => a + (t.remaining ?? t.amount), 0);
          return `<div class="block-head sub"><h3>Próximas contas</h3><span class="count">${s.committedItems.length}</span>${s.committedItems.length > 4 ? '<button class="link" type="button" data-act="go" data-to="fin-orcamento">Ver todas →</button>' : ''}</div>
          <div class="list">${s.committedItems.length ? s.committedItems.slice(0, 4).map(row).join('') : `<div class="empty"><strong>Nenhuma conta até o salário.</strong>${next.length ? '' : '<span>Cadastre aluguel, luz e assinaturas em Ajustes → Finanças → Contas fixas.</span>'}</div>`}</div>
          ${next.length ? `<div class="block-head sub"><h3>A partir do salário (${F.date(next.cycle.start)})</h3><span class="count">${next.length}</span><button class="link" type="button" data-act="finNextCycle">Ver todas →</button></div>
          <p class="hint next-total">${F.money(nTotal)} em contas no próximo ciclo.</p>
          <div class="list">${next.slice(0, 3).map(row).join('')}</div>` : ''}`;
        })()}
      </section>

      <aside class="side-col">
        ${alerts.length ? `<section class="block"><div class="alerts">${alerts.slice(0, 1).map(([k, m]) => `<div class="alert a-${k}">${esc(m)}${k === 'warn' && /passou/.test(m) && s.week ? ` <button class="link" type="button" data-act="finOver" data-i="${s.weeks.indexOf(s.week)}">Decidir agora →</button>` : ''}${/cair antes/.test(m) ? ' <button class="link" type="button" data-act="finEarly">Recebi o salário antes →</button>' : ''}</div>`).join('')}</div></section>` : ''}
        ${(() => { const fresh = C.diffDays(s.cycle.start, today) < 7, c = fresh ? F.cycleAt(-1) : s.cycle;
          const r = C.cycleReport(F.state(), { start: c.start, end: c.end }, null, today);
          return `<section class="block"><button type="button" class="rep-link" data-act="finReport">
            <span class="eyebrow">${fresh && r.count ? 'O relatório do ciclo que fechou está pronto' : 'Relatório do ciclo'}</span>
            <b>${r.count ? `Você gastou ${F.money(r.total)}` : 'Ainda sem gastos pagos'}</b>
            <small>${r.top ? `Onde mais foi: ${esc(r.top.name)} (${F.money(r.top.total)})` : 'Veja onde o dinheiro vai'} →</small></button></section>`; })()}
      </aside>
    </div>`;
  };

  /* ============================================================
     ORÇAMENTO (ciclo)
  ============================================================ */
  const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const ymTxt = ym => { const [y, m] = ym.split('-'); return `${MONTHS_SHORT[+m - 1]}/${y.slice(2)}`; };
  P.ui.finCycleOfs = P.ui.finCycleOfs || 0;

  P.views['fin-orcamento'] = () => {
    F.ensureSeeds();
    const ofs = P.ui.finCycleOfs || 0;
    let s = F.snap(); F.ensureOccurrences(s.cycle.start, s.cycle.end);
    const c0 = F.cycleAt(ofs); if (ofs) F.ensureOccurrences(c0.start, c0.end);
    s = F.snap();
    const c = ofs ? c0 : s.cycle, today = P.today();
    const sum = F.summary({ start: c.start, end: c.end });
    const label = ofs === 0 ? 'Ciclo atual' : ofs === 1 ? 'Próximo ciclo' : ofs === -1 ? 'Ciclo anterior' : ofs > 0 ? `Daqui a ${ofs} ciclos` : `${-ofs} ciclos atrás`;
    const carnes = F.parcs().filter(p => !p.deleted && p.type === 'carne');
    const cardParcs = F.parcs().filter(p => !p.deleted && !p.canceled && p.type === 'cartao' && C.installments(p).some(i => i.month >= c.start.slice(0, 7)));
    const futureByMonth = {}; sum.cardFuture.forEach(i => (futureByMonth[i.month] = futureByMonth[i.month] || []).push(i));

    // linha compacta: o grupo já diz quando vence, então a linha só mostra o essencial
    const pendRow = t => `<div class="row fin-row compact ${t.date < today && !t.envelope && !t.noDue ? 'late' : ''}">
        <button type="button" class="row-main" data-act="finTx" data-id="${t.id}"><span class="row-title">${esc(t.desc)}</span><span class="row-meta">${esc(F.cat(t.categoryId)?.name || '')}${t.envelope ? ' · ' + dueTxt(t, today) : t.noDue ? '' : ' · ' + F.date(t.date)}${t.certainty === 'estimado' ? ' · estimado' : ''}</span></button>
        <span class="fin-amt">${F.money(t.remaining)}</span>${t.envelope ? '' : `<button class="btn ghost small" type="button" data-act="finPay" data-id="${t.id}" aria-label="Pagar ${esc(t.desc)}, ${F.money(t.remaining ?? t.amount)}">Pagar</button>`}</div>`;
    const in7 = C.addDays(today, 7);
    const groups = [
      ['Vencidas', sum.pending.filter(t => !t.envelope && !t.noDue && t.date < today)],
      ['Vencem nos próximos 7 dias', sum.pending.filter(t => !t.envelope && !t.noDue && t.date >= today && t.date <= in7)],
      ['Depois', sum.pending.filter(t => !t.envelope && !t.noDue && t.date > in7)],
      [`Sem data definida · até ${F.date(c.end)}`, sum.pending.filter(t => !t.envelope && t.noDue)],
      ['Tetos do ciclo', sum.pending.filter(t => t.envelope)]
    ].filter(([, l]) => l.length);

    const wk = ofs === 0 ? s.weeks : [];
    return `
    <header class="page-head"><h1>Orçamento</h1>
      <div class="cycle-nav">
        <button class="icon-btn" type="button" data-act="finCycle" data-d="-1" aria-label="Ciclo anterior">‹</button>
        <div><b>${label}</b><span>${F.date(c.start)} a ${F.date(c.end)} · salário ${F.date(c.start)} ${c.projected ? cert('projetado') : cert('confirmado')}</span></div>
        <button class="icon-btn" type="button" data-act="finCycle" data-d="1" aria-label="Próximo ciclo">›</button>
      </div>
      <div class="head-links">${ofs === 0 && C.diffDays(today, c.nextPay) <= 15 && C.diffDays(today, c.nextPay) > 0 ? '<button class="link" type="button" data-act="finEarly">Recebi o salário antes → iniciar novo ciclo</button>' : ''}${ofs ? '<button class="link" type="button" data-act="finCycle" data-d="0">← Voltar para o ciclo atual</button>' : ''}<button class="link" type="button" data-act="finReport">Ver relatório do ciclo →</button></div></header>

    ${`<section class="block day-split"><div class="block-head"><h2>Dinheiro do dia a dia</h2>${wk.length > 1 ? `<button class="link" type="button" data-act="finWeeks">Editar valores</button>` : ''}</div>
      ${F.blockSeg()}
      ${!wk.length ? `<p class="hint">Vale para o plano do ciclo: quando você montar o plano, o dinheiro livre é dividido assim.</p>` : ''}
      <div class="weeks">${wk.map(w => { const cur = w.start <= today && today <= w.end, past = w.end < today, over = w.spent > w.limit; return `<div class="wk ${cur ? 'cur' : ''} ${past ? 'past' : ''} ${over ? 'over' : ''}">
        <div class="wk-head"><b>${w.label}</b><span class="faint small">${F.date(w.start)}–${F.date(w.end)}</span></div>
        <div class="wk-nums"><span>${F.money(w.spent)} de ${F.money(w.limit)}</span><span class="${over ? 'bad-t' : ''}">${over ? 'passou ' + F.money(w.spent - w.limit) : (past ? 'sobrou ' : 'restam ') + F.money(w.limit - w.spent)}</span></div>
        ${bar(w.limit ? w.spent / w.limit * 100 : (w.spent ? 100 : 0), over ? 'over' : '')}
        ${w.locked ? '<span class="faint small">travada</span>' : ''}
        ${over && !(w.ackOver >= w.spent) && w.start <= today ? `<button class="btn ghost small" type="button" data-act="finOver" data-i="${wk.indexOf(w)}">O que fazer com o excesso?</button>` : over && w.ackOver >= w.spent ? '<span class="faint small">excesso mantido</span>' : ''}</div>`; }).join('')}</div></section>`}

    <section class="block">
      <div class="block-head"><h2>Resumo do ciclo</h2></div>
      <div class="sum-card">
        <div><span>Receitas ${sum.incomeDone ? cert('confirmado') : cert('projetado')}</span><b class="in">${F.money(sum.income)}</b><small>${sum.incomeDone ? `recebido ${F.money(sum.incomeDone)}` : 'ainda não recebido'}${sum.incomePlanned && sum.incomeDone ? ` · falta ${F.money(sum.incomePlanned)}` : ''}</small></div>
        <div><span>Total comprometido</span><b>${F.money(sum.committed)}</b><small>pago ${F.money(sum.paidTotal)} · falta pagar ${F.money(sum.pendingTotal)}</small></div>
        <div class="${sum.projected < 0 ? 'neg' : ''}"><span>Saldo projetado ${cert('projetado')}</span><b>${F.money(sum.projected)}</b><small>receitas − comprometido</small></div>
      </div>
      <details class="calc"><summary>Como calculei</summary><ul class="premissas">${sum.premissas.map(p => `<li>${esc(p)}</li>`).join('')}</ul></details>
    </section>

    <div class="cols">
      <section class="block main-col">
        <div class="block-head"><h2>Pendentes</h2><span class="count">${sum.pending.length}</span><span class="faint small">${F.money(sum.pendingTotal)}</span></div>
        ${sum.pending.length ? groups.map(([t, l]) => `<div class="pend-group"><h3 class="pend-head"><span>${t}</span><b><span class="sr-only">, total </span>${F.money(l.reduce((a, x) => a + x.remaining, 0))}</b></h3><div class="list">${l.map(pendRow).join('')}</div></div>`).join('')
          : `<div class="empty"><strong>Nada pendente neste ciclo.</strong><span>Contas a pagar aparecem aqui. Cadastre as fixas uma vez e elas entram sozinhas em todo ciclo.</span><button class="btn small" type="button" data-act="finRecs">Cadastrar contas fixas</button></div>`}

        <details class="more" ${sum.paid.length ? 'open' : ''}><summary>Pagas <span class="count">${sum.paid.length}</span> <span class="faint small">${F.money(sum.paidTotal)}</span></summary>
          <div class="list">${sum.paid.length ? sum.paid.map(txRow).join('') : '<div class="empty"><span>Nenhuma despesa paga ainda neste ciclo.</span></div>'}</div></details>
      </section>

      <aside class="side-col">
        <section class="block"><div class="block-head"><h2>Parcelamentos</h2></div>
          <div class="list">${carnes.length || cardParcs.length ? carnes.map(p => { const pr = C.parcProgress(p, F.txs()); return `<div class="row parc-row"><span class="row-main as-text">
              <span class="row-title">${esc(p.desc)}</span>
              <span class="row-meta">${pr.paidCount} de ${p.n} pagas · faltam ${pr.left} · ${F.money(pr.leftAmount)}</span>
              ${bar(pr.paidCount / p.n * 100)}</span></div>`; }).join('')
            + cardParcs.map(p => { const list = C.installments(p, F.txs()); const card = F.acc(p.accountId); return `<div class="row parc-row"><span class="row-main as-text">
              <span class="row-title">${esc(p.desc)}</span>
              <span class="row-meta">${card ? esc(card.name) + ' · ' : ''}${p.n}× ${F.money(list[0]?.amount)} · total ${F.money(p.total)} · de ${ymTxt(list[0].month)} a ${ymTxt(list[list.length - 1].month)}</span></span></div>`; }).join('')
            : '<div class="empty"><span>Nenhum parcelamento cadastrado.</span></div>'}</div></section>

        <section class="block"><div class="block-head"><h2>Cartão · parcelas futuras</h2><span class="faint small">${F.money(sum.cardFutureTotal)}</span></div>
          ${sum.cardThis.length ? `<p class="hint">Nesta fatura (${ymTxt(c.start.slice(0, 7))}) já estão ${F.money(sum.cardThisTotal)} em parcelas: ${sum.cardThis.map(i => `${esc(i.desc)} ${i.n}/${i.of}`).join(', ')}. Elas não somam de novo: só a fatura é paga.</p>` : ''}
          <div class="list">${Object.keys(futureByMonth).length ? Object.entries(futureByMonth).map(([m, items]) => `<div class="row"><span class="row-main as-text"><span class="row-title">Fatura de ${ymTxt(m)}</span>
              <span class="row-meta">${items.map(i => `${esc(i.desc)} ${i.n}/${i.of}`).join(' · ')}</span></span><span class="fin-amt">${F.money(items.reduce((a, i) => a + i.amount, 0))}</span></div>`).join('')
            : '<div class="empty"><span>Nenhuma parcela de cartão para os próximos meses.</span></div>'}</div>
          <p class="hint">Não entram como despesa deste ciclo. Entram quando você pagar a fatura do mês.</p></section>
      </aside>
    </div>

    ${ofs === 0 ? (c.projected || !c.plannedAt ? `<section class="block"><div class="notice">${c.projected ? `Este ciclo ainda é uma projeção pelas regras do seu perfil (${F.paydayTxt()}). Quando o salário cair, lance e confirme o plano.` : `O ciclo ${F.date(c.start)}–${F.date(c.end)} já começou, mas o plano ainda não foi montado.`}</div>
      <div class="form-actions split">${c.projected ? '<button class="btn primary" type="button" data-act="finSalary">Lançar o salário</button>' : ''}<button class="btn ${c.projected ? 'ghost' : 'primary'}" type="button" data-act="finPlanNow">Montar plano${c.projected ? ' com o saldo de hoje' : ''}</button><span class="grow"></span></div></section>`
    : `<section class="block"><div class="block-head"><h2>Plano confirmado em ${F.date(c.plannedAt || c.start)}</h2><button class="link" type="button" data-act="finReplan">Refazer plano</button></div>
      <div class="calc-table">
        <div><span>Saldo no início do plano</span><b>${F.money(c.available)}</b></div>
        <div><span>− Contas e compromissos do ciclo</span><b>${F.money(-c.committed)}</b></div>
        <div><span>− Reserva de segurança</span><b>${F.money(-c.reserve)}</b></div>
        <div class="calc-total"><span>= Livre para o dia a dia</span><b>${F.money(c.base)}</b></div>
      </div></section>`) : ''}

`;
  };

  /* ============================================================
     LANÇAMENTOS
  ============================================================ */
  /* como dividir o dinheiro do dia a dia: troca na hora, com desfazer */
  F.setBlocks = size => {
    const today = P.today(), prevSize = F.blockDaysPref();
    const c = F.cycles().find(x => x.start <= today && today <= x.end && x.plannedAt && x.weeks?.length);
    if (size === F.blockSize() && size === prevSize) return;
    const before = c ? { ...c, weeks: c.weeks.map(w => ({ ...w })) } : null;
    const B = F.BLOCKS[size];
    F.setProfile({ blockDays: size });
    if (c) F.save('fin_ciclo', { ...c, weeks: C.splitWeeks(c.start, c.end, c.base, size) }, `Mudou a divisão do dia a dia: ${B.desc.toLowerCase()}`);
    P.toast(size ? `Agora o dia a dia é dividido por ${B.one}.` : 'Agora é um limite só até o próximo salário.', { undo: () => { F.setProfile({ blockDays: prevSize }); if (before) F.save('fin_ciclo', before, 'Desfez a mudança na divisão do dia a dia'); } });
  };
  F.blockSeg = () => { const cur = F.blockSize(); return `<div class="seg small block-seg" role="group" aria-label="Como dividir o dinheiro do dia a dia">${[[7, 'Por semana'], [14, 'Por quinzena'], [0, 'Ciclo inteiro']].map(([k, l]) => `<button type="button" class="seg-btn ${cur === k ? 'on' : ''}" aria-pressed="${cur === k}" data-act="finBlocks" data-v="${k}">${l}</button>`).join('')}</div>`; };

  P.views['fin-lanc'] = () => {
    F.ensureSeeds();
    const u = P.ui, s = F.snap(), today = P.today(), q = (u.finQ || '').trim().toLowerCase();
    if (!['all', 'feitos', 'abertos', 'cancelado'].includes(u.finStatus)) u.finStatus = 'all';
    // a data que importa: quando foi pago (feitos) ou quando vence (a pagar)
    const when = t => (t.status === 'realizado' ? t.paidDate || t.date : t.date);
    let list = F.txs();
    if (u.finPeriod === 'ciclo') list = list.filter(t => { const d = when(t); return (d >= s.cycle.start && d <= s.cycle.end) || (t.status === 'previsto' && t.date <= s.cycle.end && t.date >= s.cycle.start); });
    if (u.finPeriod === 'mes') { const m = today.slice(0, 7); list = list.filter(t => when(t).startsWith(m)); }
    if (u.finKind !== 'all') list = list.filter(t => t.kind === u.finKind);
    if (q) list = list.filter(t => `${t.desc} ${t.notes || ''} ${F.cat(t.categoryId)?.name || ''} ${(t.amount / 100).toFixed(2).replace('.', ',')}`.toLowerCase().includes(q));
    const open = list.filter(t => t.status === 'previsto').sort((a, b) => (a.noDue ? 1 : 0) - (b.noDue ? 1 : 0) || a.date.localeCompare(b.date));
    const done = list.filter(t => t.status === 'realizado' || (t.status !== 'previsto' && t.status !== 'cancelado')).sort((a, b) => when(b).localeCompare(when(a)) || (b.createdAt || 0) - (a.createdAt || 0));
    const canc = list.filter(t => t.status === 'cancelado').sort((a, b) => b.date.localeCompare(a.date));
    const showOpen = ['all', 'abertos'].includes(u.finStatus), showDone = ['all', 'feitos'].includes(u.finStatus), showCanc = u.finStatus === 'cancelado';
    const dayLabel = d => { const r = P.relDay(d); if (r === 'hoje') return 'Hoje'; if (r === 'ontem') return 'Ontem'; if (r === 'amanhã') return 'Amanhã'; return `${P.DOW[P.parse(d).getDay()]}, ${F.date(d)}`; };
    const byDay = arr => { const g = {}; arr.forEach(t => (g[when(t)] = g[when(t)] || []).push(t)); return Object.entries(g).map(([d, items]) => `<div class="day-group"><h3 class="day-label">${dayLabel(d)}</h3><div class="list">${items.map(txRow).join('')}</div></div>`).join(''); };
    const dueTxt = t => (t.noDue ? `sem data · até ${F.date(t.date)}` : F.status(t) === 'pendente' ? `venceu ${F.date(t.date)}` : `vence ${dayLabel(t.date).toLowerCase()}`);
    const openRow = t => { const st = F.status(t), cat = F.cat(t.categoryId); return `<div class="row fin-row compact st-row-${st}"><button type="button" class="row-main" data-act="finTx" data-id="${t.id}"><span class="row-title">${esc(t.desc)}</span><span class="row-meta">${st === 'pendente' ? `<b class="st-pendente">${dueTxt(t)}</b>` : dueTxt(t)}${cat ? ' · ' + esc(cat.name) : ''}${t.certainty === 'estimado' ? ' · estimado' : ''}</span></button>
      <span class="fin-amt ${t.kind === 'receita' ? 'in' : ''}">${F.money(t.kind === 'receita' ? t.amount : -t.amount, { plus: t.kind === 'receita' })}</span>${t.envelope ? '' : `<button class="btn ghost small" type="button" data-act="finPay" data-id="${t.id}" aria-label="${t.kind === 'receita' ? 'Recebi' : 'Pagar'} ${esc(t.desc)}">${t.kind === 'receita' ? 'Recebi' : 'Pagar'}</button>`}</div>`; };
    const seg = (key, opts) => `<div class="seg small" role="group">${opts.map(([k, l]) => `<button type="button" class="seg-btn ${u[key] === k ? 'on' : ''}" aria-pressed="${u[key] === k}" data-act="finFilter" data-k="${key}" data-v="${k}">${l}</button>`).join('')}</div>`;
    const sumOut = done.filter(t => t.kind === 'despesa').reduce((a, t) => a + t.amount, 0);
    const periodTxt = u.finPeriod === 'ciclo' ? `no ciclo ${F.date(s.cycle.start)}–${F.date(s.cycle.end)}` : u.finPeriod === 'mes' ? 'neste mês' : 'desde o começo';
    return `
    <header class="page-head row-head"><div><h1>Lançamentos</h1><p class="lede">${done.length} feito${done.length === 1 ? '' : 's'}${sumOut ? ` · ${F.money(sumOut)} em despesas` : ''} ${periodTxt}</p></div>
      <button class="btn primary" type="button" data-act="finLancar">+ Lançar</button></header>
    <div class="lanc-tools">
      <label class="search"><span aria-hidden="true">⌕</span><input id="fin-q" type="search" placeholder="Buscar por nome, categoria ou valor" value="${esc(u.finQ || '')}" data-input="finQ" aria-label="Buscar lançamentos"></label>
      ${seg('finStatus', [['all', 'Tudo'], ['feitos', 'Feitos'], ['abertos', 'A pagar'], ['cancelado', 'Cancelados']])}
      <div class="lanc-filters">
        <label class="mini-select"><span>Período</span><select data-ui="finPeriod">${[['ciclo', 'Ciclo atual'], ['mes', 'Este mês'], ['tudo', 'Tudo']].map(([k, l]) => `<option value="${k}" ${u.finPeriod === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <label class="mini-select"><span>Tipo</span><select data-ui="finKind">${[['all', 'Todos'], ['despesa', 'Despesas'], ['receita', 'Receitas'], ['transferencia', 'Transferências'], ['ajuste', 'Ajustes']].map(([k, l]) => `<option value="${k}" ${u.finKind === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
    </div>
    ${showOpen && open.length ? `<section class="block lanc-open"><div class="block-head"><h2>A pagar e a receber</h2><span class="count">${open.length}</span></div><div class="list">${(u.finStatus === 'all' ? open.slice(0, 3) : open).map(openRow).join('')}</div>${u.finStatus === 'all' && open.length > 3 ? `<button class="link" type="button" data-act="finFilter" data-k="finStatus" data-v="abertos">Ver as ${open.length} contas a pagar →</button>` : ''}</section>` : ''}
    ${showDone ? `<section class="block"><div class="block-head"><h2>Feitos</h2><span class="count">${done.length}</span></div>
      ${done.length ? byDay(done) : `<div class="empty"><strong>Nenhum lançamento feito ${periodTxt}.</strong><span>Escreva do seu jeito, por exemplo “gastei 23,90 de uber no pix”.</span><button class="btn primary small" type="button" data-act="finLancar">Lançar agora</button></div>`}</section>` : ''}
    ${showCanc ? (canc.length ? `<section class="block"><div class="list">${canc.map(txRow).join('')}</div></section>` : '<div class="empty"><span>Nenhum lançamento cancelado.</span></div>') : ''}
    ${!showDone && !showCanc && !open.length ? '<div class="empty"><strong>Nada a pagar neste período.</strong></div>' : ''}`;
  };

  // filtros em lista (Período, Tipo)
  document.addEventListener('change', e => { const k = e.target.dataset?.ui; if (!k) return; P.ui[k] = e.target.value; P.saveUI(); P.render(); });

  /* ============================================================
     MAIS
  ============================================================ */
  // Configurações de finanças: aparecem em Ajustes (um lugar só) e nesta tela protegida pelo PIN
  F.settingsGroups = () => {
    const item = (act, title, sub) => `<button type="button" class="data-btn" data-act="${act}"><strong>${title}</strong><small>${sub}</small></button>`;
    return [
      ['Contas e cartões', [
        item('finAccounts', 'Contas', 'Nubank e outras contas, com saldo inicial'),
        item('finCardsCfg', 'Cartões', 'Fechamento e vencimento: a fatura vira conta a pagar no ciclo certo'),
        item('finCards', 'Compras no cartão', 'Ver, editar ou cancelar compras parceladas'),
        item('finConcile', 'Conferir saldo', 'Compare com o saldo do banco e ajuste a diferença')]],
      ['Planejamento', [
        item('finProfile', 'Perfil financeiro', 'Renda, dia do salário, reserva e como dividir o dia a dia'),
        item('finRecs', 'Contas fixas', 'Aluguel, luz, assinaturas: entram sozinhas em cada ciclo'),
        item('finCats', 'Categorias', 'Quais entram no limite do dia a dia'),
        item('finEarly', 'Recebi o salário antes', 'Inicia o ciclo novo no dia em que o dinheiro entrou'),
        item('finImport', 'Importar planejamento', 'Cadastra as contas de um mês a partir de um arquivo .json')]],
      ['Ajuda e segurança', [
        item('finAi', 'Assistente', 'Pergunte “posso gastar 200?” ou peça para lançar um gasto'),
        item('finSecurity', 'Segurança', 'PIN, esconder valores, bloquear agora'),
        item('finHistory', 'Histórico de alterações', 'Tudo que foi criado ou mudado, com antes e depois')]]
    ];
  };
  F.settingsHTML = () => F.locked()
    ? `<p class="hint">Protegido pelo PIN do Financeiro.</p><div class="data-actions"><button type="button" class="data-btn" data-act="go" data-to="fin-mais"><strong>Desbloquear com o PIN</strong><small>Contas, cartões, perfil financeiro, categorias e segurança</small></button></div>`
    : F.settingsGroups().map(([t, items]) => `<h3 class="set-sub">${t}</h3><div class="data-actions">${items.join('')}</div>`).join('');

  P.views['fin-mais'] = () => `
    <header class="page-head"><h1>Configurações de finanças</h1><p class="lede">Também ficam em Ajustes → Finanças.</p></header>
    <div class="settings">${F.settingsGroups().map(([t, items]) => `<section class="block set"><h2>${t}</h2><div class="data-actions">${items.join('')}</div></section>`).join('')}</div>`;


  /* ---------------- portão do PIN ---------------- */
  F.gate = r => {
    const view = P.views[r];
    P.views[r] = () => (F.locked() ? lockView() : view());
    P.mounts[r] = root => { if (F.locked()) lockMount(root); };
  };
  ['fin', 'fin-orcamento', 'fin-lanc', 'fin-mais'].forEach(F.gate);

  /* ---------------- ações ---------------- */
  Object.assign(P.actions, {
    finTx: el => F.openTx(el.dataset.id),
    finPay: el => F.pay(el.dataset.id),
    finLancar: () => F.lancar(),
    finSalary: () => F.lancar({ kind: 'receita', categoryId: 'cat-salario', desc: 'Salário', amount: F.profile().income || null, certainty: 'confirmado' }),
    finPlanNow: () => { const c = F.snap().cycle; F.plan(c.start, null, c.projected ? null : c.nextPay); },
    finReplan: () => { const c = F.snap().cycle; F.plan(c.start, null, c.nextPay); },
    finEarly: () => F.earlyCycle(),
    finNextCycle: () => { P.ui.finCycleOfs = 1; P.go('fin-orcamento'); },
    finAccount: el => F.accountForm(F.acc(el.dataset.id)),
    finAccounts: () => P.sheet({
      title: 'Contas', live: true,
      render: () => `<div class="list">${F.snap().balances.filter(b => b.account.type !== 'cartao').map(b => `<button type="button" class="row as-btn fin-row" data-a="${b.account.id}"><span class="row-main as-text"><span class="row-title">${esc(b.account.name)}</span><span class="row-meta">${F.ACC_TYPES[b.account.type] || ''}${b.account.inAvailable === false ? ' · fora do disponível' : ''}</span></span><span class="fin-amt">${F.money(b.balance)}</span></button>`).join('')}</div>
        <div class="form-actions"><button class="btn primary" type="button" data-new>+ Conta</button></div>`,
      mount: api => { P.$$('[data-a]', api.body).forEach(x => x.onclick = () => F.accountForm(F.acc(x.dataset.a))); api.body.querySelector('[data-new]').onclick = () => F.accountForm(); }
    }),
    finRecs: () => F.recsSheet(),
    finCats: () => F.catsSheet(),
    finConcile: () => F.concile(F.accounts()[0]?.id),
    finProfile: () => F.profileSheet(),
    finSecurity: () => F.securitySheet(),
    finHistory: () => F.historySheet(),
    finHide: () => { P.ls.set('prisma2:finHide', !F.hidden()); P.render(); },
    finLock: () => { F.lock(); P.render(); },
    finCycle: el => { const d = +el.dataset.d; P.ui.finCycleOfs = d === 0 ? 0 : Math.max(-12, Math.min(12, (P.ui.finCycleOfs || 0) + d)); P.render(); window.scrollTo(0, 0); },
    finImport: () => F.importPick(),
    finCardNew: () => F.cardForm(),
    finCardsCfg: () => F.cardsSheet(),
    finWeeks: () => F.weeksSheet(),
    finOver: el => F.overSheet(+el.dataset.i),
    finCards: () => F.cardList(),
    finBlocks: el => F.setBlocks(+el.dataset.v),
    finFilter: el => { P.ui[el.dataset.k] = el.dataset.v; P.saveUI(); P.render(); }
  });
})();
