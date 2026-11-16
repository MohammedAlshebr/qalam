/* Global declarations for Qalam's TypeScript sources. */

interface Window {
  /** Script errors collected for diagnostics and automated checks (see core/app.ts). */
  __errs?: string[];
  /** The macOS app's script message bridge (WKWebView); the Windows app provides the same one, with shell: 'windows'. */
  webkit?: { messageHandlers?: { qalam?: { postMessage(msg: unknown): void; shell?: string } } };
  /** The Mac or Windows app's preferred system languages (BCP 47 tags, most preferred first), set before the page's
   *  scripts run; it picks the interface language when the user hasn't chosen one (core/i18n.ts). */
  systemLanguages?: string[];
  /** Anthropic's TypeScript SDK, bundled for the browser by build-web.sh (app/vendor/anthropic-sdk.js) and loaded the
   *  first time the Claude assistant needs it (io/claude.ts). Its types come from node_modules/@anthropic-ai/sdk. */
  AnthropicSDK?: typeof import('@anthropic-ai/sdk');
}

/* Qalam's DOM queries are for HTML elements, so the query helpers default to HTMLElement (TypeScript's own default
 * is Element, which has no .style or .dataset). Pass a type for anything else, e.g. querySelector<SVGPathElement>('path'). */
interface ParentNode {
  querySelector<E extends Element = HTMLElement>(selectors: string): E | null;
  querySelectorAll<E extends Element = HTMLElement>(selectors: string): NodeListOf<E>;
}
interface Element {
  closest<E extends Element = HTMLElement>(selectors: string): E | null;
}

/* Array.from(x) of an untyped (any) value gives any[] as in plain JavaScript (TypeScript's default is unknown[]);
 * typed inputs keep their element type: Array.from(nodeList) is HTMLElement[], Array.from(set) is T[]. */
type IsAny<T> = 0 extends 1 & T ? true : false;
interface ArrayConstructor {
  from<A extends ArrayLike<any> | Iterable<any>>(arrayLike: A): IsAny<A> extends true ? any[] : A extends ArrayLike<infer T> ? T[] : A extends Iterable<infer T> ? T[] : never;
}

/* Browser APIs that are newer than TypeScript 5.1's DOM types. */
/** CSS Custom Highlight API (Safari 17.2+, Chrome 105+): find results and comment highlights without touching the DOM. */
interface Highlight extends Set<AbstractRange> { priority: number }
declare var Highlight: { prototype: Highlight; new (...ranges: AbstractRange[]): Highlight };
declare namespace CSS { const highlights: Map<string, Highlight> | undefined; }
interface Document {
  /** Standard caret hit-testing (Firefox, Chrome 128+); WebKit has caretRangeFromPoint. */
  caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null;
}
interface Window {
  /** File System Access API (Chromium browsers only). */
  showOpenFilePicker?(options?: any): Promise<any[]>;
  showSaveFilePicker?(options?: any): Promise<any>;
}
