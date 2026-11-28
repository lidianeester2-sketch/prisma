/* ============================================================
   FINANCEIRO+ — Minhas Dívidas
   Acordos negociados, parcela por parcela, com histórico,
   calendário, simulação e comemorações (uma vez por conquista).

   Como conversa com o resto do app:
   • cada parcela em aberto vira um compromisso no Orçamento
     (lançamento "previsto" com id fixo acordo-<id>-<n>: nunca duplica);
   • sem vencimento informado, a parcela entra "sem data definida"
     no ciclo — uma por ciclo, sem inventar dia;
   • pagou pelos Lançamentos? O acordo percebe e atualiza;
   • o celular NÃO é cadastrado aqui: o app aponta para o registro
     que já existe e lê o valor dele (fica fora do teto).
============================================================ */
(function () {
  const S = P.store, C = P.finCore, F = P.fin, D = P.debtCore, esc = P.esc;
  const M = v => F.money(v);
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const slug = s => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const inM = c => (Number.isInteger(c) ? (c / 100).toFixed(2).replace('.', ',') : '');
  const dBR = iso => (iso ? iso.split('-').reverse().join('/') : '');
  const nowIso = () => new Date().toISOString();
  const pct = v => `${(Math.round(v * 100) / 100).toFixed(2).replace('.', ',')}%`;
  const ui = { tab: 'geral', calYm: null, calCred: 'all', calStatus: 'all', calDay: null };
  const PAY_METHODS = { pix: 'Pix', boleto: 'Boleto', debito: 'Débito', dinheiro: 'Dinheiro', transferencia: 'Transferência' };

  /* ---------------- leitura ---------------- */
  F.acordos = () => S.all('fin_acordo').sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  F.acordo = id => S.get('fin_acordo', id);
  const cap = () => F.profile().debtCap || null;
  const view = () => D.overview(F.acordos(), P.today(), cap());
  const lancId = (a, n) => `acordo-${a.id}-${n}`;

  /* ---------------- celular: usa o cadastro que já existe ---------------- */
  const PHONE_RX = /celular|aparelho|iphone|galaxy|samsung|motorola|xiaomi|smartphone|redmi/;
  const phoneMonthly = ref => {
    if (!ref) return null;
    if (ref.col === 'fin_rec') { const r = S.get('fin_rec', ref.id); return r ? { desc: r.desc, amount: r.amount, kind: 'conta fixa', until: r.pausedUntil ? null : (r.until || null) } : null; }
    if (ref.col === 'fin_parc') {
      const p = F.parc(ref.id); if (!p) return null;
      const inst = C.installments(p, F.txs()), open = inst.filter(i => !i.before && i.month >= P.today().slice(0, 7));
      return { desc: p.desc, amount: (open[0] || inst[inst.length - 1] || { amount: Math.round(p.total / p.n) }).amount, kind: p.type === 'cartao' ? 'parcelado no cartão' : 'carnê', until: inst.length ? inst[inst.length - 1].month : null, done: !open.length };
    }
    if (ref.col === 'fin_lanc') { const t = S.get('fin_lanc', ref.id); return t ? { desc: t.desc, amount: t.amount, kind: 'lançamento' } : null; }
    return null;
  };
  F.phoneCandidates = () => {
    const out = [];
    F.recs().forEach(r => { if (PHONE_RX.test(norm(r.desc)) || r.amount === 16300) out.push({ col: 'fin_rec', id: r.id }); });
    F.parcs().filter(p => !p.canceled).forEach(p => { if (PHONE_RX.test(norm(p.desc)) || Math.round(p.total / p.n) === 16300) out.push({ col: 'fin_parc', id: p.id }); });
    const seen = new Set(out.map(o => norm(phoneMonthly(o)?.desc)));
    F.txs().filter(t => t.kind === 'despesa' && t.status === 'previsto' && !t.parcId && !t.recId && !String(t.id).startsWith('acordo-') && (PHONE_RX.test(norm(t.desc)) || t.amount === 16300))
      .forEach(t => { if (!seen.has(norm(t.desc))) { seen.add(norm(t.desc)); out.push({ col: 'fin_lanc', id: t.id }); } });
    return out.map(ref => ({ ref, info: phoneMonthly(ref) })).filter(x => x.info);
  };
  const phone = () => {
    const ref = F.profile().debtPhone;
    if (ref) return { ref, info: phoneMonthly(ref) };
    return null;
  };

  /* ---------------- gravar acordo (com o "por quê" no histórico) ---------------- */
  const logIt = (a, text) => ({ ...a, log: (a.log || []).concat([{ at: nowIso(), text }]) });
  F.saveAcordo = (a, summary) => F.save('fin_acordo', a, summary);

  /* ---------------- parcelas no Orçamento ---------------- */
  // datas: só as que você informou. Sem data: uma parcela por ciclo, "sem data definida" até o fim do ciclo.
  F.ensureDebtOccurrences = (from, to) => {
    const raw = S.raw().fin_lanc, today = P.today(), prof = F.profile();
    const cur = C.cycleFor(today, F.cycles(), prof);
    const mainAcc = F.accounts()[0]?.id || null;
    F.acordos().forEach(a => {
      if (a.status === 'cancelado') return;
      const sum = D.summarize(a, today);
      const base = n => ({ id: lancId(a, n), kind: 'despesa', desc: `${a.creditor} — acordo ${n}/${a.parts.length}`, categoryId: 'cat-dividas', certainty: 'confirmado', method: a.method || 'boleto', accountId: a.accountId || mainAcc, acordoId: a.id, acordoParc: n, origin: 'acordo' });
      const put = (n, fields) => {
        const id = lancId(a, n), ex = raw[id];
        if (!ex) { S.seed('fin_lanc', { ...base(n), amount: a.parts[n - 1].amount, status: 'previsto', ...fields }); return; }
        if (ex.deleted || ex.status !== 'previsto') return;   // você apagou, cancelou ou pagou: respeita
        const changed = Object.keys(fields).some(k => ex[k] !== fields[k]) || ex.amount !== a.parts[n - 1].amount;
        if (changed) S.put('fin_lanc', { ...ex, ...fields, amount: a.parts[n - 1].amount }, { silent: true });
      };
      // parcela fechada (paga ou cancelada) ou acordo quitado: nada em aberto no Orçamento
      a.parts.forEach(p => {
        if (D.isOpen(p) && sum.status === 'andamento') return;
        const ex = raw[lancId(a, p.n)];
        if (ex && !ex.deleted && ex.status === 'previsto') S.put('fin_lanc', { ...ex, status: 'cancelado', canceledBy: 'acordo' }, { silent: true });
      });
      if (sum.status !== 'andamento') return;
      const open = a.parts.filter(D.isOpen);
      open.filter(p => p.due).forEach(p => { if (p.due >= from && p.due <= to) put(p.n, { date: p.due, noDue: false }); else if (raw[lancId(a, p.n)]) put(p.n, { date: p.due, noDue: false }); });
      // sem data: a k-ésima parcela sem data vai para o k-ésimo ciclo a partir de hoje
      // ciclo em que você já pagou uma parcela deste acordo não recebe outra "sem data"
      const paidIn = cyc => a.parts.some(p => p.status === 'pago' && p.paidAt && p.paidAt >= cyc.start && p.paidAt <= cyc.end);
      let c = cur;
      open.filter(p => !p.due).forEach(p => {
        while (paidIn(c) && c.start <= to) c = C.cycleFor(c.nextPay, F.cycles(), prof);
        if (c.start > to) return;
        if (c.end >= from || raw[lancId(a, p.n)]) put(p.n, { date: c.end, noDue: true });
        c = C.cycleFor(c.nextPay, F.cycles(), prof);
      });
    });
  };

  // Pagou pelos Lançamentos (ou em outro aparelho)? Traz para o acordo.
  F.debtReconcile = () => {
    let changed = 0;
    F.acordos().forEach(a => {
      let next = a;
      a.parts.forEach(p => {
        if (!D.isOpen(p)) return;
        const t = S.get('fin_lanc', lancId(a, p.n));
        if (!t || t.status !== 'realizado') return;
        const r = D.applyPayment(next, { n: p.n, amount: t.amount, date: t.paidDate || t.date, method: PAY_METHODS[t.method] ? t.method : null, note: 'Registrado pelos Lançamentos.' }, nowIso());
        if (r.acordo) next = r.acordo;
      });
      if (next !== a) { changed++; F.saveAcordo(next, `${a.creditor}: pagamento vindo dos Lançamentos`); }
    });
    return changed;
  };

  /* ---------------- registrar pagamento ---------------- */
  F.debtPay = async (acordoId, pay) => {
    const a = F.acordo(acordoId); if (!a) return { error: 'Acordo não encontrado.' };
    const r = D.applyPayment(a, pay, nowIso()); if (r.error) return r;
    const t = S.get('fin_lanc', lancId(a, pay.n));
    if (t && t.status !== 'cancelado') F.save('fin_lanc', { ...t, status: 'realizado', amount: pay.amount, date: pay.date, paidDate: pay.date, noDue: false, method: pay.method || t.method }, `${a.creditor}: parcela ${pay.n}/${a.parts.length} paga`);
    else F.save('fin_lanc', { id: lancId(a, pay.n), kind: 'despesa', desc: `${a.creditor} — acordo ${pay.n}/${a.parts.length}`, categoryId: 'cat-dividas', certainty: 'confirmado', amount: pay.amount, date: pay.date, paidDate: pay.date, status: 'realizado', method: pay.method || 'boleto', accountId: a.accountId || F.accounts()[0]?.id || null, acordoId: a.id, acordoParc: pay.n, origin: 'acordo' }, `${a.creditor}: parcela ${pay.n}/${a.parts.length} paga`);
    F.saveAcordo(r.acordo, `${a.creditor}: parcela ${pay.n}/${a.parts.length} paga (${C.formatMoney(pay.amount)})`);
    return { ok: true };
  };
  // desfazer um pagamento registrado errado: a parcela volta a ficar em aberto (o histórico guarda tudo)
  F.debtUnpay = (acordoId, n) => {
    const a = F.acordo(acordoId); const p = a?.parts.find(x => x.n === n); if (!p || p.status !== 'pago') return;
    const parts = a.parts.map(x => x.n === n ? { ...x, status: 'pendente', paidAt: null, paidAmount: null, method: null } : x);
    F.saveAcordo(logIt({ ...a, parts }, `Pagamento da parcela ${n}/${a.parts.length} desfeito (era ${C.formatMoney(p.paidAmount ?? p.amount)}${p.paidAt ? ' em ' + dBR(p.paidAt) : ''}).`), `${a.creditor}: desfez o pagamento da parcela ${n}`);
    const t = S.get('fin_lanc', lancId(a, n));
    if (t && t.status === 'realizado') F.save('fin_lanc', { ...t, status: 'previsto', paidDate: null, amount: p.amount, date: p.due || t.date, noDue: !p.due }, `${a.creditor}: parcela ${n} voltou para pendente`);
    F.ensureDebtOccurrences(P.today(), C.addDays(P.today(), 400));
  };

  /* ============================================================
     COMEMORAÇÕES — personalidade do Zarpa
     Debochado com a dívida, NUNCA com você.
  ============================================================ */
  const pick = (arr, key) => { let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return arr[h % arr.length]; };
  const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  const MSG = {
    parc: [
      'Olha ela! Uma parcela a menos e uma dívida começando a perder a pose. Continua!',
      'Mais um boleto derrotado. O credor que lute!',
      'Você pagou, a dívida diminuiu e sua liberdade financeira agradece. Que deselegante seria não comemorar!',
      'Parcela {n}/{of} de {cred}: paga. Lá do outro lado, alguém acabou de sentir um arrepio.',
      'Menos {valor} de dívida. Se isso não é progresso, eu não sei mais o que é.',
      '{cred} acabou de perder {valor} de poder sobre a sua vida. Bem feito.',
      'Boleto pago, consciência leve, saldo devedor encolhendo. Combo perfeito.',
      'Anotado: {n} de {of} com {cred}. A dívida já tá contando quanto tempo ainda tem com você. Pouco.'
    ],
    meio: [
      '50% DO CAMINHO! A dívida com {cred} já está vendo a luz no fim do túnel. E não é a luz do boleto chegando!',
      'Metade da dívida com {cred} já foi. A outra metade tá nervosa, e com razão.',
      'Meio caminho andado com {cred}. Daqui pra frente essa dívida só emagrece.'
    ],
    ultima: [
      'É A ÚLTIMA! Pode preparar o champanhe, porque {cred} está prestes a virar apenas uma lembrança no histórico!',
      'Só falta UMA com {cred}. Dá até para ouvir o barulho da porta fechando.',
      'Última parcela com {cred} à vista. Ensaia o discurso de despedida.'
    ],
    quit: {
      inter: 'INTER, FOI BOM? NÃO. FOI CARO? SIM. MAS ACABOU! 🥳 Mais {mensal} liberados por mês. Pode fechar a porta quando sair!',
      agil: 'ÁGIL MESMO FOI VOCÊ PARA SE LIVRAR DESSA DÍVIDA! 😂 Mais {mensal} que voltam a trabalhar para você.',
      renner: 'RENNEEEER, PODE RECOLHER O CARNÊ E IR EM PAZ! 🥂 {parts} parcelas de história encerradas. Mais {mensal} livres no orçamento!',
      _: ['{CRED}, FOI UM PRAZER? NÃO. MAS ACABOU! 🥳 Mais {mensal} por mês voltam para você.', '{cred} QUITADO! Pode tirar esse nome da lista de preocupações e mandar direto para a de lembranças. 🎉 {mensal} livres todo mês.']
    },
    marco: {
      25: '25% DE TODAS AS DÍVIDAS JÁ ERAM! Um quarto da montanha escalado, e você nem pediu carona. 🧗',
      50: 'METADE DE TUDO! Você agora deve menos do que já pagou. Repara no tamanho disso. 🔥',
      75: '75%! Agora é ladeira abaixo, e quem está correndo são as dívidas. 🏃‍♀️💨',
      100: '100%! Nem um centavo devendo nos acordos. Isso tem nome: VITÓRIA. 🏆'
    },
    livre: 'ALERTA DE LIBERDADE FINANCEIRA! 🚨 VOCÊ CONSEGUIU! Todos os acordos foram eliminados. As dívidas perderam o emprego na sua vida e você recuperou {mensal} por mês. QUE FASE!'
  };
  const msgFor = e => {
    const v = { cred: e.creditor, CRED: String(e.creditor || '').toUpperCase(), n: e.n, of: e.of, valor: e.amount ? C.formatMoney(e.amount) : '', mensal: e.monthly ? C.formatMoney(e.monthly) : '', parts: e.parts };
    if (e.kind === 'quit') { const k = Object.keys(MSG.quit).find(x => x !== '_' && norm(e.creditor).includes(x)); return fill(k ? MSG.quit[k] : pick(MSG.quit._, e.key), v); }
    if (e.kind === 'marco') return MSG.marco[e.pct];
    if (e.kind === 'livre') return fill(MSG.livre, v);
    return fill(pick(MSG[e.kind], e.key), v);
  };
  const TITLE = { parc: 'Parcela paga!', meio: 'Metade do caminho!', ultima: 'Falta só uma!', quit: 'Acordo quitado!', marco: 'Marco da jornada!', livre: 'LIVRE!' };
  const ICON = { parc: '💸', meio: '🌗', ultima: '🍾', quit: '🏁', marco: '🚩', livre: '🕊️' };

  // guarda as conquistas novas e devolve só elas (cada chave existe uma vez só)
  const conqId = key => 'cq-' + key.replace(/[^a-z0-9]+/gi, '-');
  const storeNew = (silent = false) => {
    const fresh = D.events(F.acordos(), P.today()).filter(e => !S.raw().fin_conq?.[conqId(e.key)]);
    fresh.forEach(e => S.put('fin_conq', { id: conqId(e.key), key: e.key, kind: e.kind, at: nowIso(), text: msgFor(e), creditor: e.creditor || null, acordoId: e.acordoId || null, n: e.n || null, of: e.of || null, amount: e.amount || null, monthly: e.monthly || null, total: e.total || null, parts: e.parts || null, pct: e.pct || null, silent: silent || undefined }, { silent: true }));
    return fresh;
  };
  F.debtCheck = () => {
    if (F.locked?.()) return;
    const fresh = storeNew(false);
    if (fresh.length) celebrate(fresh.sort((a, b) => D.rank(b) - D.rank(a)));
  };

  /* ---------------- confete (sem bibliotecas) ---------------- */
  const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  F.confetti = (power = 1) => {
    if (reduced()) return;
    const cv = document.createElement('canvas'); cv.className = 'confetti'; cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const colors = ['#6d4fe8', '#1f9e66', '#d9821a', '#e0454f', '#2b8cf0', '#f2c230', '#e85fb0'];
    const emo = power >= 2 ? ['🎉', '🥳', '💸', '✨', '🕊️', '🍾'] : power >= 1.5 ? ['🎉', '✨', '💸'] : [];
    const N = Math.round(110 * power);
    const ps = Array.from({ length: N }, (_, i) => {
      const fromLeft = i % 2 === 0, burst = power >= 1.5 && i % 3 === 0;
      return { x: burst ? W / 2 : fromLeft ? -10 : W + 10, y: burst ? H * .45 : H * .65, vx: burst ? (Math.random() - .5) * 16 : (fromLeft ? 1 : -1) * (5 + Math.random() * 9), vy: -(9 + Math.random() * 12) * (burst ? 1.1 : 1),
        r: 4 + Math.random() * 5, c: colors[i % colors.length], rot: Math.random() * 6, vr: (Math.random() - .5) * .4, e: emo.length && i % 7 === 0 ? emo[i % emo.length] : null };
    });
    const t0 = performance.now(), dur = 2600 + power * 900;
    const tick = t => {
      const k = (t - t0) / dur; ctx.clearRect(0, 0, W, H);
      ps.forEach(p => { p.vy += .32; p.vx *= .992; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        ctx.globalAlpha = Math.max(0, 1 - Math.max(0, k - .7) / .3);
        if (p.e) { ctx.font = `${16 + p.r * 2}px system-ui`; ctx.fillText(p.e, p.x, p.y); }
        else { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c; ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); ctx.restore(); } });
      if (k < 1) requestAnimationFrame(tick); else cv.remove();
    };
    requestAnimationFrame(tick);
  };

  function celebrate(list) {
    const top = list[0], o = view();
    const rest = list.slice(1).filter(e => e.kind !== 'parc');
    const big = top.kind === 'livre' || top.kind === 'quit' || (top.kind === 'marco' && top.pct === 100);
    const power = top.kind === 'livre' ? 2.6 : big ? 1.8 : top.kind === 'marco' || top.kind === 'ultima' || top.kind === 'meio' ? 1.3 : .8;
    const s = top.acordoId ? D.summarize(F.acordo(top.acordoId), P.today()) : null;
    const stats = top.kind === 'quit' ? [['Total pago', M(s.paid)], ['Parcelas concluídas', `${s.paidCount} de ${s.n}`], ['Liberado por mês', M(top.monthly)], ['Acordos que faltam', String(o.activeCount)], ['Já liberado por mês, somando tudo', M(totalFreed())], ['Jornada', pct(o.pct)]]
      : top.kind === 'livre' ? [['De volta por mês', M(top.monthly)], ['Total pago', M(o.paid)], ['Acordos encerrados', String(o.doneCount)], ['Jornada', '100%']]
      : s ? [['Pago neste acordo', M(s.paid)], ['Faltam', `${s.openCount} parcela${s.openCount === 1 ? '' : 's'} · ${M(s.balance)}`], ['Jornada geral', pct(o.pct)]]
      : [['Já pago', M(o.paid)], ['Falta', M(o.balance)], ['Jornada', pct(o.pct)]];
    P.sheet({
      title: TITLE[top.kind] + (top.creditor ? ` · ${top.creditor}` : ''), kicker: 'conquista desbloqueada',
      render: () => `<div class="cele ${big ? 'big' : ''} k-${top.kind}">
          <div class="cele-ico" aria-hidden="true">${ICON[top.kind]}</div>
          <p class="cele-msg">${esc(msgFor(top))}</p>
          <div class="cele-stats">${stats.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
          ${journeyBar(o)}
          ${rest.length ? `<ul class="cele-more">${rest.map(e => `<li>${ICON[e.kind]} ${esc(msgFor(e))}</li>`).join('')}</ul>` : ''}
          <div class="form-actions">${big ? '<button class="btn primary cele-btn" type="button" data-party>COMEMORAR ESSA VITÓRIA!</button>' : '<button class="btn primary" type="button" data-party>Bora! 🎉</button>'}</div>
        </div>`,
      mount: api => {
        api.body.querySelector('[data-party]').onclick = () => { F.confetti(power + .4); if (!big) setTimeout(() => api.close(), 500); };
        api.el.classList.add('cele-wrap');
      }
    });
    setTimeout(() => F.confetti(power), 250);
  }
  const totalFreed = () => D.overview(F.acordos(), P.today()).list.filter(s => s.status === 'quitado').reduce((t, s) => t + s.installment, 0);
  F.replayConq = id => { const q = S.get('fin_conq', id); if (!q) return; const e = { ...q, key: q.key }; celebrate([e]); };

  /* ============================================================
     PEDAÇOS DA TELA
  ============================================================ */
  const statusPill = st => `<span class="dv-st st-${st}">${D.STATUS[st]}</span>`;
  function journeyBar(o) {
    return `<div class="journey" role="img" aria-label="Jornada: ${pct(o.pct)} quitado">
      ${P.art?.journey ? `<div class="journey-sea">${P.art.journey(o.pct)}</div>` : `<div class="journey-track"><div class="journey-fill" style="width:${Math.min(100, o.pct)}%"></div>${[25, 50, 75].map(m => `<i class="journey-mark ${o.pct >= m ? 'on' : ''}" style="left:${m}%"></i>`).join('')}</div>`}
      <div class="journey-legend"><span>cais</span><span>25%</span><span>50%</span><span>75%</span><span>ilha da liberdade</span></div></div>`;
  }
  const dots = a => `<div class="dv-dots" aria-hidden="true">${a.parts.map(p => `<i class="d-${D.partStatus(p, P.today())}"></i>`).join('')}</div>`;
  function acordoCard(a) {
    const s = D.summarize(a, P.today());
    const nx = s.next;
    const nextTxt = s.status === 'quitado' ? 'quitado 🎉' : nx ? (nx.due ? `próxima: ${nx.n}/${s.n} · vence ${F.date(nx.due)}` : `próxima: ${nx.n}/${s.n} · vencimento não informado`) : '';
    return `<button type="button" class="dv-card ${s.status === 'quitado' ? 'done' : ''}" data-acordo="${a.id}">
      <span class="dv-card-head"><b>${esc(a.creditor)}</b>${s.status === 'quitado' ? '<span class="dv-st st-pago">Quitado</span>' : s.late ? `<span class="dv-st st-vencido">${s.late} vencida${s.late > 1 ? 's' : ''}</span>` : '<span class="dv-st st-andamento">Em andamento</span>'}</span>
      <span class="dv-line"><b>${s.paidCount} de ${s.n}</b> parcelas pagas · ${M(s.installment)} por parcela</span>
      <span class="bar ${s.status === 'quitado' ? 'full' : ''}" role="img" aria-label="${pct(s.pct)} quitado"><span style="width:${s.pct}%"></span></span>
      ${dots(a)}
      <span class="dv-nums"><span><small>Pago</small><b>${M(s.paid)}</b></span><span><small>Saldo</small><b>${M(s.balance)}</b></span><span><small>Progresso</small><b>${pct(s.pct)}</b></span></span>
      <span class="dv-next faint">${nextTxt} · negociado ${M(a.total)}</span>
    </button>`;
  }

  /* ---------------- tela ---------------- */
  P.views['fin-dividas'] = () => {
    F.ensureSeeds();
    const today = P.today(), s0 = F.snap();
    F.ensureOccurrences(s0.cycle.start, s0.cycle.end);
    const list = F.acordos();
    const tabs = [['geral', 'Geral'], ['calendario', 'Calendário'], ['simulador', 'Simular'], ['conquistas', 'Vitórias']];
    const head = `<header class="page-head big-head"><span class="head-date">financeiro+ · ${list.length} acordo${list.length === 1 ? '' : 's'}</span><h1>Minhas Dívidas</h1></header>`;
    if (!list.length) return `${head}
      <div class="empty dv-empty"><strong>Nenhum acordo por aqui ainda.</strong><span>Cadastre um acordo (credor, valor e parcelas) ou importe o arquivo de acordos. Nada é marcado como pago sem você registrar.</span>
      <div class="form-actions split"><button class="btn primary" type="button" data-act="debtNew">+ Novo acordo</button><button class="btn ghost" type="button" data-act="finImport">Importar arquivo</button></div></div>`;
    const seg = `<div class="seg dv-tabs" role="tablist" aria-label="Partes de Minhas Dívidas">${tabs.map(([k, l]) => `<button type="button" role="tab" aria-selected="${ui.tab === k}" class="seg-btn ${ui.tab === k ? 'on' : ''}" data-act="debtTab" data-v="${k}">${l}</button>`).join('')}</div>`;
    const body = ui.tab === 'calendario' ? calView() : ui.tab === 'simulador' ? simView() : ui.tab === 'conquistas' ? conqView() : mainView();
    return `${head}${seg}${body}`;
  };

  function mainView() {
    const o = view(), ph = phone(), today = P.today();
    const phoneAmt = ph?.info && !ph.info.done ? ph.info.amount : 0;
    const line = o.activeCount === 0 ? 'Nenhum acordo em aberto. Que paz, hein?' : o.pct >= 75 ? 'Reta final. As dívidas já estão arrumando as malas.' : o.pct >= 50 ? 'Já passou da metade. Agora a dívida tem medo de você.' : o.pct >= 25 ? 'Um quarto já foi. O resto que se cuide.' : o.paid > 0 ? 'A jornada começou. Cada parcela paga é uma dívida perdendo a pose.' : 'Primeiro passo: registrar o primeiro pagamento. O resto vem em fila.';
    const capBox = o.cap ? `<div class="dv-cap ${o.cap.over ? 'over' : ''}">
        <div class="dv-cap-head"><span>Teto mensal para acordos</span><b>${M(o.cap.used)} de ${M(o.cap.cap)}</b></div>
        <div class="bar ${o.cap.over ? 'over' : o.cap.pct >= 80 ? 'warn' : ''}" role="img" aria-label="${pct(o.cap.pct)} do teto comprometido"><span style="width:${Math.min(100, o.cap.pct)}%"></span></div>
        <p class="small">${o.cap.over ? `<b class="bad-t">Passou do teto em ${M(-o.cap.left)}.</b>` : `Comprometido: <b>${pct(o.cap.pct)}</b> · sobra <b>${M(o.cap.left)}</b> dentro do teto.`} O celular não entra no teto.</p></div>`
      : `<div class="dv-cap"><p class="small">Defina um teto mensal para os acordos e o Zarpa avisa antes de um acordo novo passar dele. <button class="link" type="button" data-act="debtSettings">Definir teto →</button></p></div>`;
    const up = o.upcoming.filter(u => u.status !== 'pago').slice(0, 5);
    return `
    <section class="dv-hero">
      <div class="dv-hero-top"><div><span class="eyebrow">Minha jornada para a liberdade financeira</span><b class="dv-big">${pct(o.pct)}</b><span class="faint small">quitado do total negociado</span></div>
      <button class="btn primary" type="button" data-act="debtPay">Registrar pagamento</button></div>
      ${journeyBar(o)}
      <p class="dv-quip">${esc(line)}</p>
    </section>

    <div class="smart-grid dv-grid" role="group" aria-label="Indicadores das dívidas">
      <div class="smart k-bad"><span class="sm-ico" aria-hidden="true">⏳</span><b>${M(o.balance)}</b><small>Saldo devedor</small></div>
      <div class="smart k-ok"><span class="sm-ico" aria-hidden="true">✓</span><b>${M(o.paid)}</b><small>Total já pago</small></div>
      <div class="smart k-accent"><span class="sm-ico" aria-hidden="true">🤝</span><b>${M(o.negotiated)}</b><small>Total negociado</small></div>
      <div class="smart k-orange"><span class="sm-ico" aria-hidden="true">↻</span><b>${M(o.monthly)}</b><small>Acordos por mês</small></div>
    </div>
    ${capBox}

    <section class="block">
      <div class="block-head"><h2>Compromissos do mês</h2></div>
      <div class="list">
        <div class="row"><span class="row-main as-text"><span class="row-title">Acordos de dívida</span><span class="row-meta">${o.activeCount} acordo${o.activeCount === 1 ? '' : 's'} ativo${o.activeCount === 1 ? '' : 's'} · conta no teto</span></span><b class="fin-amt">${M(o.monthly)}</b></div>
        ${ph?.info ? `<div class="row"><span class="row-main as-text"><span class="row-title">Celular</span><span class="row-meta">cadastro existente: “${esc(ph.info.desc)}” (${ph.info.kind}${ph.info.until ? ', até ' + F.ymTxt(ph.info.until) : ''}) · fora do teto ${ph.info.done ? '· já terminou' : ''}</span></span><b class="fin-amt">${M(phoneAmt)}</b></div>`
          : `<div class="row"><span class="row-main as-text"><span class="row-title">Celular</span><span class="row-meta">ainda não vinculado ao cadastro que já existe</span></span><button class="btn small" type="button" data-act="debtPhone">Vincular</button></div>`}
        <div class="row dv-total"><span class="row-main as-text"><span class="row-title"><b>Total mensal</b></span><span class="row-meta">acordos + celular</span></span><b class="fin-amt">${M(o.monthly + phoneAmt)}</b></div>
      </div>
    </section>

    <section class="block">
      <div class="block-head"><h2>Acordos</h2><button class="link" type="button" data-act="debtNew">+ Novo acordo</button></div>
      <div class="dv-cards">${F.acordos().map(acordoCard).join('')}</div>
    </section>

    <div class="cols dv-cols">
      <section class="block">
        <div class="block-head"><h2>Próximos vencimentos</h2></div>
        ${up.length ? `<div class="list">${up.map(u => `<button type="button" class="row as-btn" data-acordo="${u.acordoId}"><span class="row-main as-text"><span class="row-title">${esc(u.creditor)} · ${u.n}/${u.of}</span><span class="row-meta">${u.due < today ? '<b class="bad-t">venceu</b> ' : 'vence '}${F.date(u.due)} · ${D.STATUS[u.status]}</span></span><b class="fin-amt">${M(u.amount)}</b></button>`).join('')}</div>`
          : '<div class="empty"><strong>Nenhum vencimento cadastrado.</strong><span>O Zarpa não inventa datas. Abra um acordo e informe o dia de vencimento (ou a data do boleto).</span></div>'}
      </section>
      <section class="block">
        <div class="block-head"><h2>Resumo</h2></div>
        <div class="calc-table dv-sum">
          <div><span>Acordos ativos</span><b>${o.activeCount}</b></div>
          <div><span>Acordos quitados</span><b>${o.doneCount}</b></div>
          <div><span>Parcelas pagas</span><b>${o.paidParts}</b></div>
          <div><span>Parcelas restantes</span><b>${o.openParts}</b></div>
          <div><span>Maior saldo</span><b>${o.biggest ? `${esc(o.biggest.creditor)} · ${M(o.biggest.balance)}` : '—'}</b></div>
          <div><span>Próxima a ser quitada</span><b>${o.nextToFinish ? `${esc(o.nextToFinish.creditor)} · faltam ${o.nextToFinish.openCount}` : '—'}</b></div>
        </div>
        ${o.freed.length ? `<div class="block-head sub"><h3>O que volta para o orçamento</h3></div><ol class="dv-freed">${o.freed.map((f, i) => { const acc = o.freed.slice(0, i + 1).reduce((t, x) => t + x.monthly, 0); return `<li><span>Quitou <b>${esc(f.creditor)}</b>${f.endDue ? ` (${F.ymTxt(f.endDue.slice(0, 7))})` : ` (faltam ${f.openCount})`}</span><b class="ok-t">+${M(f.monthly)}/mês</b><small>acumulado: ${M(acc)}/mês</small></li>`; }).join('')}</ol>` : ''}
      </section>
    </div>
    <div class="form-actions split dv-foot"><button class="btn ghost" type="button" data-act="debtSettings">Teto e celular</button><button class="btn ghost" type="button" data-act="finImport">Importar arquivo</button><span class="grow"></span></div>`;
  }

  /* ---------------- calendário ---------------- */
  function calItems() {
    const today = P.today();
    return F.acordos().flatMap(a => a.parts.map(p => ({ a, p, st: D.partStatus(p, today), date: p.status === 'pago' ? (p.paidAt || p.due) : p.due })))
      .filter(x => (ui.calCred === 'all' || x.a.id === ui.calCred) && (ui.calStatus === 'all' || x.st === ui.calStatus || (ui.calStatus === 'aberto' && D.isOpen(x.p))));
  }
  function calView() {
    const today = P.today();
    if (!ui.calYm) ui.calYm = today.slice(0, 7);
    const [y, m] = ui.calYm.split('-').map(Number), first = new Date(y, m - 1, 1).getDay(), days = new Date(y, m, 0).getDate();
    const items = calItems(), dated = items.filter(x => x.date), undated = items.filter(x => !x.date && D.isOpen(x.p));
    const byDay = {}; dated.filter(x => x.date.startsWith(ui.calYm)).forEach(x => (byDay[x.date] = byDay[x.date] || []).push(x));
    const cells = [];
    for (let i = 0; i < first; i++) cells.push('<div class="cal-cell empty" aria-hidden="true"></div>');
    for (let d = 1; d <= days; d++) {
      const iso = `${ui.calYm}-${String(d).padStart(2, '0')}`, its = byDay[iso] || [];
      cells.push(`<button type="button" class="cal-cell ${iso === today ? 'today' : ''} ${ui.calDay === iso ? 'sel' : ''}" data-calday="${iso}" ${its.length ? '' : 'tabindex="-1"'} aria-label="${d}${its.length ? ': ' + its.map(x => `${x.a.creditor} ${D.STATUS[x.st]}`).join(', ') : ''}"><span>${d}</span><span class="cal-dots">${its.map(x => `<i class="d-${x.st}"></i>`).join('')}</span></button>`);
    }
    const dayList = (ui.calDay && byDay[ui.calDay]) || dated.filter(x => x.date.startsWith(ui.calYm)).sort((a, b) => a.date.localeCompare(b.date));
    const row = x => `<button type="button" class="row as-btn" data-acordo="${x.a.id}"><span class="row-main as-text"><span class="row-title">${esc(x.a.creditor)} · ${x.p.n}/${x.a.parts.length}</span><span class="row-meta">${x.date ? (x.p.status === 'pago' ? 'paga em ' : 'vence ') + F.date(x.date) + ' · ' : ''}${D.STATUS[x.st]}</span></span><b class="fin-amt">${M(x.p.paidAmount ?? x.p.amount)}</b></button>`;
    const chip = (key, v, l) => `<button type="button" class="chip ${ui[key] === v ? 'on' : ''}" aria-pressed="${ui[key] === v}" data-act="debtCalF" data-k="${key}" data-v="${v}">${esc(l)}</button>`;
    return `
    <div class="chips compact dv-filters" role="group" aria-label="Filtrar por credor">${chip('calCred', 'all', 'Todos')}${F.acordos().map(a => chip('calCred', a.id, a.creditor)).join('')}</div>
    <div class="chips dv-filters" role="group" aria-label="Filtrar por status">${chip('calStatus', 'all', 'Tudo')}${chip('calStatus', 'aberto', 'Em aberto')}${['boleto', 'pago', 'vencido', 'atraso', 'cancelado'].map(k => chip('calStatus', k, D.STATUS[k])).join('')}</div>
    <section class="block cal-box">
      <div class="cal-nav"><button class="icon-btn" type="button" data-act="debtCalM" data-v="-1" aria-label="Mês anterior">‹</button><h2>${F.ymTxt(ui.calYm)}</h2><button class="icon-btn" type="button" data-act="debtCalM" data-v="1" aria-label="Próximo mês">›</button></div>
      <div class="cal-grid" role="group" aria-label="Calendário de ${F.ymTxt(ui.calYm)}">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(d => `<span class="cal-wd" aria-hidden="true">${d}</span>`).join('')}${cells.join('')}</div>
      <div class="cal-legend">${['pendente', 'boleto', 'pago', 'vencido', 'atraso'].map(k => `<span><i class="d-${k}"></i>${D.STATUS[k]}</span>`).join('')}</div>
    </section>
    <section class="block"><div class="block-head"><h2>${ui.calDay ? F.date(ui.calDay) : 'Neste mês'}</h2></div>${dayList.length ? `<div class="list">${dayList.map(row).join('')}</div>` : '<p class="hint">Nada com data neste mês.</p>'}</section>
    ${undated.length ? `<section class="block"><div class="block-head"><h2>Sem data cadastrada</h2><span class="count">${undated.length}</span></div><p class="hint">O Zarpa não inventa vencimento. No Orçamento, a próxima de cada acordo entra como “sem data definida” no ciclo.</p><div class="list">${undated.slice(0, 30).map(row).join('')}</div></section>` : ''}`;
  }

  /* ---------------- simulador ---------------- */
  function simView() {
    const prof = F.profile(), ph = phone(), today = P.today();
    const phoneAmt = ph?.info && !ph.info.done ? ph.info.amount : 0;
    const sim = D.simulate(F.acordos(), today, prof.income || 0);
    const allDated = F.acordos().every(a => { const s = D.summarize(a, today); return s.status !== 'andamento' || s.endDue; });
    // com todas as datas: soma por mês de verdade; sem: "mês 1, mês 2…" pagando uma por mês
    let rows;
    if (allDated && sim.rows.length) {
      const by = {};
      F.acordos().forEach(a => a.parts.filter(D.isOpen).forEach(p => { const ym = p.due.slice(0, 7); (by[ym] = by[ym] || { debts: 0, items: [] }); by[ym].debts += p.amount; by[ym].items.push(a.creditor); }));
      rows = Object.keys(by).sort().map(ym => ({ label: F.ymTxt(ym), debts: by[ym].debts, free: prof.income ? prof.income - by[ym].debts : null }));
    } else rows = sim.rows.map(r => ({ label: `Mês ${r.i}`, debts: r.debts, free: r.free, ending: r.ending }));
    const max = Math.max(1, ...rows.map(r => r.debts));
    return `
    <section class="block">
      <div class="block-head"><h2>Quem acaba quando</h2></div>
      <div class="mir-table-wrap" tabindex="0" role="region" aria-label="Quem acaba quando"><table class="mir-table dv-table"><thead><tr><th scope="col">Acordo</th><th scope="col">Faltam</th><th scope="col">Saldo</th><th scope="col">Termina</th><th scope="col">Libera/mês</th></tr></thead>
      <tbody>${sim.ends.map(e => `<tr><th scope="row">${esc(e.creditor)}</th><td>${e.openCount} parc.</td><td>${M(e.balance)}</td><td>${e.endDue ? F.ymTxt(e.endDue.slice(0, 7)) : `em ${e.openCount} ${e.openCount === 1 ? 'mês' : 'meses'}*`}</td><td class="ok-t">+${M(e.monthly)}</td></tr>`).join('')}</tbody></table></div>
      ${sim.ends.some(e => !e.endDue) ? '<p class="hint">* Sem vencimento cadastrado, a conta é “pagando uma parcela por mês a partir da próxima”. Não é uma data: informe o vencimento no acordo para ver o mês certo.</p>' : ''}
    </section>
    <section class="block">
      <div class="block-head"><h2>Comprometimento mês a mês</h2>${allDated ? '' : '<span class="faint small">pagando 1 por mês</span>'}</div>
      ${rows.length ? `<div class="dv-chart" role="table" aria-label="Quanto os acordos levam por mês">${rows.map(r => `<div class="dv-chart-row" role="row"><span role="rowheader">${r.label}</span><span class="dv-chart-bar" role="cell"><i style="width:${r.debts / max * 100}%"></i></span><b role="cell">${M(r.debts)}</b>${prof.income ? `<small role="cell">sobra do salário ${M(r.free)}</small>` : ''}</div>`).join('')}
        <div class="dv-chart-row last" role="row"><span role="rowheader">Depois</span><span class="dv-chart-bar" role="cell"><i style="width:0"></i></span><b role="cell">${M(0)}</b>${prof.income ? `<small role="cell">sobra do salário ${M(prof.income)}</small>` : ''}</div></div>` : '<p class="hint">Nenhum acordo em aberto.</p>'}
      <div class="calc-table" style="margin-top:14px">
        <div><span>Hoje, acordos por mês</span><b>${M(sim.totalMonthly)}</b></div>
        <div><span>+ Celular (fora do teto)</span><b>${M(phoneAmt)}</b></div>
        <div class="calc-total"><span>Depois de quitar todos os acordos, volta por mês</span><b class="ok-t">${M(sim.totalMonthly)}</b></div>
      </div>
      ${prof.income ? '' : '<p class="hint">Informe sua renda no perfil financeiro para ver quanto do salário sobra em cada mês.</p>'}
    </section>`;
  }

  /* ---------------- conquistas ---------------- */
  function conqView() {
    const qs = S.all('fin_conq').sort((a, b) => String(b.at).localeCompare(String(a.at)));
    const o = view();
    const count = k => qs.filter(q => q.kind === k).length;
    return `
    <div class="smart-grid dv-grid" role="group" aria-label="Conquistas">
      <div class="smart k-ok"><span class="sm-ico" aria-hidden="true">💸</span><b>${count('parc')}</b><small>Parcelas pagas</small></div>
      <div class="smart k-accent"><span class="sm-ico" aria-hidden="true">🏁</span><b>${count('quit')}</b><small>Acordos finalizados</small></div>
      <div class="smart k-orange"><span class="sm-ico" aria-hidden="true">🚩</span><b>${count('marco')}</b><small>Marcos da jornada</small></div>
      <div class="smart k-blue"><span class="sm-ico" aria-hidden="true">↺</span><b>${M(totalFreed())}</b><small>Liberado por mês</small></div>
    </div>
    ${journeyBar(o)}
    <section class="block"><div class="block-head"><h2>Linha do tempo das vitórias</h2></div>
    ${qs.length ? `<ol class="dv-timeline">${qs.map(q => `<li class="k-${q.kind}"><span class="tl-ico" aria-hidden="true">${ICON[q.kind] || '★'}</span><div><b>${esc(TITLE[q.kind] || 'Conquista')}${q.creditor ? ' · ' + esc(q.creditor) : ''}${q.n ? ` ${q.n}/${q.of}` : ''}</b><p>${esc(q.text || '')}</p><small class="faint">${q.silent ? 'registrada no cadastro' : new Date(q.at).toLocaleDateString('pt-BR')}</small>${['quit', 'livre', 'marco'].includes(q.kind) ? ` <button class="link" type="button" data-replay="${q.id}">Comemorar de novo</button>` : ''}</div></li>`).join('')}</ol>`
      : '<div class="empty"><strong>Nenhuma conquista ainda.</strong><span>A primeira parcela registrada abre a temporada de comemorações.</span></div>'}
    </section>`;
  }

  /* ---------------- montagem ---------------- */
  P.mounts['fin-dividas'] = root => {
    if (!F.locked()) { if (F.debtReconcile()) { P.render(); return; } setTimeout(F.debtCheck, 300); }
    P.$$('[data-acordo]', root).forEach(b => b.onclick = () => F.acordoSheet(b.dataset.acordo));
    P.$$('[data-calday]', root).forEach(b => b.onclick = () => { ui.calDay = ui.calDay === b.dataset.calday ? null : b.dataset.calday; P.render(); });
    P.$$('[data-replay]', root).forEach(b => b.onclick = () => F.replayConq(b.dataset.replay));
  };
  const mine = { v: P.views['fin-dividas'], m: P.mounts['fin-dividas'] };
  F.gate('fin-dividas');
  const lock = { v: P.views['fin-dividas'], m: P.mounts['fin-dividas'] };
  P.views['fin-dividas'] = () => (F.locked() ? lock.v() : mine.v());
  P.mounts['fin-dividas'] = root => (F.locked() ? lock.m(root) : mine.m(root));

  /* ============================================================
     JANELAS
  ============================================================ */
  // Detalhe do acordo: números, parcelas e linha do tempo
  F.acordoSheet = id => P.sheet({
    title: F.acordo(id)?.creditor || 'Acordo', kicker: 'acordo de dívida', wide: true, live: true,
    render: () => {
      const a = F.acordo(id); if (!a) return '<p class="hint">Este acordo não existe mais.</p>';
      const s = D.summarize(a, P.today()), today = P.today();
      return `
        <div class="dv-detail-top">${statusPill(s.status === 'quitado' ? 'pago' : 'pendente').replace(D.STATUS.pago, 'Quitado').replace(D.STATUS.pendente, 'Em andamento')}<span class="faint small">${s.paidCount} de ${s.n} pagas · ${pct(s.pct)}</span></div>
        <span class="bar ${s.status === 'quitado' ? 'full' : ''}" role="img" aria-label="${pct(s.pct)} quitado"><span style="width:${s.pct}%"></span></span>
        <div class="calc-table" style="margin-top:12px">
          <div><span>Valor negociado</span><b>${M(a.total)}</b></div>
          <div><span>Parcela</span><b>${M(s.installment)} × ${s.n}</b></div>
          <div><span>Total já pago</span><b class="ok-t">${M(s.paid)}</b></div>
          <div class="calc-total"><span>Saldo devedor</span><b>${M(s.balance)}</b></div>
          <div><span>Próximo vencimento</span><b>${s.nextDue ? F.date(s.nextDue.due) : s.next ? 'não informado' : '—'}</b></div>
          <div><span>Termina</span><b>${s.endDue ? F.ymTxt(s.endDue.slice(0, 7)) : s.status === 'quitado' ? 'já terminou 🎉' : 'sem data cadastrada'}</b></div>
        </div>
        ${s.status === 'andamento' ? `<div class="form-actions split"><button class="btn primary" type="button" data-pay>Registrar pagamento</button><button class="btn ghost" type="button" data-dates>${s.nextDue ? 'Mudar vencimentos' : 'Informar vencimento'}</button><span class="grow"></span><button class="btn ghost" type="button" data-edit>Corrigir acordo</button></div>` : `<div class="form-actions split"><button class="btn ghost" type="button" data-edit>Corrigir acordo</button><span class="grow"></span></div>`}
        <div class="block-head sub"><h3>Parcelas</h3></div>
        <div class="list">${a.parts.map(p => { const st = D.partStatus(p, today); return `<button type="button" class="row as-btn dv-part st-row-${st}" data-part="${p.n}"><span class="row-main as-text"><span class="row-title">Parcela ${p.n}/${a.parts.length} ${statusPill(st)}</span><span class="row-meta">${p.status === 'pago' ? `paga ${p.paidAt ? 'em ' + F.date(p.paidAt) : '(data não informada)'}${p.method ? ' · ' + (PAY_METHODS[p.method] || p.method) : ''}${p.receiptId ? ' · 📎 comprovante' : ''}` : p.due ? `vence ${F.date(p.due)}` : 'vencimento não informado'}${p.boletoAt ? ` · boleto gerado ${F.date(p.boletoAt)}` : ''}</span></span><b class="fin-amt">${M(p.paidAmount ?? p.amount)}</b></button>`; }).join('')}</div>
        <div class="block-head sub"><h3>Linha do tempo</h3></div>
        <ol class="dv-log">${(a.log || []).slice().reverse().map(l => `<li><small>${new Date(l.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })}</small><span>${esc(l.text)}</span></li>`).join('') || '<li><span>Sem registros ainda.</span></li>'}</ol>`;
    },
    mount: api => {
      const q = sel => api.body.querySelector(sel);
      q('[data-pay]') && (q('[data-pay]').onclick = () => F.debtPayForm(id));
      q('[data-dates]') && (q('[data-dates]').onclick = () => F.debtDatesForm(id));
      q('[data-edit]') && (q('[data-edit]').onclick = () => F.acordoForm(F.acordo(id)));
      P.$$('[data-part]', api.body).forEach(b => b.onclick = () => F.partSheet(id, +b.dataset.part));
    }
  });

  // Uma parcela: status, datas, comprovante
  F.partSheet = (id, n) => P.sheet({
    title: `Parcela ${n}`, kicker: F.acordo(id)?.creditor || '', live: true,
    render: () => {
      const a = F.acordo(id), p = a?.parts.find(x => x.n === n); if (!p) return '';
      const st = D.partStatus(p, P.today());
      return `<div class="dv-detail-top">${statusPill(st)}<b>${M(p.paidAmount ?? p.amount)}</b></div>
        <dl class="tx-detail">
          <div><dt>Número</dt><dd>${n} de ${a.parts.length}</dd></div>
          <div><dt>Valor da parcela</dt><dd>${M(p.amount)}</dd></div>
          <div><dt>Vencimento</dt><dd>${p.due ? dBR(p.due) : 'não informado'}</dd></div>
          <div><dt>Boleto gerado em</dt><dd>${p.boletoAt ? dBR(p.boletoAt) : '—'}</dd></div>
          <div><dt>Pagamento</dt><dd>${p.status === 'pago' ? `${M(p.paidAmount ?? p.amount)}${p.paidAt ? ' em ' + dBR(p.paidAt) : ' (data não informada)'}${p.method ? ' · ' + (PAY_METHODS[p.method] || p.method) : ''}` : '—'}</dd></div>
          ${p.note ? `<div><dt>Observações</dt><dd>${esc(p.note)}</dd></div>` : ''}
        </dl>
        ${p.receiptId ? '<button class="btn ghost" type="button" data-receipt>📎 Ver comprovante</button>' : ''}
        <form class="form" data-pf style="margin-top:14px">
          <div class="row-fields">
            <label class="field"><span class="field-label">Vencimento</span><input type="date" name="due" value="${p.due || ''}"></label>
            <label class="field"><span class="field-label">Boleto gerado em</span><input type="date" name="boletoAt" value="${p.boletoAt || ''}"></label>
          </div>
          ${p.status === 'pago' ? `<label class="field"><span class="field-label">Data do pagamento</span><input type="date" name="paidAt" value="${p.paidAt || ''}"></label>` : ''}
          <div class="form-actions"><button class="btn" type="submit">Salvar datas</button></div>
        </form>
        <div class="block-head sub"><h3>Mudar status</h3></div>
        <div class="form-actions split dv-st-actions">
          ${p.status !== 'pago' && p.status !== 'cancelado' ? '<button class="btn primary" type="button" data-st="pagar">Registrar pagamento</button>' : ''}
          ${p.status === 'pendente' ? '<button class="btn ghost" type="button" data-st="boleto">Boleto disponível</button>' : ''}
          ${p.status === 'boleto' || p.status === 'cancelado' ? '<button class="btn ghost" type="button" data-st="pendente">Voltar para pendente</button>' : ''}
          ${p.status === 'pago' ? '<button class="btn ghost" type="button" data-st="desfazer">Desfazer pagamento</button>' : ''}
          ${p.status !== 'pago' && p.status !== 'cancelado' ? '<button class="btn ghost danger-t" type="button" data-st="cancelado">Cancelar parcela</button>' : ''}
        </div>
        <p class="hint">“Vencido” e “Em atraso” aparecem sozinhos quando a data passa (até 30 dias e mais de 30 dias). Toda mudança fica na linha do tempo do acordo.</p>`;
    },
    mount: api => {
      const a0 = () => F.acordo(id), part = () => a0().parts.find(x => x.n === n);
      const f = api.body.querySelector('[data-pf]');
      if (f) f.onsubmit = e => {
        e.preventDefault(); const a = a0(), p = part();
        const ch = { due: f.due.value || null, boletoAt: f.boletoAt.value || null }; if (f.paidAt) ch.paidAt = f.paidAt.value || null;
        const what = Object.entries(ch).filter(([k, v]) => (p[k] || null) !== v).map(([k, v]) => `${{ due: 'vencimento', boletoAt: 'boleto gerado', paidAt: 'data do pagamento' }[k]} ${v ? dBR(v) : 'apagado'}`);
        if (!what.length) return P.toast('Nada mudou.');
        F.saveAcordo(logIt({ ...a, parts: a.parts.map(x => x.n === n ? { ...x, ...ch } : x) }, `Parcela ${n}/${a.parts.length}: ${what.join(', ')}.`), `${a.creditor}: datas da parcela ${n}`);
        if (ch.paidAt !== undefined) { const t = S.get('fin_lanc', lancId(a, n)); if (t && t.status === 'realizado' && ch.paidAt) F.save('fin_lanc', { ...t, date: ch.paidAt, paidDate: ch.paidAt }, `${a.creditor}: data do pagamento ${n}`); }
        F.ensureDebtOccurrences(P.today(), C.addDays(P.today(), 400));
        P.toast('Datas salvas.');
      };
      api.body.querySelector('[data-receipt]')?.addEventListener('click', () => showReceipt(part().receiptId));
      P.$$('[data-st]', api.body).forEach(b => b.onclick = async () => {
        const a = a0(), k = b.dataset.st;
        if (k === 'pagar') return F.debtPayForm(id, n);
        if (k === 'desfazer') { if (await P.ask(`Desfazer o pagamento da parcela ${n}/${a.parts.length} do ${a.creditor}? Ela volta a ficar em aberto e o saldo devedor sobe de novo. O histórico guarda o registro.`, 'Desfazer pagamento')) { F.debtUnpay(id, n); P.toast('Pagamento desfeito.'); } return; }
        const label = { boleto: 'Boleto disponível', pendente: 'Pendente', cancelado: 'Cancelado' }[k];
        const extra = k === 'boleto' ? ' Isso NÃO marca como paga.' : k === 'cancelado' ? ' Ela sai do saldo devedor e do Orçamento (use quando o credor cancelar ou renegociar).' : '';
        if (!(await P.ask(`Mudar a parcela ${n}/${a.parts.length} do ${a.creditor} para “${label}”?${extra}`, 'Mudar status', k === 'cancelado'))) return;
        const today = P.today();
        F.saveAcordo(logIt({ ...a, parts: a.parts.map(x => x.n === n ? { ...x, status: k, boletoAt: k === 'boleto' && !x.boletoAt ? today : x.boletoAt } : x) }, `Parcela ${n}/${a.parts.length}: status “${label}”.`), `${a.creditor}: parcela ${n} → ${label}`);
        F.ensureDebtOccurrences(today, C.addDays(today, 400));
      });
    }
  });

  function showReceipt(rid) {
    const r = S.get('fin_comprov', rid); if (!r) return P.toast('Comprovante não encontrado neste aparelho.');
    P.sheet({ title: 'Comprovante', kicker: r.name || '', wide: true,
      render: () => r.data.startsWith('data:image') ? `<img class="dv-receipt" src="${r.data}" alt="Comprovante ${esc(r.name || '')}">` : `<p><a class="btn" href="${r.data}" download="${esc(r.name || 'comprovante.pdf')}">Baixar ${esc(r.name || 'comprovante')}</a></p>` });
  }
  // imagem vira JPEG pequeno (cabe no aparelho e na nuvem); PDF até 400 KB
  const readReceipt = file => new Promise((resolve, reject) => {
    if (!file) return resolve(null);
    const fr = new FileReader();
    if (file.type === 'application/pdf') { if (file.size > 400 * 1024) return reject(new Error('PDF grande demais (máx. 400 KB). Mande uma foto do comprovante.')); fr.onload = () => resolve({ data: fr.result, name: file.name }); fr.readAsDataURL(file); return; }
    if (!file.type.startsWith('image/')) return reject(new Error('Envie uma foto ou um PDF.'));
    fr.onload = () => { const img = new Image(); img.onload = () => { const k = Math.min(1, 900 / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); resolve({ data: c.toDataURL('image/jpeg', .62), name: file.name }); }; img.onerror = () => reject(new Error('Não consegui abrir essa imagem.')); img.src = fr.result; };
    fr.readAsDataURL(file);
  });

  // Registrar pagamento
  F.debtPayForm = (acordoId = null, nPre = null) => {
    const actives = F.acordos().filter(a => D.summarize(a, P.today()).status === 'andamento');
    if (!actives.length) return P.toast('Nenhum acordo em aberto para pagar. 🎉');
    let cur = acordoId && F.acordo(acordoId) ? acordoId : actives[0].id;
    let method = 'pix';
    P.sheet({
      title: 'Registrar pagamento', kicker: 'minhas dívidas',
      render: () => {
        const a = F.acordo(cur), open = a.parts.filter(D.isOpen);
        const n = nPre && open.some(p => p.n === nPre) ? nPre : open[0]?.n;
        const p = a.parts.find(x => x.n === n);
        return `<form class="form" data-payf>
          <label class="field"><span class="field-label">Credor</span><select name="acordo">${actives.map(x => `<option value="${x.id}" ${x.id === cur ? 'selected' : ''}>${esc(x.creditor)}</option>`).join('')}</select></label>
          <div class="row-fields">
            <label class="field"><span class="field-label">Parcela</span><select name="n">${open.map(x => `<option value="${x.n}" ${x.n === n ? 'selected' : ''}>${x.n}/${a.parts.length} · ${C.formatMoney(x.amount)}${x.due ? ' · vence ' + F.date(x.due) : ''}${x.status === 'boleto' ? ' · boleto disponível' : ''}</option>`).join('')}</select></label>
            <label class="field"><span class="field-label">Valor pago</span><input name="amount" inputmode="decimal" class="money-input" required value="${inM(p?.amount)}"></label>
          </div>
          <label class="field"><span class="field-label">Data do pagamento</span><input type="date" name="date" required value="${P.today()}" max="${P.today()}"></label>
          <div class="field"><span class="field-label" id="lbl-paym">Forma de pagamento</span><div class="chips compact" role="group" aria-labelledby="lbl-paym">${Object.entries(PAY_METHODS).map(([k, l]) => `<button type="button" class="chip ${method === k ? 'on' : ''}" aria-pressed="${method === k}" data-m="${k}">${l}</button>`).join('')}</div></div>
          <label class="field"><span class="field-label">Comprovante (opcional)</span><input type="file" name="receipt" accept="image/*,application/pdf"><span class="hint">Foto ou PDF. Fica guardado com criptografia, junto dos seus dados.</span></label>
          <label class="field"><span class="field-label">Observações</span><input name="note" placeholder="opcional"></label>
          <p class="form-error" hidden></p>
          <div class="form-actions"><button class="btn primary" type="submit">Confirmar pagamento</button></div></form>`;
      },
      mount: api => {
        const f = api.body.querySelector('[data-payf]');
        const err = m => { const e = api.body.querySelector('.form-error'); e.textContent = m; e.hidden = false; };
        f.acordo.onchange = () => { cur = f.acordo.value; nPre = null; api.refresh(); };
        f.n.onchange = () => { const p = F.acordo(cur).parts.find(x => x.n === +f.n.value); f.amount.value = inM(p.amount); nPre = +f.n.value; };
        P.$$('[data-m]', api.body).forEach(b => b.onclick = () => { method = b.dataset.m; P.$$('[data-m]', api.body).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); });
        let busy = false;
        f.onsubmit = async e => {
          e.preventDefault(); if (busy) return;
          const a = F.acordo(cur), n = +f.n.value, amount = C.parseMoney(f.amount.value), date = f.date.value;
          if (!(amount > 0)) return err('Digite o valor pago, por exemplo 133,60.');
          if (!date) return err('Informe a data do pagamento.');
          if (date > P.today()) return err('A data do pagamento não pode ser no futuro. Pagamento futuro é vencimento: use “Informar vencimento”.');
          const p = a.parts.find(x => x.n === n);
          const dup = D.duplicateOf(a, { n, amount, date });
          if (dup && !(await P.ask(`Possível pagamento repetido: você já registrou ${C.formatMoney(amount)} para ${a.creditor} em ${dBR(date)} (parcela ${dup.n}/${a.parts.length}). É mesmo outro pagamento?`, 'Sim, é outro pagamento', false))) return;
          const lowerN = a.parts.find(x => D.isOpen(x) && x.n < n);
          if (lowerN && !(await P.ask(`A parcela ${lowerN.n} ainda está em aberto e você está pagando a ${n}. Confere?`, 'Sim, é a parcela ' + n, false))) return;
          if (amount !== p.amount && !(await P.ask(`O valor pago (${C.formatMoney(amount)}) é diferente da parcela (${C.formatMoney(p.amount)}). Registrar assim mesmo? O saldo devedor do acordo não muda de valor da parcela; o que muda é o “total pago”.`, 'Registrar assim', false))) return;
          busy = true;
          let receiptId = null;
          try { const r = await readReceipt(f.receipt.files[0]); if (r) receiptId = S.put('fin_comprov', { acordoId: a.id, n, name: r.name, data: r.data }).id; }
          catch (x) { busy = false; return err(x.message); }
          const res = await F.debtPay(a.id, { n, amount, date, method, note: f.note.value.trim(), receiptId });
          busy = false;
          if (res.error) return err(res.error);
          api.close();
          P.openSheets.filter(s => s.refreshOnChange).forEach(s => s.refresh());
          P.render();
          setTimeout(F.debtCheck, 200);
        };
      }
    });
  };

  // Vencimentos: dia do mês + mês da próxima parcela em aberto (nada é inventado)
  F.debtDatesForm = id => {
    const a = F.acordo(id), next = a.parts.find(D.isOpen);
    P.sheet({ title: 'Vencimentos', kicker: a.creditor,
      render: () => `<form class="form">
        <p class="hint">Olhe no boleto ou no acordo. Com o dia e o mês da próxima parcela (${next ? next.n + '/' + a.parts.length : '—'}), o Zarpa calcula as seguintes, uma por mês. Dá para mudar qualquer data depois, parcela por parcela.</p>
        <div class="row-fields">
          <label class="field"><span class="field-label">Dia do vencimento</span><input name="day" type="number" min="1" max="31" required value="${a.dueDay || ''}" placeholder="ex.: 10"></label>
          <label class="field"><span class="field-label">Mês da parcela ${next?.n || ''}</span><input name="month" type="month" required value="${next?.due ? next.due.slice(0, 7) : ''}"></label>
        </div>
        <label class="check-line"><input type="checkbox" name="over"> Trocar também as datas que já estão preenchidas</label>
        <p class="form-error" hidden></p>
        <div class="form-actions"><button class="btn primary" type="submit">Salvar vencimentos</button></div></form>`,
      mount: api => {
        api.body.querySelector('form').onsubmit = e => {
          e.preventDefault(); const f = e.target, day = parseInt(f.day.value, 10);
          const err = m => { const p = api.body.querySelector('.form-error'); p.textContent = m; p.hidden = false; };
          if (!(day >= 1 && day <= 31)) return err('O dia é um número de 1 a 31.');
          if (!/^\d{4}-\d{2}$/.test(f.month.value)) return err('Escolha o mês.');
          const cur = F.acordo(id);
          const parts = D.schedule(cur.parts, day, f.month.value, f.over.checked);
          F.saveAcordo(logIt({ ...cur, parts, dueDay: day }, `Vencimentos informados: dia ${day}, a partir de ${F.ymTxt(f.month.value)} (parcela ${next?.n}).`), `${cur.creditor}: vencimentos`);
          F.ensureDebtOccurrences(P.today(), C.addDays(P.today(), 400));
          api.close(); P.toast('Vencimentos salvos. Agora eles aparecem no calendário, no Orçamento e nos avisos.');
        };
      } });
  };

  // Novo acordo / corrigir acordo — mostra o impacto no teto antes de confirmar
  F.acordoForm = (a = null) => {
    P.sheet({ title: a ? `Corrigir ${a.creditor}` : 'Novo acordo', kicker: 'minhas dívidas',
      render: () => `<form class="form" data-af>
        <label class="field"><span class="field-label">Credor</span><input name="creditor" required value="${esc(a?.creditor || '')}" placeholder="ex.: Inter"></label>
        <div class="row-fields">
          <label class="field"><span class="field-label">Valor total do acordo</span><input name="total" inputmode="decimal" class="money-input" required value="${inM(a?.total)}" placeholder="ex.: 801,60"></label>
          <label class="field"><span class="field-label">Nº de parcelas</span><input name="n" type="number" min="1" max="120" required value="${a?.parts.length || ''}" placeholder="ex.: 6"></label>
        </div>
        <div class="row-fields">
          <label class="field"><span class="field-label">Valor de cada parcela</span><input name="inst" inputmode="decimal" class="money-input" value="${inM(a?.installment)}" placeholder="calculado se ficar vazio"></label>
          ${a ? '' : '<label class="field"><span class="field-label">Parcelas já pagas</span><input name="paid" type="number" min="0" value="0"><span class="hint">Entram como pagas, sem data (preencha depois se quiser).</span></label>'}
        </div>
        <div class="dv-impact" aria-live="polite"></div>
        <p class="form-error" hidden></p>
        <div class="form-actions"><button class="btn primary" type="submit">${a ? 'Revisar mudanças' : 'Cadastrar acordo'}</button></div></form>`,
      mount: api => {
        const f = api.body.querySelector('[data-af]'), box = api.body.querySelector('.dv-impact');
        const err = m => { const p = api.body.querySelector('.form-error'); p.textContent = m; p.hidden = !m; };
        const read = () => { const total = C.parseMoney(f.total.value), n = parseInt(f.n.value, 10); let inst = f.inst.value.trim() ? C.parseMoney(f.inst.value) : (total > 0 && n > 0 ? Math.round(total / n) : null); return { creditor: f.creditor.value.trim(), total, n, inst, paid: f.paid ? parseInt(f.paid.value || '0', 10) : 0 }; };
        const impact = () => {
          const v = read(), o = view(), capV = cap();
          if (!(v.inst > 0)) { box.innerHTML = ''; return; }
          const before = o.monthly - (a ? D.summarize(a, P.today()).monthly : 0), after = before + v.inst;
          const mism = v.total > 0 && v.n > 0 && Math.abs(v.inst * v.n - v.total) > v.n ? `<p class="small warn-t">Atenção: ${v.n} × ${C.formatMoney(v.inst)} = ${C.formatMoney(v.inst * v.n)}, diferente do total ${C.formatMoney(v.total)}. A última parcela ajusta a diferença.</p>` : '';
          box.innerHTML = `<div class="dv-cap ${capV && after > capV ? 'over' : ''}"><div class="dv-cap-head"><span>Acordos por mês com este</span><b>${C.formatMoney(after)}${capV ? ' de ' + C.formatMoney(capV) : ''}</b></div>
            ${capV ? `<div class="bar ${after > capV ? 'over' : after / capV >= .8 ? 'warn' : ''}"><span style="width:${Math.min(100, after / capV * 100)}%"></span></div><p class="small">${after > capV ? `<b class="bad-t">Passa do teto em ${C.formatMoney(after - capV)}.</b> Dá para cadastrar mesmo assim, mas o orçamento vai sentir.` : `Sobra ${C.formatMoney(capV - after)} no teto.`}</p>` : ''}${mism}</div>`;
        };
        f.addEventListener('input', impact); f.addEventListener('change', impact); impact();
        f.onsubmit = async e => {
          e.preventDefault(); err('');
          const v = read();
          if (!v.creditor) return err('Escreva o nome do credor.');
          if (!(v.total > 0)) return err('Digite o valor total, por exemplo 801,60.');
          if (!(v.n >= 1)) return err('Quantas parcelas? Pelo menos 1.');
          if (!(v.inst > 0)) return err('Digite o valor da parcela.');
          if (!a) {
            if (!(v.paid >= 0 && v.paid <= v.n)) return err(`Parcelas já pagas: de 0 a ${v.n}.`);
            const twin = F.acordos().find(x => norm(x.creditor) === norm(v.creditor) && D.summarize(x, P.today()).status === 'andamento');
            if (twin && !(await P.ask(`Já existe um acordo em andamento com ${twin.creditor}. Cadastrar outro mesmo assim?`, 'Cadastrar outro', false))) return;
            const capV = cap(), after = view().monthly + v.inst;
            if (capV && after > capV && !(await P.ask(`Com este acordo, os acordos somam ${C.formatMoney(after)} por mês e passam do teto de ${C.formatMoney(capV)} em ${C.formatMoney(after - capV)}. Cadastrar mesmo assim?`, 'Cadastrar mesmo assim', false))) return;
            const rec = { id: 'ac-' + (slug(v.creditor) || 'acordo') + (F.acordo('ac-' + slug(v.creditor)) || S.raw().fin_acordo?.['ac-' + slug(v.creditor)] ? '-' + P.uid().slice(0, 4) : ''), creditor: v.creditor, total: v.total, installment: v.inst, parts: D.buildParts(v.total, v.n, v.inst, v.paid), status: 'andamento', log: [] };
            const saved = F.saveAcordo(logIt(rec, `Acordo cadastrado: ${C.formatMoney(v.total)} em ${v.n}× ${C.formatMoney(v.inst)}.${v.paid ? ` ${v.paid} parcela${v.paid > 1 ? 's' : ''} já paga${v.paid > 1 ? 's' : ''} (sem data).` : ''}`), `Novo acordo: ${v.creditor}`);
            storeNew(true);   // parcelas que já vieram pagas não viram festa agora
            F.ensureDebtOccurrences(P.today(), C.addDays(P.today(), 400));
            api.close(); P.toast(`Acordo com ${v.creditor} cadastrado.`); F.acordoSheet(saved.id); return;
          }
          // corrigir: mostra o que muda e só grava depois do "Confirmar"; pagamentos já feitos ficam como estão
          const paidN = a.parts.filter(p => p.status === 'pago').length;
          if (v.n < paidN) return err(`Já há ${paidN} parcelas pagas. O acordo não pode ter menos que isso.`);
          const changes = [];
          if (v.creditor !== a.creditor) changes.push(`credor: ${a.creditor} → ${v.creditor}`);
          if (v.total !== a.total) changes.push(`total: ${C.formatMoney(a.total)} → ${C.formatMoney(v.total)}`);
          if (v.n !== a.parts.length) changes.push(`parcelas: ${a.parts.length} → ${v.n}`);
          if (v.inst !== a.installment) changes.push(`parcela: ${C.formatMoney(a.installment)} → ${C.formatMoney(v.inst)}`);
          if (!changes.length) return err('Nada mudou.');
          if (!(await P.ask(`Corrigir o acordo ${a.creditor}? ${changes.join('; ')}. Os pagamentos já registrados continuam exatamente como estão.`, 'Confirmar correção', false))) return;
          // parcelas fechadas (pagas/canceladas) ficam; as abertas são refeitas com os valores novos
          const fresh = D.buildParts(v.total, v.n, v.inst, 0);
          const parts = fresh.map(np => { const old = a.parts.find(x => x.n === np.n); return old && !D.isOpen(old) ? old : { ...np, due: old?.due || null, boletoAt: old?.boletoAt || null, status: old?.status === 'boleto' ? 'boleto' : 'pendente' }; });
          const removed = a.parts.filter(x => x.n > v.n && D.isOpen(x));
          removed.forEach(x => { const t = S.get('fin_lanc', lancId(a, x.n)); if (t && t.status === 'previsto') F.save('fin_lanc', { ...t, status: 'cancelado' }, `${a.creditor}: parcela ${x.n} saiu do acordo`); });
          F.saveAcordo(logIt({ ...a, creditor: v.creditor, total: v.total, installment: v.inst, parts }, `Acordo corrigido: ${changes.join('; ')}.`), `${a.creditor}: acordo corrigido`);
          F.ensureDebtOccurrences(P.today(), C.addDays(P.today(), 400));
          api.close(); P.toast('Acordo corrigido. Os pagamentos anteriores foram preservados.');
        };
      } });
  };

  // Teto mensal e vínculo do celular
  F.debtSettings = () => P.sheet({ title: 'Teto e celular', kicker: 'minhas dívidas', live: true,
    render: () => {
      const ph = phone(), cands = F.phoneCandidates();
      return `<form class="form" data-capf>
        <label class="field"><span class="field-label">Teto mensal para os acordos</span><input name="cap" inputmode="decimal" class="money-input" value="${inM(cap())}" placeholder="ex.: 500,00"><span class="hint">Só os acordos negociados contam. O celular fica fora.</span></label>
        <div class="form-actions"><button class="btn primary" type="submit">Salvar teto</button></div></form>
        <div class="block-head sub"><h3>Celular</h3></div>
        <p class="hint">O Zarpa não cria outro cadastro: escolha o registro que já existe. O valor é lido dele, então se você mudar lá, muda aqui.</p>
        ${ph?.info ? `<p class="small">Vinculado a <b>${esc(ph.info.desc)}</b> (${ph.info.kind}) · ${M(ph.info.amount)} por mês.</p>` : ''}
        ${cands.length ? `<div class="list">${cands.map(c => `<button type="button" class="row as-btn" data-ph="${c.ref.col}|${c.ref.id}"><span class="row-main as-text"><span class="row-title">${esc(c.info.desc)}</span><span class="row-meta">${c.info.kind}${ph?.ref?.id === c.ref.id ? ' · vinculado' : ''}</span></span><b class="fin-amt">${M(c.info.amount)}</b></button>`).join('')}</div>`
          : '<div class="empty"><strong>Não achei o cadastro do celular.</strong><span>Procurei por “celular”, nomes de aparelho e pelo valor de R$ 163,00 nas contas fixas, parcelamentos e lançamentos pendentes. Se ele estiver com outro nome, me diga qual é.</span></div>'}
        ${ph ? '<div class="form-actions"><button class="btn ghost" type="button" data-unph>Desvincular</button></div>' : ''}`;
    },
    mount: api => {
      const f = api.body.querySelector('[data-capf]');
      f.onsubmit = e => { e.preventDefault(); const v = f.cap.value.trim() ? C.parseMoney(f.cap.value) : null; if (v !== null && !(v > 0)) return P.toast('Digite o teto assim: 500,00.'); F.setProfile({ debtCap: v }); P.toast(v ? `Teto de ${C.formatMoney(v)} salvo.` : 'Teto removido.'); };
      P.$$('[data-ph]', api.body).forEach(b => b.onclick = () => { const [col, id] = b.dataset.ph.split('|'); F.setProfile({ debtPhone: { col, id } }); P.toast('Celular vinculado ao cadastro existente.'); });
      api.body.querySelector('[data-unph]')?.addEventListener('click', () => { F.setProfile({ debtPhone: null }); });
    } });

  /* ---------------- importar arquivo de acordos (.json) ---------------- */
  // tipo "prisma-dividas": mostra tudo antes; só grava no "Cadastrar"; rodar de novo não duplica
  F.importDebts = plan => {
    F.ensureSeeds();
    const money = v => (typeof v === 'number' ? Math.round(v * 100) : C.parseMoney(v));
    const items = (plan.acordos || []).map(x => {
      const total = money(x.total), n = parseInt(x.parcelas, 10), inst = money(x.parcela), paid = parseInt(x.pagas || 0, 10);
      const id = 'ac-' + slug(x.chave || x.credor);
      const exists = S.raw().fin_acordo?.[id];
      const errs = [];
      if (!(total > 0 && n > 0 && inst > 0)) errs.push('valores incompletos');
      if (Math.abs(inst * n - total) > n) errs.push(`${n} × ${C.formatMoney(inst)} não dá ${C.formatMoney(total)}`);
      if (money(x.pago ?? 0) !== inst * paid) errs.push(`total pago (${C.formatMoney(money(x.pago ?? 0))}) não bate com ${paid} parcela(s)`);
      // dívidas que já estão no app com o nome do credor: viram a parcela do acordo para não contar duas vezes
      const rx = new RegExp(`(^|[^a-z0-9])${norm(x.credor).replace(/[^a-z0-9 ]/g, '')}($|[^a-z0-9])`);   // palavra inteira: “inter” não pega “internet”
      const twins = F.txs().filter(t => t.kind === 'despesa' && t.status === 'previsto' && !String(t.id).startsWith('acordo-') && rx.test(norm(t.desc)));
      const twinRecs = F.recs().filter(r => rx.test(norm(r.desc)));
      return { x, id, total, n, inst, paid, exists, errs, twins, twinRecs, boleto: (x.boletoDisponivel || []).map(Number) };
    });
    const capV = plan.teto ? money(plan.teto) : null;
    const phoneHint = plan.celular || null;
    const cands = F.phoneCandidates();
    const phoneMatch = phoneHint ? cands.filter(c => (phoneHint.procurar || ['celular']).some(k => norm(c.info.desc).includes(norm(k))) || c.info.amount === money(phoneHint.valor)) : [];
    const newOnes = items.filter(i => !i.exists && !i.errs.length);
    const monthly = newOnes.reduce((t, i) => t + i.inst, 0) + view().monthly;
    P.sheet({ title: plan.titulo || 'Importar acordos', kicker: 'confira antes de cadastrar', wide: true,
      render: () => `
        <p class="lede">Nada é marcado como pago além do que o arquivo diz que já foi pago. Boleto disponível não é pagamento. Nenhuma data é inventada.</p>
        <div class="list">${items.map(i => `<div class="row"><span class="row-main as-text"><span class="row-title">${esc(i.x.credor)} · ${C.formatMoney(i.total)} em ${i.n}× ${C.formatMoney(i.inst)}</span>
          <span class="row-meta">${i.exists ? 'já cadastrado: nada muda' : i.errs.length ? `<b class="bad-t">não vou cadastrar: ${esc(i.errs.join('; '))}</b>` : `${i.paid} paga${i.paid === 1 ? '' : 's'} (${C.formatMoney(i.paid * i.inst)}) · saldo ${C.formatMoney(i.total - i.paid * i.inst)}${i.boleto.length ? ` · boleto ${i.boleto.join(', ')}/${i.n} disponível (não pago)` : ''}`}</span></span></div>`).join('')}</div>
        ${items.some(i => !i.exists && (i.twins.length || i.twinRecs.length)) ? `<div class="block-head sub"><h3>Já existe no app com esse nome</h3></div><p class="hint">Para não contar duas vezes no Orçamento, os pendentes abaixo saem (ficam como cancelados, com histórico) e a parcela do acordo entra no lugar. Desmarque o que não for a mesma coisa.</p>
          <div class="list">${items.filter(i => !i.exists).flatMap(i => i.twins.map(t => `<label class="row check-row"><input type="checkbox" data-twin="${t.id}" checked><span class="row-main as-text"><span class="row-title">${esc(t.desc)}</span><span class="row-meta">${C.formatMoney(t.amount)} · ${t.noDue ? 'sem data' : F.date(t.date)} · pendente</span></span></label>`).concat(i.twinRecs.map(r => `<div class="row"><span class="row-main as-text"><span class="row-title">${esc(r.desc)}</span><span class="row-meta">conta fixa com o nome do credor: confira em Configurações de finanças se ela deve continuar</span></span></div>`))).join('')}</div>` : ''}
        <div class="block-head sub"><h3>Teto e celular</h3></div>
        <div class="calc-table">
          ${capV ? `<div><span>Teto mensal dos acordos</span><b>${C.formatMoney(capV)}</b></div>` : ''}
          <div><span>Acordos por mês</span><b>${C.formatMoney(monthly)}</b></div>
          ${capV ? `<div class="calc-total ${monthly > capV ? 'bad' : ''}"><span>Sobra no teto</span><b>${C.formatMoney(capV - monthly)}</b></div>` : ''}
        </div>
        <p class="small">${phoneMatch.length === 1 ? `Celular: vou usar o cadastro que já existe, <b>${esc(phoneMatch[0].info.desc)}</b> (${C.formatMoney(phoneMatch[0].info.amount)}, ${phoneMatch[0].info.kind}). Nada novo é criado, e ele fica fora do teto.` : phoneMatch.length > 1 ? 'Celular: achei mais de um cadastro parecido. Depois de importar, escolha o certo em “Teto e celular”. Nada novo é criado.' : 'Celular: não achei o cadastro existente neste aparelho. Depois de importar, vincule em “Teto e celular”. Nada novo é criado.'}</p>
        <div class="form-actions"><button class="btn ghost" type="button" data-no>Cancelar</button><button class="btn primary" type="button" data-yes ${newOnes.length || capV ? '' : 'disabled'}>Cadastrar</button></div>`,
      mount: api => {
        api.body.querySelector('[data-no]').onclick = () => api.close();
        api.body.querySelector('[data-yes]').onclick = () => {
          const tag = plan.titulo || 'Acordos';
          const twinIds = P.$$('[data-twin]', api.body).filter(c => c.checked).map(c => c.dataset.twin);
          twinIds.forEach(tid => { const t = S.get('fin_lanc', tid); if (t) F.save('fin_lanc', { ...t, status: 'cancelado', canceledBy: 'acordo' }, `${tag}: “${t.desc}” virou parcela de acordo (não conta duas vezes)`); });
          newOnes.forEach(i => {
            let parts = D.buildParts(i.total, i.n, i.inst, i.paid).map(p => i.boleto.includes(p.n) && p.status !== 'pago' ? { ...p, status: 'boleto' } : p);
            const log = [{ at: nowIso(), text: `Acordo cadastrado: ${C.formatMoney(i.total)} em ${i.n}× ${C.formatMoney(i.inst)}.` }];
            if (i.paid) log.push({ at: nowIso(), text: `Parcela${i.paid > 1 ? 's' : ''} 1${i.paid > 1 ? '–' + i.paid : ''}/${i.n} já paga${i.paid > 1 ? 's' : ''} antes do cadastro (${C.formatMoney(i.paid * i.inst)}). Data do pagamento: não informada.` });
            if (i.boleto.length) log.push({ at: nowIso(), text: `Boleto ${i.boleto.join(', ')}/${i.n} disponível (ainda não pago).` });
            F.saveAcordo({ id: i.id, creditor: i.x.credor, total: i.total, installment: i.inst, parts, status: 'andamento', note: i.x.obs || '', log }, `${tag}: acordo ${i.x.credor}`);
          });
          const prof = {};
          if (capV) prof.debtCap = capV;
          if (phoneMatch.length === 1 && !F.profile().debtPhone) prof.debtPhone = phoneMatch[0].ref;
          if (Object.keys(prof).length) F.setProfile(prof);
          storeNew(true);   // o que já veio pago entra nas conquistas, sem festa (não foi pago agora)
          F.ensureDebtOccurrences(P.today(), C.addDays(P.today(), 400));
          api.close(); P.toast(`${newOnes.length} acordo${newOnes.length === 1 ? '' : 's'} cadastrado${newOnes.length === 1 ? '' : 's'}.`);
          ui.tab = 'geral'; P.go('fin-dividas'); P.render();
        };
      } });
  };

  /* ---------------- ações ---------------- */
  Object.assign(P.actions, {
    finDebts: () => P.go('fin-dividas'),
    debtTab: el => { ui.tab = el.dataset.v; P.render(); },
    debtPay: () => F.debtPayForm(),
    debtNew: () => F.acordoForm(),
    debtSettings: () => F.debtSettings(),
    debtPhone: () => F.debtSettings(),
    debtCalF: el => { ui[el.dataset.k] = el.dataset.v; ui.calDay = null; P.render(); },
    debtCalM: el => { ui.calYm = D.addMonths(ui.calYm, +el.dataset.v); ui.calDay = null; P.render(); },
    finImport: () => F.importPick()
  });

  // resumo para o Painel (uma linha, sem poluir)
  F.debtEntry = () => {
    const list = F.acordos(); const o = view();
    if (!list.length) return `<button type="button" class="mir-entry" data-act="finDebts"><span><b>Minhas Dívidas</b><small>Acordos, parcelas e a jornada até quitar tudo</small></span><span aria-hidden="true">›</span></button>`;
    return `<button type="button" class="mir-entry dv-entry" data-act="finDebts"><span><b>Minhas Dívidas · ${pct(o.pct)} quitado</b><small>${o.activeCount ? `faltam ${M(o.balance)} · ${M(o.monthly)} por mês` : 'tudo quitado 🎉'}</small><span class="bar" aria-hidden="true"><span style="width:${o.pct}%"></span></span></span><span aria-hidden="true">›</span></button>`;
  };
})();
