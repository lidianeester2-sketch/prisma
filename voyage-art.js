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
    const g = uid('is'), gw = uid('iw'), gb = uid('ib');
    // folha de coqueiro: lâmina curva com nervura
    const leaf = (r, l = 1) => `<g transform="rotate(${r}) scale(${l})"><path d="M0 0 C 8 -11, 24 -12, 34 -3 C 30 -2, 27 1, 24 0 C 22 3, 18 3, 16 1 C 13 4, 9 3, 7 1 C 5 3, 2 2, 0 0 Z"/><path d="M1 -1 C 10 -8, 22 -9, 32 -3" fill="none" style="stroke:var(--sc-green2)" stroke-width=".9" opacity=".7"/></g>`;
    const palm = (px, py, h, bend, sc = 1) => {
      const tx = px + bend, ty = py - h;
      const rings = Array.from({ length: Math.floor(h / 6) }, (_, k) => { const t = (k + 1) / (Math.floor(h / 6) + 1); const cx = px + bend * t * t, cy = py - h * t; return `<path d="M${f(cx - 2.6)} ${f(cy)} q2.6 1.6 5.2 0" fill="none" style="stroke:color-mix(in srgb, var(--sc-trunk) 60%, #000)" stroke-width=".9" opacity=".6"/>`; }).join('');
      return `<path d="M${px - 2.4} ${py} Q ${px + bend * .2} ${py - h * .55}, ${tx - 1.6} ${ty} L ${tx + 1.8} ${ty} Q ${px + bend * .25 + 3} ${py - h * .55}, ${px + 2.6} ${py} Z" style="fill:var(--sc-trunk)"/>${rings}
        <g transform="translate(${f(tx)} ${f(ty)}) scale(${sc})" style="fill:var(--sc-green)">${leaf(-14)}${leaf(24, .95)}${leaf(160)}${leaf(200, .95)}${leaf(-62, .8)}${leaf(-118, .8)}<g style="fill:var(--sc-green2)">${leaf(60, .7)}${leaf(120, .7)}</g></g>
        <circle cx="${f(tx - 1.5)}" cy="${f(ty + 2.5)}" r="2.6" style="fill:color-mix(in srgb, var(--sc-trunk) 70%, #000)"/><circle cx="${f(tx + 2.5)}" cy="${f(ty + 3)}" r="2.4" style="fill:color-mix(in srgb, var(--sc-trunk) 80%, #000)"/>`;
    };
    return `<g transform="translate(${x} ${y}) scale(${s})"><defs>${lin(g, 'var(--sc-sand3)', 'var(--sc-sand2)')}${lin(gw, 'color-mix(in srgb, var(--sc-sand2) 70%, var(--sc-w2))', 'var(--sc-sand2)')}${lin(gb, 'var(--sc-green)', 'var(--sc-green2)')}</defs>
      <ellipse cx="2" cy="15" rx="74" ry="7" style="fill:var(--sc-foam)" opacity=".55"/>
      <path d="M-68 15 C -54 -2, -24 -12, 4 -12 C 34 -12, 56 -2, 70 15 Z" fill="url(#${gw})"/>
      <path d="M-58 13 C -46 -2, -22 -9, 4 -9 C 30 -9, 48 -1, 60 13 Z" fill="url(#${g})"/>
      <path d="M-30 4 q6 -2 12 0 M14 0 q5 -2 10 0 M-6 8 q4 -1.5 8 0" fill="none" style="stroke:color-mix(in srgb, var(--sc-sand2) 70%, #8a6a40)" stroke-width="1" opacity=".5"/>
      <ellipse cx="46" cy="9" rx="8" ry="4.5" style="fill:color-mix(in srgb, var(--sc-sand2) 40%, #6b6b6b)"/><ellipse cx="53" cy="11" rx="5" ry="3" style="fill:color-mix(in srgb, var(--sc-sand2) 30%, #555)"/>
      <circle cx="-26" cy="-6" r="12" fill="url(#${gb})"/><circle cx="-12" cy="-10" r="13" style="fill:var(--sc-green)"/><circle cx="-38" cy="-1" r="8" style="fill:var(--sc-green2)"/><circle cx="30" cy="-4" r="9" fill="url(#${gb})"/>
      <circle cx="-15" cy="-15" r="4" style="fill:var(--sc-foam)" opacity=".18"/>
      ${palm(4, -6, 44, 12)}${palm(-20, -10, 30, -10, .82)}
      <path d="M38 -1 l2 -6 l2 6 M42 -1 l2 -5 l1.5 5" fill="none" style="stroke:var(--sc-green2)" stroke-width="1.4" stroke-linecap="round"/>
    </g>`;
  };

  /* céu: ilhas distantes, raios de sol e reflexo na água */
  A.far = (x, y, w = 60, o = .35) => `<path d="M${x} ${y} q${f(w * .18)} ${f(-w * .16)} ${f(w * .36)} ${f(-w * .08)} q${f(w * .14)} ${f(-w * .12)} ${f(w * .3)} 0 q${f(w * .2)} ${f(w * .04)} ${f(w * .34)} ${f(w * .08)} Z" style="fill:var(--sc-w2)" opacity="${o}"/>`;
  A.rays = (cx, cy, r, n = 9) => `<g style="fill:var(--sc-sun2)" opacity=".16">${Array.from({ length: n }, (_, k) => { const a = (-170 + k * (160 / (n - 1))) / 57.3, b = a + .08; return `<path d="M${cx} ${cy} L${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)} L${f(cx + Math.cos(b) * r)} ${f(cy + Math.sin(b) * r)} Z"/>`; }).join('')}</g>`;
  A.glint = (cx, y, w = 40, n = 4) => `<g style="stroke:var(--sc-sun2)" stroke-linecap="round" opacity=".7">${Array.from({ length: n }, (_, k) => `<line x1="${f(cx - w / 2 + k * 3)}" y1="${f(y + k * 5)}" x2="${f(cx + w / 2 - k * 6)}" y2="${f(y + k * 5)}" stroke-width="${f(2.4 - k * .4)}"/>`).join('')}</g>`;
  A.sparkles = (w, y0, y1, n = 10, seed = 3) => `<g style="stroke:var(--sc-foam)" stroke-width="1.4" stroke-linecap="round" opacity=".55">${Array.from({ length: n }, (_, k) => { const x = (k * 97 + seed * 31) % w, y = y0 + ((k * 53 + seed * 17) % Math.max(1, y1 - y0)); return `<line x1="${x}" y1="${y}" x2="${x + 6 + (k % 3) * 3}" y2="${y}"/>`; }).join('')}</g>`;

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
      ${g(2, `<path d="${mainSail}" fill="url(#${gs})" style="stroke:color-mix(in srgb, ${sail} 70%, #8a6a50)" stroke-width="1"/><path d="M5 -44 C 16 -38, 24 -32, 28 -24 M5 -28 C 14 -24, 22 -20, 32 -14" fill="none" style="stroke:color-mix(in srgb, ${sail} 72%, #8a6a50)" stroke-width=".7" opacity=".6"/>
        ${ex.has('listras') ? `<g clip-path="url(#${cp})" style="fill:var(--sc-flag)" opacity=".55"><rect x="0" y="-46" width="40" height="5"/><rect x="0" y="-33" width="40" height="5"/><rect x="0" y="-20" width="40" height="5"/></g>` : ''}
        <path d="M-1 -55 C -10 -38, -22 -20, -27 -7 L-1 -7 Z" fill="url(#${gj})" style="stroke:color-mix(in srgb, ${sail} 70%, #8a6a50)" stroke-width="1"/><path d="M-1 -36 C -8 -30, -14 -24, -18 -18" fill="none" style="stroke:color-mix(in srgb, ${sail} 72%, #8a6a50)" stroke-width=".7" opacity=".6"/>`)}
      ${g(4, `<path d="M3 -64 C 9 -67, 15 -61, 23 -63 L19 -58.5 L23 -54 C 15 -52, 9 -57, 3 -54 Z" style="fill:${flag}"/>`)}
      ${ex.has('bandeirolas') && stage >= 1 ? `<path d="M3 -60 Q 22 -40, 40 -3" fill="none" style="stroke:${dark}" stroke-width=".8"/>${[[10, -52, '#ee6a45'], [17, -43, '#f3a83b'], [24, -33, '#5fb3a8'], [31, -22, '#ee6a45'], [36, -12, '#f3a83b']].map(([x, y, c]) => `<path d="M${x} ${y} l5 2 l-4 4 z" style="fill:${c}"/>`).join('')}` : ''}
      ${stage >= 2 ? `<path d="M4 -63 L52 -9 M4 -63 L-36 -3 M4 -40 L52 -9" fill="none" style="stroke:${dark}" stroke-width=".7" opacity=".75"/>` : ''}
      <path d="M38 -3 L54 -10" style="stroke:${dark}" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M-38 -2 L43 -2 Q38 15 21 18 L-25 18 Q-35 13 -38 -2 Z" fill="url(#${gh})" style="stroke:${dark}" stroke-width="1.4"/>
      <path d="M-37.5 -2 L42.8 -2 L41.5 2.2 L-36.6 2.2 Z" style="fill:color-mix(in srgb, ${hull} 60%, #fff)" opacity=".55"/>
      <path d="M-35 7.5 Q2 10 40 6.5 M-31 12.5 Q0 15 33 12" fill="none" style="stroke:${dark}" stroke-width=".8" opacity=".55"/>
      <path d="M-24 17.6 L21 17.6" style="stroke:${dark}" stroke-width="2.2" opacity=".6"/>
      <g style="stroke:var(--sc-foam)" stroke-linecap="round" fill="none" opacity=".75"><path d="M-40 16 q-8 2 -16 0" stroke-width="1.6"/><path d="M-44 20 q-10 2 -20 0" stroke-width="1.2"/><path d="M44 15 q6 1 10 -1" stroke-width="1.4"/></g>
      ${g(5, `<path d="M-33 6 L39 6" style="stroke:var(--sc-gold)" stroke-width="1.4"/><circle cx="-13" cy="10.5" r="2.3" style="fill:var(--sc-gold)"/><circle cx="0" cy="10.5" r="2.3" style="fill:var(--sc-gold)"/><circle cx="13" cy="10.5" r="2.3" style="fill:var(--sc-gold)"/><path d="M16 -36 l2.4 -5 l2.4 5 l-5 -3 h5.2 z" style="fill:var(--sc-gold)"/>`)}
      ${ex.has('lanternas') ? '<g><circle cx="44" cy="-8" r="5" style="fill:var(--sc-gold)" opacity=".25"/><rect x="42" y="-11" width="4" height="6" rx="1.2" style="fill:var(--sc-gold)"/><circle cx="-38" cy="-10" r="5" style="fill:var(--sc-gold)" opacity=".25"/><rect x="-40" y="-13" width="4" height="6" rx="1.2" style="fill:var(--sc-gold)"/></g>' : ''}
      ${ex.has('estrela') ? '<path d="M45 0 l2 -4.5 l2 4.5 l4.6 .4 l-3.5 3 l1.1 4.6 l-4.2 -2.5 l-4.2 2.5 l1.1 -4.6 l-3.5 -3 z" style="fill:var(--sc-gold);stroke:color-mix(in srgb, var(--sc-gold) 60%, #000)" stroke-width=".6"/>' : ''}
      ${ex.has('gaivota') && stage >= 1 ? `<g transform="translate(2.7 -66)"><ellipse cx="0" cy="-3" rx="4.6" ry="3.2" style="fill:var(--sc-foam)"/><circle cx="3.2" cy="-6" r="2.2" style="fill:var(--sc-foam)"/><path d="M5 -6 l3 .8 l-3 .8 z" style="fill:var(--sc-gold)"/><path d="M-4 -4 q-4 -4 -2 -7" fill="none" style="stroke:var(--sc-ink)" stroke-width="1"/></g>` : ''}
      ${stage === 0 ? `<path d="M-10 -2 L-22 -16 M10 -2 L22 -16 M-22 -16 L22 -16" style="stroke:${dark}" stroke-width="2" stroke-linecap="round" fill="none" opacity=".7"/>` : ''}
    </g>`;
  };

  /* ---------------- cabeçalho do Painel ---------------- */
  A.head = () => `<svg class="head-scene" viewBox="0 0 520 170" aria-hidden="true">
      ${A.rays(380, 118, 150)}
      ${A.sun(380, 118, 66)}
      ${A.far(210, 118, 90, .45)}
      ${A.birds(150, 46, 1, 'birds hs-birds')}
      <g transform="translate(0 0)">${A.sea(520, 170, 116, { amp: 7, span: .9 })}</g>${A.glint(380, 132, 70)}${A.sparkles(520, 138, 166, 8)}</svg>`;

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
      ${lvl === 2 ? A.rain(W, H, 4) : `${A.rays(250, 96, 120, 7)}${A.sun(250, 96, 22)}${A.cloud(92, 22, .8)}${A.cloud(246, 16, .65, .85)}`}
      ${A.far(118, 98, 52, .4)}${A.far(190, 98, 34, .3)}
      ${lvl === 1 ? A.wind(150, 22) : ''}
      <path d="${route}" fill="none" style="stroke:var(--sc-route2)" stroke-width="2" stroke-dasharray="1.5 5" stroke-linecap="round"/>
      ${t > 0 ? `<path d="${done}" fill="none" style="stroke:var(--sc-route)" stroke-width="2.4" stroke-dasharray="1.5 5" stroke-linecap="round"/>` : ''}
      ${ports}
      ${A.island(292, 100, .78)}
      ${lvl === 2 ? A.kraken(190, 104, .75) : ''}
      ${A.sea(W, H, 98, { amp: 3.5, span: .9 })}${lvl === 2 ? '' : A.glint(250, 104, 34, 3)}${A.sparkles(W, 106, 120, 7, 5)}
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

  /* ---------------- navio na garrafa (Estaleiro) ---------------- */
  A.bottle = (sceneSvg, tag = '') => {
    const cp = uid('bt'), gl = uid('bg'), wd = uid('wd');
    const shape = 'M64 28 H190 C214 28 226 44 232 60 L258 63 Q264 64 264 70 V90 Q264 96 258 97 L232 100 C226 116 214 132 190 132 H64 C40 132 20 110 20 80 C20 50 40 28 64 28 Z';
    const inner = sceneSvg.replace('<svg ', '<svg x="22" y="30" width="242" height="100" preserveAspectRatio="xMidYMid slice" ');
    return `<svg class="bottle-art" viewBox="0 0 300 168" aria-hidden="true"><defs><clipPath id="${cp}"><path d="${shape}"/></clipPath>
        <linearGradient id="${gl}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".28"/><stop offset=".45" stop-color="#ffffff" stop-opacity=".02"/><stop offset="1" stop-color="#0b3a40" stop-opacity=".16"/></linearGradient>
        ${lin(wd, 'color-mix(in srgb, var(--sc-trunk) 85%, #fff)', 'color-mix(in srgb, var(--sc-trunk) 75%, #000)')}</defs>
      <ellipse cx="146" cy="154" rx="118" ry="7" fill="#000" opacity=".10"/>
      <rect x="40" y="140" width="210" height="12" rx="4" fill="url(#${wd})"/>
      <path d="M62 141 C 62 128, 74 122, 86 124 L 96 141 Z M178 141 C 178 128, 190 120, 204 124 L 210 141 Z" fill="url(#${wd})"/>
      <g clip-path="url(#${cp})">${inner}<rect x="0" y="0" width="300" height="168" fill="url(#${gl})"/></g>
      <path d="${shape}" fill="none" stroke="#ffffff" stroke-opacity=".85" stroke-width="3"/>
      <path d="${shape}" fill="none" style="stroke:var(--sc-w3)" stroke-opacity=".35" stroke-width="1"/>
      <path d="M58 40 C 44 46, 34 60, 32 76" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="4" stroke-linecap="round"/>
      <path d="M84 36 H176" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>
      <path d="M236 66 L256 68" stroke="#fff" stroke-opacity=".6" stroke-width="2" stroke-linecap="round"/>
      <rect x="262" y="65" width="20" height="30" rx="5" style="fill:color-mix(in srgb, var(--sc-trunk) 70%, #c8935a)"/>
      <path d="M266 70 h12 M266 76 h12 M266 82 h12 M266 88 h12" style="stroke:color-mix(in srgb, var(--sc-trunk) 60%, #000)" stroke-width=".8" opacity=".5"/>
      ${tag ? `<path d="M246 98 C 246 112, 238 116, 232 122" fill="none" style="stroke:color-mix(in srgb, var(--sc-trunk) 70%, #000)" stroke-width="1"/>
      <g transform="translate(200 118) rotate(-6)"><path d="M0 0 H62 L70 9 L62 18 H0 Z" style="fill:var(--sc-cabin);stroke:color-mix(in srgb, var(--sc-trunk) 60%, #000)" stroke-width=".8"/><circle cx="63" cy="9" r="2" style="fill:color-mix(in srgb, var(--sc-trunk) 60%, #000)"/><text x="31" y="13.5" text-anchor="middle" class="hand-svg">${esc(tag)}</text></g>` : ''}
    </svg>`;
  };

  /* ---------------- emblemas das pastas (um objeto náutico por pasta) ---------------- */
  const EMB = {
    livro: () => `<path d="M18 22 Q40 14 60 22 V52 Q40 44 18 52 Z" style="fill:var(--sc-cabin);stroke:color-mix(in srgb, var(--c) 70%, #000)" stroke-width="1.2"/><path d="M60 22 Q80 14 102 22 V52 Q80 44 60 52 Z" style="fill:var(--sc-cabin);stroke:color-mix(in srgb, var(--c) 70%, #000)" stroke-width="1.2"/><path d="M15 24 V55 Q38 47 60 55 Q82 47 105 55 V24" fill="none" style="stroke:var(--c)" stroke-width="3"/><g style="stroke:color-mix(in srgb, var(--c) 50%, #888)" stroke-width="1" opacity=".6"><path d="M24 28 q16 -4 30 0 M24 34 q16 -4 30 0 M24 40 q16 -4 30 0 M66 28 q16 -4 30 0 M66 34 q16 -4 30 0"/></g><path d="M84 18 v14 l3 -3 l3 3 v-14" style="fill:var(--sc-flag)"/>`,
    pergaminho: () => `<rect x="26" y="18" width="68" height="36" rx="3" style="fill:var(--sc-cabin)"/><rect x="18" y="14" width="10" height="44" rx="5" style="fill:color-mix(in srgb, var(--sc-cabin) 70%, var(--sc-trunk))"/><rect x="92" y="14" width="10" height="44" rx="5" style="fill:color-mix(in srgb, var(--sc-cabin) 70%, var(--sc-trunk))"/><g style="stroke:color-mix(in srgb, var(--sc-trunk) 60%, #888)" stroke-width="1.1" opacity=".6"><path d="M34 26 h48 M34 32 h40 M34 38 h46 M34 44 h30"/></g><circle cx="72" cy="48" r="6" style="fill:var(--c)"/><path d="M70 54 l-3 8 M74 54 l3 8" style="stroke:var(--c)" stroke-width="2"/>`,
    luneta: () => `<g transform="rotate(-18 60 38)"><rect x="18" y="32" width="26" height="14" rx="2" style="fill:var(--c)"/><rect x="42" y="30" width="30" height="18" rx="2" style="fill:color-mix(in srgb, var(--c) 70%, var(--sc-gold))"/><rect x="70" y="27" width="32" height="24" rx="3" style="fill:var(--c)"/><rect x="70" y="27" width="4" height="24" style="fill:var(--sc-gold)"/><rect x="42" y="30" width="3" height="18" style="fill:var(--sc-gold)"/><ellipse cx="102" cy="39" rx="3" ry="12" style="fill:var(--sc-window)"/></g>`,
    bussola: () => `<circle cx="60" cy="36" r="24" style="fill:var(--sc-gold)"/><circle cx="60" cy="36" r="19" style="fill:var(--sc-cabin)"/><path d="M60 19 L65 36 L60 53 L55 36 Z" style="fill:var(--c)"/><path d="M43 36 L60 31 L77 36 L60 41 Z" style="fill:color-mix(in srgb, var(--c) 45%, #fff)"/><path d="M60 19 L65 36 L55 36 Z" style="fill:var(--sc-flag)"/><circle cx="60" cy="36" r="2.4" style="fill:var(--sc-gold)"/><circle cx="60" cy="10" r="3" fill="none" style="stroke:var(--sc-gold)" stroke-width="2"/>`,
    mapa: () => `<path d="M16 16 L44 12 L76 18 L104 14 V56 L76 60 L44 54 L16 58 Z" style="fill:var(--sc-cabin);stroke:color-mix(in srgb, var(--sc-trunk) 60%, #000)" stroke-width="1"/><path d="M44 12 V54 M76 18 V60" style="stroke:color-mix(in srgb, var(--sc-trunk) 50%, #aaa)" stroke-width="1" opacity=".6"/><path d="M24 48 C 36 30, 52 46, 64 32 S 84 26, 90 22" fill="none" style="stroke:var(--c)" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/><path d="M86 18 l8 8 M94 18 l-8 8" style="stroke:var(--sc-flag)" stroke-width="3" stroke-linecap="round"/><path d="M26 22 q6 -4 10 2 q4 6 -6 8 z" style="fill:color-mix(in srgb, var(--sc-green) 70%, #fff)"/>`,
    farol: () => `<path d="M52 58 L56 22 H64 L68 58 Z" style="fill:#fff;stroke:color-mix(in srgb, var(--c) 70%, #000)" stroke-width="1"/><path d="M54.5 46 L65.5 46 L66.5 52 L53.5 52 Z M55.8 32 L64.2 32 L65 38 L55 38 Z" style="fill:var(--c)"/><rect x="54" y="14" width="12" height="9" rx="2" style="fill:var(--sc-gold)"/><path d="M52 14 h16 l-8 -7 z" style="fill:var(--c)"/><path d="M66 18 L106 8 V28 Z M54 18 L14 8 V28 Z" style="fill:var(--sc-gold)" opacity=".28"/><path d="M40 58 h40" style="stroke:color-mix(in srgb, var(--sc-trunk) 60%, #000)" stroke-width="3" stroke-linecap="round"/>`,
    ancora: () => `<circle cx="60" cy="14" r="5" fill="none" style="stroke:var(--c)" stroke-width="3"/><path d="M60 19 V58 M48 28 H72" style="stroke:var(--c)" stroke-width="4" stroke-linecap="round"/><path d="M36 42 Q40 58 60 58 Q80 58 84 42" fill="none" style="stroke:var(--c)" stroke-width="4" stroke-linecap="round"/><path d="M32 46 l4 -6 l5 5 Z M88 46 l-4 -6 l-5 5 Z" style="fill:var(--c)"/><path d="M60 26 q14 8 4 18 q-10 10 4 16" fill="none" style="stroke:var(--sc-trunk)" stroke-width="1.6" opacity=".7"/>`,
    garrafa: () => `<g transform="rotate(-22 60 38)"><path d="M28 28 H74 C82 28 86 32 88 34 L98 35 V41 L88 42 C86 44 82 48 74 48 H28 C22 48 20 44 20 38 C20 32 22 28 28 28 Z" style="fill:color-mix(in srgb, var(--sc-w1) 45%, #fff)" stroke="#fff" stroke-width="1.6"/><rect x="97" y="34" width="7" height="8" rx="2" style="fill:color-mix(in srgb, var(--sc-trunk) 70%, #c8935a)"/><rect x="34" y="32" width="34" height="12" rx="2" style="fill:var(--sc-cabin)"/><path d="M38 36 h24 M38 40 h18" style="stroke:var(--c)" stroke-width="1.2"/><path d="M30 31 H66" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/></g>`,
    bau: () => `<path d="M30 30 Q60 12 90 30 Z" style="fill:color-mix(in srgb, var(--sc-trunk) 80%, #fff)"/><rect x="28" y="30" width="64" height="28" rx="4" style="fill:var(--sc-trunk)"/><rect x="40" y="30" width="5" height="28" style="fill:var(--c)"/><rect x="75" y="30" width="5" height="28" style="fill:var(--c)"/><rect x="54" y="34" width="12" height="12" rx="3" style="fill:var(--sc-gold)"/><circle cx="50" cy="26" r="4" style="fill:var(--sc-gold)"/><circle cx="62" cy="23" r="4.5" style="fill:var(--sc-gold)"/><circle cx="72" cy="27" r="3.6" style="fill:var(--sc-gold)"/>`,
    leme: () => `<circle cx="60" cy="36" r="17" fill="none" style="stroke:var(--sc-trunk)" stroke-width="5"/><circle cx="60" cy="36" r="5" style="fill:var(--c)"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="${f(60 + Math.cos(a / 57.3) * 5)}" y1="${f(36 + Math.sin(a / 57.3) * 5)}" x2="${f(60 + Math.cos(a / 57.3) * 27)}" y2="${f(36 + Math.sin(a / 57.3) * 27)}" style="stroke:var(--sc-trunk)" stroke-width="3.4" stroke-linecap="round"/>`).join('')}<circle cx="60" cy="36" r="17" fill="none" style="stroke:var(--c)" stroke-width="1.4"/>`,
    concha: () => `<path d="M60 58 C 34 56, 26 34, 40 22 C 50 14, 70 14, 80 22 C 94 34, 86 56, 60 58 Z" style="fill:color-mix(in srgb, var(--c) 35%, #fff)"/><g style="stroke:var(--c)" stroke-width="1.6" fill="none"><path d="M60 58 L60 18 M60 58 L46 22 M60 58 L74 22 M60 58 L36 32 M60 58 L84 32"/></g><path d="M52 58 h16 l-4 5 h-8 z" style="fill:var(--c)"/>`
  };
  const KIND = { faculdade: ['livro', 'pergaminho', 'luneta', 'bussola'], projetos: ['mapa', 'bussola', 'farol', 'leme'], leituras: ['livro', 'garrafa', 'pergaminho', 'concha'], pessoal: ['bau', 'ancora', 'concha', 'leme'] };
  A.emblem = (area, seed = '') => {
    const list = KIND[area] || ['ancora', 'bau', 'bussola'];
    let h = 0; if (typeof seed === 'number') h = seed; else for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const k = list[h % list.length];
    return `<svg class="emblem" viewBox="0 0 120 70" aria-hidden="true"><path d="${A.wave(0, 120, 62, 2.4, 40, h % 6, 70)}" style="fill:var(--sc-w1)" opacity=".35"/>${EMB[k]()}</svg>`;
  };
  const esc = s => P.esc(s);
})();
