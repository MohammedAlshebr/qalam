/* Qalam — command registry & keyboard shortcuts.
 *
 * Every action in the app is a command:
 *   App.commands.register('bold', {
 *     label: 'cmd.bold',            // i18n key (shown in ribbon / menus / tooltips)
 *     tip: 'tip.bold',              // optional i18n key for the tooltip description
 *     icon: 'bold',                 // App.icons name
 *     shortcut: 'Mod+B',            // Mod = Cmd on macOS, Ctrl elsewhere
 *     run(arg) { ... },             // what it does
 *     active(state) { ... },        // optional: is the toggle "on"? (state = editor format state)
 *     enabled(state) { ... },       // optional: is it available?
 *     value(state) { ... },         // optional: current value (for combo boxes)
 *   });
 *   App.commands.exec('bold');
 *
 * The ribbon, context menu, native macOS menus and shortcuts all call commands by id. */
namespace App {
  /** One action of the app (see the description at the top of this file). */
  export interface Command {
    id?: string;
    label?: string; tip?: string; icon?: string; shortcut?: string | string[]; arg?: any;
    run: (arg?: any) => any;
    active?: (s?: EditorState) => boolean;
    enabled?: (s?: EditorState) => boolean;
    value?: (s?: EditorState) => any;
    [key: string]: any;
  }
  const cmds: Record<string, Command> = {};
  const keymap = {}; // normalized combo -> [{id, arg}]
  const guards = []; // (id, state) => false blocks a command in the current situation
  const arounds = []; // (id, command, arg) => true when it has run the command its own way

  const KEY_ALIASES = {
    '=': 'Equal', '+': 'Equal', '-': 'Minus', '[': 'BracketLeft', ']': 'BracketRight', ',': 'Comma',
    '.': 'Period', '/': 'Slash', ';': 'Semicolon', "'": 'Quote', '`': 'Backquote', '\\': 'Backslash',
    '>': 'Period', '<': 'Comma', '*': 'Digit8', Space: 'Space', Enter: 'Enter', Tab: 'Tab', Esc: 'Escape',
    Escape: 'Escape', Backspace: 'Backspace', Delete: 'Delete', Up: 'ArrowUp', Down: 'ArrowDown',
    Left: 'ArrowLeft', Right: 'ArrowRight', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown',
  };

  function splitCombo(combo) {
    let key, rest;
    if (combo.endsWith('++')) { key = '+'; rest = combo.slice(0, -2); }
    else { const i = combo.lastIndexOf('+'); key = i >= 0 ? combo.slice(i + 1) : combo; rest = i >= 0 ? combo.slice(0, i) : ''; }
    return { key, mods: rest.split('+').filter(Boolean).map((s) => s.toLowerCase()) };
  }

  /** 'Mod+Shift+S' -> 'mod+shift+KeyS' (uses physical key codes so shortcuts work with Arabic keyboard layouts). */
  function normalize(combo) {
    const { key, mods } = splitCombo(combo);
    let code;
    if (/^[a-z]$/i.test(key)) code = 'Key' + key.toUpperCase();
    else if (/^[0-9]$/.test(key)) code = 'Digit' + key;
    else if (/^F\d{1,2}$/.test(key)) code = key;
    else code = KEY_ALIASES[key] || key;
    const order = ['mod', 'ctrl', 'alt', 'shift'];
    return order.filter((m) => mods.includes(m)).concat(code).join('+');
  }

  function comboFromEvent(e) {
    const mods = [];
    const mod = App.isMac ? e.metaKey : e.ctrlKey;
    if (mod) mods.push('mod');
    if (App.isMac && e.ctrlKey) mods.push('ctrl');
    if (e.altKey) mods.push('alt');
    if (e.shiftKey) mods.push('shift');
    return mods.concat(e.code).join('+');
  }

