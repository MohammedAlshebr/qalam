/* Qalam — undo / redo.
 * Snapshot based: each step stores the clean document HTML, header/footer, page settings and comments,
 * plus the selection. Typing is grouped (a step is committed after a short pause).
 * Programmatic changes go through App.editor.change(fn), which calls before() and commit(). */
namespace App {
  const H = {
    stack: [],
    index: -1,
    savedIndex: 0,
    pending: false,
    limit: 300,
    _timer: null,

    snapshot() {
      return {
        html: App.editor.getHTML(),
        header: App.doc.header || '',
        footer: App.doc.footer || '',
        settings: JSON.stringify(App.doc.settings),
        comments: JSON.stringify(App.doc.comments || {}),
        sel: App.sel.serialize(),
        eq: App.equations ? App.equations.mark() : null, // the caret in an equation being edited
      };
    },

    same(a, b) {
      return a && b && a.html === b.html && a.header === b.header && a.footer === b.footer && a.settings === b.settings && a.comments === b.comments;
    },

    reset() {
      clearTimeout(H._timer);
      H.pending = false;
      H.stack = [H.snapshot()];
      H.index = 0;
      H.savedIndex = 0;
      App.emit('history');
      App.emit('dirty');
    },

    /** Call before a programmatic change: flushes pending typing and remembers the selection. */
    before() {
      if (H.pending) H.commit();
      const cur = H.stack[H.index];
      if (cur) { cur.sel = App.sel.serialize() || cur.sel; cur.eq = App.equations ? App.equations.mark() : null; }
    },

    /** Call after a change. Returns true when a new undo step was created. */
    commit() {
      clearTimeout(H._timer);
      H.pending = false;
      const snap = H.snapshot();
      const cur = H.stack[H.index];
      if (H.same(cur, snap)) { cur.sel = snap.sel || cur.sel; cur.eq = snap.eq; App.emit('dirty'); return false; }
      H.stack.length = H.index + 1;
      H.stack.push(snap);
      if (H.stack.length > H.limit) { H.stack.shift(); H.savedIndex--; }
      H.index = H.stack.length - 1;
      App.emit('history');
      App.emit('dirty');
      return true;
    },

    /** Called on every keystroke: groups typing into one undo step. */
    typing() {
      const first = !H.pending;
      H.pending = true;
      clearTimeout(H._timer);
      H._timer = setTimeout(H.commit, 700);
      if (first) { App.emit('history'); App.emit('dirty'); }
    },

    canUndo: () => H.pending || H.index > 0,
    canRedo: () => !H.pending && H.index < H.stack.length - 1,

    undo() {
      if (H.pending) H.commit();
      if (H.index <= 0) return;
      H.index--;
      H.restore(H.stack[H.index]);
    },

    redo() {
      if (H.pending) H.commit();
      if (H.index >= H.stack.length - 1) return;
      H.index++;
      H.restore(H.stack[H.index]);
    },

    restore(s) {
      if (App.editor.hfActive) App.layout.exitHF(true);
      if (App.editor.noteActive && App.notes) App.notes.exit(true);
      if (App.shapes) { App.shapes.exitText(true); App.shapes.deselect(); }
      if (App.equations) App.equations.exit(null, true);
      App.doc.settings = JSON.parse(s.settings);
      App.doc.header = s.header;
      App.doc.footer = s.footer;
      App.doc.comments = JSON.parse(s.comments || '{}'); // before setHTML: normalize drops anchors without data
      App.editor.setHTML(s.html);
      App.layout.applySettings();
      App.editor.focus(false);
      App.sel.deserialize(s.sel);
      if (App.equations && s.eq) App.equations.restoreMark(s.eq); // back into the equation, as in Word
      App.editor.updateState();
      App.emit('history');
      App.emit('dirty');
      App.emit('change', { undo: true });
    },

    isDirty: () => H.pending || H.index !== H.savedIndex,
    markSaved() {
      if (H.pending) H.commit();
      H.savedIndex = H.index;
      App.emit('dirty');
    },
  };
  export const history = H;

  // Edit › Undo from the macOS menu while typing in a text box (e.g. a comment) undoes the typing in that box
  const inField = () => { const a = document.activeElement; return !!a && (a.tagName === 'TEXTAREA' || (a.tagName === 'INPUT' && /^(text|search|)$/.test((a as HTMLInputElement).type))); };
  App.commands.registerAll({
    undo: { label: 'cmd.undo', icon: 'undo', shortcut: 'Mod+Z', run: () => (inField() ? document.execCommand('undo') : H.undo()), enabled: () => H.canUndo() || inField() },
    redo: { label: 'cmd.redo', icon: 'redo', shortcut: ['Mod+Y', 'Mod+Shift+Z'], run: () => (inField() ? document.execCommand('redo') : H.redo()), enabled: () => H.canRedo() || inField() },
  });
}
