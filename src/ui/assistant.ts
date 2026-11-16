/* Qalam — the Claude assistant, like Copilot in Word: a pane beside the page for talking with Claude about the document,
 * and quick actions on selected text (Home › Claude, the right-click menu): improve, shorten, lengthen, proofread,
 * change the tone, translate, explain, summarize; and for the whole document: summarize, suggest a title, review,
 * continue writing. An answer can replace the text it is about or go in at the cursor; with Track Changes on, those
 * edits are tracked under the name "Claude".
 *
 * What Claude gets (io/claude.ts): the request, the selected text and the document, as Markdown (editor/markdown.ts).
 * The document is sent again only when it has changed since it was last sent. The conversation only ever grows:
 * earlier turns are never edited, so Claude's earlier reasoning stays valid and the prompt cache keeps working; a request
 * that fails or is stopped is taken back out whole. */
namespace App {
  const U = App.util, t = App.t, el = U.el;
  const prevent = (e: Event) => e.preventDefault();

  /** What an answer is for: replacing the selected text · answering · writing on at the end of the document · chat. */
  type Kind = 'replace' | 'answer' | 'continue' | 'chat';
  interface Ask {
    label: string;                                            // the request as the pane shows it
    prompt: string;                                           // the request as Claude gets it
    kind: Kind;
    effort: 'low' | 'medium';
    sel: Snapshot | null;                                     // the selected text it is about
    doc: boolean;                                             // send the document too
  }
  interface Turn {
    ask: Ask;
    text: string;                                             // Claude's answer so far (Markdown)
    state: 'wait' | 'stream' | 'done' | 'stopped' | 'error' | 'refused';
    problem?: ClaudeProblem;
    cut?: boolean;                                            // the answer reached the length limit
    used?: 'replace' | 'insert';                              // already put in the document
    docBefore?: string;                                       // what had been sent of the document before this request
    box?: HTMLElement;                                        // the answer in the pane
  }

  /** The quick actions: the label, what Claude is asked, and whether they work on selected text. Answers come in the
   *  interface language; edits of a text keep its own language (see the system prompt in io/claude.ts). */
  const ACTIONS: Record<string, { label: string; kind: Kind; sel?: boolean; prompt: string | ((arg: string) => string) }> = {
    improve: { label: 'ai.improve', kind: 'replace', sel: true, prompt: 'Improve the writing of the selected text: make it clearer and smoother and fix any mistakes, keeping its meaning and tone.' },
    shorter: { label: 'ai.shorter', kind: 'replace', sel: true, prompt: 'Make the selected text shorter and more concise, keeping its key points.' },
    longer: { label: 'ai.longer', kind: 'replace', sel: true, prompt: 'Make the selected text longer, developing it with more detail in the same style.' },
    proofread: { label: 'ai.proofread', kind: 'replace', sel: true, prompt: 'Correct the spelling, grammar and punctuation of the selected text. Change nothing else.' },
    formal: { label: 'ai.formal', kind: 'replace', sel: true, prompt: 'Rewrite the selected text in a more formal, professional tone.' },
    friendly: { label: 'ai.friendly', kind: 'replace', sel: true, prompt: 'Rewrite the selected text in a warmer, friendlier tone.' },
    translate: { label: 'ai.translateTo', kind: 'replace', sel: true, prompt: (lang) => `Translate the selected text into ${langName(lang, 'en')}.` },
    explain: { label: 'ai.explain', kind: 'answer', sel: true, prompt: 'Explain the selected text in simple words.' },
    summarize: { label: 'ai.summarize', kind: 'answer', sel: true, prompt: 'Summarize the selected text in a few short bullet points.' },
    summarizeDoc: { label: 'ai.summarizeDoc', kind: 'answer', prompt: 'Summarize the document in a few short bullet points.' },
    titles: { label: 'ai.titles', kind: 'answer', prompt: 'Suggest five possible titles for the document, as a numbered list.' },
    review: { label: 'ai.review', kind: 'answer', prompt: 'Read the document and give brief, specific suggestions to improve it: structure, clarity, style and any mistakes.' },
    continue: { label: 'ai.continue', kind: 'continue', prompt: 'Continue writing the document from where it ends, in the same language, style and format. Reply with only the new text.' },
  };
  const LANGS = ['ar', 'en', 'de', 'fr', 'es', 'tr'];   // Translate › …

