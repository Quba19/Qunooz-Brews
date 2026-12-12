// Qunooz-Brews — "Taste Autumn" 8-State Scroll-Driven Story (MotionSite Smart-Animate Engine)

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubicBezier = (t) => {
  // Approximate cubic-bezier(0, 0, 0.58, 1)
  const inv = 1 - t;
  return 1 - inv * inv * (1 - 0.16 * t);
};

const STATE_NAMES = [
  'Taste Autumn',
  'Six Ingredients',
  'The Gathering',
  'Craft Blends',
  'First Drop',
  'Signature Tin',
  'Sealed Fresh',
  'Qunooz-Brews',
];

function svgDataUri(svg) {
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

// High-craft editorial SVG cutouts for the 6 coffee ingredients, drop, tins, lids & travertine plinths
const ART = {
  i_rose: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 210"><g filter="drop-shadow(0 8px 10px rgba(45,18,10,0.22))"><ellipse cx="86" cy="112" rx="46" ry="38" fill="#8d332f" transform="rotate(-14 86 112)"/><ellipse cx="144" cy="96" rx="44" ry="36" fill="#a83f39" transform="rotate(16 144 96)"/><ellipse cx="116" cy="126" rx="42" ry="34" fill="#c35147"/><path d="M84 114c18-16 46-18 64-2-10 18-38 22-64 2z" fill="#6f221f"/><ellipse cx="116" cy="98" rx="22" ry="18" fill="#d96c5c"/><path d="M98 94c10-12 28-12 36 0-8 10-24 12-36 0z" fill="#8b2c28"/><path d="M54 148c16-8 24-4 32 8-12 6-24 2-32-8zM168 134c14-10 26-6 34 6-14 8-26 4-34-6z" fill="#5e6b3c"/></g></svg>`),
  i_tea: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 200"><g filter="drop-shadow(0 8px 10px rgba(36,20,12,0.26))"><g transform="translate(65 82) rotate(-25)"><ellipse rx="30" ry="21" fill="#3a2117"/><path d="M-24 0c14-5 34 5 48 0" stroke="#1e100a" stroke-width="3" fill="none"/></g><g transform="translate(124 68) rotate(12)"><ellipse rx="32" ry="22" fill="#4a2a1d"/><path d="M-26 0c16 6 36-6 52 0" stroke="#24130c" stroke-width="3" fill="none"/></g><g transform="translate(182 96) rotate(32)"><ellipse rx="29" ry="20" fill="#341d14"/><path d="M-22 0c14-4 30 4 44 0" stroke="#180c07" stroke-width="3" fill="none"/></g><g transform="translate(96 126) rotate(18)"><ellipse rx="33" ry="22" fill="#573324"/><path d="M-27 0c16-6 38 6 54 0" stroke="#28150e" stroke-width="3.2" fill="none"/></g><g transform="translate(154 134) rotate(-14)"><ellipse rx="30" ry="21" fill="#3d2217"/><path d="M-24 0c14 5 34-5 48 0" stroke="#1d0f0a" stroke-width="3" fill="none"/></g></g></svg>`),
  i_peel: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 190"><g filter="drop-shadow(0 8px 10px rgba(45,20,8,0.2))"><path d="M44 128c-6-42 36-78 88-74 44 4 74 34 62 68-10 26-44 36-72 22-24-12-26-40-4-50 18-8 38 6 32 24-4 14-24 14-28 2" fill="none" stroke="#d8732a" stroke-width="26" stroke-linecap="round"/><path d="M46 126c-4-38 34-70 84-66 40 3 66 30 56 60" fill="none" stroke="#f2a24c" stroke-width="9" stroke-linecap="round"/><circle cx="82" cy="78" r="3" fill="#b45418"/><circle cx="118" cy="64" r="2.5" fill="#b45418"/><circle cx="158" cy="84" r="3" fill="#b45418"/></g></svg>`),
  i_cassia: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 180"><g filter="drop-shadow(0 8px 10px rgba(40,18,10,0.24))"><g transform="translate(120 74) rotate(-18)"><rect x="-86" y="-16" width="172" height="32" rx="14" fill="#824124"/><rect x="-82" y="-12" width="164" height="10" rx="5" fill="#a95a35"/><ellipse cx="80" cy="0" rx="8" ry="15" fill="#542714"/><ellipse cx="80" cy="0" rx="4" ry="8" fill="#2c1208"/></g><g transform="translate(132 114) rotate(11)"><rect x="-82" y="-15" width="164" height="30" rx="13" fill="#71361c"/><rect x="-78" y="-11" width="156" height="9" rx="4" fill="#9a4e2c"/><ellipse cx="-76" cy="0" rx="8" ry="14" fill="#492110"/><ellipse cx="-76" cy="0" rx="4" ry="7" fill="#281007"/></g></g></svg>`),
  i_amber: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 200"><g filter="drop-shadow(0 8px 10px rgba(34,16,8,0.24))"><polygon points="62,48 122,34 166,72 152,134 94,158 46,118" fill="#592e1b"/><polygon points="62,48 122,34 114,96 46,118" fill="#774128"/><polygon points="122,34 166,72 152,134 114,96" fill="#422012"/><polygon points="108,88 158,76 184,120 144,164 96,154" fill="#b4672c"/><polygon points="108,88 158,76 142,126 96,154" fill="#d48842"/></g></svg>`),
  i_card: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 190"><g filter="drop-shadow(0 8px 10px rgba(36,24,12,0.2))"><g transform="translate(86 88) rotate(-22)"><ellipse rx="36" ry="21" fill="#7c8746"/><path d="M-32 0c20-6 44-6 64 0M-28 7c18 4 38 4 56 0" stroke="#59632e" stroke-width="2" fill="none"/></g><g transform="translate(154 78) rotate(24)"><ellipse rx="34" ry="20" fill="#8b9651"/><path d="M-30 0c18-5 40-5 60 0" stroke="#626d33" stroke-width="2" fill="none"/></g><g transform="translate(124 126) rotate(6)"><ellipse rx="38" ry="22" fill="#6f7b3c"/><path d="M-34 0c22-6 46-6 68 0M-28-7c18-4 38-4 56 0" stroke="#4f5827" stroke-width="2" fill="none"/></g></g></svg>`),
  drop: svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 175"><defs><radialGradient id="dg" cx="38%" cy="62%" r="58%"><stop offset="0%" stop-color="#f3b267"/><stop offset="55%" stop-color="#b45a22"/><stop offset="100%" stop-color="#5d260c"/></radialGradient></defs><path d="M55 8 C55 8 98 78 98 118 C98 144 79 164 55 164 C31 164 12 144 12 118 C12 78 55 8 55 8 Z" fill="url(#dg)"/><ellipse cx="38" cy="116" rx="9" ry="20" transform="rotate(-14 38 116)" fill="#fff5e4" opacity="0.55"/></svg>`),
  tin_l: makeTinSvg('#f3e7d7', '#d8c2a8', '#8d5b3a'),
  tin_m: makeTinSvg('#c8653f', '#9a4324', '#f3c794'),
  tin_r: makeTinSvg('#eaa27a', '#c97b53', '#5a2e1f'),
  lid_l: makeLidSvg('#f3e7d7', '#cbb396', '#b78350'),
  lid_m: makeLidSvg('#c8653f', '#923d1f', '#e5b982'),
  lid_r: makeLidSvg('#eaa27a', '#bd6f48', '#b78350'),
  p_m: makePlinthSvg(420, 220),
  p_l: makePlinthSvg(340, 326),
  p_r: makePlinthSvg(340, 326),
};

function makeTinSvg(bodyColor, shadeColor, accentColor) {
  return svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 270"><defs><linearGradient id="tg" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${shadeColor}"/><stop offset="32%" stop-color="${bodyColor}"/><stop offset="72%" stop-color="${bodyColor}"/><stop offset="100%" stop-color="${shadeColor}"/></linearGradient></defs><g filter="drop-shadow(0 16px 20px rgba(42,20,10,0.22))"><path d="M36 44 H304 V216 C304 242 244 256 170 256 C96 256 36 242 36 216 Z" fill="url(#tg)"/><ellipse cx="170" cy="44" rx="134" ry="28" fill="${shadeColor}"/><ellipse cx="170" cy="44" rx="122" ry="21" fill="#3a1e13"/><circle cx="170" cy="144" r="34" fill="none" stroke="${accentColor}" stroke-width="2.5" opacity="0.88"/><path d="M158 134 h24 v14 c0 8-5 14-12 14 s-12-6-12-14 z" fill="${accentColor}" opacity="0.9"/><path d="M182 137 h4 c3 0 5 2 5 5 s-2 5-5 5 h-4" fill="none" stroke="${accentColor}" stroke-width="2.5"/><text x="170" y="204" text-anchor="middle" font-family="Georgia,serif" font-size="15" letter-spacing="4" fill="${accentColor}" opacity="0.88">QUNOOZ</text></g></svg>`);
}

function makeLidSvg(bodyColor, shadeColor, knobColor) {
  return svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 196"><defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="${shadeColor}"/><stop offset="38%" stop-color="${bodyColor}"/><stop offset="100%" stop-color="${shadeColor}"/></linearGradient></defs><g filter="drop-shadow(0 10px 14px rgba(42,20,10,0.2))"><ellipse cx="100" cy="142" rx="88" ry="28" fill="${shadeColor}"/><path d="M12 126 C12 104 52 92 100 92 C148 92 188 104 188 126 V142 C188 160 148 172 100 172 C52 172 12 160 12 142 Z" fill="url(#lg)"/><ellipse cx="100" cy="120" rx="86" ry="22" fill="${bodyColor}"/><circle cx="100" cy="76" r="28" fill="${knobColor}"/><ellipse cx="91" cy="67" rx="9" ry="7" fill="#fff5e4" opacity="0.45"/></g></svg>`);
}

