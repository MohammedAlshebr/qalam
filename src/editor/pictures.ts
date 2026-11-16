/* Qalam — pictures (Insert › Pictures), like Microsoft Word.
 *
 * A picture is a drawing object: <span class="shape" data-shape="picture"><span class="pic-box"><img></span></span>,
 * so it shares everything with shapes (handles, rotation, wrapping, order, align, Word export). New pictures are
 * "In Line with Text" like in Word; Layout Options / Wrap Text make them float with Square, Tight, Through,
 * Top and Bottom, Behind Text or In Front of Text wrapping (the page layout flows the text around them).
 * Picture settings (data-*): crop="l,t,r,b" (fractions of the original), bright / contrast (-100…100),
 * sat (saturation %, 100 = normal), recolor (gray | sepia | wash | bw), transp (%), pgeo (round | oval | diag),
 * line / lw / dash (border), shadow (1 | c), reflect (1), soft (soft edge, px), lockar (0 = aspect ratio free).
 * Plain <img> elements that reach the document (paste, old files) are adopted into this form by normalize(). */
namespace App {
  const U = App.util, t = App.t, el = U.el;
  const E = () => App.editor;
  const S = () => App.shapes;
  const L = () => App.layout;
  const num = (v, d) => (v == null || v === '' || isNaN(+v) ? d : +v);
  const r2 = (v) => U.round(v, 2);
  const RECOLORS = ['gray', 'sepia', 'wash', 'bw'];
  const pending = new WeakSet();