  /** A language's name in the interface language, or in another one: langName('fr') → "الفرنسية", langName('ar', 'en') → "Arabic". */
  function langName(code: string, inLang?: string) {
    try { return new Intl.DisplayNames([inLang || App.i18n.lang], { type: 'language' }).of(code) || code; } catch (e) { return code; }
  }
  const wordCount = (s: string) => (s.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’\-_]*/gu) || []).length;
  const clip = (s: string, n: number) => { s = s.replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; };

  /* ---------------- the selection the assistant works on ---------------- */
  /** Is this range still in the document? */
  function alive(r: Range | null) {
    return !!r && r.startContainer.isConnected && r.endContainer.isConnected && App.editor.activeRoot().contains(r.commonAncestorContainer);
  }
  /** The selected text: the live selection, or the last one (clicking into the pane takes the selection away). */
  function currentSel(): Range | null {
    const r = App.sel.get() || (alive(A.last) ? A.last : null);
    return r && !r.collapsed && r.toString().trim() ? r : null;
  }
  /** The selection as it was asked about: a range that follows later edits, its text (to notice changes), its Markdown,
   *  and whether it covers whole paragraphs. */
  interface Snapshot { range: Range; text: string; md: string; whole: boolean }
  function snapshot(sel: Range): Snapshot {
    const S = App.sel, r = sel.cloneRange();
    // only the paragraphs it really covers: a triple-click ends a selection at the very start of the next paragraph (and a
    // drag can start one at the very end of the paragraph before), and replacing that would join the paragraphs
    let blocks = S.blocks(r);
    if (blocks.length > 1 && S.atBlockEnd(blocks[0], r.startContainer, r.startOffset)) { blocks = blocks.slice(1); r.setStart(blocks[0], 0); }
    const first = blocks[0], last = blocks[blocks.length - 1];
    if (last && !last.contains(r.endContainer)) r.setEnd(last, last.childNodes.length);
    const whole = !!first && S.atBlockStart(first, r.startContainer, r.startOffset) && S.atBlockEnd(last, r.endContainer, r.endOffset);
    return { range: r, text: r.toString(), md: App.markdown.fromNode(r.cloneContents()), whole };
  }
  /** While the pane has the focus, the selected text it would work on stays highlighted in the document. */
  function markSel(on: boolean) {
    if (!CSS.highlights || typeof Highlight === 'undefined') return;
    const r = on ? currentSel() : null; // a copy: the selection's own range moves into the pane with the focus
    if (r) CSS.highlights.set('ai-sel', new Highlight(r.cloneRange())); else CSS.highlights.delete('ai-sel');
  }

  /* ---------------- talking to Claude ---------------- */
  /** Take Claude's reasoning out of the conversation (all of it, which the API allows): a reply's reasoning only works
   *  with the model that wrote it, in the conversation as it was. True when there was any. */
  function dropThinking(): boolean {
    let any = false;
    A.convo.forEach((m) => {
      if (m.role !== 'assistant' || !Array.isArray(m.content)) return;
      const kept = m.content.filter((b) => b.type !== 'thinking' && b.type !== 'redacted_thinking');
      if (kept.length === m.content.length) return;
      any = true;
      m.content = kept.length ? kept : [{ type: 'text', text: '…' }];
    });
    return any;
  }
  /** A reply as it goes back into the conversation: unchanged, except that when another model took over in the middle
   *  of it (a fallback block marks the switch), the reasoning from before the switch is left out, as the API asks. */
  function forHistory(content: ClaudeReply['content']) {
    const cut = content.map((b) => b.type).lastIndexOf('fallback');
    return content.filter((b, i) => i > cut || !/^(thinking|redacted_thinking|tool_use)$/.test(b.type)) as any[];
  }

  async function run(tn: Turn) {
    const ask = tn.ask, gen = A.gen;
    const parts: string[] = [];
    tn.docBefore = A.docSent;
    if (ask.doc) {
      const md = App.markdown.fromNode(App.editor.el);
      if (md && md !== A.docSent) { parts.push('<document>\n' + md + '\n</document>'); A.docSent = md; }
    }
    if (ask.sel) parts.push('<selection>\n' + ask.sel.md + '\n</selection>');
    parts.push(ask.prompt);
    const model = App.claude.model().id;
    if (A.convoModel && A.convoModel !== model) dropThinking(); // the model was changed in File › Options
    A.convoModel = model;
    A.convo.push({ role: 'user', content: parts.join('\n\n') });
    Object.assign(tn, { text: '', state: 'wait', problem: null, cut: false, used: undefined });
    drawTurn(tn);
    const go = () => {
      A.busy = App.claude.ask(A.convo, { effort: ask.effort, onText: (d, all) => { tn.text = all; tn.state = 'stream'; redraw(tn); } });
      A.updateSend();
      return A.busy.done;
    };
    const takeBack = () => { if (A.gen === gen) { A.convo.pop(); A.docSent = tn.docBefore; } };
    try {
      let msg: ClaudeReply;
      try { msg = await go(); } catch (e) {
        // a request refused for its history (Claude's earlier reasoning no longer fits it) goes again once without that reasoning
        if (App.claude.problem(e).kind !== 'badRequest' || A.gen !== gen || !dropThinking()) throw e;
        tn.text = '';
        msg = await go();
      }
      if (msg.stop_reason === 'refusal') { tn.state = 'refused'; tn.text = ''; takeBack(); }
      else {
        tn.state = 'done';
        tn.cut = msg.stop_reason === 'max_tokens';
        tn.text = msg.content.map((b) => (b.type === 'text' ? b.text : '')).join('') || tn.text;
        if (A.gen === gen) A.convo.push({ role: 'assistant', content: forHistory(msg.content) });
      }
    } catch (e) {
      tn.problem = App.claude.problem(e);
      tn.state = tn.problem.kind === 'aborted' ? 'stopped' : 'error';
      takeBack();
    } finally {
      if (A.gen === gen) A.busy = null;
      drawTurn(tn);
      scrollEnd(false);
      A.updateSend();
    }
  }

  /* ---------------- putting answers into the document ---------------- */
  /** Claude's answer as document content: HTML from the Markdown, cleaned like pasted HTML, and each block given its
   *  own direction when it differs from the document's (Arabic in an English document, or the other way round).
   *  inline: a one-paragraph answer goes in as text, into the paragraph at the caret (which keeps its own style: a
   *  heading stays a heading), as pasting it would. */
  function fragment(md: string, inline: boolean): DocumentFragment {
    const frag = App.sanitize.html(App.markdown.toHTML(md));
    if (inline && frag.childNodes.length === 1 && frag.firstChild.nodeName === 'P') {
      const text = document.createDocumentFragment(), p = frag.firstChild;
      while (p.firstChild) text.appendChild(p.firstChild);
      return text;
    }
    const docDir = App.doc.settings.dir;
    Array.from(frag.children).forEach((b) => {
      const d = U.strongDir(b.textContent);
      if (d && d !== docDir && !b.hasAttribute('dir')) b.setAttribute('dir', d);
    });
    return frag;
  }
  /** A new empty paragraph for an answer, with the caret in it. */
  function newParagraph(put: (p: HTMLElement) => void) {
    const p = el('p', null, el('br'));
    put(p);
    if (App.track.active()) App.track.flag(p, 'ins');
    App.sel.caret(p, 0);
  }
  /** Put the caret in an empty paragraph at the end of the document (a new one when the last one isn't empty). */
  function caretAtEnd() {
    const root = App.editor.el, last = root.lastElementChild as HTMLElement;
    if (last && last.tagName === 'P' && App.editor.isEmptyBlock(last)) App.sel.caret(last, 0);
    else newParagraph((p) => root.appendChild(p));
  }
  /** At the end of a paragraph with text in it, Insert adds the answer as a new paragraph after it: true when it did. */
  function caretAfter(r: Range): boolean {
    const S = App.sel, b = S.blockOf(r.endContainer, r.endOffset, true);
    if (!b || b.parentNode !== App.editor.el || App.editor.isEmptyBlock(b) || !S.atBlockEnd(b, r.endContainer, r.endOffset)) return false;
    newParagraph((p) => b.after(p));
    return true;
  }
  function use(tn: Turn, how: 'replace' | 'insert') {
    const md = tn.text.trim(), s = tn.ask.sel;
    if (!md) return;
    let at: Range | null = null;
    if (how === 'replace') {
      if (!s || !alive(s.range) || s.range.toString() !== s.text) { App.ui.toast(t('ai.changed'), 6000); return; }
      at = s.range.cloneRange();
    } else if (tn.ask.kind !== 'continue') {
      const r = s && alive(s.range) ? s.range : alive(A.last) ? A.last : null; // after the selection it was about, or at the cursor
      if (r) { at = r.cloneRange(); at.collapse(false); }
    }
    App.editor.change(() => App.user.as('Claude', () => {
      let inline = true;
      if (!at) { caretAtEnd(); inline = false; }
      else if (how === 'insert' && caretAfter(at)) inline = false;
      else App.sel.select(at);
      App.editor.insertFragment(fragment(md, inline));
      const r = App.sel.get(), b = r && App.sel.blockOf(r.startContainer, r.startOffset);
      if (!b || !inline) return;
      // the line break the browser leaves in a paragraph it emptied, now after the new text
      if (b.lastChild && b.lastChild.nodeName === 'BR' && b.textContent.trim()) b.lastChild.remove();
      // a whole paragraph replaced by text in the other direction (a translation, say) takes that direction
      const d = U.strongDir(md);
      if (how === 'replace' && s.whole && d && getComputedStyle(b).direction !== d) b.setAttribute('dir', d);
    }));
    tn.used = how;
    drawTurn(tn);
    const r = App.sel.get(), n = r && r.startContainer;
    const block = n && (n.nodeType === 1 ? (n as HTMLElement) : n.parentElement).closest('p,h1,h2,h3,h4,li,td,blockquote,pre');
    if (block) App.layout.scrollToElement(block, false);
  }
  async function copy(tn: Turn) {
    const md = tn.text.trim(), html = App.markdown.toHTML(md);
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([md], { type: 'text/plain' }) })]);
    } catch (e) {
      try { await navigator.clipboard.writeText(md); } catch (e2) {
        const box = el('div', { contenteditable: 'true', html, style: { position: 'fixed', left: '-9999px', top: '0' } });
        document.body.appendChild(box);
        const r = document.createRange();
        r.selectNodeContents(box);
        const s = window.getSelection();
        s.removeAllRanges();
        s.addRange(r);
        document.execCommand('copy');
        box.remove();
      }
    }
    App.ui.toast(t('ai.copied'));
  }

  /* ---------------- the pane ---------------- */
  const pane = () => document.getElementById('aipane');
  let checking = false; // the setup card is checking a new key

  function scrollEnd(force: boolean) {
    const l = A.list;
    if (l && (force || l.scrollHeight - l.scrollTop - l.clientHeight < 80)) l.scrollTop = l.scrollHeight;
  }
  const redrawQueue = new Set<Turn>();
  const redrawSoon = U.rafThrottle(() => { const stick = A.list && A.list.scrollHeight - A.list.scrollTop - A.list.clientHeight < 80; redrawQueue.forEach(drawTurn); redrawQueue.clear(); if (stick) scrollEnd(true); });
  function redraw(tn: Turn) { redrawQueue.add(tn); redrawSoon(); }

  /** Paragraphs in the pane take their own direction, so Arabic and English answers both read right. */
  function dirAuto(root: HTMLElement) {
    root.querySelectorAll('p,li,h1,h2,h3,h4,blockquote,td').forEach((b) => b.setAttribute('dir', 'auto'));
    root.querySelectorAll('pre').forEach((b) => b.setAttribute('dir', 'ltr'));
    root.querySelectorAll('a[href]').forEach((a) => { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer'); });
  }

  function button(label: string, icon: string, onclick: () => void, cls?: string) {
    return el('button', { class: 'ai-act' + (cls ? ' ' + cls : ''), onmousedown: prevent, onclick }, el('span', { html: App.icon(icon) }), el('span', { text: label }));
  }

  function drawTurn(tn: Turn) {
    const box = tn.box;
    if (!box) return;
    box.innerHTML = '';
    box.className = 'ai-a ' + tn.state;
    if (tn.state === 'wait') { box.appendChild(el('div', { class: 'ai-wait' }, el('span', { class: 'ai-dots' }, el('i'), el('i'), el('i')), el('span', { text: t('ai.thinking') }))); return; }
    if (tn.text && tn.state !== 'refused') {
      const body = el('div', { class: 'ai-md', html: App.markdown.toHTML(tn.text) });
      dirAuto(body);
      box.appendChild(body);
    }
    if (tn.state === 'stream') return;
    if (tn.cut) box.appendChild(el('div', { class: 'ai-info', text: t('ai.cutOff') }));
    if (tn.state === 'stopped') box.appendChild(el('div', { class: 'ai-info', text: t('ai.stopped') }));
    if (tn.state === 'refused') box.appendChild(el('div', { class: 'ai-err', text: t('ai.err.refusal') }));
    if (tn.state === 'error') {
      const p = tn.problem;
      const err = el('div', { class: 'ai-err' }, el('div', { text: t('ai.err.' + p.kind) }));
      if (p.detail && !/^(network|sdk)$/.test(p.kind)) err.appendChild(el('div', { class: 'ai-err-detail', dir: 'auto', text: p.detail }));
      if (/^(auth|permission|billing|notFound)$/.test(p.kind)) err.appendChild(el('button', { class: 'btn', text: t('ai.settings'), onclick: () => App.backstage.open('options') }));
      box.appendChild(err);
    }
    const acts = el('div', { class: 'ai-acts' });
    if (tn.text.trim() && tn.state !== 'refused') {
      if (tn.ask.sel && (tn.ask.kind === 'replace' || tn.ask.kind === 'chat'))
        acts.appendChild(tn.used === 'replace' ? button(t('ai.replaced'), 'check', () => {}, 'done') : button(t('ai.replace'), 'replace', () => use(tn, 'replace'), tn.ask.kind === 'replace' ? 'primary' : ''));
      acts.appendChild(tn.used === 'insert' ? button(t('ai.inserted'), 'check', () => {}, 'done') : button(t('ai.insert'), 'paste', () => use(tn, 'insert'), tn.ask.kind === 'continue' ? 'primary' : ''));
      acts.appendChild(button(t('ai.copy'), 'copy', () => copy(tn)));
    }
    if (tn === A.turns[A.turns.length - 1]) acts.appendChild(button(t('ai.retry'), 'redo', () => A.retry(tn)));
    if (acts.children.length) box.appendChild(acts);
  }

  function turnEl(tn: Turn) {
    const q = el('div', { class: 'ai-q' },
      el('div', { class: 'ai-q-text', dir: 'auto', text: tn.ask.label }),
      tn.ask.sel ? el('div', { class: 'ai-q-sel', dir: 'auto', text: clip(tn.ask.sel.text, 180) }) : null);
    tn.box = el('div', { class: 'ai-a' });
    drawTurn(tn);
    return el('div', { class: 'ai-turn' }, q, tn.box);
  }

  function translateItems(): MenuItem[] {
    return LANGS.map((code) => ({ label: langName(code), action: () => A.action('translate', code) }));
  }

  function welcome() {
    const sel = currentSel(), blank = App.editor.isBlank();
    const chips = el('div', { class: 'ai-chips' });
    const chip = (label: string, fn: (e: MouseEvent) => void) => chips.appendChild(el('button', { class: 'ai-chip', text: label, onmousedown: prevent, onclick: fn }));
    if (sel) {
      ['improve', 'shorter', 'proofread', 'explain', 'summarize'].forEach((k) => chip(t(ACTIONS[k].label), () => A.action(k)));
      chip(t('ai.translate') + '…', (e) => App.ui.menu(translateItems(), e.currentTarget));
    } else if (!blank) ['summarizeDoc', 'titles', 'review', 'continue'].forEach((k) => chip(t(ACTIONS[k].label), () => A.action(k)));
    return el('div', { class: 'ai-welcome' },
      el('div', { class: 'ai-welcome-icon', html: App.icon('sparkle') }),
      el('div', { class: 'ai-welcome-title', text: t('ai.welcome') }),
      el('div', { class: 'ai-welcome-sub', text: t(sel ? 'ai.welcomeSel' : blank ? 'ai.welcomeEmpty' : 'ai.welcomeDoc') }),
      chips.children.length ? chips : null);
  }

  /** The first view: Claude needs the person's Anthropic API key. */
  function setup() {
    const input = el('input', { type: 'password', class: 'inp', placeholder: 'sk-ant-…', autocomplete: 'off', spellcheck: 'false', dir: 'ltr', 'aria-label': t('ai.setup.key') });
    const msg = el('div', { class: 'ai-setup-msg', role: 'status' });
    const go = el('button', { class: 'btn primary', text: t('ai.setup.save') });
    const connect = async () => {
      const key = input.value.trim();
      if (!key) { input.focus(); return; }
      go.disabled = true;
      msg.className = 'ai-setup-msg';
      msg.textContent = t('ai.setup.checking');
      checking = true;
      App.claude.setKey(key);
      try {
        await App.claude.check();
        checking = false;
        A.render();
        if (A.input) A.input.focus();
      } catch (e) {
        checking = false;
        const p = App.claude.problem(e);
        if (p.kind === 'auth' || p.kind === 'sdk') { // not a key that works: not kept
          App.claude.setKey('');
          go.disabled = false;
          msg.className = 'ai-setup-msg err';
          msg.textContent = t('ai.err.' + p.kind);
        } else { // kept: it may well work once the connection is back, or with another model
          A.render();
          App.ui.toast(p.kind === 'network' ? t('ai.setup.unchecked') : t('ai.err.' + p.kind), 7000);
        }
      }
    };
    go.addEventListener('click', connect);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); connect(); } });
    return el('div', { class: 'ai-setup' },
      el('div', { class: 'ai-welcome-icon', html: App.icon('sparkle') }),
      el('div', { class: 'ai-welcome-title', text: t('ai.setup.title') }),
      el('p', { text: t('ai.setup.text') }),
      el('a', { class: 'ai-link', href: 'https://console.anthropic.com/settings/keys', target: '_blank', rel: 'noopener noreferrer', text: t('ai.setup.get') }),
      el('div', { class: 'ai-setup-row' }, input, go),
      msg,
      el('p', { class: 'ai-fine', text: t('ai.privacy') }));
  }

  const A = {
    visible: false,
    turns: [] as Turn[],
    convo: [] as ClaudeMessage[],        // what Claude has been sent, append-only
    convoModel: '',                      // the model the conversation's replies came from
    docSent: '',                         // the document as last sent in this conversation (Markdown)
    busy: null as ClaudeRequest | null,  // the reply on its way
    gen: 0,                              // counts conversations (New chat), so a late reply can't touch a new one
    last: null as Range | null,          // the last selection in the document
    list: null as HTMLElement, input: null as HTMLTextAreaElement, sendBtn: null as HTMLButtonElement, ctx: null as HTMLElement,

    toggle(on?: boolean, focus = true) {
      A.visible = on === undefined ? !A.visible : on;
      pane().hidden = !A.visible;
      App.prefs.set('aiPane', A.visible);
      document.querySelectorAll('.tab-claude').forEach((b) => b.classList.toggle('on', A.visible));
      if (A.visible) {
        A.render();
        if (focus) setTimeout(() => { const f = A.input || pane().querySelector<HTMLElement>('.ai-setup input'); if (f) f.focus(); }, 0);
      } else { markSel(false); App.editor.focus(); }
      App.layout.drawRuler();
      App.emit('selection', App.state);
    },

    render() {
      const p = pane();
      p.innerHTML = '';
      A.list = A.input = A.sendBtn = A.ctx = null;
      const head = (icon: string, tip: string, fn: () => void) => el('button', { class: 'np-x', html: App.icon(icon), 'data-tip': t(tip), 'aria-label': t(tip), onmousedown: prevent, onclick: fn });
      p.appendChild(el('div', { class: 'ai-head' },
        el('span', { class: 'ai-logo', html: App.icon('sparkle') }),
        el('span', { class: 'ai-title', text: t('ai.title') }),
        App.claude.key() ? head('commentAdd', 'ai.newChat', () => A.reset()) : null,
        head('close', 'dlg.close', () => A.toggle(false))));
      if (!App.claude.key()) { p.appendChild(setup()); return; }

      A.list = el('div', { class: 'ai-list', 'aria-live': 'polite' });
      A.ctx = el('div', { class: 'ai-ctx' });
      A.input = el('textarea', { class: 'ai-input', rows: '1', dir: 'auto', placeholder: t('ai.placeholder'), 'aria-label': t('ai.placeholder') });
      const grow = () => { A.input.style.height = 'auto'; A.input.style.height = Math.min(A.input.scrollHeight, 160) + 'px'; };
      A.input.addEventListener('input', () => { grow(); A.updateSend(); });
      A.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); A.sendTyped(); }
        else if (e.key === 'Escape') { e.preventDefault(); if (A.busy) A.stop(); else App.editor.focus(); }
      });
      A.sendBtn = el('button', { class: 'ai-send', onmousedown: prevent, onclick: () => (A.busy ? A.stop() : A.sendTyped()) });
      p.append(A.list, el('div', { class: 'ai-foot' }, A.ctx, el('div', { class: 'ai-box' }, A.input, A.sendBtn), el('div', { class: 'ai-fine', text: t('ai.disclaimer') })));
      A.drawList();
      A.updateContext();
      A.updateSend();
    },

    drawList() {
      if (!A.list) return;
      A.list.innerHTML = '';
      if (!A.turns.length) A.list.appendChild(welcome());
      else A.turns.forEach((tn) => A.list.appendChild(turnEl(tn)));
      scrollEnd(true);
    },

    /** "Claude sees …": what goes with a typed question. */
    updateContext() {
      if (!A.ctx) return;
      const sel = currentSel();
      A.ctx.textContent = sel ? t('ai.sees.sel', { words: App.i18n.words(wordCount(sel.toString())).text }) : App.editor.isBlank() ? t('ai.sees.none') : t('ai.sees.doc');
      A.ctx.classList.toggle('sel', !!sel);
    },

    updateSend() {
      if (!A.sendBtn) return;
      const busy = !!A.busy;
      A.sendBtn.innerHTML = App.icon(busy ? 'stop' : 'send');
      A.sendBtn.dataset.tip = t(busy ? 'ai.stop' : 'ai.send');
      A.sendBtn.setAttribute('aria-label', t(busy ? 'ai.stop' : 'ai.send'));
      A.sendBtn.classList.toggle('busy', busy);
      A.sendBtn.disabled = !busy && !A.input.value.trim();
    },

    send(ask: Ask) {
      const tn: Turn = { ask, text: '', state: 'wait' };
      A.turns.push(tn);
      if (A.turns.length === 1) A.drawList();
      else {
        const prev = A.turns[A.turns.length - 2];
        if (prev.box) drawTurn(prev); // its Try again button goes
        A.list.appendChild(turnEl(tn));
      }
      scrollEnd(true);
      run(tn);
    },

    /** Send what was typed in the pane, with the document and the selected text. */
    sendTyped() {
      const text = A.input.value.trim();
      if (!text || A.busy) return;
      A.input.value = '';
      A.input.style.height = 'auto';
      const sel = currentSel();
      A.send({ label: text, prompt: text, kind: 'chat', effort: 'medium', sel: sel ? snapshot(sel) : null, doc: true });
    },

    /** Run a quick action (ACTIONS); arg is the language for 'translate'. */
    action(id: string, arg?: string) {
      const a = ACTIONS[id];
      if (!App.claude.key()) { if (!A.visible) A.toggle(true); return; } // the pane asks for the key
      if (A.busy) { App.ui.toast(t('ai.busy')); return; }
      const sel = a.sel ? currentSel() : null;
      if (a.sel && !sel) { App.ui.toast(t('ai.needSel')); return; }
      let prompt = typeof a.prompt === 'function' ? a.prompt(arg) : a.prompt;
      if (a.kind === 'answer') prompt += ` Reply in ${langName(App.i18n.lang, 'en')}.`;
      if (!A.visible) A.toggle(true, false);
      A.send({ label: t(a.label, { lang: arg ? langName(arg) : '' }), prompt, kind: a.kind, effort: a.kind === 'continue' ? 'medium' : 'low', sel: sel ? snapshot(sel) : null, doc: !a.sel });
    },

    /** Ask the last request again (after an error, or for another answer). */
    retry(tn: Turn) {
      if (A.busy || tn !== A.turns[A.turns.length - 1]) return;
      if (tn.state === 'done') { A.convo.splice(-2, 2); A.docSent = tn.docBefore; } // its request and answer, taken back
      run(tn);
    },

    stop() { if (A.busy) A.busy.abort(); },

    /** New chat: forget the conversation. */
    reset() {
      if (A.busy) A.busy.abort();
      A.gen++;
      A.busy = null;
      A.turns = [];
      A.convo = [];
      A.convoModel = '';
      A.docSent = '';
      A.drawList();
      A.updateSend();
      if (A.input) A.input.focus();
    },

    /** The Claude button at the end of the tab row (ribbon.ts): it opens the pane, its arrow the quick actions. */
    tabButton() {
      return el('div', { class: 'tab-claude' + (A.visible ? ' on' : '') },
        el('button', { class: 'tab-claude-main', 'data-tip': t('cmd.claude'), 'data-desc': t('tip.claude'), onmousedown: prevent, onclick: () => A.toggle() },
          el('span', { html: App.icon('sparkle') }), el('span', { text: t('cmd.claude') })),
        el('button', { class: 'tab-claude-arrow', html: App.icon('chevDown'), 'data-tip': t('ai.more'), 'aria-label': t('ai.more'), onmousedown: prevent, onclick: (e: MouseEvent) => App.ui.menu(A.menuItems(), e.currentTarget) }));
    },

    /** The quick actions as menu items (the arrow of the Claude button). */
    menuItems(): MenuItem[] {
      const has = !!currentSel(), blank = App.editor.isBlank();
      const it = (id: string): MenuItem => ({ label: t(ACTIONS[id].label), disabled: ACTIONS[id].sel ? !has : blank, action: () => A.action(id) });
      return [
        { label: t(A.visible ? 'ai.hide' : 'ai.open'), icon: 'sparkle', action: () => A.toggle() },
        { type: 'sep' },
        { type: 'head', label: t('ai.selHead') },
        it('improve'), it('shorter'), it('longer'), it('proofread'),
        { label: t('ai.tone'), disabled: !has, submenu: () => [it('formal'), it('friendly')] },
        { label: t('ai.translate'), disabled: !has, submenu: translateItems },
        it('explain'), it('summarize'),
        { type: 'sep' },
        { type: 'head', label: t('ai.docHead') },
        it('summarizeDoc'), it('titles'), it('review'), it('continue'),
        { type: 'sep' },
        { label: t('ai.settings'), icon: 'gear', action: () => App.backstage.open('options') },
      ];
    },

    /** The right-click menu's entry: the actions for selected text, otherwise "Ask Claude". */
    contextItem(): MenuItem {
      if (!currentSel()) return { label: t('ai.open'), icon: 'sparkle', action: () => A.toggle(true) };
      const it = (id: string): MenuItem => ({ label: t(ACTIONS[id].label), action: () => A.action(id) });
      return { label: t('cmd.claude'), icon: 'sparkle', submenu: () => [
        it('improve'), it('shorter'), it('longer'), it('proofread'),
        { label: t('ai.tone'), submenu: () => [it('formal'), it('friendly')] },
        { label: t('ai.translate'), submenu: translateItems },
        it('explain'), it('summarize'),
        { type: 'sep' },
        { label: t('ai.open'), icon: 'sparkle', action: () => A.toggle(true) },
      ] };
    },
  };
  export const assistant = A;

  App.commands.register('claude', { label: 'cmd.claude', tip: 'tip.claude', icon: 'sparkle', run: () => A.toggle(), active: () => A.visible });

  const p0 = pane();
  if (p0) {
    p0.addEventListener('focusin', () => markSel(true));
    p0.addEventListener('focusout', () => markSel(false));
  }
  App.on('selection', U.rafThrottle(() => {
    const r = App.sel.get();
    if (r) A.last = r.cloneRange();
    if (!A.visible) return;
    A.updateContext();
    if (!A.turns.length && A.list) A.drawList(); // the suggestions depend on the selection
  }));
  App.on('change', U.debounce(() => { if (A.visible) A.updateContext(); }, 300));
  App.on('claude:key', () => { if (A.visible && !checking) A.render(); });
  App.on('lang', () => { if (A.visible) A.render(); });
}