function makePlinthSvg(w, h) {
  return svgDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="pg" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#d5c2ae"/><stop offset="52%" stop-color="#eadbc9"/><stop offset="100%" stop-color="#c9b29b"/></linearGradient></defs><rect x="8" y="8" width="${w - 16}" height="${h - 8}" rx="8" fill="url(#pg)"/><rect x="8" y="8" width="${w - 16}" height="14" rx="4" fill="#f3e7d8"/><path d="M24 54 h90 M180 96 h120 M42 ${Math.round(h * 0.6)} h110" stroke="#bfa78e" stroke-width="2" stroke-linecap="round" opacity="0.45"/></svg>`);
}

function paintDunesCanvas(canvas, w, h) {
  canvas.width = Math.max(2, Math.round(w));
  canvas.height = Math.max(2, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.clearRect(0, 0, cw, ch);

  const crestY = ch * 0.3585;

  // Back amber autumn hill
  ctx.beginPath();
  ctx.moveTo(0, ch);
  ctx.lineTo(0, crestY + ch * 0.14);
  ctx.bezierCurveTo(cw * 0.24, crestY - ch * 0.04, cw * 0.42, crestY + ch * 0.12, cw * 0.66, crestY + ch * 0.02);
  ctx.bezierCurveTo(cw * 0.82, crestY - ch * 0.04, cw * 0.92, crestY + ch * 0.06, cw, crestY + ch * 0.09);
  ctx.lineTo(cw, ch);
  ctx.closePath();
  const g1 = ctx.createLinearGradient(0, crestY, 0, ch);
  g1.addColorStop(0, '#d87d4a');
  g1.addColorStop(0.55, '#b65b33');
  g1.addColorStop(1, '#7c391f');
  ctx.fillStyle = g1;
  ctx.fill();

  // Mid rust roasted-bean hill
  ctx.beginPath();
  ctx.moveTo(0, ch);
  ctx.lineTo(0, crestY + ch * 0.22);
  ctx.bezierCurveTo(cw * 0.18, crestY + ch * 0.08, cw * 0.38, crestY + ch * 0.28, cw * 0.58, crestY + ch * 0.18);
  ctx.bezierCurveTo(cw * 0.78, crestY + ch * 0.08, cw * 0.9, crestY + ch * 0.22, cw, crestY + ch * 0.16);
  ctx.lineTo(cw, ch);
  ctx.closePath();
  const g2 = ctx.createLinearGradient(0, crestY + ch * 0.1, 0, ch);
  g2.addColorStop(0, '#9d4a2b');
  g2.addColorStop(1, '#582716');
  ctx.fillStyle = g2;
  ctx.fill();

  // Foreground olive-espresso ridge
  ctx.beginPath();
  ctx.moveTo(0, ch);
  ctx.lineTo(0, crestY + ch * 0.36);
  ctx.bezierCurveTo(cw * 0.28, crestY + ch * 0.24, cw * 0.52, crestY + ch * 0.44, cw * 0.76, crestY + ch * 0.32);
  ctx.bezierCurveTo(cw * 0.88, crestY + ch * 0.26, cw * 0.95, crestY + ch * 0.34, cw, crestY + ch * 0.31);
  ctx.lineTo(cw, ch);
  ctx.closePath();
  const g3 = ctx.createLinearGradient(0, crestY + ch * 0.28, 0, ch);
  g3.addColorStop(0, '#6a462b');
  g3.addColorStop(1, '#3b2114');
  ctx.fillStyle = g3;
  ctx.fill();
}

function paintMarigoldCanvas(canvas, w, h, flip) {
  canvas.width = Math.max(2, Math.round(w));
  canvas.height = Math.max(2, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.clearRect(0, 0, cw, ch);
  if (flip) {
    ctx.translate(cw, 0);
    ctx.scale(-1, 1);
  }

  // Leaves
  const leaves = [
    [cw * 0.25, ch * 0.72, -0.5, cw * 0.28, ch * 0.09],
    [cw * 0.56, ch * 0.58, 0.35, cw * 0.26, ch * 0.08],
    [cw * 0.42, ch * 0.38, -0.8, cw * 0.22, ch * 0.07],
  ];
  leaves.forEach(([lx, ly, rot, rx, ry]) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#536232';
    ctx.fill();
    ctx.restore();
  });

  // Marigold blooms
  const blooms = [
    [cw * 0.34, ch * 0.46, cw * 0.24, '#e3772e'],
    [cw * 0.62, ch * 0.68, cw * 0.27, '#ed933a'],
    [cw * 0.28, ch * 0.78, cw * 0.22, '#cf5d25'],
  ];
  blooms.forEach(([bx, by, r, col]) => {
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      ctx.save();
      ctx.translate(bx + Math.cos(ang) * r * 0.48, by + Math.sin(ang) * r * 0.48);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.45, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(bx, by, r * 0.36, 0, Math.PI * 2);
    ctx.fillStyle = '#8b3714';
    ctx.fill();
  });
}

function paintFunnelCanvas(canvas, w, h) {
  canvas.width = Math.max(2, Math.round(w));
  canvas.height = Math.max(2, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const cw = canvas.width;
  const ch = canvas.height;
  ctx.clearRect(0, 0, cw, ch);

  const rimY = ch * 0.04;
  const waistY = ch * 0.56;
  const spoutBot = ch * 0.97;
  const halfRim = cw * 0.46;
  const halfNeck = cw * 0.055;
  const cx = cw * 0.5;

  // Translucent glass body
  ctx.beginPath();
  ctx.moveTo(cx - halfRim, rimY);
  ctx.lineTo(cx + halfRim, rimY);
  ctx.bezierCurveTo(cx + halfRim * 0.86, waistY * 0.58, cx + halfNeck * 1.4, waistY * 0.9, cx + halfNeck, waistY);
  ctx.lineTo(cx + halfNeck * 0.78, spoutBot);
  ctx.lineTo(cx - halfNeck * 0.78, spoutBot - ch * 0.025);
  ctx.lineTo(cx - halfNeck, waistY);
  ctx.bezierCurveTo(cx - halfNeck * 1.4, waistY * 0.9, cx - halfRim * 0.86, waistY * 0.58, cx - halfRim, rimY);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, rimY, cw, rimY);
  bodyGrad.addColorStop(0, 'rgba(255, 248, 240, 0.42)');
  bodyGrad.addColorStop(0.28, 'rgba(255, 248, 240, 0.14)');
  bodyGrad.addColorStop(0.75, 'rgba(255, 248, 240, 0.10)');
  bodyGrad.addColorStop(1, 'rgba(255, 248, 240, 0.36)');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.lineWidth = Math.max(2, cw * 0.008);
  ctx.strokeStyle = 'rgba(255, 250, 245, 0.78)';
  ctx.stroke();

  // Glass rim ellipse highlight
  ctx.beginPath();
  ctx.ellipse(cx, rimY, halfRim, ch * 0.025, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 250, 245, 0.24)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.lineWidth = Math.max(2, cw * 0.01);
  ctx.stroke();

  // Left specular glass reflection ribbon
  ctx.beginPath();
  ctx.moveTo(cx - halfRim * 0.78, rimY + ch * 0.04);
  ctx.quadraticCurveTo(cx - halfRim * 0.48, waistY * 0.55, cx - halfNeck * 0.52, waistY * 0.96);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = Math.max(2, cw * 0.015);
  ctx.lineCap = 'round';
  ctx.stroke();
}

function buildStates(W, H, u, ox, oy, navBottomPx) {
  const isPort = W < 600;
  const spread = isPort ? clamp((window.innerWidth / u) / 390 * 0.92, 1, 1.55) : 1;
  const sx = (x) => W / 2 + (x - W / 2) * spread;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const BELOW = (vh - oy) / u;
  const ABOVE = -oy / u;

  // Dunes geometry
  const hill = isPort ? 338 : 380;
  const hillPx = oy + hill * u;
  let dunesH = Math.max(vw * 0.5625, W * u * 0.5625, (vh - hillPx) / (1 - 0.3585) + 2);
  if (isPort) dunesH = Math.max(dunesH, ((vh - hillPx) / (1 - 0.3585)) * 1.04);
  const dunesW = dunesH / 0.5625;
  const dunesTopPx = hillPx - 0.3585 * dunesH;
  const dunesTopFrame = (dunesTopPx - oy) / u;
  const downShift = BELOW - dunesTopFrame + 40;

  // Marigolds
  const flW = isPort ? 130 : 300;
  const flAspect = 838 / 579;
  const flPxW = flW * u;
  const flPxH = flPxW * flAspect;

  // Funnel
  const funW = isPort ? 330 : 483;
  const funAspect = 2578 / 1636;
  const funH = funW * funAspect;
  const funTop3 = isPort ? 150 : 89;

  // Drop
  const dropW = isPort ? 22 : 34;
  const dropAspect = 355 / 219;
  const dropH = dropW * dropAspect;

  // Typography
  const headFs = isPort ? 72 : 148;
  const blendsFs = isPort ? 84 : 252;
  const markFs = isPort ? 54 : 80;
  const labelFs = Math.max(11 / u, isPort ? 14 : 22);

  // Grid positions
  const gridDesk = {
    rose: [292, 355, 230, 188],
    tea: [720, 355, 240, 188],
    peel: [1150, 355, 228, 188],
    cassia: [292, 712, 240, 548],
    amber: [720, 712, 180, 548],
    card: [1150, 712, 236, 548],
  };
  const gridPort = {
    rose: [sx(105), 232, 138, 140],
    tea: [sx(285), 232, 146, 140],
    peel: [sx(105), 440, 136, 348],
    cassia: [sx(285), 440, 146, 348],
    amber: [sx(105), 648, 110, 556],
    card: [sx(285), 648, 142, 556],
  };
  const grid = isPort ? gridPort : gridDesk;

  const heroItems = isPort
    ? {
        tea: [sx(70), 450, 62, -8],
        card: [sx(300), 430, 58, 6],
        rose: [sx(180), 520, 62, -4],
        peel: [sx(330), 560, 64, 10],
        cassia: [sx(120), 610, 66, -6],
        amber: [sx(250), 640, 50, 0],
      }
    : {
        tea: [300, 560, 100, -8],
        card: [1035, 520, 92, 6],
        rose: [585, 628, 96, -4],
        peel: [1215, 612, 104, 10],
        cassia: [860, 575, 104, -6],
        amber: [430, 720, 78, 0],
      };

  const gatherCenter = isPort ? [195, 190] : [720, 175];
  const gatherOffsets = isPort
    ? {
        rose: [-70, -12, 92, -10],
        tea: [6, -34, 100, 0],
        peel: [74, -3, 86, 12],
        cassia: [-34, 34, 92, -14],
        amber: [46, 36, 66, 8],
        card: [0, 15, 86, 4],
      }
    : {
        rose: [-120, -20, 150, -10],
        tea: [10, -55, 165, 0],
        peel: [125, -5, 140, 12],
        cassia: [-55, 55, 150, -14],
        amber: [75, 58, 108, 8],
        card: [0, 25, 140, 4],
      };

  const funnelItems = isPort
    ? {
        rose: [150, 200, 88, -8],
        tea: [240, 196, 94, 4],
        cassia: [160, 258, 84, -16],
        card: [232, 262, 80, 10],
        peel: [185, 316, 74, 6],
        amber: [204, 368, 56, 0],
      }
    : {
        rose: [636, 178, 160, -8],
        tea: [806, 170, 168, 4],
        cassia: [660, 262, 152, -16],
        card: [790, 270, 148, 10],
        peel: [716, 350, 132, 6],
        amber: [724, 424, 96, 0],
      };

  const shift4 = isPort ? -330 : -560;
  const shift5 = isPort ? -610 : -810;

  // Tins & Plinths geometry
  const tinAspect = 463 / 582;
  const lidAspect = 328 / 333;
  const tallPlinthAspect = 480 / 502;
  const shortPlinthAspect = 280 / 537;

  const bigTinW = isPort ? 330 : 600;
  const bigTinTop = isPort ? 470 : 480;
  const bigTinH = bigTinW * tinAspect;
  const bigLidW = bigTinW * 0.45;
  const bigLidH = bigLidW * lidAspect;

  const rowX = isPort ? [sx(76), sx(195), sx(314)] : [375, 720, 1065];
  const plinthTop = isPort ? [620, 712, 620] : [600, 765, 600];
  const plinthW = isPort ? [148, 184, 148] : [340, 420, 340];
  const tinW = isPort ? [120, 140, 120] : [290, 320, 290];
  const lowRise = (isPort ? 300 : 420) + Math.max(0, BELOW - H);
  const goneRise = BELOW - Math.min(...plinthTop) + Math.max(...tinW) * (tinAspect + 0.45 * lidAspect) + 60;

  const wordmarkY = Math.max(isPort ? 215 : 166, (navBottomPx + 14 - oy) / u + markFs * 0.62);
  const blendsWaitY = Math.max(isPort ? 960 : 1080, BELOW + blendsFs * 0.7);
  const blendsY3 = isPort ? 548 : 600;
  const headX = isPort ? 22 : 92;
  const headY = isPort ? 272 : 224;

  const keys = ['rose', 'tea', 'peel', 'cassia', 'amber', 'card'];
  const states = [];

  for (let s = 0; s < 8; s++) {
    const st = {
      bgField: s >= 2 && s <= 4 ? 1 : 0,
      bgProd: s >= 5 ? 1 : 0,
      dunesDy: s >= 1 ? downShift : 0,
      flowersDy: s >= 1 ? BELOW + 40 : 0,
      headline: {
        x: headX,
        y: headY + (s >= 1 ? downShift : 0),
        o: s === 0 ? 0.92 : 0,
      },
      items: {},
      labels: {},
      funnel: {
        x: W / 2,
        top:
          s <= 1
            ? BELOW + 60
            : s === 2
            ? isPort
              ? 640
              : 660
            : s === 3
            ? funTop3
            : s === 4
            ? funTop3 + shift4
            : funTop3 + shift5 - 0.4 * funH,
        w: funW,
        o: s >= 2 && s <= 4 ? 1 : 0,
      },
      blends: {
        x: W / 2,
        y:
          s <= 2
            ? blendsWaitY
            : s === 3
            ? blendsY3
            : s === 4
            ? blendsY3 + shift4
            : blendsY3 + shift5 - 300,
        o: s >= 3 && s <= 4 ? 1 : 0,
      },
      drop: {
        x: W / 2,
        y:
          s <= 3
            ? funTop3 + funH - 0.2 * dropH
            : s === 4
            ? funTop3 + funH + shift4 + dropH * 0.5
            : bigTinTop + 0.2 * dropH,
        w: s <= 3 ? dropW * 0.35 : s === 4 ? dropW : dropW * 0.8,
        o: s === 4 ? 1 : 0,
      },
      mark: {
        x: W / 2,
        y: s === 7 ? wordmarkY : wordmarkY - 18,
        o: s === 7 ? 1 : 0,
      },
      cta: {
        o: s === 7 ? 1 : 0,
        dy: s === 7 ? 0 : 18,
      },
      products: {},
    };

    // Ingredients & Labels
    keys.forEach((k) => {
      const g = grid[k];
      if (s === 0) {
        const h = heroItems[k];
        st.items[k] = { x: h[0], y: h[1], w: h[2], r: h[3], o: 1 };
        st.labels[k] = { x: g[0], y: g[3] + 24, o: 0 };
      } else if (s === 1) {
        st.items[k] = { x: g[0], y: g[1], w: g[2], r: 0, o: 1 };
        st.labels[k] = { x: g[0], y: g[3], o: 1 };
      } else if (s === 2) {
        const off = gatherOffsets[k];
        st.items[k] = { x: gatherCenter[0] + off[0], y: gatherCenter[1] + off[1], w: off[2], r: off[3], o: 1 };
        st.labels[k] = { x: g[0], y: g[3] - 14, o: 0 };
      } else if (s === 3) {
        const f = funnelItems[k];
        st.items[k] = { x: f[0], y: f[1], w: f[2], r: f[3], o: 1 };
        st.labels[k] = { x: g[0], y: g[3] - 14, o: 0 };
      } else if (s === 4) {
        const f = funnelItems[k];
        st.items[k] = { x: f[0], y: f[1] + shift4, w: f[2], r: f[3], o: 1 };
        st.labels[k] = { x: g[0], y: g[3] - 14, o: 0 };
      } else {
        const f = funnelItems[k];
        st.items[k] = { x: f[0], y: f[1] + shift5 - 200, w: f[2], r: f[3], o: 0 };
        st.labels[k] = { x: g[0], y: g[3] - 14, o: 0 };
      }
    });

    // Side & Middle Tins, Lids, Plinths
    const midTinTopFinal = plinthTop[1] + 6 - tinW[1] * tinAspect;
    const midLidBottomFinal = midTinTopFinal + tinW[1] * tinAspect * 0.05;
    const midLidWFinal = tinW[1] * 0.45;
    const midLidHFinal = midLidWFinal * lidAspect;

    const sideRise = s < 6 ? goneRise : s === 6 ? lowRise : 0;
    const midPlinthRise = s < 6 ? goneRise : s === 6 ? lowRise : 0;

    [0, 2].forEach((idx, i) => {
      const sideKey = i === 0 ? 'l' : 'r';
      const pTop = plinthTop[idx] + sideRise;
      const pH = plinthW[idx] * tallPlinthAspect;
      const tW = tinW[idx];
      const tH = tW * tinAspect;
      const tTop = pTop + 6 - tH;
      const lW = tW * 0.45;
      const lH = lW * lidAspect;
      const lTop = tTop + tH * 0.05 - lH;

      st.products[`p_${sideKey}`] = { x: rowX[idx], y: pTop + pH / 2, w: plinthW[idx], o: s >= 6 ? 1 : 0 };
      st.products[`tin_${sideKey}`] = { x: rowX[idx], y: tTop + tH / 2, w: tW, o: s >= 6 ? 1 : 0 };
      st.products[`lid_${sideKey}`] = { x: rowX[idx], y: lTop + lH / 2, w: lW, o: s >= 6 ? 1 : 0 };
    });

    // Middle Plinth
    const mpH = plinthW[1] * shortPlinthAspect;
    st.products.p_m = {
      x: rowX[1],
      y: plinthTop[1] + midPlinthRise + mpH / 2,
      w: plinthW[1],
      o: s >= 6 ? 1 : 0,
    };

    // Middle Tin & Lid
    if (s <= 4) {
      st.products.tin_m = { x: W / 2, y: BELOW + 40 + bigTinH / 2, w: bigTinW, o: 0 };
      st.products.lid_m = { x: W / 2, y: ABOVE - bigLidH * 0.9, w: bigLidW, o: 0 };
    } else if (s === 5) {
      st.products.tin_m = { x: W / 2, y: bigTinTop + bigTinH / 2, w: bigTinW, o: 1 };
      st.products.lid_m = { x: W / 2, y: ABOVE - bigLidH * 0.9, w: bigLidW, o: 1 };
    } else if (s === 6) {
      st.products.tin_m = { x: W / 2, y: bigTinTop + bigTinH / 2, w: bigTinW, o: 1 };
      st.products.lid_m = { x: W / 2, y: bigTinTop + bigTinH * 0.05 - bigLidH / 2, w: bigLidW, o: 1 };
    } else {
      const mH = tinW[1] * tinAspect;
      st.products.tin_m = { x: rowX[1], y: midTinTopFinal + mH / 2, w: tinW[1], o: 1 };
      st.products.lid_m = { x: rowX[1], y: midLidBottomFinal - midLidHFinal / 2, w: midLidWFinal, o: 1 };
    }

    states.push(st);
  }

  return {
    W,
    H,
    u,
    ox,
    oy,
    dunesW,
    dunesH,
    dunesTopPx,
    flPxW,
    flPxH,
    funW,
    funH,
    dropW,
    dropH,
    headFs,
    blendsFs,
    markFs,
    labelFs,
    tallPlinthAspect,
    shortPlinthAspect,
    tinAspect,
    lidAspect,
    states,
  };
}

function loadLenis() {
  if (window.Lenis) return Promise.resolve(window.Lenis);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[data-lenis-cdn]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Lenis || null));
      existing.addEventListener('error', () => resolve(null));
      return;
    }
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js';
    sc.async = true;
    sc.dataset.lenisCdn = '1';
    sc.onload = () => resolve(window.Lenis || null);
    sc.onerror = () => resolve(null);
    document.head.appendChild(sc);
  });
}

