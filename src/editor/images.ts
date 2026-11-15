/* Qalam — inserting pictures (file, paste, drag & drop). In the document a picture becomes a picture object
 * (see pictures.ts); this module still selects/resizes plain images inside headers and footers. */
namespace App {
  const U = App.util, Sel = App.sel;
  const E = () => App.editor;
  const MAX_PX = 2000; // larger images are downscaled on insert to keep documents light

  const I = {
    selected: null,
    overlay: null,

    init() {
      const ov = (this.overlay = U.el('div', { class: 'img-overlay' }));
      ov.hidden = true;
      ['nw', 'ne', 'sw', 'se'].forEach((c) => {
        const h = U.el('div', { class: 'img-handle h-' + c });
        h.addEventListener('mousedown', (e) => this.startResize(e, c));
        ov.appendChild(h);
      });
      document.getElementById('overlay').appendChild(ov);
      const pos = U.rafThrottle(() => this.position());
      App.on('layout', pos);
      App.on('zoom', pos);
      App.on('change', pos);
    },

    pick() {
      App.files.pickLocal('image/*', true).then((files) => { if (files && files.length) I.insertFiles(files); });
    },

    prepare(file) {
      return U.readFile(file, 'dataURL').then((src) => new Promise<{ src: string; w: number; h: number }>((res) => {
        const im = new Image();
        im.onload = () => {
          let w = im.naturalWidth, h = im.naturalHeight;
          if (Math.max(w, h) > MAX_PX && !/svg/.test(file.type)) {
            const s = MAX_PX / Math.max(w, h);
            w = Math.round(w * s); h = Math.round(h * s);
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(im, 0, 0, w, h);
            src = c.toDataURL(/png|gif/.test(file.type) ? 'image/png' : 'image/jpeg', 0.9);
          }
          res({ src, w, h });
        };
        im.onerror = () => res(null);
        im.src = src;
      }));
    },

    async insertFiles(files) {
      const items = [];
      for (const f of files) { const it = await I.prepare(f); if (it) items.push(it); }
      if (!items.length) return;
      const g = App.layout.g, maxW = g ? g.CW : 600, maxH = g ? g.CH : 900;
      E().change(() => {
        E().insertHTML(items.map((it) => {
          let w = it.w, h = it.h || it.w * 0.75;
          if (w > maxW) { h *= maxW / w; w = maxW; }
          if (h > maxH) { w *= maxH / h; h = maxH; }
          return `<img src="${it.src}" style="width:${Math.round(w)}px;height:${Math.round(h)}px">`;
        }).join(''));
      });
      // like Word: the inserted picture is selected (Picture Format tab)
      const srcs = new Set(items.map((it) => it.src));
      const fresh = Array.from(E().activeRoot().querySelectorAll('.shape img')).filter((im) => srcs.has(im.getAttribute('src')));
      const last = fresh.length && fresh[fresh.length - 1].closest('.shape');
      if (last && App.shapes) App.shapes.select(last);
    },

    select(img) {
      if (this.selected && this.selected !== img) this.selected.classList.remove('q-selected');
      this.selected = img;
      img.classList.add('q-selected');
      const r = document.createRange();
      r.selectNode(img);
      Sel.select(r);
      this.position();
      E().updateState();
    },

    deselect() {
      if (this.selected) this.selected.classList.remove('q-selected');
      this.selected = null;
      if (this.overlay) this.overlay.hidden = true;
      if (E().el) E().updateState && E().updateState();
    },

    position() {
      const img = this.selected;
      if (!img) return;
      if (!img.isConnected) { this.deselect(); return; }
      const z = App.layout.view === 'web' ? 1 : App.layout.zoom;
      const dr = document.getElementById('docroot').getBoundingClientRect();
      const r = img.getBoundingClientRect();
      Object.assign(this.overlay.style, {
        left: (r.left - dr.left) / z + 'px', top: (r.top - dr.top) / z + 'px',
        width: r.width / z + 'px', height: r.height / z + 'px',
      });
      this.overlay.hidden = false;
    },

    startResize(e, corner) {
      e.preventDefault();
      e.stopPropagation();
      const img = this.selected;
      if (!img) return;
      App.history.before();
      const z = App.layout.view === 'web' ? 1 : App.layout.zoom;
      const startX = e.clientX;
      const w0 = img.getBoundingClientRect().width / z;
      const rtlFlip = 1;
      const sign = (corner.includes('e') ? 1 : -1) * rtlFlip;
      const maxW = App.layout.g ? App.layout.g.CW : 2000;
      document.body.classList.add('resizing');
      const move = (ev) => {
        const w = U.clamp(w0 + (sign * (ev.clientX - startX)) / z, 16, maxW);
        img.style.width = Math.round(w) + 'px';
        img.style.removeProperty('height');
        img.removeAttribute('width');
        img.removeAttribute('height');
        this.position();
      };
      const up = () => {
        document.removeEventListener('mousemove', move);
        document.removeEventListener('mouseup', up);
        document.body.classList.remove('resizing');
        App.history.commit();
        App.layout.paginate();
        this.select(img);
      };
      document.addEventListener('mousemove', move);
      document.addEventListener('mouseup', up);
    },

    handleKey(e) {
      const img = this.selected;
      if (!img) return false;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        this.remove();
        return true;
      }
      if (e.key === 'Escape') { this.deselect(); Sel.caret(img.parentNode, Array.from(img.parentNode.childNodes).indexOf(img) + 1); return true; }
      return false;
    },

    remove() {
      const img = this.selected;
      if (!img) return;
      this.deselect();
      E().change(() => {
        const p = img.parentNode, idx = Array.from(p.childNodes).indexOf(img);
        img.remove();
        if (!p.firstChild) p.appendChild(document.createElement('br'));
        Sel.caret(p, Math.min(idx, p.childNodes.length));
      });
    },

    update(fn) {
      const img = this.selected;
      if (!img) return;
      E().change(() => fn(img), { focus: false });
      this.select(img);
    },
  };
  export const images = I;

  const hasImg = () => !!I.selected;
  App.commands.registerAll({
    picture: { label: 'cmd.picture', tip: 'tip.picture', icon: 'picture', run: () => I.pick() },
    imgReset: { label: 'cmd.imgReset', icon: 'imgReset', enabled: hasImg, run: () => I.update((img) => { img.style.width = Math.min(img.naturalWidth || 300, App.layout.g.CW) + 'px'; img.style.removeProperty('height'); }) },
    imgWidth: { label: 'cmd.imgWidth', icon: 'expand', enabled: hasImg, run: (pct) => I.update((img) => { img.style.width = Math.round((App.layout.g.CW * (pct || 100)) / 100) + 'px'; img.style.removeProperty('height'); }) },
    imgBorder: { label: 'cmd.imgBorder', icon: 'imgBorder', enabled: hasImg, active: () => !!(I.selected && I.selected.style.border), run: () => I.update((img) => { if (img.style.border) img.style.removeProperty('border'); else img.style.border = '1px solid #000'; }) },
    imgDelete: { label: 'cmd.imgDelete', icon: 'trash', enabled: hasImg, run: () => I.remove() },
  });
}