  const P = {
    cropping: null,

    STYLES: [
      { id: 'simpleWhite', ar: 'إطار بسيط، أبيض', en: 'Simple Frame, White', de: 'Einfacher Rahmen, weiß', line: '#FFFFFF', lw: 8, shadow: '1' },
      { id: 'beveledMatte', ar: 'إطار مطفأ، أبيض', en: 'Beveled Matte, White', de: 'Abgeschrägter matter Rahmen, weiß', line: '#FFFFFF', lw: 13, shadow: 'c' },
      { id: 'metalFrame', ar: 'إطار معدني', en: 'Metal Frame', de: 'Metallrahmen', line: '#A6A6A6', lw: 7 },
      { id: 'dropShadow', ar: 'مستطيل مع ظل', en: 'Drop Shadow Rectangle', de: 'Rechteck mit Schlagschatten', shadow: '1' },
      { id: 'roundedDiagonal', ar: 'زوايا قطرية مستديرة، أبيض', en: 'Rounded Diagonal Corner, White', de: 'Diagonal abgerundete Ecken, weiß', pgeo: 'diag', line: '#FFFFFF', lw: 7, shadow: '1' },
      { id: 'simpleBlack', ar: 'إطار بسيط، أسود', en: 'Simple Frame, Black', de: 'Einfacher Rahmen, schwarz', line: '#000000', lw: 6 },
      { id: 'thickBlack', ar: 'إطار سميك مطفأ، أسود', en: 'Thick Matte, Black', de: 'Breiter matter Rahmen, schwarz', line: '#262626', lw: 14, shadow: 'c' },
      { id: 'roundedRect', ar: 'مستطيل مستدير', en: 'Rounded Rectangle', de: 'Abgerundetes Rechteck', pgeo: 'round' },
      { id: 'softEdge', ar: 'مستطيل بحواف ناعمة', en: 'Soft Edge Rectangle', de: 'Rechteck mit weichen Kanten', soft: 14 },
      { id: 'reflected', ar: 'مستطيل مستدير منعكس', en: 'Reflected Rounded Rectangle', de: 'Abgerundetes Rechteck mit Spiegelung', pgeo: 'round', reflect: '1' },
      { id: 'centerShadow', ar: 'مستطيل مع ظل مركزي', en: 'Center Shadow Rectangle', de: 'Rechteck mit zentriertem Schatten', shadow: 'c' },
      { id: 'ovalBlack', ar: 'شكل بيضاوي، أسود', en: 'Oval, Black', de: 'Oval, schwarz', pgeo: 'oval', line: '#262626', lw: 6, shadow: '1' },
    ],

    target() { const s = S().current(); return s && S().isPicture(s) ? s : null; },
    imgOf: (sh) => sh.querySelector('img'),
    crop(sh) {
      const a = (sh.dataset.crop || '').split(',').map(Number);
      return [0, 1, 2, 3].map((i) => (isFinite(a[i]) ? Math.min(0.98, Math.max(0, a[i])) : 0));
    },

    /* ---------------- drawing ---------------- */
    filterOf(sh) {
      const f = [];
      const br = num(sh.dataset.bright, 0), ct = num(sh.dataset.contrast, 0), sat = num(sh.dataset.sat, 100), rc = sh.dataset.recolor;
      if (br) f.push(`brightness(${U.round(1 + br / 100, 3)})`);
      if (ct) f.push(`contrast(${U.round(1 + ct / 100, 3)})`);
      if (sat !== 100) f.push(`saturate(${U.round(sat / 100, 3)})`);
      if (rc === 'gray') f.push('grayscale(1)');
      else if (rc === 'sepia') f.push('sepia(0.9)');
      else if (rc === 'wash') f.push('contrast(0.32) brightness(1.62)');
      else if (rc === 'bw') f.push('grayscale(1) contrast(6)');
      return f.join(' ');
    },
    render(sh) {
      let box = sh.querySelector(':scope > .pic-box');
      if (!box) { box = document.createElement('span'); box.className = 'pic-box'; sh.insertBefore(box, sh.firstChild); }
      const img = P.imgOf(sh);
      if (img && img.parentNode !== box) box.appendChild(img);
      const { w, h } = S().size(sh);
      const [cl, ct, cr, cb] = P.crop(sh);
      const iw = w / Math.max(0.02, 1 - cl - cr), ih = h / Math.max(0.02, 1 - ct - cb);
      if (img) {
        img.setAttribute('draggable', 'false');
        Object.assign(img.style, { width: r2(iw) + 'px', height: r2(ih) + 'px', left: r2(-cl * iw) + 'px', top: r2(-ct * ih) + 'px' });
        img.style.filter = P.filterOf(sh);
        img.style.opacity = num(sh.dataset.transp, 0) ? String(U.round(1 - num(sh.dataset.transp, 0) / 100, 3)) : '';
        if (sh.dataset.autosize && !pending.has(img)) {
          if (img.complete && img.naturalWidth) setTimeout(() => P.autosize(sh), 0);
          else { pending.add(img); img.addEventListener('load', () => P.autosize(sh), { once: true }); }
        }
      }
      const fl = S().flips(sh);
      box.style.transform = fl.h || fl.v ? `scale(${fl.h ? -1 : 1},${fl.v ? -1 : 1})` : '';
      const geo = sh.dataset.pgeo || '', rr = r2(Math.min(w, h) * 0.12);
      box.style.borderRadius = geo === 'oval' ? '50%' : geo === 'round' ? rr + 'px' : geo === 'diag' ? `${rr}px 0` : '';
      const bc = sh.dataset.line, bw = num(sh.dataset.lw, 0), line = bc && bc !== 'none' && bw > 0;
      const dash = { dot: 'dotted', sqdot: 'dotted', dash: 'dashed', dashdot: 'dashed', longdash: 'dashed' }[sh.dataset.dash] || 'solid';
      box.style.outline = line ? `${r2(bw)}px ${dash} ${bc}` : '';
      box.style.outlineOffset = line ? r2(-bw / 2) + 'px' : '';
      const sd = sh.dataset.shadow;
      box.style.boxShadow = sd === '1' ? '4px 4px 8px rgba(0,0,0,.45)' : sd === 'c' ? '0 0 12px rgba(0,0,0,.55)' : '';
      box.style.setProperty('-webkit-box-reflect', sh.dataset.reflect === '1' ? 'below 2px linear-gradient(transparent 55%, rgba(255,255,255,.38))' : '');
      const soft = num(sh.dataset.soft, 0);
      const mask = soft > 0 ? `linear-gradient(to right, transparent, #000 ${soft}px, #000 calc(100% - ${soft}px), transparent), linear-gradient(to bottom, transparent, #000 ${soft}px, #000 calc(100% - ${soft}px), transparent)` : '';
      box.style.setProperty('-webkit-mask-image', mask);
      box.style.setProperty('mask-image', mask);
      box.style.setProperty('-webkit-mask-composite', mask ? 'source-in' : '');
      box.style.setProperty('mask-composite', mask ? 'intersect' : '');
    },
    /** Pictures whose size was not known yet (still loading): use the real proportions. */
    autosize(sh) {
      const img = P.imgOf(sh);
      if (!img || !img.naturalWidth || !sh.dataset.autosize) return;
      delete sh.dataset.autosize;
      let w = parseFloat(sh.style.width) || img.naturalWidth, h = (w * img.naturalHeight) / img.naturalWidth;
      const g = L().g;
      if (g) { if (w > g.CW) { h *= g.CW / w; w = g.CW; } if (h > g.CH) { w *= g.CH / h; h = g.CH; } }
      sh.style.width = r2(w) + 'px';
      sh.style.height = r2(h) + 'px';
      S().render(sh);
      L().schedule();
      S().updateUI();
    },

    /* ---------------- creating ---------------- */
    /** A picture object around an <img> (the img is moved in by the caller or by render()). */
    fromImg(img) {
      const sh = document.createElement('span');
      sh.className = 'shape';
      sh.setAttribute('contenteditable', 'false');
      sh.dataset.shape = 'picture';
      sh.dataset.wrap = 'inline';
      sh.dataset.z = String(S().nextZ());
      let w = parseFloat(img.style.width) || +img.getAttribute('width') || 0;
      let h = parseFloat(img.style.height) || +img.getAttribute('height') || 0;
      if (img.naturalWidth) {
        if (!w && !h) { w = img.naturalWidth; h = img.naturalHeight; }
        else if (w && !h) h = (w * img.naturalHeight) / img.naturalWidth;
        else if (!w && h) w = (h * img.naturalWidth) / img.naturalHeight;
      }
      if (!w || !h) { sh.dataset.autosize = '1'; w = w || 240; h = h || w * 0.75; }
      const g = L().g;
      if (g) { if (w > g.CW) { h *= g.CW / w; w = g.CW; } if (h > g.CH) { w *= g.CH / h; h = g.CH; } }
      sh.style.width = r2(w) + 'px';
      sh.style.height = r2(h) + 'px';
      if (img.style.border) { sh.dataset.line = '#000000'; sh.dataset.lw = '1'; } // Qalam 1.0 picture border
      ['style', 'width', 'height', 'class'].forEach((a) => img.removeAttribute(a));
      img.setAttribute('draggable', 'false');
      const box = document.createElement('span');
      box.className = 'pic-box';
      sh.appendChild(box);
      return sh;
    },
    /** Turn loose <img> elements of the document into picture objects (keeps their place in the text). */
    adopt(root) {
      root.querySelectorAll('img').forEach((img) => {
        if (img.closest('.shape')) return;
        const sh = P.fromImg(img);
        img.replaceWith(sh);
        sh.querySelector('.pic-box').appendChild(img);
        S().render(sh);
      });
    },
    /** A validated picture from pasted or loaded HTML. */
    rebuild(src) {
      const im = src.querySelector('img'), url = im && im.getAttribute('src');
      if (!url || !/^(data:image\/|blob:|https?:)/i.test(url)) return null;
      const img = document.createElement('img');
      img.setAttribute('src', url);
      if (im.getAttribute('alt')) img.setAttribute('alt', im.getAttribute('alt').slice(0, 2000));
      const sh = P.fromImg(img);
      const w = parseFloat(src.style.width), h = parseFloat(src.style.height);
      if (w > 0 && h > 0) { sh.style.width = r2(w) + 'px'; sh.style.height = r2(h) + 'px'; delete sh.dataset.autosize; }
      const g = (k) => src.getAttribute('data-' + k);
      if (S().WRAPS.includes(g('wrap'))) sh.dataset.wrap = g('wrap');
      ['rot', 'z', 'bright', 'contrast', 'sat', 'transp', 'lw', 'soft', 'distl', 'distr', 'distt', 'distb'].forEach((k) => { const v = parseFloat(g(k)); if (isFinite(v) && Math.abs(v) < 100000) sh.dataset[k] = String(U.round(v, 3)); });
      if (/^h?v?$/.test(g('flip') || '') && g('flip')) sh.dataset.flip = g('flip');
      if (/^[\d.]+(,[\d.]+){3}$/.test(g('crop') || '')) sh.dataset.crop = g('crop');
      if (RECOLORS.includes(g('recolor'))) sh.dataset.recolor = g('recolor');
      if (/^(round|oval|diag)$/.test(g('pgeo') || '')) sh.dataset.pgeo = g('pgeo');
      if (/^#[0-9a-f]{6}$/i.test(g('line') || '') || g('line') === 'none') sh.dataset.line = g('line');
      if (/^[a-z]{1,10}$/.test(g('dash') || '')) sh.dataset.dash = g('dash');
      if (/^(1|c)$/.test(g('shadow') || '')) sh.dataset.shadow = g('shadow');
      if (g('reflect') === '1') sh.dataset.reflect = '1';
      if (g('lockar') === '0') sh.dataset.lockar = '0';
      if (src.style.left) sh.style.left = r2(parseFloat(src.style.left) || 0) + 'px';
      if (src.style.top) sh.style.top = r2(parseFloat(src.style.top) || 0) + 'px';
      ['data-vrel', 'data-py'].forEach((a) => { const v = src.getAttribute(a); if (v && /^[-\w.]{1,16}$/.test(v)) sh.setAttribute(a, v); });
      sh.querySelector('.pic-box').appendChild(img);
      S().render(sh);
      return sh;
    },

    /* ---------------- changing ---------------- */
    look(fn) { if (P.target()) S().apply(fn); },
    reset() {
      const sh = P.target();
      if (!sh) return;
      S().apply((x) => {
        ['crop', 'bright', 'contrast', 'sat', 'recolor', 'transp', 'pgeo', 'line', 'lw', 'dash', 'shadow', 'reflect', 'soft', 'rot', 'flip'].forEach((k) => delete x.dataset[k]);
        const img = P.imgOf(x);
        if (img && img.naturalWidth) {
          let w = img.naturalWidth, h = img.naturalHeight;
          const g = L().g;
          if (g) { if (w > g.CW) { h *= g.CW / w; w = g.CW; } if (h > g.CH) { w *= g.CH / h; h = g.CH; } }
          const b = S().box(x);
          S().setBox(x, { x: b.x, y: b.y, w, h });
        }
      });
    },
    preset(style) {
      S().apply((x) => {
        ['pgeo', 'line', 'lw', 'shadow', 'reflect', 'soft', 'dash'].forEach((k) => delete x.dataset[k]);
        ['pgeo', 'line', 'shadow', 'reflect'].forEach((k) => { if (style[k]) x.dataset[k] = style[k]; });
        if (style.lw) x.dataset.lw = String(style.lw);
        if (style.soft) x.dataset.soft = String(style.soft);
      });
    },
    /** Replace the picture, keeping its place, width and formatting (Change Picture). */
    async change() {
      const sh = P.target();
      if (!sh) return;
      const files = await App.files.pickLocal('image/*', false);
      if (!files || !files[0]) return;
      const it = await App.images.prepare(files[0]);
      if (!it || !sh.isConnected) return;
      S().apply((x) => {
        const img = P.imgOf(x);
        img.setAttribute('src', it.src);
        delete x.dataset.crop;
        const b = S().box(x);
        S().setBox(x, { x: b.x, y: b.y, w: b.w, h: it.h && it.w ? (b.w * it.h) / it.w : b.h });
      });
    },
    altText() {
      const sh = P.target();
      if (!sh) return;
      const img = P.imgOf(sh);
      const ta = el('textarea', { class: 'inp', rows: '4', style: { width: '100%', height: 'auto', padding: '6px 8px' } });
      ta.value = img.getAttribute('alt') || '';
      App.ui.dialog({
        title: t('cmd.picAltText'), width: 420,
        body: el('div', { class: 'form' }, el('p', { class: 'muted', text: t('pic.altHint') }), ta),
        buttons: [{ label: t('dlg.ok'), primary: true, action: () => S().apply(() => { if (ta.value.trim()) img.setAttribute('alt', ta.value.trim()); else img.removeAttribute('alt'); }) }, { label: t('dlg.cancel'), cancel: true }],
      });
    },
    /** Word's Position gallery: float with Square wrapping at one of nine places on the page. */
    position(row, col) {
      const sh = S().current();
      if (!sh) return;
      if (!S().TEXT_WRAPS.has(S().wrap(sh))) S().setWrap('square');
      S().align(['left', 'center', 'right'][col]);
      S().align(['top', 'middle', 'bottom'][row]);
    },

    /* ---------------- crop ---------------- */
    startCrop() {
      const sh = P.target();
      if (!sh) return;
      if (P.cropping === sh) { P.endCrop(); return; }
      P.cropping = sh;
      App.history.before();
      S().updateUI();
      E().updateState();
    },
    endCrop() {
      if (!P.cropping) return;
      P.cropping = null;
      App.history.commit();
      S().updateUI();
      L().schedule();
      E().updateState();
    },

    /* ---------------- gallery panels (ribbon menus) ---------------- */
    thumb(sh, apply, extra?) {
      const img = P.imgOf(sh);
      const d = el('span', { class: 'pt-img', style: extra || {} });
      if (img) d.appendChild(el('img', { src: img.getAttribute('src'), alt: '', draggable: 'false', style: apply }));
      return d;
    },
    grid(cells, cols, cls?) {
      const g = el('div', { class: 'pic-grid ' + (cls || ''), style: { gridTemplateColumns: `repeat(${cols}, auto)` } });
      cells.forEach((c) => g.appendChild(c));
      return g;
    },
    cell(content, title, on, action) {
      return el('button', { class: 'pic-cell' + (on ? ' on' : ''), title, onclick: () => { App.ui.closeAll(); action(); } }, content);
    },
    correctionsPanel() {
      const sh = P.target();
      const box = el('div', { class: 'pic-panel' });
      if (!sh) return box;
      box.appendChild(el('div', { class: 'mhead', text: t('pic.brightContrast') }));
      const cells = [];
      const vals = [-40, -20, 0, 20, 40];
      vals.forEach((ct) => vals.forEach((br) => {
        const f = `${br ? `brightness(${1 + br / 100}) ` : ''}${ct ? `contrast(${1 + ct / 100})` : ''}`.trim();
        const label = t('pic.bcLabel', { b: (br > 0 ? '+' : '') + br, c: (ct > 0 ? '+' : '') + ct });
        cells.push(P.cell(P.thumb(sh, { filter: f || 'none' }), label, num(sh.dataset.bright, 0) === br && num(sh.dataset.contrast, 0) === ct,
          () => P.look((x) => { if (br) x.dataset.bright = String(br); else delete x.dataset.bright; if (ct) x.dataset.contrast = String(ct); else delete x.dataset.contrast; })));
      }));
      box.appendChild(P.grid(cells, 5));
      return box;
    },
    colorPanel() {
      const sh = P.target();
      const box = el('div', { class: 'pic-panel' });
      if (!sh) return box;
      box.appendChild(el('div', { class: 'mhead', text: t('pic.saturation') }));
      box.appendChild(P.grid([0, 33, 66, 100, 200, 300, 400].map((v) => P.cell(P.thumb(sh, { filter: `saturate(${v / 100})` }), t('pic.satLabel', { n: v }), num(sh.dataset.sat, 100) === v && !sh.dataset.recolor,
        () => P.look((x) => { delete x.dataset.recolor; if (v === 100) delete x.dataset.sat; else x.dataset.sat = String(v); }))), 7));
      box.appendChild(el('div', { class: 'mhead', text: t('pic.recolor') }));
      const opts = [['', 'none'], ['gray', 'grayscale(1)'], ['sepia', 'sepia(0.9)'], ['wash', 'contrast(0.32) brightness(1.62)'], ['bw', 'grayscale(1) contrast(6)']];
      box.appendChild(P.grid(opts.map(([k, f]) => P.cell(P.thumb(sh, { filter: f }), t('pic.recolor.' + (k || 'none')), (sh.dataset.recolor || '') === k,
        () => P.look((x) => { if (k) x.dataset.recolor = k; else delete x.dataset.recolor; }))), 5));
      return box;
    },
    transparencyPanel() {
      const sh = P.target();
      const box = el('div', { class: 'pic-panel' });
      if (!sh) return box;
      box.appendChild(el('div', { class: 'mhead', text: t('cmd.picTransparency') }));
      box.appendChild(P.grid([0, 15, 30, 50, 65, 80, 95].map((v) => P.cell(P.thumb(sh, { opacity: String(1 - v / 100) }, { background: 'repeating-conic-gradient(#ddd 0% 25%, #fff 0% 50%) 50% / 10px 10px' }), t('pic.transpLabel', { n: v }), num(sh.dataset.transp, 0) === v,
        () => P.look((x) => { if (v) x.dataset.transp = String(v); else delete x.dataset.transp; }))), 7));
      return box;
    },
    stylesPanel() {
      const sh = P.target();
      const box = el('div', { class: 'pic-panel' });
      if (!sh) return box;
      box.appendChild(el('div', { class: 'mhead', text: t('cmd.picStyle') }));
      box.appendChild(P.grid(P.STYLES.map((st) => {
        const frame: Record<string, string> = { borderRadius: st.pgeo === 'oval' ? '50%' : st.pgeo === 'round' ? '6px' : st.pgeo === 'diag' ? '6px 0' : '', outline: st.line ? `${Math.max(1.5, st.lw / 3)}px solid ${st.line}` : '', outlineOffset: st.line ? `-${Math.max(1, st.lw / 6)}px` : '', boxShadow: st.shadow === '1' ? '2px 2px 4px rgba(0,0,0,.45)' : st.shadow === 'c' ? '0 0 6px rgba(0,0,0,.55)' : '' };
        if (st.soft) frame.webkitMaskImage = 'radial-gradient(closest-side, #000 60%, transparent)';
        return P.cell(P.thumb(sh, {}, frame), st[App.i18n.lang] || st.en, false, () => P.preset(st));
      }), 4, 'styles'));
      return box;
    },
    positionPanel() {
      const box = el('div', { class: 'pic-panel' });
      const sh = S().current();
      box.appendChild(el('div', { class: 'mhead', text: t('wrap.inline') }));
      box.appendChild(el('button', { class: 'pos-cell inline' + (sh && S().wrap(sh) === 'inline' ? ' on' : ''), title: t('wrap.inline'), html: App.icon('wrapInline'), onclick: () => { App.ui.closeAll(); S().setWrap('inline'); } }));
      box.appendChild(el('div', { class: 'mhead', text: t('pic.withWrapping') }));
      const cells = [];
      const names = [['topLeft', 'topCenter', 'topRight'], ['middleLeft', 'middleCenter', 'middleRight'], ['bottomLeft', 'bottomCenter', 'bottomRight']];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
        const ic = `<svg class="ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.2"><rect x="3.5" y="2.5" width="13" height="15"/><path d="M5.5 5h9M5.5 7.5h9M5.5 10h9M5.5 12.5h9M5.5 15h9" opacity=".4"/><rect x="${5 + c * 3.2}" y="${4 + r * 4}" width="3.4" height="3.6" fill="currentColor" stroke="none"/></svg>`;
        cells.push(el('button', { class: 'pos-cell', title: t('pos.' + names[r][c]), html: ic, onclick: () => { App.ui.closeAll(); P.position(r, c); } }));
      }
      box.appendChild(P.grid(cells, 3));
      return box;
    },
    /** Layout Options: the quick wrapping chooser (button beside the selected object, and Wrap Text). */
    layoutPanel() {
      const box = el('div', { class: 'pic-panel layout-panel' });
      const sh = S().current();
      const cur = sh ? S().wrap(sh) : '';
      const btn = (w) => el('button', { class: 'lo-cell' + (cur === w ? ' on' : ''), title: t('wrap.' + w), html: App.icon('wrap' + w[0].toUpperCase() + w.slice(1)), onclick: () => { App.ui.closeAll(); S().setWrap(w); } });
      box.append(el('div', { class: 'mhead', text: t('cmd.layoutOptions') }), el('div', { class: 'lo-sub', text: t('wrap.inline') }), el('div', { class: 'lo-row' }, btn('inline')),
        el('div', { class: 'lo-sub', text: t('pic.withWrapping') }), el('div', { class: 'lo-row' }, ['square', 'tight', 'through', 'topBottom', 'behind', 'front'].map(btn)));
      return box;
    },
  };
  export const pictures = P;

