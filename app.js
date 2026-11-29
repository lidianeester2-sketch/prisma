/* ============================================================
   PRISMA 2 — app: navegação, cliques e inicialização
============================================================ */
(function () {
  const S = P.store;
  const ROUTES = { painel: 'Painel geral', estaleiro: 'Estaleiro', expedicoes: 'Expedições', expedicao: 'Expedição', estudos: 'Estudos', projetos: 'Projetos', leitura: 'Leitura', pessoal: 'Vida pessoal', hoje: 'Hoje', agenda: 'Agenda completa', areas: 'Todas as pastas', notas: 'Todas as notas', ajustes: 'Ajustes', fin: 'Financeiro+', 'fin-orcamento': 'Orçamento', 'fin-lanc': 'Lançamentos', 'fin-mais': 'Configurações de finanças', 'fin-relatorio': 'Relatório', 'fin-espelho': 'Espelho do mês', 'fin-dividas': 'Minhas Dívidas', 'fin-assistente': 'Assistente', boasvindas: 'Bem-vindo', entrar: 'Entrar', privacidade: 'Privacidade', termos: 'Termos de uso', 'excluir-conta': 'Excluir conta' };
  const LEGAL_ROUTES = ['privacidade', 'termos', 'excluir-conta'];   // abrem para qualquer pessoa, logada ou não
  const PRISMA_ROUTES = ['painel', 'estaleiro', 'expedicoes', 'expedicao', 'estudos', 'projetos', 'leitura', 'pessoal', 'hoje', 'agenda', 'areas', 'notas'];
  const WORLD_AREA = { estudos: 'faculdade', projetos: 'projetos', leitura: 'leituras', pessoal: 'pessoal' };
  let route = 'hoje', spaceNow = 'prisma';
  // Ajustes fica no espaço em que a pessoa estava (assim quem usa só o Financeiro+ também chega nele)
  P.space = () => (route.startsWith('fin') ? 'fin' : route === 'ajustes' ? spaceNow : 'prisma');
  P.home = () => (P.hasPrisma() ? 'painel' : P.hasFin() ? 'fin' : 'ajustes');
  P.applyFocus = () => {
    document.body.classList.toggle('no-fin', !P.hasFin());
    document.body.classList.toggle('no-prisma', !P.hasPrisma());
    document.body.classList.toggle('one-space', !(P.hasFin() && P.hasPrisma()));
  };
  let pendingRender = false;

  /* ---------- tema ---------- */
  const mq = window.matchMedia('(prefers-color-scheme: light)');
  P.applyTheme = () => {
    // temas antigos viram os novos (claro → Lavanda, grafite → Escuro, âmbar → Sol)
    const OLD = { claro: 'prisma', grafite: 'escuro', ambar: 'sol' };
    const t = OLD[S.settings().theme] || S.settings().theme || 'zarpa';
    const resolved = t === 'auto' ? (mq.matches ? 'zarpa' : 'escuro') : t;
    // temas náuticos = layout Zarpa + outra paleta (data-mood)
    const MOODS = ['pordosol', 'noite', 'altomar', 'pergaminho'];
    const mood = MOODS.includes(resolved) ? resolved : '';
    const base = mood ? 'zarpa' : resolved;
    document.documentElement.setAttribute('data-theme', base);
    if (mood) document.documentElement.setAttribute('data-mood', mood); else document.documentElement.removeAttribute('data-mood');
    try { localStorage.setItem('prisma2:theme', base); localStorage.setItem('prisma2:mood', mood); } catch (e) {}
    // tamanho do texto (Ajustes → Aparência)
    const ts = S.settings().textSize || 'normal';
    document.documentElement.setAttribute('data-text', ts);
    try { localStorage.setItem('prisma2:text', ts); } catch (e) {}
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#eef0fa';
  };
  mq.addEventListener?.('change', () => S.settings().theme === 'auto' && P.applyTheme());

  /* ---------- render ---------- */
  P.render = () => {
    const view = P.$('#view');
    const act = document.activeElement;
    const keepId = act && view.contains(act) && act.id ? act.id : null;
    const caret = keepId && 'selectionStart' in act ? act.selectionStart : null;
    const y = window.scrollY;
    try {
      if (typeof P.views[route] !== 'function') throw new Error(`A tela "${route}" não carregou. Provavelmente falta o arquivo ${route === 'ajustes' ? 'settings.js' : route.startsWith('fin') ? 'fin-views.js' : 'views.js'} no GitHub.`);
      let html = P.views[route]();
      // Financeiro: o cabeçalho vira a faixa do "Cofre do contramestre", com o baú desenhado
      if (route.startsWith('fin') && P.finSubnav) {
        html = html.replace(/<header class="page-head([^"]*)"([^>]*)>/, (m, c, rest) => `<header class="page-head fin-band${c}"${rest}>${P.art?.vault ? P.art.vault() : ''}`);
        html = P.finSubnav(route) + html;
      }
      view.innerHTML = html;
      P.mounts?.[route]?.(view);
    } catch (err) {
      console.error(err);
      view.innerHTML = `<header class="page-head"><h1>Ops.</h1><p class="lede">Esta tela não abriu. Copie a mensagem abaixo e mande para quem está te ajudando.</p></header>
        <pre class="err-box">${P.esc(err.message)}\n${P.esc((err.stack || '').split('\n').slice(1, 4).join('\n'))}</pre>
        <div class="form-actions split"><button class="btn primary" type="button" data-act="repair">Reparar e recarregar</button><span class="grow"></span></div>`;
    }
    if (keepId) { const el = document.getElementById(keepId); if (el) { el.focus({ preventScroll: true }); if (caret !== null) try { el.setSelectionRange(caret, caret); } catch (e) {} } }
    window.scrollTo(0, y);
    pendingRender = false;
  };

  P.go = to => {
    if (to === 'hoje') to = 'painel';   // a antiga tela Hoje virou o Painel geral
    if (!ROUTES[to]) to = P.home();
    // primeira vez no app: fluxo de boas-vindas
    const legal = LEGAL_ROUTES.includes(to);
    if (!legal && !S.settings().onboarded && to !== 'boasvindas') to = 'boasvindas';
    if (S.settings().onboarded && to === 'boasvindas') to = P.home();
    // app com conta: sem login (sessão expirou ou saiu), mostra a tela de entrar
    if (!legal && S.settings().onboarded && P.sync?.needsLogin()) to = 'entrar';
    else if (to === 'entrar') to = P.home();
    // o app mostra só o que a pessoa escolheu usar
    if (to.startsWith('fin') && !P.hasFin()) to = P.home();
    if (PRISMA_ROUTES.includes(to) && !P.hasPrisma()) to = P.home();
    if (WORLD_AREA[to] && !P.areasOn().includes(WORLD_AREA[to])) to = P.home();
    if (location.hash !== '#' + to) { location.hash = to; return; }
    document.body.classList.toggle('legal-page', legal);
    if (to.startsWith('fin')) spaceNow = 'fin'; else if (to !== 'ajustes') spaceNow = 'prisma';
    route = to;
    document.body.dataset.route = to;
    document.body.dataset.space = P.space();
    document.body.classList.toggle('onboarding', to === 'boasvindas' || to === 'entrar' || (legal && !S.settings().onboarded));
    document.body.classList.toggle('on-ai', to === 'fin-assistente');
    P.applyFocus();
    // lembra a última tela de cada espaço (Ajustes não conta: ele não é de nenhum dos dois)
    if (to.startsWith('fin')) P.ui.lastFin = to; else if (PRISMA_ROUTES.includes(to)) P.ui.lastPrisma = to;
    P.saveUI();
    [...P.openSheets].filter(sh => !sh.keep).forEach(sh => sh.close());
    P.renderNav?.(to);
    P.$$('[data-nav]').forEach(b => { const on = b.dataset.nav === to || (b.dataset.nav === 'fin' && to.startsWith('fin')) || (b.dataset.nav === 'expedicoes' && to === 'expedicao'); b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    // título do celular + apelido da ala do navio (quando o modo viagem está ligado)
    { const key = to.startsWith('fin') ? 'fin' : to; const nick = P.voy?.sub?.(key) || '';
      const name = to.startsWith('fin') ? 'Financeiro' : ROUTES[to] && to !== 'painel' ? ROUTES[to] : 'Zarpa';
      P.$('#mobile-title').innerHTML = `<span class="mt-name">${P.esc(name)}</span>${nick ? `<small class="mt-nick">${P.esc(nick)}</small>` : ''}`; }
    P.$$('.space-switch [data-s]').forEach(b => { const on = b.dataset.s === P.space(); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    P.$$('.areas-label').forEach(el => { el.textContent = P.areasShort(); });
    document.title = to === 'painel' ? 'Zarpa' : to === 'fin' ? 'Financeiro+' : `${ROUTES[to]} · ${P.space() === 'fin' ? 'Financeiro+' : 'Zarpa'}`;
    // cor da barra do celular acompanha o topo colorido de cada tela
    const tc = document.querySelector('meta[name="theme-color"]'); if (tc) { const top = getComputedStyle(document.body).getPropertyValue('--top-bg').trim(); tc.content = (innerWidth <= 700 && top) || getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#eef0fa'; }
    P.render();
    window.scrollTo(0, 0);
    // entrada suave da tela nova (só ao trocar de tela, não a cada atualização)
    if (navigated && route !== lastAnimated) { const v = P.$('#view'); v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); clearTimeout(enterT); enterT = setTimeout(() => v.classList.remove('enter'), 650); }
    lastAnimated = route;
    if (navigated) { const h = P.$('#view h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } }
    navigated = true;
  };
  let navigated = false, lastAnimated = null, enterT = 0;
  window.addEventListener('hashchange', () => P.go(location.hash.slice(1)));

  P.renderSyncBadge = () => {
    const st = P.sync?.state() || {};
    const cls = !st.configured || !st.user ? 'local' : st.status;
    const txt = !st.configured || !st.user ? 'Só neste aparelho' : P.sync.label();
    P.$$('.sync-badge').forEach(el => { el.dataset.state = cls; el.querySelector('span').textContent = txt; el.title = txt; });
  };

  /* ---------- quando os dados mudam ---------- */
  S.on(() => {
    P.applyFocus();
    // entrou numa conta que já existe durante as boas-vindas: usa o que já está na conta dela
    if (route === 'boasvindas' && S.settings().onboarded) { P.go(P.home()); return; }
    if (route === 'boasvindas' || route === 'entrar') return;   // não redesenha no meio do formulário
    const act = document.activeElement;
    const typing = act && P.$('#view').contains(act) && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName) && !act.dataset.input && act.type !== 'checkbox';
    if (typing) { pendingRender = true; return; }
    P.render();
    // janela aberta com alguém escrevendo nela: não redesenha por baixo do cursor
    const ae = document.activeElement, typingIn = s => s.body.contains(ae) && /^(INPUT|TEXTAREA)$/.test(ae?.tagName || '') && ae.type !== 'checkbox';
    P.openSheets.forEach(s => s.refreshOnChange && !typingIn(s) && s.refresh());
    P.renderSyncBadge();
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !P.$('#view').contains(document.activeElement)) P.render(); }, 50));

  /* ---------- cliques (data-act) ---------- */
  Object.assign(P.actions, {
    go: el => P.go(el.dataset.to),
    scrollTo: el => { const t = document.getElementById(el.dataset.id); if (t) window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - (innerWidth <= 700 ? 70 : 20), behavior: 'smooth' }); },
    repair: async () => {
      // apaga a cópia guardada do app (não apaga seus dados) e recarrega
      try { const regs = await navigator.serviceWorker?.getRegistrations?.() || []; await Promise.all(regs.map(r => r.unregister())); } catch (e) {}
      try { const keys = await caches.keys(); await Promise.all(keys.map(k => caches.delete(k))); } catch (e) {}
      location.reload();
    },
    capture: el => {
      if (P.space() === 'fin') { if (!P.fin.locked()) P.fin.lancar(); else P.render(); return; }
      P.capture(el.dataset.type || 'tarefa', { due: el.dataset.due, area: el.dataset.area });
    },
    toSpace: el => {
      const want = el.dataset.s;
      if (want === P.space() && route !== 'ajustes') return;
      const lastFin = String(P.ui.lastFin || '').startsWith('fin') ? P.ui.lastFin : 'fin';
      const lastPrisma = PRISMA_ROUTES.includes(P.ui.lastPrisma) ? P.ui.lastPrisma : 'painel';
      P.go(want === 'fin' ? lastFin : lastPrisma);
    },
    goHome: () => P.go(P.home()),
    switchSpace: () => {
      if (!(P.hasFin() && P.hasPrisma())) return P.go(P.home());
      const lastFin = String(P.ui.lastFin || '').startsWith('fin') ? P.ui.lastFin : 'fin';
      const lastPrisma = PRISMA_ROUTES.includes(P.ui.lastPrisma) ? P.ui.lastPrisma : 'painel';
      P.go(P.space() === 'fin' ? lastPrisma : lastFin);
    },
    openTask: el => P.openTask(el.dataset.id),
    openItem: el => P.openItem(el.dataset.id),
    openNote: el => P.openNote(el.dataset.id),
    manageHabits: () => P.manageHabits(),
    inc: el => P.bump(el.dataset.id, el.dataset.key, 1),
    toggleTask: el => {
      const t = S.get('tasks', el.dataset.id); if (!t) return;
      const done = !t.done;
      S.patch('tasks', t.id, { done, doneAt: done ? Date.now() : null });
      if (done) P.toast(['Feito. ✦', 'Menos uma.', 'Riscado. O caos diminuiu.', 'Concluída. Pode se gabar.'][Math.floor(Math.random() * 4)], { undo: () => S.patch('tasks', t.id, { done: false, doneAt: null }) });
    },
    toggleStep: el => {
      const t = S.get('tasks', el.dataset.id); if (!t) return;
      const steps = t.steps.map(s => s.id === el.dataset.step ? { ...s, done: !s.done } : s);
      const all = steps.every(s => s.done);
      S.patch('tasks', t.id, { steps, ...(all ? { done: true, doneAt: Date.now() } : {}) });
      P.toast(all ? `Todas as etapas feitas: “${t.title}” concluído.` : 'Etapa concluída.', { undo: () => S.patch('tasks', t.id, { steps: t.steps, done: t.done, doneAt: t.doneAt }) });
    },
    toggleHabit: el => {
      const today = P.today();
      S.patch('habits', el.dataset.id, h => { h.checks = { ...(h.checks || {}) }; if (h.checks[today]) delete h.checks[today]; else h.checks[today] = true; return h; });
    },
    toggleFav: el => { const n = S.get('notes', el.dataset.id); if (n) S.patch('notes', n.id, { fav: !n.fav }); },
    agendaSel: el => { P.ui.agendaSel = el.dataset.d; P.ui.agendaMonth = el.dataset.d.slice(0, 7); P.saveUI(); P.render(); if (el.classList.contains('cal-cell')) P.daySheet?.(el.dataset.d, el.dataset.area || null); },
    agendaMonth: el => {
      const cur = P.ui.agendaMonth || (P.ui.agendaSel || P.today()).slice(0, 7);
      const [y, m] = cur.split('-').map(Number); const d = new Date(y, m - 1 + Number(el.dataset.delta), 1);
      P.ui.agendaMonth = P.iso(d).slice(0, 7); P.saveUI(); P.render();
    },
    agendaFilter: el => { P.ui.agendaFilter = el.dataset.f; P.saveUI(); P.render(); },
    hojeArea: el => { P.ui.hojeArea = el.dataset.f; P.saveUI(); P.render(); },
    setArea: el => { P.ui.area = el.dataset.a; P.saveUI(); P.render(); },
    areaFilter: el => { P.ui.areaFilter = el.dataset.f; P.saveUI(); P.render(); },
    notesArea: el => { P.ui.notesArea = el.dataset.f; P.saveUI(); P.render(); },
    notesTag: el => { P.ui.notesTag = P.ui.notesTag === el.dataset.t ? '' : el.dataset.t; P.saveUI(); P.render(); },
    notesFav: () => { P.ui.notesFav = !P.ui.notesFav; P.saveUI(); P.render(); },
    notesSort: () => { P.ui.notesAsc = !P.ui.notesAsc; P.saveUI(); P.render(); },
    playlist: () => {
      const id = S.settings().playlist; if (!id) return;
      P.sheet({ title: 'Trilha de estudo', wide: true, render: () => `<div class="embed"><iframe src="https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(id)}" title="Playlist do YouTube" allow="autoplay; encrypted-media" allowfullscreen></iframe></div>` });
    }
  });

  // blocos recolhíveis lembram se você deixou abertos
  document.addEventListener('toggle', e => { const k = e.target?.dataset?.remember; if (k) P.ls.set(k, e.target.open); }, true);

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const fn = P.actions[el.dataset.act];
    if (!fn) return;
    if (el.tagName === 'A') e.preventDefault();
    if (el.type === 'checkbox') { fn(el, e); return; }
    fn(el, e);
  });

  document.addEventListener('input', e => {
    const el = e.target.closest('[data-input]'); if (!el) return;
    P.ui[el.dataset.input] = el.value; P.render();
  });

  document.addEventListener('submit', e => {
    const f = e.target.closest('[data-form="quickTask"]'); if (!f) return;
    e.preventDefault();
    const raw = f.t.value.trim(); if (!raw) return;
    const { title, due } = P.parseQuick(raw);
    S.put('tasks', { title, due: due || P.today(), kind: 'tarefa', done: false, steps: [], itemId: null, area: f.t.dataset.area || null });
    P.toast(`Adicionada para ${P.relDay(due || P.today())}.`);
    f.t.value = '';
    pendingRender = false; P.render();
    setTimeout(() => P.$('#qa-today')?.focus(), 0);
  });

  document.addEventListener('keydown', e => {
    if (P.openSheets.length || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
    if (e.key === 'n' || e.key === 'N') { e.preventDefault(); P.actions.capture({ dataset: {} }); }
    const keys = (P.hasPrisma() ? ['painel'] : []).concat(P.worldsOn ? P.worldsOn() : []);
    const k = parseInt(e.key, 10); if (k >= 1 && k <= keys.length) P.go(keys[k - 1]);
  });

  /* atualiza "em 20min", "agora" e a virada do dia */
  let lastDay = P.today();
  setInterval(() => {
    if (P.openSheets.length) return;
    const act = document.activeElement;
    if (act && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName)) return;
    if (route === 'painel' || route === 'estudos' || route === 'agenda' || route === 'fin' || P.today() !== lastDay) { lastDay = P.today(); P.render(); }
  }, 60000);

  /* ---------- início ---------- */
  P.start = () => {
    S.load();
    // nova identidade: Zarpa vira o tema de todo mundo uma vez (dá para voltar ao antigo em Ajustes → Aparência)
    if (S.settings().brand !== 'zarpa') S.setSettings({ brand: 'zarpa', theme: 'zarpa' });
    // quem já usava o Zarpa antes do fluxo de boas-vindas não passa por ele de novo (e continua com tudo)
    const st0 = S.settings();
    if (!st0.onboarded && (st0.name || ['items', 'tasks', 'notes', 'fin_lanc', 'fin_conta'].some(c => S.all(c).some(r => r.updatedAt)) || P.ls.get('prisma2:owner'))) S.setSettings({ onboarded: true, focus: st0.focus || Object.keys(P.FOCUS) });
    if (!P.ui.agendaSel || P.ui.agendaSel < P.addDays(P.today(), -60)) { P.ui.agendaSel = null; P.ui.agendaMonth = null; }
    P.applyTheme();
    const inv = location.hash.match(/^#convite=(.+)$/);
    if (inv) { const ok = P.sync?.acceptInvite(decodeURIComponent(inv[1])); history.replaceState(null, '', location.pathname + '#ajustes'); if (ok) setTimeout(() => P.toast('Bem-vindo ao Zarpa! Crie sua conta em Sincronização (e-mail e senha de 8+ letras).'), 600); }
    P.go(location.hash.slice(1) || P.home());
    P.newPasswordFromLink?.();
    P.renderSyncBadge();
    P.push?.registration().then(() => P.push.check());
    // depois que a sincronização conecta, confirma o cadastro deste aparelho no robô
    P.sync?.init().then(() => { P.renderSyncBadge(); if (P.sync.needsLogin() || route === 'entrar') P.go(route === 'entrar' ? P.home() : route); if (S.settings().notify.enabled) P.push?.resubscribe(); });
    P.voy?.boot();
    P.tour?.maybe();
  };
})();