  /** Human readable shortcut label: ⌘⇧S on mac, Ctrl+Shift+S elsewhere. */
  function label(combo) {
    if (!combo) return '';
    const { key, mods } = splitCombo(combo);
    if (App.isMac) {
      const sym = { ctrl: '⌃', alt: '⌥', shift: '⇧', mod: '⌘' };
      return ['ctrl', 'alt', 'shift', 'mod'].filter((m) => mods.includes(m)).map((m) => sym[m]).join('') + (key === 'Enter' ? '↩' : key.toUpperCase());
    }
    const names = { mod: App.t('key.ctrl'), ctrl: App.t('key.ctrl'), alt: 'Alt', shift: App.t('key.shift') };
    const keyName = key.length === 1 ? key.toUpperCase() : key === 'Enter' || key === 'Space' ? App.t('key.' + key.toLowerCase()) : key;
    return ['mod', 'alt', 'shift'].filter((m) => mods.includes(m)).map((m) => names[m]).concat(keyName).join('+');
  }

  const Commands = {
    register(id: string, def: Command) {
      def.id = id;
      cmds[id] = def;
      const scs = def.shortcut ? (Array.isArray(def.shortcut) ? def.shortcut : [def.shortcut]) : [];
      scs.forEach((sc) => Commands.bindKey(sc, id));
      return def;
    },
    /** Register many: App.commands.registerAll({ id: def, ... }) */
    registerAll(map: Record<string, Command>) { Object.keys(map).forEach((id) => Commands.register(id, map[id])); },
    get: (id) => cmds[id],
    all: () => Object.values(cmds),
    /** Register a rule that can block commands, e.g. paragraph commands while editing text in a shape. */
    guard(fn) { guards.push(fn); },
    blocked: (id, s) => guards.some((g) => !g(id, s || App.state || ({} as EditorState))),
    /** Register a rule that may run commands its own way, e.g. formatting once per selected table cell. */
    around(fn: (id: string, c: Command, arg?: any) => boolean) { arounds.push(fn); },
    /** Is the command available now? (its own enabled() and the guards) */
    available(id, s?) { const c = cmds[id]; s = s || App.state || ({} as EditorState); return !!c && (!c.enabled || !!c.enabled(s)) && !Commands.blocked(id, s); },
    exec(id, arg?) {
      const c = cmds[id];
      if (!c) { console.warn('Unknown command', id); return; }
      if (!Commands.available(id)) return;
      try {
        for (const fn of arounds) if (fn(id, c, arg)) return;
        return c.run(arg);
      } catch (e) { console.error('Command failed:', id, e); }
    },
    bindKey(combo, id, arg?) {
      const k = normalize(combo);
      (keymap[k] = keymap[k] || []).push({ id, arg });
    },
    shortcutLabel: label,
    /** Returns true if the keyboard event triggered a command. */
    handleKey(e) {
      const list = keymap[comboFromEvent(e)];
      if (!list) return false;
      for (const { id, arg } of list) {
        const c = cmds[id];
        if (!c) continue;
        if (!Commands.available(id)) continue;
        e.preventDefault();
        e.stopPropagation();
        Commands.exec(id, arg);
        return true;
      }
      return false;
    },
  };
  export const commands = Commands;

  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing) return;
    // Let text fields in dialogs handle their own editing keys, except global shortcuts with Mod.
    const t = e.target;
    const inField = t && ((t as HTMLElement).tagName === 'INPUT' || (t as HTMLElement).tagName === 'TEXTAREA' || (t as HTMLElement).tagName === 'SELECT');
    if (inField && !(App.isMac ? e.metaKey : e.ctrlKey)) return;
    if (inField && /^Key[ACVXZY]$/.test(e.code)) return; // native clipboard/undo inside fields
    if (inField && e.key === 'Enter') return; // Mod+Enter belongs to the field (e.g. post a comment), not "page break"
    if (inField && (t as HTMLElement).closest('.cmt-card') && !/^Key[SONPW]$/.test(e.code)) return; // typing a comment: only file shortcuts
    Commands.handleKey(e);
  }, true);
}
