/* ============================================================
   FINANCEIRO+ — Minhas Dívidas: o motor (sem tela)
   Funções puras, em centavos. Cada acordo guarda as próprias
   parcelas; os números da tela saem SEMPRE daqui, a partir dos
   registros, nunca de valores fixos.
   Regras: nada é marcado como pago sem você registrar; boleto
   disponível não é pagamento; datas só existem se você informar;
   saldo devedor nunca fica negativo.
============================================================ */
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const addMonths = (ym, k) => { let [y, m] = ym.split('-').map(Number); m += k; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1; return `${y}-${pad(m)}`; };
  const dim = (y, m) => new Date(y, m, 0).getDate();
  const dayIn = (ym, d) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(Math.min(d, dim(y, m)))}`; };
  const diffDays = (a, b) => Math.round((Date.UTC(...b.split('-').map((x, i) => i === 1 ? x - 1 : +x)) - Date.UTC(...a.split('-').map((x, i) => i === 1 ? x - 1 : +x))) / 864e5);

  const STATUS = { pendente: 'Pendente', boleto: 'Boleto disponível', pago: 'Pago', vencido: 'Vencido', atraso: 'Em atraso', cancelado: 'Cancelado' };
  // vencido = passou do vencimento há até 30 dias; em atraso = mais de 30 dias
  function partStatus(p, today) {
    if (p.status === 'pago' || p.status === 'cancelado') return p.status;
    if (p.due && p.due < today) return diffDays(p.due, today) > 30 ? 'atraso' : 'vencido';
    return p.status === 'boleto' ? 'boleto' : 'pendente';
  }
  const isOpen = p => p.status !== 'pago' && p.status !== 'cancelado';

  // parcelas novas: todas com o valor da parcela; a última absorve a diferença de centavos do total
  function buildParts(total, n, installment, paidCount = 0) {
    const parts = [];
    for (let k = 1; k <= n; k++) {
      const amount = k < n ? installment : Math.max(0, total - installment * (n - 1));
      parts.push({ n: k, amount, status: k <= paidCount ? 'pago' : 'pendente', due: null, boletoAt: null, paidAt: null, paidAmount: k <= paidCount ? amount : null, method: null, note: '', receiptId: null });
    }
    return parts;
  }

  // vencimentos: só com o que você informou (dia + mês da próxima parcela em aberto)
  function schedule(parts, dueDay, nextMonth, overwrite = false) {
    let i = 0;
    return parts.map(p => {
      if (!isOpen(p)) return p;
      const due = dayIn(addMonths(nextMonth, i++), dueDay);
      return p.due && !overwrite ? p : { ...p, due };
    });
  }

  function summarize(a, today) {
    const parts = a.parts || [];
    const paidParts = parts.filter(p => p.status === 'pago');
    const open = parts.filter(isOpen).sort((x, y) => x.n - y.n);
    const paid = paidParts.reduce((s, p) => s + (p.paidAmount ?? p.amount), 0);
    const balance = Math.max(0, open.reduce((s, p) => s + p.amount, 0));
    const quitado = open.length === 0 && paidParts.length > 0 && balance === 0;
    const dated = open.filter(p => p.due).sort((x, y) => x.due.localeCompare(y.due));
    const installment = a.installment || (open[0]?.amount ?? 0);
    return {
      id: a.id, creditor: a.creditor, total: a.total, n: parts.length, installment,
      paidCount: paidParts.length, openCount: open.length, cancelledCount: parts.filter(p => p.status === 'cancelado').length,
      paid, balance, pct: a.total ? Math.min(100, paid / a.total * 100) : 0,
      next: open[0] || null, nextDue: dated[0] || null,
      endDue: open.length && dated.length === open.length ? dated[dated.length - 1].due : null,   // só se TODAS as abertas têm data
      late: open.filter(p => ['vencido', 'atraso'].includes(partStatus(p, today))).length,
      status: quitado ? 'quitado' : a.status === 'cancelado' ? 'cancelado' : 'andamento',
      monthly: quitado || a.status === 'cancelado' ? 0 : installment
    };
  }

  function overview(acordos, today, cap = null) {
    const list = acordos.filter(a => !a.deleted).map(a => summarize(a, today));
    const active = list.filter(s => s.status === 'andamento');
    const sum = (arr, k) => arr.reduce((s, x) => s + x[k], 0);
    const negotiated = sum(list.filter(s => s.status !== 'cancelado'), 'total');
    const paid = sum(list, 'paid');
    const monthly = sum(active, 'monthly');
    const upcoming = acordos.filter(a => !a.deleted).flatMap(a => (a.parts || []).filter(p => isOpen(p) && p.due).map(p => ({ acordoId: a.id, creditor: a.creditor, n: p.n, of: a.parts.length, amount: p.amount, due: p.due, status: partStatus(p, today) })))
      .sort((x, y) => x.due.localeCompare(y.due));
    const byBalance = active.slice().sort((x, y) => y.balance - x.balance);
    // próxima a acabar: menos parcelas em aberto; empate → menor saldo
    const nextToFinish = active.slice().sort((x, y) => x.openCount - y.openCount || x.balance - y.balance)[0] || null;
    return {
      list, active, negotiated, paid, balance: sum(active, 'balance'),
      pct: negotiated ? Math.min(100, paid / negotiated * 100) : 0,
      monthly, activeCount: active.length, doneCount: list.filter(s => s.status === 'quitado').length,
      paidParts: sum(list, 'paidCount'), openParts: sum(active, 'openCount'),
      upcoming, biggest: byBalance[0] || null, nextToFinish,
      // em ordem de quitação: quanto cada uma devolve por mês ao orçamento
      freed: active.slice().sort((x, y) => x.openCount - y.openCount || x.balance - y.balance).map(s => ({ id: s.id, creditor: s.creditor, monthly: s.monthly, openCount: s.openCount, endDue: s.endDue })),
      cap: cap ? { cap, used: monthly, left: cap - monthly, pct: Math.round(monthly / cap * 10000) / 100, over: monthly > cap } : null
    };
  }

  // Simulação "pagando uma parcela por mês": mês 1 = o próximo pagamento de cada acordo.
  // Com datas cadastradas usa o mês real; sem datas, usa "daqui a N meses" (não inventa calendário).
  function simulate(acordos, today, income = 0, extra = 0) {
    const sums = acordos.filter(a => !a.deleted).map(a => summarize(a, today)).filter(s => s.status === 'andamento');
    const months = Math.max(0, ...sums.map(s => s.openCount));
    const rows = [];
    for (let i = 0; i < months; i++) {
      const items = sums.filter(s => s.openCount > i).map(s => ({ creditor: s.creditor, amount: s.installment }));
      const debts = items.reduce((t, x) => t + x.amount, 0);
      rows.push({ i: i + 1, debts, withExtra: debts + extra, free: income ? income - debts - extra : null, items, ending: sums.filter(s => s.openCount === i + 1).map(s => s.creditor) });
    }
    const ends = sums.map(s => ({ creditor: s.creditor, openCount: s.openCount, balance: s.balance, monthly: s.monthly, endDue: s.endDue }))
      .sort((x, y) => x.openCount - y.openCount);
    return { rows, ends, freeAfter: income ? income - extra : null, totalMonthly: sums.reduce((t, s) => t + s.monthly, 0) };
  }

  // Registrar pagamento (devolve um acordo NOVO; não mexe no original)
  function applyPayment(a, pay, nowIso) {
    const p = (a.parts || []).find(x => x.n === pay.n);
    if (!p) return { error: 'Essa parcela não existe neste acordo.' };
    if (p.status === 'pago') return { error: `A parcela ${p.n}/${a.parts.length} já está paga${p.paidAt ? ' desde ' + p.paidAt.split('-').reverse().join('/') : ''}.`, dup: true };
    if (p.status === 'cancelado') return { error: `A parcela ${p.n}/${a.parts.length} está cancelada.` };
    if (!(pay.amount > 0)) return { error: 'Digite o valor pago, por exemplo 133,60.' };
    const parts = a.parts.map(x => x.n === pay.n ? { ...x, status: 'pago', paidAt: pay.date || null, paidAmount: pay.amount, method: pay.method || null, note: pay.note || '', receiptId: pay.receiptId || x.receiptId || null } : x);
    const log = (a.log || []).concat([{ at: nowIso, text: `Parcela ${pay.n}/${a.parts.length} paga: ${fmt(pay.amount)}${pay.date ? ' em ' + pay.date.split('-').reverse().join('/') : ''}${pay.method ? ' (' + pay.method + ')' : ''}.` }]);
    return { acordo: { ...a, parts, log } };
  }

  // Possível pagamento repetido: mesmo credor, mesmo valor e mesma data em outra parcela
  function duplicateOf(a, pay) {
    return (a.parts || []).find(p => p.status === 'pago' && p.n !== pay.n && p.paidAmount === pay.amount && pay.date && p.paidAt === pay.date) || null;
  }

  /* ---------------- conquistas ----------------
     Cada evento tem uma chave única: só é comemorado uma vez (a chave fica salva). */
  const PRIORITY = { livre: 6, quit: 5, marco: 4, ultima: 3, meio: 2, parc: 1 };
  function events(acordos, today) {
    const ev = [];
    const live = acordos.filter(a => !a.deleted && a.status !== 'cancelado');
    live.forEach(a => {
      const s = summarize(a, today);
      (a.parts || []).filter(p => p.status === 'pago').forEach(p => ev.push({ key: `parc:${a.id}:${p.n}`, kind: 'parc', acordoId: a.id, creditor: a.creditor, n: p.n, of: s.n, amount: p.paidAmount ?? p.amount }));
      if (s.n && s.paidCount * 2 >= s.n && s.status !== 'quitado') ev.push({ key: `meio:${a.id}`, kind: 'meio', acordoId: a.id, creditor: a.creditor });
      if (s.openCount === 1 && s.paidCount > 0) ev.push({ key: `ultima:${a.id}`, kind: 'ultima', acordoId: a.id, creditor: a.creditor, amount: s.next.amount });
      if (s.status === 'quitado') ev.push({ key: `quit:${a.id}`, kind: 'quit', acordoId: a.id, creditor: a.creditor, monthly: s.installment, total: s.paid, parts: s.paidCount });
    });
    const o = overview(acordos, today);
    [25, 50, 75, 100].forEach(m => { if (o.negotiated && o.pct >= m) ev.push({ key: `marco:${m}`, kind: 'marco', pct: m }); });
    if (live.length && live.every(a => summarize(a, today).status === 'quitado')) ev.push({ key: 'livre', kind: 'livre', monthly: live.reduce((t, a) => t + (a.installment || 0), 0) });
    return ev;
  }
  const rank = e => PRIORITY[e.kind] * 1000 + (e.pct || 0);

  function fmt(c) { const neg = c < 0; c = Math.abs(c); const r = Math.floor(c / 100), ct = c % 100; return `${neg ? '−' : ''}R$ ${String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${pad(ct)}`; }

  const api = { STATUS, partStatus, isOpen, buildParts, schedule, summarize, overview, simulate, applyPayment, duplicateOf, events, rank, addMonths, dayIn, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) { root.P = root.P || {}; root.P.debtCore = api; }
})(typeof window !== 'undefined' ? window : null);
