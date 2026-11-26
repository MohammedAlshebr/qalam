/* Qalam — artwork for the templates: original illustrations drawn as SVG in code (no photos), so they are small, sharp at
 * any size and free to use. Each function takes the size in CSS px (and options) and returns an SVG document whose
 * pixel size is twice that (a Word file gets them as PNG pictures of that size). Random details come from a seeded
 * generator, so a template looks the same every time. */
namespace App {
  type Rnd = () => number;
  function rng(seed: number): Rnd {
    let a = seed >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const f = (n: number) => Math.round(n * 10) / 10;
  let gid = 0;
  /** Gradient stops: [[offset 0–1, colour, opacity?], …] */
  type Stops = (string | number)[][];
  const stops = (s: Stops) => s.map(([o, c, op]) => `<stop offset="${o}" stop-color="${c}"${op != null ? ` stop-opacity="${op}"` : ''}/>`).join('');
  function lin(defs: string[], s: Stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1): string {
    const id = 'g' + ++gid;
    defs.push(`<linearGradient id="${id}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`);
    return `url(#${id})`;
  }
  function rad(defs: string[], s: Stops, cx = 0.5, cy = 0.5, r = 0.5): string {
    const id = 'g' + ++gid;
    defs.push(`<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`);
    return `url(#${id})`;
  }
  function blur(defs: string[], sd: number): string {
    const id = 'f' + ++gid;
    defs.push(`<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${sd}"/></filter>`);
    return `url(#${id})`;
  }
  function svg(w: number, h: number, defs: string[], body: string, scale?: number): string {
    if (scale == null) scale = w * h > 300000 ? 1.25 : 2; // a page-sized picture needs fewer pixels (and keeps Word files small)
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w * scale)}" height="${Math.round(h * scale)}" viewBox="0 0 ${f(w)} ${f(h)}" preserveAspectRatio="xMidYMid slice"><defs>${defs.join('')}</defs>${body}</svg>`;
  }
  const rect = (x, y, w, h, fill, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}"${extra}/>`;
  const circ = (x, y, r, fill, extra = '') => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"${extra}/>`;
  const ell = (x, y, rx, ry, fill, extra = '') => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}"${extra}/>`;
  const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`;
  const poly = (pts: number[][], fill, extra = '') => `<polygon points="${pts.map((p) => f(p[0]) + ',' + f(p[1])).join(' ')}" fill="${fill}"${extra}/>`;
  /** A smooth closed band through points along the top, closed at the bottom of the picture. */
  function ridge(pts: number[][], h: number): string {
    let d = `M${f(pts[0][0])} ${f(h)}L${f(pts[0][0])} ${f(pts[0][1])}`;
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      d += `Q${f(x0 + (x1 - x0) / 2)} ${f(y0)} ${f(x0 + (x1 - x0) / 2)} ${f((y0 + y1) / 2)}T${f(x1)} ${f(y1)}`;
    }
    return d + `L${f(pts[pts.length - 1][0])} ${f(h)}Z`;
  }
  /** Jagged mountain ridge from x 0 to w around height y. */
  function peaks(r: Rnd, w: number, h: number, y: number, amp: number, n: number): string {
    let d = `M0 ${f(h)}L0 ${f(y + (r() - 0.5) * amp)}`;
    for (let i = 1; i <= n; i++) d += `L${f((i / n) * w)} ${f(y + (i % 2 ? -1 : 0.4) * amp * (0.4 + r() * 0.8))}`;
    return d + `L${f(w)} ${f(h)}Z`;
  }
  function stars(r: Rnd, w: number, h: number, n: number, maxY = 1): string {
    let s = '';
    for (let i = 0; i < n; i++) s += circ(r() * w, Math.pow(r(), 1.3) * h * maxY, 0.25 + r() * r() * 1.4, '#FFFFFF', ` opacity="${f(0.35 + r() * 0.65)}"`);
    return s;
  }
  function bokeh(defs: string[], r: Rnd, w: number, h: number, n: number, colors: string[], minR: number, maxR: number, y0 = 0, y1 = 1): string {
    const bl = blur(defs, Math.max(1, minR / 3));
    let s = `<g filter="${bl}">`;
    for (let i = 0; i < n; i++) s += circ(r() * w, (y0 + r() * (y1 - y0)) * h, minR + r() * (maxR - minR), colors[i % colors.length], ` opacity="${f(0.25 + r() * 0.55)}"`);
    return s + '</g>';
  }
  /** A leaf shape centred at (x, y), length l, rotated by a degrees. */
  function leaf(x: number, y: number, l: number, a: number, fill: string, vein?: string): string {
    const w = l * 0.38;
    const d = `M0 0Q${f(w)} ${f(-l * 0.45)} 0 ${f(-l)}Q${f(-w)} ${f(-l * 0.45)} 0 0Z`;
    const v = vein ? `<path d="M0 0L0 ${f(-l * 0.92)}" stroke="${vein}" stroke-width="${f(l * 0.03)}" fill="none"/>` : '';
    return `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">${path(d, fill)}${v}</g>`;
  }
  function pine(x: number, base: number, hgt: number, fill: string): string {
    const w = hgt * 0.36;
    let s = '';
    for (let k = 0; k < 3; k++) {
      const top = base - hgt + k * hgt * 0.22, bot = base - hgt * (0.45 - k * 0.18), ww = w * (0.55 + k * 0.25);
      s += poly([[x, top], [x + ww / 2, bot], [x - ww / 2, bot]], fill);
    }
    return s + rect(x - hgt * 0.02, base - hgt * 0.12, hgt * 0.04, hgt * 0.12, fill);
  }
  function confetti(r: Rnd, w: number, h: number, n: number, colors: string[], size = 1): string {
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = r() * w, y = r() * h, c = colors[i % colors.length], k = r();
      if (k < 0.45) s += `<rect x="${f(x)}" y="${f(y)}" width="${f(5 * size)}" height="${f(11 * size)}" rx="1" fill="${c}" transform="rotate(${f(r() * 360)} ${f(x)} ${f(y)})"/>`;
      else if (k < 0.8) s += circ(x, y, 3 * size, c);
      else s += `<path d="M${f(x)} ${f(y)}q${f(6 * size)} ${f(-6 * size)} ${f(12 * size)} 0t${f(12 * size)} 0" stroke="${c}" stroke-width="${f(2.5 * size)}" fill="none" stroke-linecap="round"/>`;
    }
    return s;
  }

  export const art = {
    /** A plain colour (a background, a band). */
    solid(w: number, h: number, c: string) { return svg(w, h, [], rect(0, 0, w, h, c), 0.5); },
    gradient(w: number, h: number, s: Stops, x2 = 0, y2 = 1) { const d = []; return svg(w, h, d, rect(0, 0, w, h, lin(d, s, 0, 0, x2, y2)), 1); },

    dunes(w: number, h: number) {
      const d = [], r = rng(11);
      let b = rect(0, 0, w, h, lin(d, [[0, '#5FB7E5'], [0.55, '#BFE3F2'], [1, '#F8E7C4']]));
      b += circ(w * 0.78, h * 0.2, Math.min(w, h) * 0.07, '#FFF6DA', ' opacity="0.9"');
      const cols = ['#F6CF8F', '#EFB066', '#E2913F', '#C96F24', '#A85418'];
      cols.forEach((c, i) => {
        const y = h * (0.42 + i * 0.12), pts = [];
        for (let k = 0; k <= 5; k++) pts.push([(k / 5) * w * 1.1 - w * 0.05, y + (r() - 0.5) * h * 0.12]);
        b += path(ridge(pts, h), lin(d, [[0, c], [1, cols[Math.min(cols.length - 1, i + 1)]]]));
      });
      return svg(w, h, d, b);
    },
    nightLights(w: number, h: number) {
      const d = [], r = rng(5);
      let b = rect(0, 0, w, h, lin(d, [[0, '#0A1430'], [0.6, '#1B2C57'], [1, '#41306A']]));
      b += stars(r, w, h, 60, 0.5);
      b += bokeh(d, r, w, h, 46, ['#FFC857', '#FF8C42', '#F25F5C', '#7FD1F7', '#FFE29A'], Math.min(w, h) * 0.02, Math.min(w, h) * 0.075, 0.45, 1);
      for (let x = 0; x < w; x += w / 18) { const hh = h * (0.06 + r() * 0.16); b += rect(x, h - hh, w / 18 + 1, hh, '#0B1022', ' opacity="0.85"'); }
      return svg(w, h, d, b);
    },
    crystal(w: number, h: number) {
      const d = [], r = rng(8);
      let b = rect(0, 0, w, h, lin(d, [[0, '#FFF1F6'], [1, '#F7C6DA']]));
      const cols = ['#F9D3E3', '#F3A9C8', '#EC8DB6', '#FBE3EE', '#E77FAD', '#FFFFFF'], n = 7, m = 6, pts = [];
      for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) pts.push([(i / n) * w + (i && i < n ? (r() - 0.5) * w / n : 0), h * 0.58 + (j / m) * h * 0.47 + (j && j < m ? (r() - 0.5) * h / m * 0.8 : 0)]);
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const a = pts[j * (n + 1) + i], bb = pts[j * (n + 1) + i + 1], c = pts[(j + 1) * (n + 1) + i], dd = pts[(j + 1) * (n + 1) + i + 1];
        b += poly([a, bb, dd], cols[Math.floor(r() * cols.length)], ` opacity="${f(0.55 + r() * 0.45)}"`);
        b += poly([a, dd, c], cols[Math.floor(r() * cols.length)], ` opacity="${f(0.55 + r() * 0.45)}"`);
      }
      return svg(w, h, d, b);
    },
    mountains(w: number, h: number, o?: { sky?: Stops; ridge?: string[]; sun?: string }) {
      const d = [], r = rng(21);
      const sky = (o && o.sky) || [[0, '#FBD3B6'], [0.45, '#E9B7C9'], [1, '#8E8FC9']];
      const cols = (o && o.ridge) || ['#9AA3D6', '#7178B4', '#4B5291', '#2C3263', '#191D3E'];
      let b = rect(0, 0, w, h, lin(d, sky));
      b += circ(w * 0.3, h * 0.42, Math.min(w, h) * 0.08, (o && o.sun) || '#FFF2DC', ' opacity="0.85"');
      cols.forEach((c, i) => { b += path(peaks(r, w, h, h * (0.5 + i * 0.1), h * (0.14 - i * 0.015), 7 + i * 2), c); });
      return svg(w, h, d, b);
    },
    shatter(w: number, h: number) {
      const d = [], r = rng(13);
      let b = rect(0, 0, w, h, '#0B0B0D');
      const cx = w * 0.52, cy = h * 0.46;
      b += circ(cx, cy, Math.min(w, h) * 0.32, rad(d, [[0, '#2A2A30'], [1, '#0B0B0D', 0]]));
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + r() * 0.3;
        let x = cx, y = cy, s = `M${f(x)} ${f(y)}`;
        const len = Math.max(w, h) * (0.4 + r() * 0.5);
        for (let k = 1; k <= 7; k++) { const t = (k / 7) * len; x = cx + Math.cos(a + (r() - 0.5) * 0.25) * t; y = cy + Math.sin(a + (r() - 0.5) * 0.25) * t; s += `L${f(x)} ${f(y)}`; }
        b += `<path d="${s}" stroke="#E6E6E6" stroke-width="${f(0.5 + r() * 1.2)}" fill="none" opacity="${f(0.45 + r() * 0.45)}"/>`;
      }
      for (let ring = 1; ring <= 3; ring++) {
        const rr = Math.min(w, h) * 0.08 * ring;
        for (let k = 0; k < 9; k++) {
          const a0 = (k / 9) * Math.PI * 2 + r(), a1 = a0 + 0.3 + r() * 0.3;
          b += `<path d="M${f(cx + Math.cos(a0) * rr)} ${f(cy + Math.sin(a0) * rr)}L${f(cx + Math.cos(a1) * rr * 1.1)} ${f(cy + Math.sin(a1) * rr * 1.1)}" stroke="#CFCFCF" stroke-width="0.8" opacity="0.6"/>`;
        }
      }
      return svg(w, h, d, b);
    },
    sprig(w: number, h: number, o?: { bg?: string; leaf?: string[] }) {
      const d = [], r = rng(3);
      const cols = (o && o.leaf) || ['#8FA88B', '#6F8C6B', '#A9BFA4'];
      let b = (o && o.bg === 'none') ? '' : rect(0, 0, w, h, (o && o.bg) || '#F7F5EF');
      const x0 = w * 0.5, y0 = h * 0.92, x1 = w * 0.55, y1 = h * 0.1;
      b += `<path d="M${f(x0)} ${f(y0)}Q${f(w * 0.38)} ${f(h * 0.5)} ${f(x1)} ${f(y1)}" stroke="#6F7F5E" stroke-width="${f(Math.min(w, h) * 0.008)}" fill="none" stroke-linecap="round"/>`;
      for (let i = 0; i < 11; i++) {
        const t = 0.08 + i * 0.082, x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * w * 0.38 + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * h * 0.5 + t * t * y1;
        const side = i % 2 ? 1 : -1, l = Math.min(w, h) * (0.16 - t * 0.07);
        b += leaf(x, y, l, side * (52 + r() * 18) - 8, cols[i % cols.length], '#5E7354');
      }
      return svg(w, h, d, b);
    },
    starryForest(w: number, h: number) {
      const d = [], r = rng(17);
      let b = rect(0, 0, w, h, lin(d, [[0, '#070B1F'], [0.55, '#17264A'], [1, '#30476B']]));
      b += ell(w * 0.55, h * 0.32, w * 0.7, h * 0.08, '#FFFFFF', ` opacity="0.07" filter="${blur(d, 12)}" transform="rotate(-18 ${f(w * 0.55)} ${f(h * 0.32)})"`);
      b += stars(r, w, h, 260, 0.85);
      for (let i = 0; i < 9; i++) b += circ(r() * w, r() * h * 0.6, 1.6, '#FFFFFF', ` filter="${blur(d, 1.2)}"`);
      const base = h * 1.01;
      for (let i = -1; i < 16; i++) b += pine((i / 14) * w + (r() - 0.5) * w * 0.04, base, h * (0.14 + r() * 0.16), '#060A16');
      return svg(w, h, d, b);
    },
    autumn(w: number, h: number) {
      const d = [], r = rng(29);
      let b = rect(0, 0, w, h, lin(d, [[0, '#F7D774'], [0.5, '#E58E3A'], [1, '#5A3020']], 0, 0, 0.6, 1));
      b += bokeh(d, r, w, h, 30, ['#FFF1B8', '#FFD27A', '#F9A44A'], Math.min(w, h) * 0.03, Math.min(w, h) * 0.09, 0, 0.6);
      const cols = ['#C2481F', '#E07A26', '#9C3A17', '#F2A33A', '#7E2F14'];
      for (let i = 0; i < 26; i++) b += leaf(r() * w, h * (0.35 + r() * 0.7), Math.min(w, h) * (0.04 + r() * 0.05), r() * 360, cols[i % cols.length], '#5B2410');
      return svg(w, h, d, b);
    },
    puzzle(w: number, h: number, accent = '#F5C842') {
      const d = [], r = rng(31);
      let b = rect(0, 0, w, h, '#EEF0F3');
      const n = 4, s = w / n, m = Math.ceil(h / s) + 1;
      const tab = (x0, y0, x1, y1, dir) => { // one edge with a knob
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, dx = (x1 - x0), dy = (y1 - y0), nx = -dy * dir * 0.22, ny = dx * dir * 0.22;
        return `L${f(x0 + dx * 0.38)} ${f(y0 + dy * 0.38)}C${f(x0 + dx * 0.3 + nx)} ${f(y0 + dy * 0.3 + ny)} ${f(mx - dx * 0.2 + nx * 1.5)} ${f(my - dy * 0.2 + ny * 1.5)} ${f(mx + nx * 1.1)} ${f(my + ny * 1.1)}C${f(mx + dx * 0.2 + nx * 1.5)} ${f(my + dy * 0.2 + ny * 1.5)} ${f(x0 + dx * 0.7 + nx)} ${f(y0 + dy * 0.7 + ny)} ${f(x0 + dx * 0.62)} ${f(y0 + dy * 0.62)}L${f(x1)} ${f(y1)}`;
      };
      const H = [], V = [];
      for (let j = 0; j <= m; j++) { H[j] = []; for (let i = 0; i < n; i++) H[j][i] = r() < 0.5 ? 1 : -1; }
      for (let j = 0; j < m; j++) { V[j] = []; for (let i = 0; i <= n; i++) V[j][i] = r() < 0.5 ? 1 : -1; }
      const hi = 1 + Math.floor(r() * 2), hj = 1;
      for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
        const x = i * s, y = j * s;
        let p = `M${f(x)} ${f(y)}`;
        p += j ? tab(x, y, x + s, y, H[j][i]) : `L${f(x + s)} ${f(y)}`;
        p += i < n - 1 ? tab(x + s, y, x + s, y + s, V[j][i + 1]) : `L${f(x + s)} ${f(y + s)}`;
        p += tab(x + s, y + s, x, y + s, -H[j + 1][i]);
        p += i ? tab(x, y + s, x, y, -V[j][i]) : `L${f(x)} ${f(y)}`;
        const isA = i === hi && j === hj;
        b += path(p + 'Z', isA ? accent : '#FFFFFF', ` stroke="${isA ? '#D8A91F' : '#C9CED6'}" stroke-width="1.2"${isA ? ` filter="url(#sh)"` : ''}`);
      }
      d.push('<filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="2" dy="4" stdDeviation="4" flood-opacity="0.25"/></filter>');
      return svg(w, h, d, b);
    },
    cells(w: number, h: number, o?: { bg?: Stops; c?: string }) {
      const d = [], r = rng(37);
      let b = rect(0, 0, w, h, lin(d, (o && o.bg) || [[0, '#5B1A86'], [1, '#D2216E']], 0, 0, 1, 1));
      const g = rad(d, [[0, (o && o.c) || '#FF9CD0', 0.95], [0.7, '#C2185B', 0.55], [1, '#6A1B9A', 0.1]]);
      const R = Math.min(w, h) * 0.075;
      for (let y = -R, row = 0; y < h + R; y += R * 1.7, row++) for (let x = row % 2 ? R : 0; x < w + R; x += R * 2) b += circ(x + (r() - 0.5) * R * 0.4, y + (r() - 0.5) * R * 0.4, R * (0.75 + r() * 0.3), g, ` opacity="${f(0.55 + r() * 0.45)}"`);
      return svg(w, h, d, b);
    },
    sea(w: number, h: number) {
      const d = [], r = rng(41);
      let b = rect(0, 0, w, h, lin(d, [[0, '#7FE0E6'], [0.45, '#22B4C8'], [1, '#0A6E9A']], 0, 0, 1, 1));
      for (let i = 0; i < 28; i++) {
        const y = r() * h, x = r() * w, l = w * (0.15 + r() * 0.3);
        b += `<path d="M${f(x)} ${f(y)}q${f(l / 4)} ${f(-6)} ${f(l / 2)} 0t${f(l / 2)} 0" stroke="#FFFFFF" stroke-width="${f(0.8 + r() * 1.6)}" fill="none" opacity="${f(0.15 + r() * 0.3)}" stroke-linecap="round"/>`;
      }
      b += path(`M${f(w * 0.72)} 0C${f(w * 0.8)} ${f(h * 0.3)} ${f(w * 0.68)} ${f(h * 0.6)} ${f(w * 0.85)} ${f(h)}L${f(w)} ${f(h)}L${f(w)} 0Z`, lin(d, [[0, '#F4E3C1'], [1, '#E9CF9A']]), ' opacity="0.95"');
      for (let i = 0; i < 7; i++) b += circ(w * (0.3 + r() * 0.35), h * (0.15 + r() * 0.7), 2.2, '#FFFFFF', ' opacity="0.9"');
      return svg(w, h, d, b);
    },
    underwater(w: number, h: number) {
      const d = [], r = rng(43);
      let b = rect(0, 0, w, h, lin(d, [[0, '#1C8FD6'], [0.5, '#0A5A9E'], [1, '#04264F']]));
      for (let i = 0; i < 7; i++) { const x = w * (0.1 + r() * 0.8), s = w * (0.03 + r() * 0.06); b += poly([[x - s, 0], [x + s, 0], [x + s * 4 + w * 0.1, h], [x - s * 2 + w * 0.1, h]], '#FFFFFF', ` opacity="${f(0.05 + r() * 0.08)}"`); }
      for (let i = 0; i < 40; i++) { const rr = 1 + r() * r() * 9; b += circ(w * (0.55 + r() * 0.4), h * (0.2 + r() * 0.8), rr, 'none', ` stroke="#FFFFFF" stroke-width="${f(0.6 + rr * 0.08)}" opacity="${f(0.3 + r() * 0.5)}"`); }
      for (let i = 0; i < 60; i++) b += circ(r() * w, r() * h, 0.6 + r(), '#BFE6FF', ` opacity="${f(0.2 + r() * 0.4)}"`);
      return svg(w, h, d, b);
    },
    reef(w: number, h: number) {
      const d = [], r = rng(47);
      let b = rect(0, 0, w, h, lin(d, [[0, '#1690D0'], [1, '#05345C']]));
      for (let i = 0; i < 5; i++) { const x = w * (0.15 + r() * 0.7), s = w * 0.05; b += poly([[x - s, 0], [x + s, 0], [x + s * 3, h], [x - s, h]], '#FFFFFF', ' opacity="0.06"'); }
      const fishC = ['#FF7A59', '#FFB347', '#FF5E7E', '#FFD166'];
      for (let i = 0; i < 14; i++) {
        const x = r() * w, y = h * (0.45 + r() * 0.45), s = Math.min(w, h) * (0.025 + r() * 0.02), c = fishC[i % fishC.length], dir = r() < 0.7 ? 1 : -1;
        b += `<g transform="translate(${f(x)} ${f(y)}) scale(${dir} 1)">${ell(0, 0, s * 1.6, s * 0.8, c)}${poly([[-s * 1.4, 0], [-s * 2.4, -s * 0.8], [-s * 2.4, s * 0.8]], c)}${circ(s * 0.9, -s * 0.15, s * 0.16, '#1B1B1B')}</g>`;
      }
      const sw = ['#2FA36B', '#3FBF7F', '#1E7D53'];
      for (let i = 0; i < 16; i++) { const x = (i / 15) * w, hh = h * (0.12 + r() * 0.18); b += `<path d="M${f(x)} ${f(h)}q${f(-12)} ${f(-hh / 3)} 0 ${f(-hh / 1.6)}t0 ${f(-hh / 2.6)}" stroke="${sw[i % 3]}" stroke-width="${f(4 + r() * 4)}" fill="none" stroke-linecap="round"/>`; }
      b += path(`M0 ${f(h)}Q${f(w * 0.25)} ${f(h * 0.9)} ${f(w * 0.5)} ${f(h * 0.95)}T${f(w)} ${f(h * 0.92)}L${f(w)} ${f(h)}Z`, '#E8C99B');
      return svg(w, h, d, b);
    },
    bakery(w: number, h: number) {
      const d = [], r = rng(53);
      let b = rect(0, 0, w, h, lin(d, [[0, '#F6EDE1'], [1, '#E9D9C4']]));
      const shelves = 3, sh = h / shelves;
      for (let k = 0; k < shelves; k++) {
        const y = sh * (k + 1) - sh * 0.12;
        b += rect(0, y, w, sh * 0.07, '#8A5A33') + rect(0, y + sh * 0.07, w, sh * 0.03, '#6B4325');
        for (let x = w * 0.02; x < w; ) {
          const t = r(), s = sh * (0.22 + r() * 0.12);
          if (t < 0.4) { b += ell(x + s, y - s * 0.42, s, s * 0.45, '#D59A52') + `<path d="M${f(x + s * 0.4)} ${f(y - s * 0.55)}l${f(s * 0.3)} ${f(-s * 0.2)}M${f(x + s * 0.9)} ${f(y - s * 0.6)}l${f(s * 0.3)} ${f(-s * 0.2)}M${f(x + s * 1.4)} ${f(y - s * 0.55)}l${f(s * 0.3)} ${f(-s * 0.2)}" stroke="#F3D3A0" stroke-width="2" stroke-linecap="round"/>`; x += s * 2.2; }
          else if (t < 0.7) { b += circ(x + s * 0.6, y - s * 0.55, s * 0.55, '#C9853F') + circ(x + s * 0.5, y - s * 0.7, s * 0.18, '#E7B678', ' opacity="0.6"'); x += s * 1.4; }
          else { b += path(`M${f(x)} ${f(y - s * 0.1)}Q${f(x + s)} ${f(y - s * 1.3)} ${f(x + s * 2)} ${f(y - s * 0.1)}Q${f(x + s)} ${f(y - s * 0.55)} ${f(x)} ${f(y - s * 0.1)}Z`, '#E0A458', ' stroke="#B9783A" stroke-width="1.2"'); x += s * 2.3; }
        }
      }
      return svg(w, h, d, b);
    },
    stripes(w: number, h: number, o?: { cols?: string[] }) {
      const d = [], r = rng(59);
      let b = rect(0, 0, w, h, lin(d, [[0, '#D7ECF8'], [1, '#9CCBEA']]));
      const cols = (o && o.cols) || ['#E8843B', '#6D7B8B', '#D88AA5', '#A9B3BE', '#4E5C6B', '#F0A35E'];
      const vx = w * 0.62, vy = h * 0.18, n = 22;
      for (let i = 0; i < n; i++) {
        const x0 = w * 0.05 + (i / n) * w * 1.25, x1 = w * 0.05 + ((i + 1) / n) * w * 1.25;
        b += poly([[vx, vy], [x0, h * 1.02], [x1, h * 1.02]], cols[i % cols.length]);
      }
      b += `<path d="M${f(vx)} ${f(vy)}L${f(w * 0.05)} ${f(h)}" stroke="#FFFFFF" stroke-width="2" opacity="0.5"/>`;
      void r;
      return svg(w, h, d, b);
    },
    bowls(w: number, h: number, o?: { bg?: string; salad?: boolean }) {
      const d = [], r = rng(61);
      let b = rect(0, 0, w, h, (o && o.bg) || '#F6C823');
      const bowl = (x, y, R) => {
        let s = circ(x + R * 0.06, y + R * 0.08, R, '#000000', ' opacity="0.12"') + circ(x, y, R, '#FFFFFF') + circ(x, y, R * 0.86, '#1F3A4D') + circ(x, y, R * 0.8, o && o.salad ? '#EAF2D7' : '#E7A848');
        if (o && o.salad) {
          for (let i = 0; i < 14; i++) s += leaf(x + (r() - 0.5) * R, y + (r() - 0.5) * R, R * 0.45, r() * 360, ['#6DB33F', '#8CC152', '#4E9A2A'][i % 3], '#D8EBB5');
          for (let i = 0; i < 5; i++) s += circ(x + (r() - 0.5) * R * 1.1, y + (r() - 0.5) * R * 1.1, R * 0.13, '#E8453C');
          for (let i = 0; i < 4; i++) s += ell(x + (r() - 0.5) * R, y + (r() - 0.5) * R, R * 0.14, R * 0.09, '#FFE08A');
          return s;
        }
        for (let i = 0; i < 9; i++) { const yy = y - R * 0.5 + i * R * 0.12; s += `<path d="M${f(x - R * 0.6)} ${f(yy)}q${f(R * 0.15)} ${f(-R * 0.08)} ${f(R * 0.3)} 0t${f(R * 0.3)} 0t${f(R * 0.3)} 0t${f(R * 0.3)} 0" stroke="#F7DA8E" stroke-width="${f(R * 0.04)}" fill="none"/>`; }
        s += ell(x + R * 0.38, y - R * 0.32, R * 0.24, R * 0.18, '#FFFFFF') + circ(x + R * 0.38, y - R * 0.32, R * 0.11, '#F08A24');
        s += ell(x + R * 0.05, y - R * 0.48, R * 0.24, R * 0.18, '#FFFFFF') + circ(x + R * 0.05, y - R * 0.48, R * 0.11, '#F08A24');
        s += rect(x - R * 0.62, y - R * 0.25, R * 0.28, R * 0.5, '#1E2A22');
        s += circ(x - R * 0.1, y + R * 0.32, R * 0.16, '#FFFFFF') + `<path d="M${f(x - R * 0.1)} ${f(y + R * 0.32)}m-${f(R * 0.08)} 0a${f(R * 0.08)} ${f(R * 0.08)} 0 1 1 ${f(R * 0.08)} ${f(R * 0.08)}" stroke="#E86A92" stroke-width="${f(R * 0.03)}" fill="none"/>`;
        for (let i = 0; i < 12; i++) s += circ(x + (r() - 0.2) * R * 0.8, y + (r() - 0.3) * R * 0.8, R * 0.035, '#5BAA3C');
        return s;
      };
      b += bowl(w * 0.68, h * 0.32, Math.min(w, h) * 0.3);
      b += bowl(w * 0.86, h * 0.86, Math.min(w, h) * 0.26);
      if (!(o && o.salad)) b += `<rect x="${f(w * 0.48)}" y="${f(-h * 0.1)}" width="${f(w * 0.012)}" height="${f(h * 0.75)}" rx="3" fill="#8A5A2E" transform="rotate(-24 ${f(w * 0.48)} 0)"/><rect x="${f(w * 0.51)}" y="${f(-h * 0.1)}" width="${f(w * 0.012)}" height="${f(h * 0.75)}" rx="3" fill="#A06B39" transform="rotate(-20 ${f(w * 0.51)} 0)"/>`;
      return svg(w, h, d, b);
    },
    savanna(w: number, h: number) {
      const d = [], r = rng(67);
      let b = rect(0, 0, w, h, lin(d, [[0, '#8CC8EE'], [0.6, '#CFE6F1'], [1, '#F3E3BF']]));
      b += poly([[w * 0.45, h * 0.62], [w * 0.68, h * 0.2], [w * 0.95, h * 0.62]], '#AFC3D8');
      b += poly([[w * 0.62, h * 0.31], [w * 0.68, h * 0.2], [w * 0.745, h * 0.31], [w * 0.71, h * 0.29], [w * 0.68, h * 0.33], [w * 0.65, h * 0.29]], '#FFFFFF');
      b += path(ridge([[0, h * 0.6], [w * 0.3, h * 0.58], [w * 0.6, h * 0.63], [w, h * 0.6]], h), lin(d, [[0, '#C8B46A'], [1, '#7E6B33']]));
      for (let i = 0; i < 70; i++) { const x = r() * w, y = h * (0.66 + r() * 0.34); b += `<path d="M${f(x)} ${f(y)}l${f(-2)} ${f(-8 - r() * 8)}M${f(x)} ${f(y)}l${f(3)} ${f(-7 - r() * 7)}" stroke="#6B5A2A" stroke-width="1" opacity="0.6"/>`; }
      const tx = w * 0.22, ty = h * 0.64;
      b += `<path d="M${f(tx)} ${f(ty)}l${f(-3)} ${f(-h * 0.2)}M${f(tx - 3)} ${f(ty - h * 0.14)}l${f(-w * 0.05)} ${f(-h * 0.07)}M${f(tx - 3)} ${f(ty - h * 0.12)}l${f(w * 0.05)} ${f(-h * 0.08)}" stroke="#3F3220" stroke-width="${f(w * 0.008)}" stroke-linecap="round"/>`;
      b += ell(tx - 3, ty - h * 0.23, w * 0.11, h * 0.035, '#3F4A22') + ell(tx - w * 0.05, ty - h * 0.21, w * 0.06, h * 0.025, '#4A5628') + ell(tx + w * 0.05, ty - h * 0.215, w * 0.06, h * 0.025, '#4A5628');
      return svg(w, h, d, b);
    },
    storybook(w: number, h: number) {
      const d = [], r = rng(71);
      let b = rect(0, 0, w, h, '#BFE7E1');
      const cloud = (x, y, s) => ell(x, y, s * 1.6, s * 0.8, '#FFFFFF') + circ(x - s * 0.6, y - s * 0.4, s * 0.7, '#FFFFFF') + circ(x + s * 0.4, y - s * 0.6, s * 0.85, '#FFFFFF');
      b += cloud(w * 0.55, h * 0.2, h * 0.07) + cloud(w * 0.82, h * 0.32, h * 0.06) + cloud(w * 0.7, h * 0.12, h * 0.045);
      b += rect(0, h * 0.82, w, h * 0.18, '#9ED36A');
      const tree = (x, s, c) => rect(x - s * 0.08, h * 0.82 - s * 1.2, s * 0.16, s * 1.2, '#2E8B57') + circ(x, h * 0.82 - s * 1.35, s * 0.55, c);
      b += tree(w * 0.12, h * 0.42, '#7BC043') + tree(w * 0.27, h * 0.32, '#5BAA3C');
      const cx = w * 0.6, cy = h * 0.68, s = h * 0.13;
      b += `<path d="M${f(cx + s * 1.2)} ${f(cy)}q${f(s * 0.9)} ${f(-s * 0.2)} ${f(s * 0.7)} ${f(-s * 1.1)}" stroke="#F2C230" stroke-width="${f(s * 0.22)}" fill="none" stroke-linecap="round"/>`;
      b += ell(cx + s * 0.3, cy + s * 0.15, s * 1.15, s * 0.7, '#F6D743');
      b += circ(cx - s * 0.75, cy - s * 0.35, s * 0.62, '#F6D743');
      b += poly([[cx - s * 1.25, cy - s * 0.7], [cx - s * 1.15, cy - s * 1.25], [cx - s * 0.8, cy - s * 0.88]], '#F6D743') + poly([[cx - s * 0.6, cy - s * 0.9], [cx - s * 0.32, cy - s * 1.3], [cx - s * 0.2, cy - s * 0.75]], '#F6D743');
      b += circ(cx - s * 0.95, cy - s * 0.42, s * 0.07, '#2B2B2B') + circ(cx - s * 0.58, cy - s * 0.42, s * 0.07, '#2B2B2B') + poly([[cx - s * 0.82, cy - s * 0.25], [cx - s * 0.7, cy - s * 0.25], [cx - s * 0.76, cy - s * 0.18]], '#E8798F');
      b += `<path d="M${f(cx - s * 1.0)} ${f(cy - s * 0.2)}l${f(-s * 0.5)} ${f(-s * 0.06)}M${f(cx - s * 1.0)} ${f(cy - s * 0.14)}l${f(-s * 0.5)} ${f(s * 0.08)}M${f(cx - s * 0.5)} ${f(cy - s * 0.2)}l${f(s * 0.5)} ${f(-s * 0.06)}M${f(cx - s * 0.5)} ${f(cy - s * 0.14)}l${f(s * 0.5)} ${f(s * 0.08)}" stroke="#8A6A10" stroke-width="1.2"/>`;
      for (let i = 0; i < 9; i++) { const x = r() * w, y = h * (0.85 + r() * 0.12); b += circ(x, y, 4, ['#FF8FAB', '#FFD166', '#FFFFFF'][i % 3]) + circ(x, y, 1.6, '#F08A24'); }
      return svg(w, h, d, b);
    },
    leaves(w: number, h: number) {
      const d = [], r = rng(73);
      let b = rect(0, 0, w, h, '#0D3527');
      const cols = ['#2E7D4F', '#3E9B5F', '#58B36F', '#7FC97F', '#24663F'];
      for (let i = 0; i < 26; i++) {
        const l = Math.min(w, h) * (0.35 + r() * 0.4), x = r() * w, y = r() * h * 1.1 + l * 0.4, a = r() * 360, c = cols[i % cols.length];
        b += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})">${path(`M0 0Q${f(l * 0.4)} ${f(-l * 0.45)} 0 ${f(-l)}Q${f(-l * 0.4)} ${f(-l * 0.45)} 0 0Z`, c)}<path d="M0 0L0 ${f(-l * 0.95)}${[0.2, 0.35, 0.5, 0.65, 0.8].map((t) => `M0 ${f(-l * t)}l${f(l * 0.16)} ${f(-l * 0.1)}M0 ${f(-l * t)}l${f(-l * 0.16)} ${f(-l * 0.1)}`).join('')}" stroke="#CFEFC8" stroke-width="${f(l * 0.008)}" fill="none" opacity="0.7"/></g>`;
      }
      return svg(w, h, d, b);
    },
    cell(w: number, h: number) {
      const d = [], r = rng(79);
      let b = rect(0, 0, w, h, '#14202E');
      const cx = w * 0.5, cy = h * 0.5, R = Math.min(w, h) * 0.42;
      b += circ(cx, cy, R * 1.12, rad(d, [[0.7, '#F7B32B', 0.0], [0.85, '#F7B32B', 0.35], [1, '#F7B32B', 0]]));
      b += circ(cx, cy, R, rad(d, [[0, '#2BB3A3'], [0.75, '#127A7A'], [0.95, '#F0A02B'], [1, '#C46A12']]));
      b += circ(cx + R * 0.1, cy - R * 0.05, R * 0.34, rad(d, [[0, '#FFD27A'], [1, '#E07A1F']])) + circ(cx + R * 0.16, cy - R * 0.1, R * 0.1, '#8E3B0E');
      for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, t = R * (0.45 + r() * 0.42); b += ell(cx + Math.cos(a) * t, cy + Math.sin(a) * t, R * (0.04 + r() * 0.06), R * 0.03, ['#9BE7DC', '#F2C14E', '#E9F7F4'][i % 3], ` opacity="0.85" transform="rotate(${f(r() * 180)} ${f(cx + Math.cos(a) * t)} ${f(cy + Math.sin(a) * t)})"`); }
      return svg(w, h, d, b);
    },
    archLines(w: number, h: number, o?: { tint?: string }) {
      const d = [], r = rng(83);
      let b = rect(0, 0, w, h, lin(d, [[0, '#FFFFFF'], [1, (o && o.tint) || '#DCE6EE']], 0, 0, 1, 1));
      const vx = w * 0.62, vy = h * 0.42;
      for (let i = 0; i <= 18; i++) { const x = (i / 18) * w * 1.6 - w * 0.3; b += `<path d="M${f(vx)} ${f(vy)}L${f(x)} ${f(-h * 0.1)}M${f(vx)} ${f(vy)}L${f(x)} ${f(h * 1.1)}" stroke="#B9C7D3" stroke-width="${f(1 + r() * 2)}" opacity="0.55"/>`; }
      for (let k = 1; k < 9; k++) { const t = Math.pow(k / 9, 1.6); b += `<rect x="${f(vx - t * w * 0.9)}" y="${f(vy - t * h * 0.6)}" width="${f(t * w * 1.8)}" height="${f(t * h * 1.2)}" fill="none" stroke="#C7D3DD" stroke-width="${f(1 + t * 3)}" opacity="0.6"/>`; }
      return svg(w, h, d, b);
    },
    archSketch(w: number, h: number) {
      const d = [];
      const st = 'stroke="#5D6B75" stroke-width="1.4" fill="none" stroke-linejoin="round"';
      let b = rect(0, 0, w, h, '#FFFFFF');
      b += `<g ${st}><path d="M${f(w * 0.08)} ${f(h * 0.78)}H${f(w * 0.95)}"/><path d="M${f(w * 0.18)} ${f(h * 0.78)}V${f(h * 0.4)}H${f(w * 0.62)}V${f(h * 0.78)}"/><path d="M${f(w * 0.12)} ${f(h * 0.4)}H${f(w * 0.75)}V${f(h * 0.34)}H${f(w * 0.12)}Z"/><path d="M${f(w * 0.48)} ${f(h * 0.34)}V${f(h * 0.2)}H${f(w * 0.9)}V${f(h * 0.26)}H${f(w * 0.48)}"/><path d="M${f(w * 0.62)} ${f(h * 0.26)}V${f(h * 0.78)}M${f(w * 0.85)} ${f(h * 0.26)}V${f(h * 0.6)}"/>`;
      for (let i = 1; i < 6; i++) b += `<path d="M${f(w * 0.18 + i * w * 0.074)} ${f(h * 0.4)}V${f(h * 0.78)}"/>`;
      b += `</g>`;
      b += poly([[w * 0.3, h * 0.82], [w * 0.92, h * 0.82], [w * 0.98, h * 0.94], [w * 0.36, h * 0.94]], '#BFE3EE', ' stroke="#5D6B75" stroke-width="1.2"');
      for (let i = 0; i < 6; i++) b += `<path d="M${f(w * (0.4 + i * 0.09))} ${f(h * 0.86)}h${f(w * 0.04)}" stroke="#FFFFFF" stroke-width="2"/>`;
      b += circ(w * 0.08, h * 0.62, h * 0.09, '#DDEFD9', ' stroke="#7FA07A" stroke-width="1.2"') + `<path d="M${f(w * 0.08)} ${f(h * 0.7)}V${f(h * 0.78)}" stroke="#7FA07A" stroke-width="1.4"/>`;
      return svg(w, h, d, b);
    },
    canyon(w: number, h: number) {
      const d = [], r = rng(89);
      let b = rect(0, 0, w, h, lin(d, [[0, '#6FB6E8'], [1, '#2C7FC0']]));
      const cols = ['#5A1F0E', '#8C3418', '#B6481D', '#D9692A', '#EE8C3F', '#F6B061', '#FFD08A', '#C2541F', '#7A2A12'];
      for (let side = 0; side < 2; side++) for (let i = 0; i < 9; i++) {
        const k = i / 9, x0 = side ? w : 0, dir = side ? -1 : 1;
        const pts = [];
        for (let j = 0; j <= 6; j++) { const y = (j / 6) * h; pts.push([x0 + dir * (w * (0.18 + k * 0.32) + Math.sin(j * 1.3 + i + side) * w * 0.06 + (r() - 0.5) * w * 0.03), y]); }
        let p = `M${f(x0)} 0L${f(pts[0][0])} 0`;
        pts.forEach(([x, y]) => { p += `L${f(x)} ${f(y)}`; });
        b += path(p + `L${f(x0)} ${f(h)}Z`, cols[(i + side * 3) % cols.length], ` opacity="${f(0.9 - k * 0.05)}"`);
      }
      return svg(w, h, d, b);
    },
    polar(w: number, h: number) {
      const d = [], r = rng(97);
      let b = rect(0, 0, w, h, lin(d, [[0, '#E3F3FA'], [0.55, '#A9DAEC'], [1, '#2F7FA8']]));
      b += rect(0, h * 0.62, w, h * 0.38, lin(d, [[0, '#4C9CC2'], [1, '#1D5F86']]));
      const berg = (x, y, s) => {
        const pts = [[x - s, y], [x - s * 0.6, y - s * 0.7], [x - s * 0.1, y - s * 0.9], [x + s * 0.3, y - s * 1.3], [x + s * 0.8, y - s * 0.6], [x + s * 1.1, y]];
        let o = poly(pts, '#FFFFFF') + poly([[x + s * 0.3, y - s * 1.3], [x + s * 0.8, y - s * 0.6], [x + s * 1.1, y], [x + s * 0.2, y]], '#CDE9F5');
        o += poly([[x - s, y], [x + s * 1.1, y], [x + s * 0.8, y + s * 0.35], [x - s * 0.7, y + s * 0.3]], '#8FC9E0', ' opacity="0.6"');
        return o;
      };
      b += berg(w * 0.3, h * 0.64, h * 0.22) + berg(w * 0.75, h * 0.63, h * 0.12) + berg(w * 0.08, h * 0.63, h * 0.07);
      for (let i = 0; i < 14; i++) b += `<path d="M${f(r() * w)} ${f(h * (0.7 + r() * 0.28))}h${f(10 + r() * 30)}" stroke="#FFFFFF" stroke-width="1.2" opacity="0.4"/>`;
      return svg(w, h, d, b);
    },
    interior(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, '#ECE4D9') + rect(0, h * 0.78, w, h * 0.22, '#C9A07A') + rect(0, h * 0.78, w, h * 0.012, '#B08562');
      b += rect(w * 0.52, h * 0.16, w * 0.24, h * 0.26, '#FFFFFF', ' stroke="#3A3A3A" stroke-width="3"') + circ(w * 0.6, h * 0.28, h * 0.06, '#E8A33D') + poly([[w * 0.55, h * 0.4], [w * 0.65, h * 0.26], [w * 0.74, h * 0.4]], '#5C7A8A');
      b += `<rect x="${f(w * 0.2)}" y="${f(h * 0.5)}" width="${f(w * 0.5)}" height="${f(h * 0.2)}" rx="${f(h * 0.04)}" fill="#6F7F84"/><rect x="${f(w * 0.17)}" y="${f(h * 0.46)}" width="${f(w * 0.07)}" height="${f(h * 0.27)}" rx="${f(h * 0.03)}" fill="#5E6E73"/><rect x="${f(w * 0.66)}" y="${f(h * 0.46)}" width="${f(w * 0.07)}" height="${f(h * 0.27)}" rx="${f(h * 0.03)}" fill="#5E6E73"/>`;
      b += `<rect x="${f(w * 0.27)}" y="${f(h * 0.44)}" width="${f(w * 0.1)}" height="${f(h * 0.1)}" rx="6" fill="#E3A33B" transform="rotate(-8 ${f(w * 0.32)} ${f(h * 0.49)})"/><rect x="${f(w * 0.53)}" y="${f(h * 0.44)}" width="${f(w * 0.1)}" height="${f(h * 0.1)}" rx="6" fill="#C9653E" transform="rotate(7 ${f(w * 0.58)} ${f(h * 0.49)})"/>`;
      b += rect(w * 0.2, h * 0.73, w * 0.02, h * 0.05, '#3A3A3A') + rect(w * 0.68, h * 0.73, w * 0.02, h * 0.05, '#3A3A3A');
      b += rect(w * 0.86, h * 0.3, w * 0.008, h * 0.48, '#2F2F2F') + poly([[w * 0.82, h * 0.3], [w * 0.905, h * 0.3], [w * 0.885, h * 0.2], [w * 0.84, h * 0.2]], '#F4E3C3');
      b += poly([[w * 0.04, h * 0.78], [w * 0.13, h * 0.78], [w * 0.12, h * 0.66], [w * 0.05, h * 0.66]], '#B65F3E');
      [[-30, 0.1], [-10, 0.12], [15, 0.11], [35, 0.09], [0, 0.14]].forEach(([a, l]) => { b += leaf(w * 0.085, h * 0.66, h * l * 1.6, a, '#4F8A55'); });
      return svg(w, h, d, b);
    },
    facade(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, lin(d, [[0, '#3E8FD8'], [1, '#B7DCF6']]));
      const n = 12;
      for (let i = 0; i < n; i++) {
        const x = w * 0.1 + i * w * 0.07, top = h * (0.05 + i * 0.02);
        b += poly([[x, top], [x + w * 0.05, top - h * 0.02], [x + w * 0.05, h], [x, h]], i % 2 ? '#F5F8FB' : '#E3EAF1');
        b += poly([[x + w * 0.05, top - h * 0.02], [x + w * 0.07, top - h * 0.01], [x + w * 0.07, h], [x + w * 0.05, h]], '#9FC3E2', ' opacity="0.8"');
      }
      return svg(w, h, d, b);
    },
    flowers(w: number, h: number) {
      const d = [], r = rng(101);
      let b = rect(0, 0, w, h, lin(d, [[0, '#A7DCD6'], [1, '#6FBDB3']]));
      const flower = (x, y, R, c, c2) => {
        let s = `<path d="M${f(x)} ${f(y)}q${f(R * 0.3)} ${f(R * 2)} ${f(-R * 0.2)} ${f(h)}" stroke="#3E7D4A" stroke-width="${f(R * 0.08)}" fill="none"/>`;
        for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) { const a = (i / 12) * 360 + k * 15; s += `<ellipse cx="${f(x)}" cy="${f(y - R * (0.55 - k * 0.15))}" rx="${f(R * (0.2 - k * 0.04))}" ry="${f(R * (0.5 - k * 0.12))}" fill="${k === 1 ? c2 : c}" transform="rotate(${f(a)} ${f(x)} ${f(y)})"/>`; }
        return s + circ(x, y, R * 0.16, '#F7D046');
      };
      b += flower(w * 0.3, h * 0.35, Math.min(w, h) * 0.22, '#E5383B', '#F25C54') + flower(w * 0.72, h * 0.55, Math.min(w, h) * 0.16, '#F25C54', '#E5383B') + flower(w * 0.55, h * 0.18, Math.min(w, h) * 0.1, '#FF7B54', '#E5383B');
      for (let i = 0; i < 8; i++) b += leaf(r() * w, h * (0.7 + r() * 0.3), h * 0.18, r() * 80 - 40, '#4C9A5B');
      return svg(w, h, d, b);
    },
    bookshelf(w: number, h: number) {
      const d = [], r = rng(103);
      let b = rect(0, 0, w, h, '#5B3A23');
      const cols = ['#B23A48', '#2F6690', '#3A7D44', '#F2A541', '#6B4E71', '#D96C3B', '#E9E3D5', '#264653', '#E76F51'];
      const rows = 3, rh = h / rows;
      for (let k = 0; k < rows; k++) {
        const base = (k + 1) * rh - rh * 0.08;
        b += rect(0, k * rh, w, rh, '#3E2716');
        for (let x = w * 0.02; x < w * 0.98;) { const bw = w * (0.022 + r() * 0.03), bh = rh * (0.6 + r() * 0.3); const tilt = r() < 0.08; b += `<rect x="${f(x)}" y="${f(base - bh)}" width="${f(bw)}" height="${f(bh)}" fill="${cols[Math.floor(r() * cols.length)]}"${tilt ? ` transform="rotate(8 ${f(x)} ${f(base)})"` : ''}/>` + rect(x + bw * 0.2, base - bh * 0.8, bw * 0.6, bh * 0.05, '#FFFFFF', ' opacity="0.45"'); x += bw + 1 + (tilt ? bw * 0.6 : 0); }
        b += rect(0, base, w, rh * 0.08, '#8A5A33');
      }
      return svg(w, h, d, b);
    },
    pencils(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, '#FFFFFF');
      const cols = ['#E63946', '#F77F00', '#FCBF49', '#90BE6D', '#43AA8B', '#277DA1', '#577590', '#9B5DE5', '#F15BB5', '#00BBF9', '#8D6E63', '#2B2D42'];
      const n = cols.length, pw = w / (n + 2);
      cols.forEach((c, i) => {
        const x = pw + i * pw, top = h * (0.25 + ((i * 37) % 11) / 40), bw = pw * 0.8;
        b += poly([[x, top], [x + bw / 2, top - bw * 1.2], [x + bw, top]], '#F3D2A2') + poly([[x + bw * 0.35, top - bw * 0.8], [x + bw / 2, top - bw * 1.2], [x + bw * 0.65, top - bw * 0.8]], c);
        b += rect(x, top, bw, h - top, c) + rect(x + bw * 0.62, top, bw * 0.2, h - top, '#FFFFFF', ' opacity="0.25"');
      });
      return svg(w, h, d, b);
    },
    bicycle(w: number, h: number, c = '#E23B3B') {
      const d = [];
      let b = rect(0, 0, w, h, lin(d, [[0, '#F4F1EC'], [1, '#E3DED6']])) + rect(0, h * 0.82, w, h * 0.18, '#CFC8BD');
      const R = h * 0.22, y = h * 0.62, x1 = w * 0.28, x2 = w * 0.72;
      const wheel = (x) => { let s = circ(x, y, R, 'none', ' stroke="#262626" stroke-width="5"') + circ(x, y, R * 0.08, '#262626'); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; s += `<path d="M${f(x)} ${f(y)}L${f(x + Math.cos(a) * R)} ${f(y + Math.sin(a) * R)}" stroke="#7A7A7A" stroke-width="0.8"/>`; } return s; };
      b += wheel(x1) + wheel(x2);
      const px = w * 0.47;
      b += `<path d="M${f(x1)} ${f(y)}L${f(px)} ${f(y)}L${f(w * 0.4)} ${f(h * 0.36)}L${f(x1)} ${f(y)}M${f(px)} ${f(y)}L${f(w * 0.65)} ${f(h * 0.36)}L${f(w * 0.4)} ${f(h * 0.36)}M${f(w * 0.65)} ${f(h * 0.36)}L${f(x2)} ${f(y)}M${f(w * 0.65)} ${f(h * 0.36)}L${f(w * 0.63)} ${f(h * 0.28)}l${f(w * 0.06)} ${f(-h * 0.02)}M${f(w * 0.4)} ${f(h * 0.36)}L${f(w * 0.39)} ${f(h * 0.3)}" stroke="${c}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      b += `<path d="M${f(w * 0.36)} ${f(h * 0.29)}h${f(w * 0.07)}" stroke="#262626" stroke-width="6" stroke-linecap="round"/>` + circ(px, y, R * 0.15, 'none', ' stroke="#262626" stroke-width="3"');
      return svg(w, h, d, b);
    },
    piano(w: number, h: number) {
      const d = [], r = rng(107);
      let b = rect(0, 0, w, h, lin(d, [[0, '#FDF6EC'], [1, '#F2E3CC']]));
      const ky = h * 0.55, n = 14, kw = w / n;
      b += rect(0, ky - h * 0.04, w, h * 0.04, '#7A2E2E');
      for (let i = 0; i < n; i++) b += rect(i * kw, ky, kw - 2, h - ky, '#FFFFFF', ' stroke="#C9C1B4" stroke-width="1"');
      for (let i = 0; i < n - 1; i++) if ([0, 1, 3, 4, 5].includes(i % 7)) b += rect(i * kw + kw * 0.68, ky, kw * 0.62, (h - ky) * 0.6, '#1E1E1E'); // C# D#, F# G# A#
      for (let i = 0; i < 6; i++) { const x = w * (0.12 + i * 0.15), y = h * (0.12 + r() * 0.25); b += ell(x, y + h * 0.1, w * 0.018, h * 0.024, '#2B2B2B', ` transform="rotate(-20 ${f(x)} ${f(y + h * 0.1)})"`) + rect(x + w * 0.014, y - h * 0.02, 2.2, h * 0.12, '#2B2B2B'); }
      return svg(w, h, d, b);
    },
    dog(w: number, h: number, bg = '#FFD84D') {
      const d = [];
      const cx = w * 0.5, cy = h * 0.56, s = Math.min(w, h) * 0.3;
      let b = rect(0, 0, w, h, bg);
      b += ell(cx - s * 0.95, cy - s * 0.15, s * 0.35, s * 0.7, '#7A4B2A', ` transform="rotate(18 ${f(cx - s * 0.95)} ${f(cy - s * 0.15)})"`) + ell(cx + s * 0.95, cy - s * 0.15, s * 0.35, s * 0.7, '#7A4B2A', ` transform="rotate(-18 ${f(cx + s * 0.95)} ${f(cy - s * 0.15)})"`);
      b += ell(cx, cy, s * 0.95, s * 0.88, '#F4F1EA') + ell(cx - s * 0.35, cy - s * 0.25, s * 0.38, s * 0.42, '#7A4B2A');
      b += ell(cx, cy + s * 0.38, s * 0.5, s * 0.36, '#FFFFFF');
      b += circ(cx - s * 0.35, cy - s * 0.2, s * 0.1, '#1F1F1F') + circ(cx + s * 0.35, cy - s * 0.2, s * 0.1, '#1F1F1F') + circ(cx - s * 0.32, cy - s * 0.23, s * 0.03, '#FFFFFF') + circ(cx + s * 0.38, cy - s * 0.23, s * 0.03, '#FFFFFF');
      b += ell(cx, cy + s * 0.15, s * 0.16, s * 0.11, '#1F1F1F') + `<path d="M${f(cx)} ${f(cy + s * 0.26)}v${f(s * 0.12)}M${f(cx - s * 0.22)} ${f(cy + s * 0.36)}q${f(s * 0.22)} ${f(s * 0.16)} ${f(s * 0.44)} 0" stroke="#1F1F1F" stroke-width="${f(s * 0.04)}" fill="none" stroke-linecap="round"/>`;
      b += ell(cx, cy + s * 0.55, s * 0.12, s * 0.16, '#F08080');
      return svg(w, h, d, b);
    },
    lake(w: number, h: number) {
      const d = [], r = rng(109);
      let b = rect(0, 0, w, h, lin(d, [[0, '#0F1C45'], [0.45, '#3F5C9C'], [0.6, '#F0A262'], [0.62, '#F7C27F'], [1, '#1A2A55']]));
      b += path(peaks(r, w, h * 0.62, h * 0.55, h * 0.05, 9) .replace(/Z$/, 'Z'), '#22305A');
      b += rect(0, h * 0.6, w, h * 0.4, lin(d, [[0, '#E8A06A', 0.9], [0.2, '#5470A8'], [1, '#121C3D']]));
      for (let i = 0; i < 18; i++) b += `<path d="M${f(w * (0.3 + r() * 0.4))} ${f(h * (0.62 + r() * 0.35))}h${f(20 + r() * 60)}" stroke="#FFD9A8" stroke-width="1.2" opacity="${f(0.2 + r() * 0.4)}"/>`;
      b += poly([[w * 0.35, h * 0.68], [w * 0.52, h * 0.68], [w * 1.05, h * 0.98], [w * 0.3, h * 1.02]], '#0E1630', ' opacity="0.92"');
      for (let i = 0; i < 6; i++) { const t = i / 6; b += rect(w * (0.36 + t * 0.45), h * (0.68 + t * 0.28), 3 + t * 6, h * (0.03 + t * 0.06), '#0A1024'); }
      return svg(w, h, d, b);
    },
    vbars(w: number, h: number, cols = ['#E6007E', '#00A3E0', '#1B1F5E', '#F06EAA', '#2BC0E4', '#3A0CA3']) {
      const d = [], r = rng(113);
      let b = rect(0, 0, w, h, '#FFFFFF');
      for (let x = -w * 0.02; x < w; ) { const bw = w * (0.04 + r() * 0.1), top = r() < 0.4 ? h * r() * 0.15 : 0; b += rect(x, top, bw, h - top - (r() < 0.3 ? h * 0.08 * r() : 0), cols[Math.floor(r() * cols.length)], ` opacity="${f(0.85 + r() * 0.15)}"`); x += bw * (0.6 + r() * 0.6); }
      return svg(w, h, d, b);
    },
    beach(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, lin(d, [[0, '#5B3C88'], [0.35, '#E76F51'], [0.58, '#F7B267'], [0.6, '#2A9D8F'], [1, '#1F6F8B']]));
      b += circ(w * 0.62, h * 0.5, Math.min(w, h) * 0.12, '#FFE29A');
      b += rect(0, h * 0.585, w, h * 0.04, '#F7B267', ' opacity="0.6"');
      for (let i = 0; i < 10; i++) b += rect(w * (0.55 + (i % 3) * 0.02), h * (0.62 + i * 0.025), w * (0.14 - i * 0.008), 2.5, '#FFE29A', ' opacity="0.7"');
      b += path(`M0 ${f(h * 0.78)}Q${f(w * 0.45)} ${f(h * 0.7)} ${f(w)} ${f(h * 0.86)}L${f(w)} ${f(h)}L0 ${f(h)}Z`, '#F2C27B');
      const px = w * 0.18, py = h * 0.8;
      b += `<path d="M${f(px)} ${f(py)}q${f(w * 0.04)} ${f(-h * 0.25)} ${f(w * 0.1)} ${f(-h * 0.42)}" stroke="#3B2A1A" stroke-width="${f(w * 0.018)}" fill="none" stroke-linecap="round"/>`;
      const tx = px + w * 0.1, ty = py - h * 0.42;
      [[-150, 0.2], [-120, 0.24], [-60, 0.24], [-30, 0.2], [-90, 0.18], [10, 0.16], [-170, 0.15]].forEach(([a, l]) => { b += `<g transform="translate(${f(tx)} ${f(ty)}) rotate(${a + 90})">${path(`M0 0Q${f(h * l * 0.25)} ${f(-h * l * 0.5)} 0 ${f(-h * l)}Q${f(-h * l * 0.08)} ${f(-h * l * 0.5)} 0 0Z`, '#2D4A2B')}</g>`; });
      return svg(w, h, d, b);
    },
    science(w: number, h: number) {
      const d = [];
      const tiles = ['#43AA8B', '#277DA1', '#F9844A', '#F9C74F'];
      let b = '';
      const tw = w / 2, th = h / 2;
      tiles.forEach((c, i) => { b += rect((i % 2) * tw, Math.floor(i / 2) * th, tw, th, c); });
      const s = Math.min(tw, th) * 0.32;
      let x = tw / 2, y = th / 2;
      b += `<g fill="none" stroke="#FFFFFF" stroke-width="${f(s * 0.08)}">${[0, 60, 120].map((a) => `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s)}" ry="${f(s * 0.38)}" transform="rotate(${a} ${f(x)} ${f(y)})"/>`).join('')}</g>` + circ(x, y, s * 0.14, '#FFFFFF');
      x = tw * 1.5; y = th / 2;
      b += path(`M${f(x - s * 0.25)} ${f(y - s)}h${f(s * 0.5)}v${f(s * 0.7)}l${f(s * 0.65)} ${f(s * 1.1)}h${f(-s * 1.8)}l${f(s * 0.65)} ${f(-s * 1.1)}Z`, '#FFFFFF', ' opacity="0.95"') + path(`M${f(x - s * 0.55)} ${f(y + s * 0.3)}h${f(s * 1.1)}l${f(s * 0.32)} ${f(s * 0.5)}h${f(-s * 1.74)}Z`, '#F9C74F') + circ(x - s * 0.1, y + s * 0.1, s * 0.08, '#FFFFFF') + circ(x + s * 0.1, y - s * 0.15, s * 0.06, '#FFFFFF');
      x = tw / 2; y = th * 1.5;
      b += circ(x, y, s * 0.6, '#FFFFFF') + `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s * 1.05)}" ry="${f(s * 0.3)}" fill="none" stroke="#FFFFFF" stroke-width="${f(s * 0.1)}" transform="rotate(-18 ${f(x)} ${f(y)})"/>` + circ(x - s * 0.2, y - s * 0.15, s * 0.1, '#F9844A', ' opacity="0.5"');
      x = tw * 1.5; y = th * 1.5;
      b += circ(x, y - s * 0.25, s * 0.62, '#FFFFFF') + rect(x - s * 0.3, y + s * 0.3, s * 0.6, s * 0.45, '#FFFFFF') + rect(x - s * 0.24, y + s * 0.8, s * 0.48, s * 0.12, '#FFFFFF') + `<path d="M${f(x - s * 0.15)} ${f(y + s * 0.3)}v${f(-s * 0.35)}l${f(s * 0.15)} ${f(-s * 0.2)}l${f(s * 0.15)} ${f(s * 0.2)}v${f(s * 0.35)}" stroke="#F9C74F" stroke-width="${f(s * 0.06)}" fill="none"/>`;
      return svg(w, h, d, b);
    },
    house(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, lin(d, [[0, '#BFE2F5'], [1, '#EAF6FC']])) + rect(0, h * 0.8, w, h * 0.2, '#7DBB5A');
      const x = w * 0.22, y = h * 0.42, hw = w * 0.56, hh = h * 0.4;
      b += rect(x, y, hw, hh, '#F6F1E8') + poly([[x - w * 0.04, y + 2], [x + hw / 2, y - h * 0.25], [x + hw + w * 0.04, y + 2]], '#B4533A') + rect(x + hw * 0.7, y - h * 0.2, hw * 0.08, h * 0.12, '#8E3F2C');
      [[0.12, 0.18], [0.62, 0.18], [0.12, 0.55]].forEach(([u, v]) => { b += rect(x + hw * u, y + hh * v, hw * 0.24, hh * 0.24, '#7EC3E6', ' stroke="#FFFFFF" stroke-width="3"') + `<path d="M${f(x + hw * (u + 0.12))} ${f(y + hh * v)}v${f(hh * 0.24)}M${f(x + hw * u)} ${f(y + hh * (v + 0.12))}h${f(hw * 0.24)}" stroke="#FFFFFF" stroke-width="2"/>`; });
      b += rect(x + hw * 0.6, y + hh * 0.52, hw * 0.2, hh * 0.48, '#6B4A35') + circ(x + hw * 0.76, y + hh * 0.78, 2.5, '#E9C46A');
      b += circ(w * 0.1, h * 0.66, h * 0.12, '#4E9A3D') + rect(w * 0.095, h * 0.7, w * 0.012, h * 0.12, '#6B4A35') + circ(w * 0.9, h * 0.68, h * 0.1, '#5DAA48') + rect(w * 0.895, h * 0.72, w * 0.012, h * 0.1, '#6B4A35');
      b += poly([[x + hw * 0.62, h * 0.82], [x + hw * 0.78, h * 0.82], [x + hw * 0.9, h], [x + hw * 0.5, h]], '#D9CBB4');
      return svg(w, h, d, b);
    },
    avatar(w: number, h: number, bg = '#DCE3EA', fg = '#9AAAB9') {
      const d = [];
      const cx = w / 2, s = Math.min(w, h);
      return svg(w, h, d, rect(0, 0, w, h, bg) + circ(cx, h * 0.4, s * 0.19, fg) + path(`M${f(cx - s * 0.36)} ${f(h)}C${f(cx - s * 0.36)} ${f(h * 0.66)} ${f(cx - s * 0.2)} ${f(h * 0.62)} ${f(cx)} ${f(h * 0.62)}C${f(cx + s * 0.2)} ${f(h * 0.62)} ${f(cx + s * 0.36)} ${f(h * 0.66)} ${f(cx + s * 0.36)} ${f(h)}Z`, fg));
    },
    partyHat(w: number, h: number) {
      const d = [], r = rng(127);
      let b = rect(0, 0, w, h, '#D8C7F6') + confetti(r, w, h, 60, ['#FF5D8F', '#FFD23F', '#3BCEAC', '#0EAD69', '#EE4266', '#540D6E']);
      const cx = w * 0.5, top = h * 0.12, base = h * 0.82, bw = w * 0.32;
      b += `<clipPath id="hat"><polygon points="${f(cx)},${f(top)} ${f(cx + bw / 2)},${f(base)} ${f(cx - bw / 2)},${f(base)}"/></clipPath>`;
      b += poly([[cx, top], [cx + bw / 2, base], [cx - bw / 2, base]], '#FF5D8F');
      b += `<g clip-path="url(#hat)">${[0, 1, 2, 3, 4, 5].map((i) => `<rect x="${f(cx - bw)}" y="${f(top + i * (base - top) / 5.5)}" width="${f(bw * 2)}" height="${f((base - top) / 11)}" fill="#FFD23F" transform="rotate(-18 ${f(cx)} ${f(top + i * (base - top) / 5.5)})"/>`).join('')}</g>`;
      b += circ(cx, top, w * 0.05, '#3BCEAC') + `<rect x="${f(cx - bw / 2 - 4)}" y="${f(base - 6)}" width="${f(bw + 8)}" height="12" rx="6" fill="#540D6E"/>`;
      return svg(w, h, d, b);
    },
    gifts(w: number, h: number, bg = '#FCE4EC') {
      const d = [], r = rng(131);
      let b = rect(0, 0, w, h, bg);
      const cols = [['#EF476F', '#FFD166'], ['#06D6A0', '#FFFFFF'], ['#118AB2', '#FFD166'], ['#FFD166', '#EF476F'], ['#8338EC', '#FFBE0B']];
      const s = Math.min(w, h) * 0.13;
      for (let y = s * 0.4; y < h; y += s * 1.6) for (let x = (Math.round(y / s) % 2) * s * 0.8 + s * 0.2; x < w; x += s * 1.6) {
        const [c, rb] = cols[Math.floor(r() * cols.length)], a = (r() - 0.5) * 24;
        b += `<g transform="rotate(${f(a)} ${f(x + s / 2)} ${f(y + s / 2)})">${rect(x, y, s, s, c)}${rect(x + s * 0.43, y, s * 0.14, s, rb)}${rect(x, y + s * 0.43, s, s * 0.14, rb)}${ell(x + s * 0.4, y - s * 0.06, s * 0.14, s * 0.08, rb)}${ell(x + s * 0.6, y - s * 0.06, s * 0.14, s * 0.08, rb)}</g>`;
      }
      return svg(w, h, d, b);
    },
    balloons(w: number, h: number, bg = '#BDE0FE') {
      const d = [], r = rng(137);
      let b = rect(0, 0, w, h, bg) + confetti(r, w, h, 40, ['#FF006E', '#FFBE0B', '#3A86FF', '#8338EC', '#06D6A0'], 0.8);
      const cols = ['#FF006E', '#FFBE0B', '#3A86FF', '#8338EC', '#06D6A0', '#FB5607'];
      for (let i = 0; i < 9; i++) {
        const x = w * (0.08 + r() * 0.84), y = h * (0.12 + r() * 0.5), R = Math.min(w, h) * (0.07 + r() * 0.05), c = cols[i % cols.length];
        b += `<path d="M${f(x)} ${f(y + R * 1.2)}q${f(R * 0.4)} ${f(h * 0.15)} ${f(-R * 0.2)} ${f(h * 0.4)}" stroke="#555" stroke-width="1" fill="none" opacity="0.6"/>`;
        b += ell(x, y, R, R * 1.2, c) + poly([[x - R * 0.12, y + R * 1.28], [x + R * 0.12, y + R * 1.28], [x, y + R * 1.17]], c) + ell(x - R * 0.35, y - R * 0.45, R * 0.18, R * 0.3, '#FFFFFF', ` opacity="0.45" transform="rotate(-25 ${f(x - R * 0.35)} ${f(y - R * 0.45)})"`);
      }
      return svg(w, h, d, b);
    },
    popper(w: number, h: number) {
      const d = [], r = rng(139);
      let b = rect(0, 0, w, h, lin(d, [[0, '#8DE1D7'], [1, '#5EC8C0']]));
      const x = w * 0.35, y = h * 0.78;
      for (let i = 0; i < 70; i++) { const a = -Math.PI / 4 + (r() - 0.5) * 1.3, t = Math.min(w, h) * (0.15 + r() * 0.65); const px = x + Math.cos(a) * t, py = y + Math.sin(a) * t * 1.1 - t * 0.2; b += `<rect x="${f(px)}" y="${f(py)}" width="5" height="10" rx="1" fill="${['#0E9F6E', '#34D399', '#065F46', '#FFFFFF', '#FBBF24'][i % 5]}" transform="rotate(${f(r() * 360)} ${f(px)} ${f(py)})"/>`; }
      b += `<g transform="rotate(-40 ${f(x)} ${f(y)})">${poly([[x - w * 0.06, y], [x + w * 0.06, y], [x, y + h * 0.28]], '#10B981')}${rect(x - w * 0.065, y - 6, w * 0.13, 10, '#047857')}${[0.3, 0.55, 0.8].map((t) => `<path d="M${f(x - w * 0.06 * (1 - t))} ${f(y + h * 0.28 * t)}h${f(w * 0.12 * (1 - t))}" stroke="#A7F3D0" stroke-width="3"/>`).join('')}</g>`;
      return svg(w, h, d, b);
    },
    sunset(w: number, h: number) {
      const d = [];
      return svg(w, h, d, rect(0, 0, w, h, lin(d, [[0, '#0B2E59'], [0.5, '#2A6F97'], [0.8, '#F2B661'], [1, '#F79D65']])) + rect(0, h * 0.78, w, 2, '#FFE8B0', ' opacity="0.8"'));
    },
    balloonPattern(w: number, h: number) {
      const d = [], r = rng(149);
      let b = rect(0, 0, w, h, '#FFFFFF');
      const cols = ['#FF7AA2', '#FFD166', '#06D6A0', '#4CC9F0', '#F77F00', '#9B5DE5'];
      for (let i = 0; i < 12; i++) {
        const x = w * (0.06 + (i % 6) * 0.17 + r() * 0.04), y = h * (0.35 + Math.floor(i / 6) * 0.35 + r() * 0.1), R = Math.min(w, h) * 0.12, c = cols[i % cols.length], id = 'bp' + i;
        b += `<clipPath id="${id}"><ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(R)}" ry="${f(R * 1.15)}"/></clipPath>` + ell(x, y, R, R * 1.15, c);
        b += `<g clip-path="url(#${id})" stroke="#FFFFFF" stroke-width="${f(R * 0.09)}" fill="none" opacity="0.8">${i % 3 === 0 ? [0, 1, 2, 3].map((k) => `<path d="M${f(x - R)} ${f(y - R * 0.6 + k * R * 0.45)}l${f(R * 0.25)} ${f(-R * 0.2)}l${f(R * 0.25)} ${f(R * 0.2)}l${f(R * 0.25)} ${f(-R * 0.2)}l${f(R * 0.25)} ${f(R * 0.2)}l${f(R * 0.25)} ${f(-R * 0.2)}l${f(R * 0.25)} ${f(R * 0.2)}l${f(R * 0.25)} ${f(-R * 0.2)}l${f(R * 0.25)} ${f(R * 0.2)}"/>`).join('') : i % 3 === 1 ? [0, 1, 2, 3, 4].map((k) => `<circle cx="${f(x - R * 0.6 + (k % 3) * R * 0.6)}" cy="${f(y - R * 0.5 + Math.floor(k / 2) * R * 0.5)}" r="${f(R * 0.12)}" fill="#FFFFFF" stroke="none"/>`).join('') : [0, 1, 2].map((k) => `<path d="M${f(x - R)} ${f(y - R * 0.4 + k * R * 0.45)}q${f(R * 0.5)} ${f(-R * 0.3)} ${f(R)} 0t${f(R)} 0"/>`).join('')}</g>`;
        b += `<path d="M${f(x)} ${f(y + R * 1.15)}q${f(R * 0.3)} ${f(R * 0.8)} 0 ${f(R * 1.6)}" stroke="#888" stroke-width="1" fill="none"/>`;
      }
      return svg(w, h, d, b);
    },
    boxes(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, '#E9E4DA') + rect(0, h * 0.84, w, h * 0.16, '#B79E7E');
      const box = (x, y, bw, bh) => rect(x, y, bw, bh, '#C9A273', ' stroke="#A78457" stroke-width="2"') + rect(x + bw * 0.42, y, bw * 0.16, bh * 0.45, '#E8D3A6') + rect(x + bw * 0.1, y + bh * 0.62, bw * 0.34, bh * 0.2, '#FFFFFF', ' opacity="0.9"');
      b += box(w * 0.12, h * 0.52, w * 0.34, h * 0.32) + box(w * 0.48, h * 0.58, w * 0.3, h * 0.26) + box(w * 0.2, h * 0.24, w * 0.26, h * 0.28) + box(w * 0.5, h * 0.36, w * 0.22, h * 0.22);
      b += circ(w * 0.84, h * 0.7, h * 0.05, 'none', ' stroke="#8A8A8A" stroke-width="4"') + `<path d="M${f(w * 0.84)} ${f(h * 0.75)}v${f(h * 0.08)}l${f(w * 0.015)} 0M${f(w * 0.84)} ${f(h * 0.79)}h${f(w * 0.015)}" stroke="#8A8A8A" stroke-width="4" fill="none"/>`;
      return svg(w, h, d, b);
    },
    building(w: number, h: number) {
      const d = [], r = rng(151);
      let b = rect(0, 0, w, h, lin(d, [[0, '#A7D3F2'], [1, '#E3F1FA']]));
      const x = w * 0.18, bw = w * 0.64, top = h * 0.1;
      b += rect(x, top, bw, h - top, '#F4F4F2');
      const fl = 7, fh = (h - top) / fl;
      for (let k = 0; k < fl; k++) for (let i = 0; i < 4; i++) {
        const wx = x + bw * 0.06 + i * bw * 0.235, wy = top + k * fh + fh * 0.18;
        b += rect(wx, wy, bw * 0.17, fh * 0.55, r() < 0.3 ? '#F7D9A8' : '#6FA8D6') + rect(wx - 3, wy + fh * 0.55, bw * 0.17 + 6, fh * 0.1, '#9AA6AE');
      }
      b += circ(w * 0.08, h * 0.86, h * 0.11, '#4E9A3D') + circ(w * 0.92, h * 0.88, h * 0.1, '#5DAA48') + rect(0, h * 0.95, w, h * 0.05, '#7DA86A');
      return svg(w, h, d, b);
    },
    fans(w: number, h: number) {
      const d = [];
      let b = rect(0, 0, w, h, '#E63B2E');
      const fan = (x, y, R, cols) => { let s = ''; const n = 24; for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; s += poly([[x, y], [x + Math.cos(a0) * R, y + Math.sin(a0) * R], [x + Math.cos(a1) * R, y + Math.sin(a1) * R]], cols[i % cols.length]); } return s + circ(x, y, R * 0.08, '#FFFFFF'); };
      b += fan(w * 0.72, h * 0.3, h * 0.45, ['#F94144', '#FFFFFF', '#43AA8B', '#F9C74F', '#277DA1', '#F3722C']) + fan(w * 0.95, h * 0.9, h * 0.38, ['#F8961E', '#FFFFFF', '#E63B2E', '#90BE6D']) + fan(w * 0.45, h * 1.0, h * 0.3, ['#FFFFFF', '#F9C74F', '#43AA8B', '#F94144']);
      return svg(w, h, d, b);
    },
    eid(w: number, h: number) {
      const d = [], r = rng(157);
      let b = rect(0, 0, w, h, lin(d, [[0, '#0B2A3C'], [0.6, '#123B52'], [1, '#1D5468']]));
      b += stars(r, w, h, 120, 0.7);
      const mx = w * 0.72, my = h * 0.2, R = Math.min(w, h) * 0.12;
      b += `<mask id="moon"><rect width="${f(w)}" height="${f(h)}" fill="#FFFFFF"/>${circ(mx + R * 0.45, my - R * 0.18, R * 0.9, '#000000')}</mask>` + circ(mx, my, R, '#F2C14E', ' mask="url(#moon)"') + circ(mx, my, R * 1.6, rad(d, [[0, '#F2C14E', 0.25], [1, '#F2C14E', 0]]), ' mask="url(#moon)"');
      const lantern = (x, len, s) => {
        let o = `<path d="M${f(x)} 0V${f(len)}" stroke="#D4A643" stroke-width="1.5"/>`;
        const y = len;
        o += circ(x, y + s * 1.2, s * 1.8, rad(d, [[0, '#FFD166', 0.45], [1, '#FFD166', 0]]));
        o += poly([[x - s * 0.35, y], [x + s * 0.35, y], [x + s * 0.6, y + s * 0.35], [x - s * 0.6, y + s * 0.35]], '#D4A643');
        o += poly([[x - s * 0.6, y + s * 0.35], [x + s * 0.6, y + s * 0.35], [x + s * 0.75, y + s * 1.5], [x, y + s * 2.1], [x - s * 0.75, y + s * 1.5]], '#F4B942', ' stroke="#B8862B" stroke-width="1.5"');
        o += `<path d="M${f(x)} ${f(y + s * 0.35)}V${f(y + s * 2.1)}M${f(x - s * 0.37)} ${f(y + s * 0.35)}L${f(x - s * 0.4)} ${f(y + s * 1.8)}M${f(x + s * 0.37)} ${f(y + s * 0.35)}L${f(x + s * 0.4)} ${f(y + s * 1.8)}" stroke="#B8862B" stroke-width="1.2"/>`;
        return o + poly([[x - s * 0.2, y + s * 2.05], [x + s * 0.2, y + s * 2.05], [x, y + s * 2.5]], '#D4A643');
      };
      b += lantern(w * 0.18, h * 0.2, Math.min(w, h) * 0.06) + lantern(w * 0.32, h * 0.32, Math.min(w, h) * 0.045) + lantern(w * 0.08, h * 0.38, Math.min(w, h) * 0.04);
      const ay = h * 0.78;
      let arch = `M0 ${f(h)}V${f(ay)}`;
      for (let i = 0; i < 5; i++) { const x0 = (i / 5) * w, x1 = ((i + 1) / 5) * w, mxx = (x0 + x1) / 2; arch += `L${f(x0 + w * 0.02)} ${f(ay)}Q${f(x0 + w * 0.02)} ${f(ay - h * 0.1)} ${f(mxx)} ${f(ay - h * 0.14)}Q${f(x1 - w * 0.02)} ${f(ay - h * 0.1)} ${f(x1 - w * 0.02)} ${f(ay)}L${f(x1)} ${f(ay)}`; }
      b += path(arch + `V${f(h)}Z`, '#081C28', ' opacity="0.9"');
      return svg(w, h, d, b);
    },
    ornamentFrame(w: number, h: number, o?: { c?: string; bg?: string; c2?: string }) {
      const d = [];
      const c = (o && o.c) || '#B8964C', c2 = (o && o.c2) || c;
      let b = (o && o.bg === 'none') ? '' : rect(0, 0, w, h, (o && o.bg) || '#FBF7EF');
      const m = Math.min(w, h) * 0.05;
      b += `<rect x="${f(m)}" y="${f(m)}" width="${f(w - 2 * m)}" height="${f(h - 2 * m)}" fill="none" stroke="${c}" stroke-width="2"/><rect x="${f(m * 1.35)}" y="${f(m * 1.35)}" width="${f(w - 2.7 * m)}" height="${f(h - 2.7 * m)}" fill="none" stroke="${c}" stroke-width="0.8"/>`;
      const corner = (x, y, sx, sy) => {
        const s = Math.min(w, h) * 0.16;
        return `<g transform="translate(${f(x)} ${f(y)}) scale(${sx} ${sy})" fill="none" stroke="${c2}" stroke-width="1.4" stroke-linecap="round"><path d="M0 ${f(s)}C0 ${f(s * 0.4)} ${f(s * 0.4)} 0 ${f(s)} 0"/><path d="M${f(s * 0.15)} ${f(s * 0.85)}C${f(s * 0.2)} ${f(s * 0.45)} ${f(s * 0.45)} ${f(s * 0.2)} ${f(s * 0.85)} ${f(s * 0.15)}"/><path d="M${f(s * 0.3)} ${f(s * 0.3)}c${f(s * 0.12)} ${f(-s * 0.18)} ${f(s * 0.32)} ${f(-s * 0.12)} ${f(s * 0.22)} ${f(s * 0.05)}c${f(-s * 0.08)} ${f(s * 0.12)} ${f(-s * 0.2)} ${f(s * 0.02)} ${f(-s * 0.12)} ${f(-s * 0.08)}"/><path d="M${f(s * 0.3)} ${f(s * 0.3)}c${f(-s * 0.18)} ${f(s * 0.12)} ${f(-s * 0.12)} ${f(s * 0.32)} ${f(s * 0.05)} ${f(s * 0.22)}c${f(s * 0.12)} ${f(-s * 0.08)} ${f(s * 0.02)} ${f(-s * 0.2)} ${f(-s * 0.08)} ${f(-s * 0.12)}"/>${circ(s * 0.3, s * 0.3, s * 0.03, c2, ' stroke="none"')}</g>`;
      };
      const k = m * 1.7;
      b += corner(k, k, 1, 1) + corner(w - k, k, -1, 1) + corner(k, h - k, 1, -1) + corner(w - k, h - k, -1, -1);
      return svg(w, h, d, b);
    },
    guilloche(w: number, h: number, c = '#2F5F7F') {
      const d = [];
      let b = rect(0, 0, w, h, '#FFFFFF');
      const m = Math.min(w, h) * 0.035, band = Math.min(w, h) * 0.09;
      const wave = (x0, y0, x1, y1, amp, n, ph) => { let s = ''; const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L; for (let i = 0; i <= 120; i++) { const t = i / 120, wv = Math.sin(t * n * Math.PI * 2 + ph) * amp; const x = x0 + (x1 - x0) * t - uy * wv, y = y0 + (y1 - y0) * t + ux * wv; s += (i ? 'L' : 'M') + f(x) + ' ' + f(y); } return s; };
      let p = '';
      const sides = [[m + band / 2, m + band / 2, w - m - band / 2, m + band / 2], [w - m - band / 2, m + band / 2, w - m - band / 2, h - m - band / 2], [w - m - band / 2, h - m - band / 2, m + band / 2, h - m - band / 2], [m + band / 2, h - m - band / 2, m + band / 2, m + band / 2]];
      sides.forEach(([x0, y0, x1, y1]) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L / (band * 0.9)); for (let k = 0; k < 7; k++) p += wave(x0, y0, x1, y1, band * 0.42, n, (k / 7) * Math.PI * 2); });
      b += `<path d="${p}" fill="none" stroke="${c}" stroke-width="0.6" opacity="0.85"/>`;
      b += `<rect x="${f(m)}" y="${f(m)}" width="${f(w - 2 * m)}" height="${f(h - 2 * m)}" fill="none" stroke="${c}" stroke-width="1.5"/><rect x="${f(m + band)}" y="${f(m + band)}" width="${f(w - 2 * m - 2 * band)}" height="${f(h - 2 * m - 2 * band)}" fill="none" stroke="${c}" stroke-width="1.5"/><rect x="${f(m + band + 6)}" y="${f(m + band + 6)}" width="${f(w - 2 * m - 2 * band - 12)}" height="${f(h - 2 * m - 2 * band - 12)}" fill="none" stroke="#C8A15A" stroke-width="0.8"/>`;
      return svg(w, h, d, b);
    },
    triangles(w: number, h: number, c = '#2F6BFF', c2 = '#FFFFFF') {
      const d = [], r = rng(163);
      let b = rect(0, 0, w, h, c);
      const s = w / 3;
      for (let y = 0; y < h; y += s) for (let x = 0; x < w; x += s) {
        const k = Math.floor(r() * 5);
        if (k === 0) b += poly([[x, y], [x + s, y], [x, y + s]], c2);
        else if (k === 1) b += poly([[x + s, y], [x + s, y + s], [x, y + s]], c2);
        else if (k === 2) b += poly([[x, y], [x + s, y + s], [x, y + s]], c2);
        else if (k === 3) b += poly([[x, y], [x + s, y], [x + s / 2, y + s / 2]], c2);
      }
      return svg(w, h, d, b);
    },
    scallop(w: number, h: number, o?: { c?: string; bg?: string }) {
      const d = [], r = rng(167);
      const c = (o && o.c) || '#EE6C3B';
      let b = rect(0, 0, w, h, c);
      const R = Math.min(w, h) * 0.022, m = R * 2.2;
      b += rect(m, m, w - 2 * m, h - 2 * m, (o && o.bg) || '#F6F1E3');
      for (let x = m; x <= w - m; x += R * 2) b += circ(x, m, R, (o && o.bg) || '#F6F1E3') + circ(x, h - m, R, (o && o.bg) || '#F6F1E3');
      for (let y = m; y <= h - m; y += R * 2) b += circ(m, y, R, (o && o.bg) || '#F6F1E3') + circ(w - m, y, R, (o && o.bg) || '#F6F1E3');
      b += `<rect x="${f(m * 2)}" y="${f(m * 2)}" width="${f(w - 4 * m)}" height="${f(h - 4 * m)}" fill="none" stroke="${c}" stroke-width="1.5" stroke-dasharray="6 5"/>`;
      for (let i = 0; i < 14; i++) { const x = m * 3 + r() * (w - 6 * m), y = m * 3 + r() * (h - 6 * m); if (Math.abs(x - w / 2) < w * 0.3 && Math.abs(y - h / 2) < h * 0.35) continue; b += `<path d="M${f(x)} ${f(y - 6)}l1.8 4.2 4.5.4-3.4 3 1 4.4-3.9-2.3-3.9 2.3 1-4.4-3.4-3 4.5-.4z" fill="${['#F2C14E', '#3BB8A8', '#EE6C3B'][i % 3]}" opacity="0.8"/>`; }
      return svg(w, h, d, b);
    },
    starBorder(w: number, h: number, o?: { c?: string; c2?: string; bg?: string }) {
      const d = [];
      const c = (o && o.c) || '#1F6E5A', c2 = (o && o.c2) || '#C9A44C', bg = (o && o.bg) || '#FCFAF4';
      let b = rect(0, 0, w, h, bg);
      const band = Math.min(w, h) * 0.085, m = Math.min(w, h) * 0.03;
      b += rect(m, m, w - 2 * m, band, c) + rect(m, h - m - band, w - 2 * m, band, c) + rect(m, m, band, h - 2 * m, c) + rect(w - m - band, m, band, h - 2 * m, c);
      const star = (x, y, s) => `<g transform="translate(${f(x)} ${f(y)})"><rect x="${f(-s / 2)}" y="${f(-s / 2)}" width="${f(s)}" height="${f(s)}" fill="none" stroke="${c2}" stroke-width="1.2"/><rect x="${f(-s / 2)}" y="${f(-s / 2)}" width="${f(s)}" height="${f(s)}" fill="none" stroke="${c2}" stroke-width="1.2" transform="rotate(45)"/>${circ(0, 0, s * 0.14, c2)}</g>`;
      const s = band * 0.55, step = band * 0.95;
      for (let x = m + band / 2; x <= w - m - band / 2 + 1; x += step) b += star(x, m + band / 2, s) + star(x, h - m - band / 2, s);
      for (let y = m + band / 2 + step; y < h - m - band / 2 - step / 2; y += step) b += star(m + band / 2, y, s) + star(w - m - band / 2, y, s);
      b += `<rect x="${f(m + band + 5)}" y="${f(m + band + 5)}" width="${f(w - 2 * m - 2 * band - 10)}" height="${f(h - 2 * m - 2 * band - 10)}" fill="none" stroke="${c2}" stroke-width="1.5"/>`;
      return svg(w, h, d, b);
    },
    coast(w: number, h: number) {
      const d = [], r = rng(173);
      let b = rect(0, 0, w, h, lin(d, [[0, '#9ED4F0'], [0.4, '#4FB0D9'], [1, '#13698F']]));
      b += path(`M${f(w * 0.45)} 0C${f(w * 0.55)} ${f(h * 0.2)} ${f(w * 0.35)} ${f(h * 0.45)} ${f(w * 0.5)} ${f(h * 0.6)}C${f(w * 0.6)} ${f(h * 0.75)} ${f(w * 0.45)} ${f(h * 0.9)} ${f(w * 0.55)} ${f(h)}L${f(w)} ${f(h)}L${f(w)} 0Z`, lin(d, [[0, '#4F8F3A'], [1, '#2E5E2A']], 0, 0, 1, 0));
      for (let i = 0; i < 20; i++) b += circ(w * (0.6 + r() * 0.4), r() * h, Math.min(w, h) * (0.02 + r() * 0.04), ['#3E7A33', '#5DA046', '#2C5A26'][i % 3], ' opacity="0.8"');
      b += path(`M${f(w * 0.45)} 0C${f(w * 0.55)} ${f(h * 0.2)} ${f(w * 0.35)} ${f(h * 0.45)} ${f(w * 0.5)} ${f(h * 0.6)}C${f(w * 0.6)} ${f(h * 0.75)} ${f(w * 0.45)} ${f(h * 0.9)} ${f(w * 0.55)} ${f(h)}`, 'none', ' stroke="#F6EBD0" stroke-width="5" opacity="0.8"');
      return svg(w, h, d, b);
    },
    islandMap(w: number, h: number) {
      const d = [], r = rng(179);
      let b = rect(0, 0, w, h, '#F3EBDD');
      const blob = (x, y, s) => { let p = ''; for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2, rr = s * (0.7 + r() * 0.5); p += (i ? 'L' : 'M') + f(x + Math.cos(a) * rr * 1.4) + ' ' + f(y + Math.sin(a) * rr); } return path(p + 'Z', '#D7CDB8', ' stroke="#A89C84" stroke-width="1"'); };
      b += blob(w * 0.3, h * 0.35, Math.min(w, h) * 0.13) + blob(w * 0.62, h * 0.55, Math.min(w, h) * 0.17) + blob(w * 0.82, h * 0.25, Math.min(w, h) * 0.07);
      b += `<path d="M${f(w * 0.3)} ${f(h * 0.35)}Q${f(w * 0.45)} ${f(h * 0.6)} ${f(w * 0.62)} ${f(h * 0.55)}T${f(w * 0.82)} ${f(h * 0.25)}" stroke="#B5523B" stroke-width="1.5" stroke-dasharray="4 4" fill="none"/>` + circ(w * 0.3, h * 0.35, 3, '#B5523B') + circ(w * 0.62, h * 0.55, 3, '#B5523B') + circ(w * 0.82, h * 0.25, 3, '#B5523B');
      const cx = w * 0.15, cy = h * 0.8, s = Math.min(w, h) * 0.07;
      b += poly([[cx, cy - s], [cx + s * 0.2, cy], [cx, cy + s], [cx - s * 0.2, cy]], '#6B5E4A') + poly([[cx - s, cy], [cx, cy - s * 0.2], [cx + s, cy], [cx, cy + s * 0.2]], '#A89C84');
      return svg(w, h, d, b);
    },
    hibiscus(w: number, h: number) {
      const d = [];
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.42;
      let b = '';
      for (let i = 0; i < 5; i++) b += `<g transform="rotate(${i * 72} ${f(cx)} ${f(cy)})">${path(`M${f(cx)} ${f(cy)}C${f(cx - R * 0.7)} ${f(cy - R * 0.4)} ${f(cx - R * 0.5)} ${f(cy - R * 1.05)} ${f(cx)} ${f(cy - R)}C${f(cx + R * 0.5)} ${f(cy - R * 1.05)} ${f(cx + R * 0.7)} ${f(cy - R * 0.4)} ${f(cx)} ${f(cy)}Z`, rad(d, [[0, '#FFE08A'], [0.35, '#F25C3B'], [1, '#D7263D']], 0.5, 1, 1))}</g>`;
      b += `<path d="M${f(cx)} ${f(cy)}l${f(R * 0.35)} ${f(-R * 0.45)}" stroke="#F7C948" stroke-width="3"/>` + circ(cx + R * 0.35, cy - R * 0.45, 4, '#F7C948');
      return svg(w, h, d, b);
    },
    jellyfish(w: number, h: number) {
      const d = [], r = rng(181);
      let b = rect(0, 0, w, h, lin(d, [[0, '#0B3C6F'], [1, '#021529']]));
      for (let i = 0; i < 50; i++) b += circ(r() * w, r() * h, 0.6 + r() * 1.2, '#9CC9F5', ` opacity="${f(0.2 + r() * 0.4)}"`);
      const jf = (x, y, s, c) => {
        let o = '';
        for (let i = 0; i < 7; i++) { const tx = x - s * 0.7 + i * s * 0.23; o += `<path d="M${f(tx)} ${f(y)}q${f(s * 0.2)} ${f(s * 0.6)} 0 ${f(s * 1.1)}t0 ${f(s * 1.1)}" stroke="${c}" stroke-width="${f(s * 0.04)}" fill="none" opacity="0.6"/>`; }
        o += path(`M${f(x - s)} ${f(y)}C${f(x - s)} ${f(y - s * 1.3)} ${f(x + s)} ${f(y - s * 1.3)} ${f(x + s)} ${f(y)}Q${f(x)} ${f(y + s * 0.25)} ${f(x - s)} ${f(y)}Z`, rad(d, [[0, '#FFE1C7'], [0.6, c], [1, c, 0.7]], 0.5, 0.3, 0.8));
        return `<g filter="url(#glow)">${o}</g>`;
      };
      d.push('<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>');
      b += jf(w * 0.55, h * 0.35, Math.min(w, h) * 0.25, '#FF8A3D') + jf(w * 0.25, h * 0.62, Math.min(w, h) * 0.12, '#FFB067');
      return svg(w, h, d, b);
    },
    cityMap(w: number, h: number) {
      const d = [], r = rng(191);
      let b = rect(0, 0, w, h, '#DADDE0');
      b += `<g transform="rotate(-28 ${f(w / 2)} ${f(h / 2)})">`;
      const s = Math.min(w, h) * 0.16;
      for (let y = -h; y < h * 2; y += s) for (let x = -w; x < w * 2; x += s) b += rect(x + 5, y + 5, s - 10, s - 10, ['#C7CBCF', '#BFC4C9', '#CED2D5'][Math.floor(r() * 3)]);
      b += '</g>';
      b += `<path d="M0 ${f(h * 0.75)}Q${f(w * 0.5)} ${f(h * 0.55)} ${f(w)} ${f(h * 0.62)}" stroke="#FFFFFF" stroke-width="9" fill="none"/>`;
      return svg(w, h, d, b);
    },
    /** A round emblem (a logo placeholder): a ring with an open book. */
    emblem(w: number, h: number, c = '#1F4E79') {
      const s = Math.min(w, h), cx = w / 2, cy = h / 2;
      let b = circ(cx, cy, s * 0.47, 'none', ` stroke="${c}" stroke-width="${f(s * 0.03)}"`) + circ(cx, cy, s * 0.4, 'none', ` stroke="${c}" stroke-width="${f(s * 0.01)}"`);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b += circ(cx + Math.cos(a) * s * 0.435, cy + Math.sin(a) * s * 0.435, s * 0.008, c); }
      b += path(`M${f(cx)} ${f(cy - s * 0.08)}C${f(cx - s * 0.08)} ${f(cy - s * 0.14)} ${f(cx - s * 0.18)} ${f(cy - s * 0.14)} ${f(cx - s * 0.24)} ${f(cy - s * 0.11)}V${f(cy + s * 0.14)}C${f(cx - s * 0.18)} ${f(cy + s * 0.11)} ${f(cx - s * 0.08)} ${f(cy + s * 0.11)} ${f(cx)} ${f(cy + s * 0.17)}C${f(cx + s * 0.08)} ${f(cy + s * 0.11)} ${f(cx + s * 0.18)} ${f(cy + s * 0.11)} ${f(cx + s * 0.24)} ${f(cy + s * 0.14)}V${f(cy - s * 0.11)}C${f(cx + s * 0.18)} ${f(cy - s * 0.14)} ${f(cx + s * 0.08)} ${f(cy - s * 0.14)} ${f(cx)} ${f(cy - s * 0.08)}Z`, 'none', ` stroke="${c}" stroke-width="${f(s * 0.018)}" stroke-linejoin="round"`);
      b += `<path d="M${f(cx)} ${f(cy - s * 0.08)}V${f(cy + s * 0.17)}" stroke="${c}" stroke-width="${f(s * 0.014)}"/>`;
      b += path(`M${f(cx)} ${f(cy - s * 0.3)}l${f(s * 0.03)} ${f(s * 0.07)} ${f(s * 0.075)} ${f(s * 0.006)}-${f(s * 0.057)} ${f(s * 0.05)} ${f(s * 0.018)} ${f(s * 0.074)}-${f(s * 0.066)}-${f(s * 0.04)}-${f(s * 0.066)} ${f(s * 0.04)} ${f(s * 0.018)}-${f(s * 0.074)}-${f(s * 0.057)}-${f(s * 0.05)} ${f(s * 0.075)}-${f(s * 0.006)}z`, c);
      return svg(w, h, [], b);
    },
    /** Soft abstract shapes for headers: circles and arcs in a palette. */
    shapes(w: number, h: number, cols: string[], bg = 'none', seed = 7) {
      const d = [], r = rng(seed);
      let b = bg === 'none' ? '' : rect(0, 0, w, h, bg);
      for (let i = 0; i < 9; i++) {
        const x = r() * w, y = r() * h, s = Math.min(w, h) * (0.15 + r() * 0.35), c = cols[i % cols.length], k = i % 3;
        if (k === 0) b += circ(x, y, s / 2, c, ' opacity="0.9"');
        else if (k === 1) b += `<path d="M${f(x - s / 2)} ${f(y)}a${f(s / 2)} ${f(s / 2)} 0 0 1 ${f(s)} 0" fill="none" stroke="${c}" stroke-width="${f(s * 0.12)}" stroke-linecap="round"/>`;
        else b += `<rect x="${f(x)}" y="${f(y)}" width="${f(s * 0.6)}" height="${f(s * 0.6)}" fill="${c}" transform="rotate(${f(r() * 90)} ${f(x)} ${f(y)})" opacity="0.85"/>`;
      }
      return svg(w, h, d, b);
    },
    /** Waves for the top or bottom of a page. */
    waves(w: number, h: number, cols: string[], flip = false) {
      const d = [];
      let b = '';
      cols.forEach((c, i) => {
        const y = h * (0.25 + i * (0.6 / cols.length));
        let p = `M0 ${f(y)}`;
        for (let k = 0; k < 4; k++) p += `Q${f((k + 0.5) * w / 4)} ${f(y + (k % 2 ? 1 : -1) * h * 0.18)} ${f((k + 1) * w / 4)} ${f(y)}`;
        b += path(p + `L${f(w)} ${f(h)}L0 ${f(h)}Z`, c);
      });
      return svg(w, h, d, flip ? `<g transform="translate(0 ${f(h)}) scale(1 -1)">${b}</g>` : b);
    },
    dots(w: number, h: number, c: string, step = 14, rr = 1.6) {
      let b = '';
      for (let y = step / 2; y < h; y += step) for (let x = step / 2; x < w; x += step) b += circ(x, y, rr, c);
      return svg(w, h, [], b);
    },
  };
}
