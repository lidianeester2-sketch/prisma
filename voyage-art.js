/* ============================================================
   ZARPA — ilustrações do modo viagem (v55)
   Sol em degradê, mar em camadas com espuma, nuvens macias,
   ilha com coqueiro, navio com velas em degradê e enfeites.
   Todas as cores vêm das variáveis --sc-* do tema.
============================================================ */
(function () {
  const A = P.art = {};
  let n = 0;
  const uid = p => `${p}${++n}${Math.random().toString(36).slice(2, 5)}`;
  const f = x => +x.toFixed(1);
  const lin = (id, a, b, vert = true, extra = '') => `<linearGradient id="${id}" x1="0" y1="0" x2="${vert ? 0 : 1}" y2="${vert ? 1 : 0}"${extra}><stop offset="0" style="stop-color:${a}"/><stop offset="1" style="stop-color:${b}"/></linearGradient>`;
  const ok = s => /^#[0-9a-f]{6}$/i.test(s || '');

  // onda: senoide suave de x0 a x1, fechada até o fundo
  A.wave = (x0, x1, y, amp, len, phase, bottom) => {
    let d = `M${x0} ${bottom} L${x0} ${f(y + amp * Math.sin(phase))}`;
    for (let x = x0 + 6; x <= x1 + 6; x += 6) d += ` L${f(Math.min(x, x1))} ${f(y + amp * Math.sin((x - x0) / len * Math.PI * 2 + phase))}`;
    return d + ` L${x1} ${bottom} Z`;
  };
  const crest = (x0, x1, y, amp, len, phase) => {
    let d = '';
    for (let x = x0; x <= x1; x += 6) d += `${d ? ' L' : 'M'}${f(x)} ${f(y + amp * Math.sin((x - x0) / len * Math.PI * 2 + phase) + 2)}`;
    return d;
  };

  /* mar em 3 camadas (clara atrás, profunda na frente) */
  A.sea = (w, h, top, { amp = 6, span = 0.5, calm = false, foam = true } = {}) => {
    const g1 = uid('sa'), g2 = uid('sb'), g3 = uid('sc');
    const step = (h - top) * span / 2;
    const L = [[top, amp, w * .55, .4], [top + step, amp * .9, w * .42, 2.1], [top + step * 2, amp * .8, w * .5, 4]];
    return `<defs>${lin(g1, 'var(--sc-w1)', 'var(--sc-w2)')}${lin(g2, 'var(--sc-w2)', 'var(--sc-w3)')}${lin(g3, 'color-mix(in srgb, var(--sc-w2) 55%, var(--sc-w3))', 'var(--sc-w3)')}</defs>
      <path d="${A.wave(0, w, L[0][0], L[0][1], L[0][2], L[0][3], h)}" fill="url(#${g1})" opacity=".75"/>
      ${foam && !calm ? `<path d="${crest(0, w, L[0][0], L[0][1], L[0][2], L[0][3])}" fill="none" style="stroke:var(--sc-foam)" stroke-width="1.6" opacity=".55"/>` : ''}
      <path d="${A.wave(0, w, L[1][0], L[1][1], L[1][2], L[1][3], h)}" fill="url(#${g2})"/>
      ${foam ? `<path d="${crest(0, w, L[1][0], L[1][1], L[1][2], L[1][3])}" fill="none" style="stroke:var(--sc-foam)" stroke-width="1.8" opacity=".45"/>` : ''}
      <path d="${A.wave(0, w, L[2][0], L[2][1], L[2][2], L[2][3], h)}" fill="url(#${g3})"/>`;
  };

  /* sol (ou lua, no tema Noite) com brilho */
  A.sun = (cx, cy, r) => {
    const g = uid('su');
    return `<defs>${lin(g, 'var(--sc-sun2)', 'var(--sc-sun)')}</defs>
      <circle cx="${cx}" cy="${cy}" r="${f(r * 1.32)}" style="fill:var(--sc-sun2)" opacity=".16"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${g})"/>`;
  };

  A.cloud = (x, y, s = 1, o = .92) => `<g transform="translate(${x} ${y}) scale(${s})" style="fill:var(--sc-cloud2)" opacity="${o}"><ellipse cx="0" cy="6" rx="30" ry="8"/><circle cx="-10" cy="1" r="9"/><circle cx="5" cy="-3" r="12"/><circle cx="18" cy="3" r="8"/></g>`;
  A.birds = (x, y, s = 1, cls = 'birds') => `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})" fill="none" style="stroke:var(--sc-ink)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M0 8 q7 -8 13 0 q6 -8 13 0"/><path d="M34 -6 q5 -6 10 0 q5 -6 10 0"/></g>`;

  /* ilha com coqueiro */
  A.island = (x, y, s = 1) => {
    const g = uid('is');
    const leaf = r => `<path transform="rotate(${r})" d="M0 0 C 7 -9, 22 -10, 31 -3 C 21 -5, 10 -3, 0 0 Z"/>`;
    return `<g transform="translate(${x} ${y}) scale(${s})"><defs>${lin(g, 'var(--sc-sand3)', 'var(--sc-sand2)')}</defs>
      <path d="M-62 14 C -48 -4, -20 -12, 6 -11 C 32 -10, 52 -2, 64 14 Z" fill="url(#${g})"/>
      <circle cx="-22" cy="-6" r="13" style="fill:var(--sc-green2)"/><circle cx="-8" cy="-11" r="14" style="fill:var(--sc-green)"/><circle cx="26" cy="-6" r="11" style="fill:var(--sc-green2)"/>
      <path d="M2 -8 C 4 -24, 8 -36, 15 -46" fill="none" style="stroke:var(--sc-trunk)" stroke-width="4.5" stroke-linecap="round"/>
      <g transform="translate(15 -46)" style="fill:var(--sc-green)">${leaf(-10)}${leaf(30)}${leaf(150)}${leaf(195)}${leaf(-60)}${leaf(-125)}</g>
      <circle cx="13" cy="-43" r="2.6" style="fill:var(--sc-trunk)"/><circle cx="18" cy="-42" r="2.4" style="fill:var(--sc-trunk)"/></g>`;
  };

  /* Kraken (tempestade forte): só enfeita, o navio nunca volta */
  A.kraken = (x, y, s = 1) => `<g class="kraken" transform="translate(${x} ${y}) scale(${s})" style="fill:var(--sc-kraken)">
      <path d="M-30 6 C -34 -14, -22 -30, -10 -26 C -2 -24, -6 -14, -12 -16 C -18 -18, -16 -6, -20 6 Z"/>
      <path d="M8 6 C 4 -22, 20 -40, 32 -34 C 40 -30, 34 -20, 28 -24 C 20 -28, 18 -10, 22 6 Z"/>
      <circle cx="-10" cy="-20" r="1.6" style="fill:var(--sc-foam)" opacity=".6"/><circle cx="28" cy="-26" r="1.6" style="fill:var(--sc-foam)" opacity=".6"/></g>`;
  A.rain = (w, h, top = 0) => `<g style="stroke:var(--sc-foam)" stroke-width="1.6" stroke-linecap="round" opacity=".45">${Array.from({ length: Math.round(w / 22) }, (_, i) => { const x = 10 + i * 22, y = top + (i * 37 % 40); return `<line x1="${x}" y1="${y}" x2="${x - 5}" y2="${y + 12}"/>`; }).join('')}</g>`;
  A.wind = (x, y) => `<g fill="none" style="stroke:var(--sc-ink)" stroke-width="2" stroke-linecap="round" opacity=".35"><path d="M${x} ${y} h26 q8 0 8 -6"/><path d="M${x + 10} ${y + 9} h30"/></g>`;

  /* ---------------- o navio ----------------
     stage 0..5 (casco → mastro → velas → cabine/leme → bandeira → acabamento)
     look: { hull, sail, flag, extras: ['listras','bandeirolas','lanternas','estrela','gaivota'] } */
  A.EXTRAS = [
    { k: 'listras', l: 'Vela listrada', need: 1 },
    { k: 'bandeirolas', l: 'Bandeirolas de festa', need: 2 },
    { k: 'lanternas', l: 'Lanternas acesas', need: 3 },
    { k: 'estrela', l: 'Estrela dourada na proa', need: 4 },
    { k: 'gaivota', l: 'Gaivota de estimação', need: 6 }
  ];
  A.HULLS = [['', 'Mar profundo'], ['#c9512b', 'Coral'], ['#2b2523', 'Carvão'], ['#7a4a2a', 'Madeira'], ['#16325c', 'Marinho'], ['#6e2a3a', 'Vinho']];
  A.SAILS = [['', 'Areia'], ['#ffffff', 'Branca'], ['#f8c9a4', 'Pêssego'], ['#f2c46b', 'Dourada'], ['#cfe9e0', 'Menta']];
  A.FLAGS = [['', 'Coral'], ['#f3a83b', 'Dourada'], ['#2b6b88', 'Azul'], ['#3f8a5a', 'Verde'], ['#8a6bb8', 'Lilás']];

  A.ship = (stage = 0, look = {}, { pop = 0 } = {}) => {
    look = look || {};
    const hull = ok(look.hull) ? look.hull : 'var(--sc-hull)', sail = ok(look.sail) ? look.sail : 'var(--sc-sail)', flag = ok(look.flag) ? look.flag : 'var(--sc-flag)';
    const ex = new Set(look.extras || []);
    const gh = uid('hu'), gs = uid('sl'), gj = uid('sj'), cp = uid('cp');
    const dark = `color-mix(in srgb, ${hull} 62%, #000)`;
    const g = (k, html) => (stage >= k ? `<g class="pt pt-${k} ${pop === k ? 'pop' : ''}">${html}</g>` : '');
    const mainSail = 'M5 -58 C 22 -42, 32 -24, 34 -7 L5 -7 Z';
    return `<g class="ship s${stage}">
      <defs>${lin(gh, `color-mix(in srgb, ${hull} 82%, #fff)`, dark)}${lin(gs, sail, `color-mix(in srgb, ${sail} 78%, var(--sc-sun2))`, false)}${lin(gj, `color-mix(in srgb, ${sail} 88%, var(--sc-sun2))`, sail, false)}
        <clipPath id="${cp}"><path d="${mainSail}"/></clipPath></defs>
      ${g(3, `<path d="M-34 0 L-41 12 L-35 13 Z" style="fill:${dark}"/><rect x="-25" y="-15" width="17" height="13" rx="3" style="fill:var(--sc-cabin);stroke:${dark}" stroke-width="1.3"/><rect x="-20" y="-11" width="6" height="5" rx="1.2" style="fill:var(--sc-window)"/>`)}
      ${g(1, `<rect x="1" y="-64" width="3.4" height="63" rx="1.6" style="fill:${dark}"/>`)}
      ${g(2, `<path d="${mainSail}" fill="url(#${gs})" style="stroke:color-mix(in srgb, ${sail} 70%, #8a6a50)" stroke-width="1"/>
        ${ex.has('listras') ? `<g clip-path="url(#${cp})" style="fill:var(--sc-flag)" opacity=".55"><rect x="0" y="-46" width="40" height="5"/><rect x="0" y="-33" width="40" height="5"/><rect x="0" y="-20" width="40" height="5"/></g>` : ''}
        <path d="M-1 -55 C -10 -38, -22 -20, -27 -7 L-1 -7 Z" fill="url(#${gj})" style="stroke:color-mix(in srgb, ${sail} 70%, #8a6a50)" stroke-width="1"/>`)}
      ${g(4, `<path d="M3 -64 C 9 -67, 15 -61, 23 -63 L19 -58.5 L23 -54 C 15 -52, 9 -57, 3 -54 Z" style="fill:${flag}"/>`)}
      ${ex.has('bandeirolas') && stage >= 1 ? `<path d="M3 -60 Q 22 -40, 40 -3" fill="none" style="stroke:${dark}" stroke-width=".8"/>${[[10, -52, '#ee6a45'], [17, -43, '#f3a83b'], [24, -33, '#5fb3a8'], [31, -22, '#ee6a45'], [36, -12, '#f3a83b']].map(([x, y, c]) => `<path d="M${x} ${y} l5 2 l-4 4 z" style="fill:${c}"/>`).join('')}` : ''}
      <path d="M-38 -2 L43 -2 Q38 15 21 18 L-25 18 Q-35 13 -38 -2 Z" fill="url(#${gh})" style="stroke:${dark}" stroke-width="1.4"/>
      <path d="M-37.5 -2 L42.8 -2 L41.5 2.2 L-36.6 2.2 Z" style="fill:color-mix(in srgb, ${hull} 60%, #fff)" opacity=".55"/>
      ${g(5, `<path d="M-33 6 L39 6" style="stroke:var(--sc-gold)" stroke-width="1.4"/><circle cx="-13" cy="10.5" r="2.3" style="fill:var(--sc-gold)"/><circle cx="0" cy="10.5" r="2.3" style="fill:var(--sc-gold)"/><circle cx="13" cy="10.5" r="2.3" style="fill:var(--sc-gold)"/><path d="M16 -36 l2.4 -5 l2.4 5 l-5 -3 h5.2 z" style="fill:var(--sc-gold)"/>`)}
      ${ex.has('lanternas') ? '<g><circle cx="44" cy="-8" r="5" style="fill:var(--sc-gold)" opacity=".25"/><rect x="42" y="-11" width="4" height="6" rx="1.2" style="fill:var(--sc-gold)"/><circle cx="-38" cy="-10" r="5" style="fill:var(--sc-gold)" opacity=".25"/><rect x="-40" y="-13" width="4" height="6" rx="1.2" style="fill:var(--sc-gold)"/></g>' : ''}
      ${ex.has('estrela') ? '<path d="M45 0 l2 -4.5 l2 4.5 l4.6 .4 l-3.5 3 l1.1 4.6 l-4.2 -2.5 l-4.2 2.5 l1.1 -4.6 l-3.5 -3 z" style="fill:var(--sc-gold);stroke:color-mix(in srgb, var(--sc-gold) 60%, #000)" stroke-width=".6"/>' : ''}
      ${ex.has('gaivota') && stage >= 1 ? `<g transform="translate(2.7 -66)"><ellipse cx="0" cy="-3" rx="4.6" ry="3.2" style="fill:var(--sc-foam)"/><circle cx="3.2" cy="-6" r="2.2" style="fill:var(--sc-foam)"/><path d="M5 -6 l3 .8 l-3 .8 z" style="fill:var(--sc-gold)"/><path d="M-4 -4 q-4 -4 -2 -7" fill="none" style="stroke:var(--sc-ink)" stroke-width="1"/></g>` : ''}
      ${stage === 0 ? `<path d="M-10 -2 L-22 -16 M10 -2 L22 -16 M-22 -16 L22 -16" style="stroke:${dark}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".7"/>` : ''}
    </g>`;
  };

  /* ---------------- cabeçalho do Painel ---------------- */
  A.head = () => `<svg class="head-scene" viewBox="0 0 520 170" aria-hidden="true">
      ${A.sun(380, 118, 66)}
      ${A.birds(150, 46, 1, 'birds hs-birds')}
      <g transform="translate(0 0)">${A.sea(520, 170, 116, { amp: 7, span: .9 })}</g></svg>`;

  /* ---------------- faixa do mapa (cartão da viagem) ----------------
     céu claro, nuvens, rota pontilhada em arco, portos, ilha e o navio no mar */
  A.strip = (voy, p, wx, look) => {
    const W = 340, H = 124, lvl = wx?.level || 0;
    const sky = uid('st');
    const x0 = 52, x1 = 270, base = 64, arc = 28;
    const at = t => [x0 + (x1 - x0) * t, base - arc * Math.sin(Math.PI * (0.12 + t * 0.76))];
    const t = Math.min(1, (p?.shipPct || 0) / 100);
    let route = '', done = '';
    for (let i = 0; i <= 60; i++) { const [x, y] = at(i / 60); route += `${i ? ' L' : 'M'}${f(x)} ${f(y)}`; if (i / 60 <= t + 1e-9) done += `${i ? ' L' : 'M'}${f(x)} ${f(y)}`; }
    const ports = [20, 40, 60, 80].map(pc => { const [x, y] = at(pc / 100), on = (voy.reached || []).includes(pc);
      return on ? `<circle cx="${f(x)}" cy="${f(y)}" r="6.5" style="fill:var(--sc-route)"/><path d="M${f(x - 2.8)} ${f(y)} l2 2 l4 -4.2" fill="none" style="stroke:var(--sc-port)" stroke-width="1.8" stroke-linecap="round"/>`
        : `<circle cx="${f(x)}" cy="${f(y)}" r="5.5" style="fill:var(--sc-port);stroke:var(--sc-route)" stroke-width="2"/>`; }).join('');
    const sx = 44 + t * 186;
    const skyA = lvl === 2 ? 'var(--sc-fog1)' : 'var(--sc-strip1)', skyB = lvl === 2 ? 'var(--sc-fog2)' : 'var(--sc-strip2)';
    return `<svg class="voy-strip" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Rota: ${Math.floor(p?.shipPct || 0)}% do caminho, ${(voy.reached || []).filter(x => x < 100).length} de 4 portos alcançados${lvl ? ', ' + esc(wx.label.toLowerCase()) : ''}.">
      <defs>${lin(sky, skyA, skyB)}</defs>
      <rect width="${W}" height="${H}" fill="url(#${sky})"/>
      ${lvl === 2 ? A.rain(W, H, 4) : `${A.cloud(92, 22, .8)}${A.cloud(246, 16, .65, .85)}`}
      ${lvl === 1 ? A.wind(150, 22) : ''}
      <path d="${route}" fill="none" style="stroke:var(--sc-route2)" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"/>
      ${t > 0 ? `<path d="${done}" fill="none" style="stroke:var(--sc-route)" stroke-width="2.4" stroke-dasharray="1.5 5" stroke-linecap="round"/>` : ''}
      ${ports}
      ${A.island(292, 100, .78)}
      ${lvl === 2 ? A.kraken(190, 104, .75) : ''}
      ${A.sea(W, H, 98, { amp: 3.5, span: .9 })}
      <g transform="translate(${f(sx)} 101) scale(.66)">${A.ship(voy.stage || 0, look)}</g>
      <path d="${A.wave(0, W, 112, 2.5, 90, 1.2, H)}" style="fill:var(--sc-w3)"/>
    </svg>`;
  };

  /* ---------------- baú do contramestre (faixa do Financeiro) ---------------- */
  A.vault = () => {
    const gb = uid('vb'), gl = uid('vl'), gc = uid('vc');
    const coin = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${gc})"/><circle cx="${x}" cy="${y}" r="${f(r * .6)}" fill="none" style="stroke:color-mix(in srgb, var(--sc-gold) 60%, #7a4a10)" stroke-width="1"/>`;
    return `<svg class="fin-art" viewBox="0 0 220 130" aria-hidden="true"><defs>${lin(gb, 'var(--sc-trunk)', 'color-mix(in srgb, var(--sc-trunk) 60%, #000)')}${lin(gl, 'color-mix(in srgb, var(--sc-trunk) 80%, #fff)', 'var(--sc-trunk)')}${lin(gc, 'color-mix(in srgb, var(--sc-gold) 70%, #fff)', 'var(--sc-gold)')}</defs>
      <circle cx="120" cy="64" r="56" style="fill:var(--sc-gold)" opacity=".12"/>
      ${A.sea(220, 130, 104, { amp: 3.5, span: .7 })}
      <g transform="translate(78 44)">
        <path d="M6 20 Q44 -12 82 20 Z" fill="url(#${gl})"/>
        <path d="M2 20 Q44 -16 86 20" fill="none" style="stroke:var(--sc-gold)" stroke-width="3"/>
        ${coin(28, 14, 6)}${coin(44, 8, 7)}${coin(60, 14, 6)}
        <rect x="2" y="20" width="84" height="44" rx="6" fill="url(#${gb})"/>
        <rect x="16" y="20" width="7" height="44" style="fill:var(--sc-gold)" opacity=".9"/><rect x="65" y="20" width="7" height="44" style="fill:var(--sc-gold)" opacity=".9"/>
        <rect x="35" y="28" width="18" height="18" rx="4" style="fill:var(--sc-gold)"/><circle cx="44" cy="35" r="2.6" style="fill:color-mix(in srgb, var(--sc-trunk) 60%, #000)"/><rect x="43" y="36" width="2" height="5" style="fill:color-mix(in srgb, var(--sc-trunk) 60%, #000)"/>
      </g>
      ${coin(70, 108, 6)}${coin(172, 104, 7)}${coin(186, 110, 5)}
      <path d="M40 30 l2 -5 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2z M190 24 l1.6 -4 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6z" style="fill:var(--sc-gold)"/>
    </svg>`;
  };

  /* ---------------- jornada das dívidas: o navio rumo à Ilha da Liberdade ---------------- */
  A.journey = pct => {
    const W = 340, H = 86, t = Math.max(0, Math.min(1, pct / 100));
    const x0 = 34, x1 = 284, at = q => x0 + (x1 - x0) * q;
    const sky = uid('js');
    return `<svg class="journey-art" viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs>${lin(sky, 'var(--sc-strip1)', 'var(--sc-strip2)')}</defs>
      <rect width="${W}" height="${H}" fill="url(#${sky})"/>
      ${A.cloud(110, 16, .55, .8)}${A.cloud(230, 12, .45, .7)}
      <line x1="${x0}" y1="40" x2="${x1}" y2="40" style="stroke:var(--sc-route2)" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"/>
      <line x1="${x0}" y1="40" x2="${f(at(t))}" y2="40" style="stroke:var(--sc-route)" stroke-width="3" stroke-linecap="round"/>
      ${[25, 50, 75].map(m => { const x = f(at(m / 100)), on = pct >= m; return `<g transform="translate(${x} 40)"><circle r="6" style="fill:${on ? 'var(--sc-route)' : 'var(--sc-port)'};stroke:var(--sc-route)" stroke-width="2"/>${on ? '<path d="M-2.6 0 l1.8 1.8 l3.6 -3.8" fill="none" style="stroke:var(--sc-port)" stroke-width="1.6" stroke-linecap="round"/>' : ''}</g>`; }).join('')}
      ${A.island(306, 66, .55)}
      ${A.sea(W, H, 64, { amp: 2.6, span: .9 })}
      <g transform="translate(${f(Math.max(26, at(t) - 4))} 66) scale(.5)">${A.ship(t >= 1 ? 5 : 4, {})}</g>
      <path d="${A.wave(0, W, 78, 2, 80, 1, H)}" style="fill:var(--sc-w3)"/>
    </svg>`;
  };
  const esc = s => P.esc(s);
})();