  /* ---------------- commands ---------------- */
  const pic = () => !!P.target();
  const picOrHF = () => !!P.target() || !!(App.images && App.images.selected);
  App.commands.registerAll({
    picChange: { label: 'cmd.picChange', icon: 'picChange', enabled: pic, run: () => P.change() },
    imgReset: { label: 'cmd.imgReset', icon: 'imgReset', enabled: picOrHF, run: () => { if (P.target()) P.reset(); else if (App.images.selected) App.images.update((img) => { img.style.width = Math.min(img.naturalWidth || 300, L().g.CW) + 'px'; img.style.removeProperty('height'); }); } },
    imgDelete: { label: 'cmd.imgDelete', icon: 'trash', enabled: picOrHF, run: () => { if (P.target()) S().remove(P.target()); else App.images.remove(); } },
    imgBorder: { label: 'cmd.imgBorder', icon: 'imgBorder', enabled: pic, active: () => { const s = P.target(); return !!s && !!s.dataset.line && s.dataset.line !== 'none'; }, run: () => P.look((x) => { if (x.dataset.line && x.dataset.line !== 'none') { delete x.dataset.line; delete x.dataset.lw; } else { x.dataset.line = '#000000'; x.dataset.lw = '1'; } }) },
    imgWidth: { label: 'cmd.imgWidth', icon: 'expand', enabled: pic, run: (pct) => { const sh = P.target(); if (sh) S().setSize('w', (L().g.CW * (pct || 100)) / 100); } },
    picCorrections: { label: 'cmd.picCorrections', tip: 'tip.picCorrections', icon: 'picCorrections', enabled: pic, run: () => {} },
    picColor: { label: 'cmd.picColor', tip: 'tip.picColor', icon: 'picColor', enabled: pic, run: () => {} },
    picTransparency: { label: 'cmd.picTransparency', tip: 'tip.picTransparency', icon: 'picTransparency', enabled: pic, run: () => {} },
    picStyle: { label: 'cmd.picStyle', tip: 'tip.picStyle', icon: 'picStyle', enabled: pic, run: () => {} },
    picBorder: { label: 'cmd.picBorder', tip: 'tip.picBorder', icon: 'imgBorder', enabled: pic, run: (c) => P.look((x) => { x.dataset.line = c ? c : 'none'; if (c && !num(x.dataset.lw, 0)) x.dataset.lw = '1.33'; }) },
    picEffects: { label: 'cmd.picEffects', icon: 'effects', enabled: pic, run: () => {} },
    picShadow: { label: 'pic.shadow', icon: 'effects', enabled: pic, run: (v) => P.look((x) => { if (v) x.dataset.shadow = v; else delete x.dataset.shadow; }) },
    picReflect: { label: 'pic.reflection', icon: 'effects', enabled: pic, run: (v) => P.look((x) => { if (v) x.dataset.reflect = '1'; else delete x.dataset.reflect; }) },
    picSoft: { label: 'pic.softEdges', icon: 'effects', enabled: pic, run: (v) => P.look((x) => { if (v) x.dataset.soft = String(v); else delete x.dataset.soft; }) },
    picAltText: { label: 'cmd.picAltText', tip: 'tip.picAltText', icon: 'altText', enabled: pic, run: () => P.altText() },
    picCrop: { label: 'cmd.picCrop', tip: 'tip.picCrop', icon: 'crop', enabled: pic, active: () => !!P.cropping, run: () => P.startCrop() },
    objPosition: { label: 'cmd.objPosition', tip: 'tip.objPosition', icon: 'objPosition', enabled: () => !!S().current(), run: () => {} },
    layoutOptions: { label: 'cmd.layoutOptions', icon: 'wrapSquare', enabled: () => !!S().current(), run: () => {} },
  });
}