export function renderStoryPage(root) {
  document.body.classList.add('story-mode');
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  root.innerHTML = `
    <div id="qb-story-track" class="qb-story-track" aria-hidden="true"></div>
    <div id="qb-story-stage" class="qb-story-stage">
      <div id="qb-bgSky" class="qb-layer qb-bg-sky"></div>
      <div id="qb-bgField" class="qb-layer qb-bg-field"></div>
      <div id="qb-bgProd" class="qb-layer qb-bg-prod"></div>

      <h1 id="qb-headline" class="qb-layer qb-headline"><span class="qb-headline-inner"><span>TASTE</span><span>AUTUMN</span></span></h1>
      <div id="qb-blends" class="qb-layer qb-blends">BLENDS</div>
      <div id="qb-mark" class="qb-layer qb-mark">Qunooz-Brews</div>

      <canvas id="qb-dunes" class="qb-layer qb-dunes"></canvas>

      <div id="qb-i_rose" class="qb-layer qb-sprite"></div>
      <div id="qb-i_tea" class="qb-layer qb-sprite"></div>
      <div id="qb-i_peel" class="qb-layer qb-sprite"></div>
      <div id="qb-i_cassia" class="qb-layer qb-sprite"></div>
      <div id="qb-i_amber" class="qb-layer qb-sprite"></div>
      <div id="qb-i_card" class="qb-layer qb-sprite"></div>

      <div id="qb-t_rose" class="qb-layer qb-ing-label">ROSE PETALS</div>
      <div id="qb-t_tea" class="qb-layer qb-ing-label">ROASTED BEANS</div>
      <div id="qb-t_peel" class="qb-layer qb-ing-label">CARAMEL PEEL</div>
      <div id="qb-t_cassia" class="qb-layer qb-ing-label">CINNAMON</div>
      <div id="qb-t_amber" class="qb-layer qb-ing-label">BELGIAN COCOA</div>
      <div id="qb-t_card" class="qb-layer qb-ing-label">CARDAMOM</div>

      <div id="qb-drop" class="qb-layer qb-sprite"></div>
      <canvas id="qb-funnel" class="qb-layer qb-funnel"></canvas>

      <div id="qb-p_l" class="qb-layer qb-sprite qb-z8"></div>
      <div id="qb-p_r" class="qb-layer qb-sprite qb-z8"></div>
      <div id="qb-tin_l" class="qb-layer qb-sprite qb-z9"></div>
      <div id="qb-tin_r" class="qb-layer qb-sprite qb-z9"></div>
      <div id="qb-lid_l" class="qb-layer qb-sprite qb-z9"></div>
      <div id="qb-lid_r" class="qb-layer qb-sprite qb-z9"></div>

      <div id="qb-p_m" class="qb-layer qb-sprite qb-z10"></div>
      <div id="qb-tin_m" class="qb-layer qb-sprite qb-z11"></div>
      <div id="qb-lid_m" class="qb-layer qb-sprite qb-z11"></div>

      <canvas id="qb-fl_l" class="qb-layer qb-z12"></canvas>
      <canvas id="qb-fl_r" class="qb-layer qb-z12"></canvas>

      <div id="qb-story-cta" class="qb-story-cta">
        <a href="#/signature-cup" class="btn-primary btn-sm">Customize 2-in-1 Cup</a>
        <a href="#/menu" class="btn-outline-dark btn-sm">Explore Full Menu</a>
      </div>

      <aside class="qb-story-hud" aria-label="Story Chapters">
        <div class="qb-story-dots" id="qb-story-dots">
          ${STATE_NAMES.map(
            (name, idx) => `
            <button type="button" class="qb-story-dot ${idx === 0 ? 'active' : ''}" data-step="${idx}" title="${name}">
              <span></span>
            </button>`
          ).join('')}
        </div>
        <div class="qb-story-hint" id="qb-story-hint">Scroll or press ↓</div>
      </aside>
    </div>
  `;

  // Apply SVG artwork to sprite elements
  const spriteMap = {
    'qb-i_rose': [ART.i_rose, 210 / 240],
    'qb-i_tea': [ART.i_tea, 200 / 250],
    'qb-i_peel': [ART.i_peel, 190 / 240],
    'qb-i_cassia': [ART.i_cassia, 180 / 250],
    'qb-i_amber': [ART.i_amber, 200 / 220],
    'qb-i_card': [ART.i_card, 190 / 240],
    'qb-drop': [ART.drop, 175 / 110],
    'qb-tin_l': [ART.tin_l, 463 / 582],
    'qb-tin_m': [ART.tin_m, 463 / 582],
    'qb-tin_r': [ART.tin_r, 463 / 582],
    'qb-lid_l': [ART.lid_l, 328 / 333],
    'qb-lid_m': [ART.lid_m, 328 / 333],
    'qb-lid_r': [ART.lid_r, 328 / 333],
    'qb-p_m': [ART.p_m, 280 / 537],
    'qb-p_l': [ART.p_l, 480 / 502],
    'qb-p_r': [ART.p_r, 480 / 502],
  };

  Object.entries(spriteMap).forEach(([id, [bg]]) => {
    const el = document.getElementById(id);
    if (el) el.style.backgroundImage = bg;
  });

  const track = document.getElementById('qb-story-track');
  const stage = document.getElementById('qb-story-stage');
  const bgField = document.getElementById('qb-bgField');
  const bgProd = document.getElementById('qb-bgProd');
  const headline = document.getElementById('qb-headline');
  const blends = document.getElementById('qb-blends');
  const mark = document.getElementById('qb-mark');
  const dunes = document.getElementById('qb-dunes');
  const funnel = document.getElementById('qb-funnel');
  const dropEl = document.getElementById('qb-drop');
  const flL = document.getElementById('qb-fl_l');
  const flR = document.getElementById('qb-fl_r');
  const ctaEl = document.getElementById('qb-story-cta');
  const hintEl = document.getElementById('qb-story-hint');
  const dotBtns = Array.from(document.querySelectorAll('.qb-story-dot'));

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastWidth = 0;
  let stepPx = Math.max(320, window.innerHeight);
  let geom = null;
  let lenis = null;
  let rafId = 0;
  let settleTimer = 0;
  let lastScrollY = 0;
  let lastDir = 1;
  let settling = false;
  let destroyed = false;

  function computeLayout(forceStepUpdate = false) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (forceStepUpdate || Math.abs(vw - lastWidth) > 2) {
      lastWidth = vw;
      stepPx = Math.max(320, vh);
      track.style.height = `${7 * stepPx + vh}px`;
    }

    const isPort = vw / Math.max(1, vh) < 0.9;
    const W = isPort ? 390 : 1440;
    const H = isPort ? 844 : 900;
    const u = Math.min(vw / W, vh / H);
    const ox = (vw - W * u) / 2;
    const oy = (vh - H * u) / 2;
    const headerEl = document.querySelector('.site-header');
    const navBottomPx = headerEl ? headerEl.getBoundingClientRect().bottom : 64;

    geom = buildStates(W, H, u, ox, oy, navBottomPx);

    // Base sprite dimensions (400-frame-unit base box)
    Object.entries(spriteMap).forEach(([id, [, aspect]]) => {
      const el = document.getElementById(id);
      if (!el) return;
      const bw = 400 * u;
      const bh = bw * aspect;
      el.style.width = `${bw}px`;
      el.style.height = `${bh}px`;
      el.dataset.bw = String(bw);
      el.dataset.bh = String(bh);
    });

    // Type sizes
    headline.style.fontSize = `${geom.headFs * u}px`;
    blends.style.fontSize = `${geom.blendsFs * u}px`;
    mark.style.fontSize = `${geom.markFs * u}px`;
    ['rose', 'tea', 'peel', 'cassia', 'amber', 'card'].forEach((k) => {
      const lbl = document.getElementById(`qb-t_${k}`);
      if (lbl) lbl.style.fontSize = `${geom.labelFs * u}px`;
    });

    // Paint dunes, marigolds, funnel canvases at exact display pixels
    dunes.style.width = `${geom.dunesW}px`;
    dunes.style.height = `${geom.dunesH}px`;
    dunes.style.marginLeft = `${-geom.dunesW / 2}px`;
    paintDunesCanvas(dunes, Math.min(1800, geom.dunesW), Math.min(1012, geom.dunesH));

    flL.style.width = `${geom.flPxW}px`;
    flL.style.height = `${geom.flPxH}px`;
    paintMarigoldCanvas(flL, geom.flPxW, geom.flPxH, false);

    flR.style.width = `${geom.flPxW}px`;
    flR.style.height = `${geom.flPxH}px`;
    paintMarigoldCanvas(flR, geom.flPxW, geom.flPxH, true);

    funnel.style.width = `${geom.funW * u}px`;
    funnel.style.height = `${geom.funH * u}px`;
    paintFunnelCanvas(funnel, geom.funW * u, geom.funH * u);
  }

  function placeSprite(el, cx, cy, w, rot, o, mirrorX = false) {
    if (!el || !geom) return;
    const { ox, oy, u } = geom;
    const bw = Number(el.dataset.bw || 400 * u);
    const bh = Number(el.dataset.bh || 400 * u);
    const px = ox + cx * u - bw / 2;
    const py = oy + cy * u - bh / 2;
    const sc = w / 400;
    const sx = mirrorX ? -sc : sc;
    el.style.transform = `translate3d(${px}px, ${py}px, 0) rotate(${rot}deg) scale(${sx}, ${sc})`;
    el.style.opacity = String(o);
  }

  function placeCenteredText(el, cx, cy, o) {
    if (!el || !geom) return;
    const { ox, oy, u } = geom;
    el.style.transform = `translate3d(${ox + cx * u}px, ${oy + cy * u}px, 0) translate(-50%, -50%)`;
    el.style.opacity = String(o);
  }

  function renderFrame() {
    if (!geom) return;
    const { ox, oy, u, dunesTopPx, flPxW, flPxH, funW, states } = geom;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const P = clamp(window.scrollY / stepPx, 0, 7);
    const i0 = Math.min(6, Math.floor(P));
    const i1 = Math.min(7, i0 + 1);
    const t = P - i0;
    const A = states[i0];
    const B = states[i1];

    // Active dot HUD
    const nearestIdx = Math.round(P);
    dotBtns.forEach((b, idx) => b.classList.toggle('active', idx === nearestIdx));
    if (hintEl) hintEl.textContent = `${String(nearestIdx + 1).padStart(2, '0')} / 08 · ${STATE_NAMES[nearestIdx]}`;

    bgField.style.opacity = String(lerp(A.bgField, B.bgField, t));
    bgProd.style.opacity = String(lerp(A.bgProd, B.bgProd, t));

    const dDy = lerp(A.dunesDy, B.dunesDy, t) * u;
    dunes.style.transform = `translate3d(0, ${dunesTopPx + dDy}px, 0)`;

    const fDy = lerp(A.flowersDy, B.flowersDy, t) * u;
    flL.style.transform = `translate3d(${-0.06 * flPxW}px, ${vh - 0.86 * flPxH + fDy}px, 0)`;
    flR.style.transform = `translate3d(${vw - 0.94 * flPxW}px, ${vh - 0.86 * flPxH + fDy}px, 0)`;

    headline.style.transform = `translate3d(${ox + lerp(A.headline.x, B.headline.x, t) * u}px, ${
      oy + lerp(A.headline.y, B.headline.y, t) * u
    }px, 0)`;
    headline.style.opacity = String(lerp(A.headline.o, B.headline.o, t));

    placeCenteredText(blends, lerp(A.blends.x, B.blends.x, t), lerp(A.blends.y, B.blends.y, t), lerp(A.blends.o, B.blends.o, t));
    placeCenteredText(mark, lerp(A.mark.x, B.mark.x, t), lerp(A.mark.y, B.mark.y, t), lerp(A.mark.o, B.mark.o, t));

    // Funnel (positioned by top-center)
    const fTop = lerp(A.funnel.top, B.funnel.top, t);
    const fLeft = ox + lerp(A.funnel.x, B.funnel.x, t) * u - (funW * u) / 2;
    funnel.style.transform = `translate3d(${fLeft}px, ${oy + fTop * u}px, 0)`;
    funnel.style.opacity = String(lerp(A.funnel.o, B.funnel.o, t));

    // Drop
    placeSprite(
      dropEl,
      lerp(A.drop.x, B.drop.x, t),
      lerp(A.drop.y, B.drop.y, t),
      lerp(A.drop.w, B.drop.w, t),
      0,
      lerp(A.drop.o, B.drop.o, t)
    );

    // 6 Ingredients & Labels
    ['rose', 'tea', 'peel', 'cassia', 'amber', 'card'].forEach((k) => {
      const ia = A.items[k];
      const ib = B.items[k];
      placeSprite(
        document.getElementById(`qb-i_${k}`),
        lerp(ia.x, ib.x, t),
        lerp(ia.y, ib.y, t),
        lerp(ia.w, ib.w, t),
        lerp(ia.r, ib.r, t),
        lerp(ia.o, ib.o, t)
      );
      const la = A.labels[k];
      const lb = B.labels[k];
      placeCenteredText(document.getElementById(`qb-t_${k}`), lerp(la.x, lb.x, t), lerp(la.y, lb.y, t), lerp(la.o, lb.o, t));
    });

    // Tins, Lids, Plinths
    ['p_l', 'p_r', 'p_m', 'tin_l', 'tin_r', 'tin_m', 'lid_l', 'lid_r', 'lid_m'].forEach((pk) => {
      const pa = A.products[pk];
      const pb = B.products[pk];
      placeSprite(
        document.getElementById(`qb-${pk}`),
        lerp(pa.x, pb.x, t),
        lerp(pa.y, pb.y, t),
        lerp(pa.w, pb.w, t),
        0,
        lerp(pa.o, pb.o, t),
        pk === 'p_r'
      );
    });

    if (ctaEl) {
      const ctaO = lerp(A.cta.o, B.cta.o, t);
      const ctaDy = lerp(A.cta.dy, B.cta.dy, t);
      ctaEl.style.opacity = String(ctaO);
      ctaEl.style.transform = `translate3d(-50%, ${ctaDy}px, 0)`;
      ctaEl.style.pointerEvents = ctaO > 0.65 ? 'auto' : 'none';
    }
  }

  function jumpToStep(targetStep) {
    const clampedStep = clamp(Math.round(targetStep), 0, 7);
    const targetY = clampedStep * stepPx;
    if (reducedMotion || !lenis) {
      window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
      return;
    }
    const curP = clamp(window.scrollY / stepPx, 0, 7);
    const dist = Math.abs(clampedStep - curP);
    const duration = clamp(dist * 1.0, 0.35, 1.6);
    settling = true;
    lenis.scrollTo(targetY, {
      duration,
      easing: easeOutCubicBezier,
      onComplete: () => {
        settling = false;
      },
    });
  }

  function scheduleSettle() {
    if (reducedMotion) return;
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (destroyed || settling) return;
      const P = clamp(window.scrollY / stepPx, 0, 7);
      const base = Math.floor(P);
      const frac = P - base;
      if (frac < 0.005 || frac > 0.995) return;
      let target = lastDir >= 0 ? (frac > 0.12 ? base + 1 : base) : frac < 0.88 ? base : base + 1;
      target = clamp(target, 0, 7);
      const rem = Math.abs(target - P);
      const targetY = target * stepPx;
      if (lenis) {
        settling = true;
        lenis.scrollTo(targetY, {
          duration: Math.max(0.25, rem * 1.0),
          easing: easeOutCubicBezier,
          onComplete: () => {
            settling = false;
          },
        });
      } else {
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      }
    }, 140);
  }

  function onWheel(e) {
    if (Math.abs(e.deltaY) > 0) lastDir = e.deltaY > 0 ? 1 : -1;
    if (settling && lenis) {
      settling = false;
      lenis.stop();
      lenis.start();
    }
    scheduleSettle();
  }

  function onTouchStart() {
    settling = false;
    clearTimeout(settleTimer);
  }

  function onScroll() {
    const sy = window.scrollY;
    if (Math.abs(sy - lastScrollY) > 1) {
      lastDir = sy > lastScrollY ? 1 : -1;
      lastScrollY = sy;
    }
    scheduleSettle();
  }

  function onKeyDown(e) {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    const cur = Math.round(clamp(window.scrollY / stepPx, 0, 7));
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
      e.preventDefault();
      jumpToStep(cur + 1);
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
      e.preventDefault();
      jumpToStep(cur - 1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jumpToStep(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      jumpToStep(7);
    }
  }

  function onResize() {
    const prevP = clamp(window.scrollY / stepPx, 0, 7);
    computeLayout(false);
    window.scrollTo(0, prevP * stepPx);
    renderFrame();
  }

  computeLayout(true);
  renderFrame();

  // Entrance fade
  requestAnimationFrame(() => stage.classList.add('is-ready'));

  if (!reducedMotion) {
    loadLenis().then((LenisCtor) => {
      if (destroyed || !LenisCtor) return;
      lenis = new LenisCtor({ lerp: 0.1, smoothWheel: true, syncTouch: false });
    });
  }

  function tick(now) {
    if (destroyed) return;
    if (lenis) lenis.raf(now);
    renderFrame();
    rafId = requestAnimationFrame(tick);
  }
  rafId = requestAnimationFrame(tick);

  dotBtns.forEach((btn) =>
    btn.addEventListener('click', () => jumpToStep(Number(btn.dataset.step)))
  );
  window.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('touchstart', onTouchStart, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);

  return function cleanupStory() {
    destroyed = true;
    cancelAnimationFrame(rafId);
    clearTimeout(settleTimer);
    if (lenis) lenis.destroy();
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);
    document.body.classList.remove('story-mode');
  };
}
