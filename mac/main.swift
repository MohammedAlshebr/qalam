// Qalam (قلم) — native macOS shell.
// Hosts the editor (app/ folder, bundled in Resources) in a WKWebView and provides what a browser can't:
// native menus, open/save panels, printing / PDF export, Finder "Open With", recent documents, window management.
// JS <-> native protocol: see src/core/app.ts (App.native) and src/io/files.ts (compiled to app/js/ by ./build-mac.sh).

import Cocoa
import WebKit
import UniformTypeIdentifiers

// MARK: - Menu strings (Arabic first)

let STRINGS: [String: [String: String]] = [
    "ar": [
        "about": "حول قلم", "settings": "الإعدادات…", "services": "الخدمات", "hide": "إخفاء قلم", "hideOthers": "إخفاء الآخرين",
        "showAll": "إظهار الكل", "quit": "إنهاء قلم", "file": "ملف", "new": "مستند جديد", "open": "فتح…", "openRecent": "فتح الأخيرة",
        "clearRecent": "مسح القائمة", "close": "إغلاق", "save": "حفظ", "saveAs": "حفظ باسم…", "exportPDF": "تصدير بتنسيق PDF…",
        "pageSetup": "إعداد الصفحة…", "print": "طباعة…", "edit": "تحرير", "undo": "تراجع", "redo": "إعادة", "cut": "قص", "copy": "نسخ",
        "paste": "لصق", "pasteText": "لصق النص فقط", "selectAll": "تحديد الكل", "find": "بحث", "findDots": "بحث…", "replace": "استبدال…",
        "goTo": "انتقال إلى…", "spelling": "التدقيق الإملائي والنحوي", "showSpelling": "إظهار التدقيق الإملائي والنحوي",
        "checkNow": "تدقيق المستند الآن", "checkWhileTyping": "التدقيق الإملائي أثناء الكتابة", "format": "تنسيق", "font": "خط…",
        "paragraph": "فقرة…", "tabs": "علامات الجدولة…", "bold": "غامق", "italic": "مائل", "underline": "تسطير", "alignLeft": "محاذاة إلى اليسار", "center": "توسيط",
        "alignRight": "محاذاة إلى اليمين", "justify": "ضبط", "rtl": "اتجاه النص من اليمين لليسار", "ltr": "اتجاه النص من اليسار لليمين",
        "insert": "إدراج", "table": "جدول…", "picture": "صورة…", "link": "ارتباط…", "pageBreak": "فاصل صفحات", "equation": "معادلة", "symbol": "رمز…", "footnote": "حاشية سفلية", "endnote": "تعليق ختامي", "caption": "تسمية توضيحية…", "crossRef": "إسناد ترافقي…",
        "date": "التاريخ والوقت…", "header": "رأس الصفحة", "footer": "تذييل الصفحة", "pageNumber": "رقم الصفحة", "view": "عرض",
        "printLayout": "تخطيط الطباعة", "webLayout": "تخطيط ويب", "focus": "وضع التركيز", "zoomIn": "تكبير", "zoomOut": "تصغير",
        "actualSize": "الحجم الفعلي", "ruler": "المسطرة", "navPane": "جزء التنقل", "darkMode": "الوضع الداكن", "liquidGlass": "الزجاج السائل",
        "language": "اللغة", "window": "نافذة", "minimize": "تصغير", "zoom": "تكبير النافذة",
        "front": "إحضار الكل إلى الأمام", "help": "تعليمات", "shortcuts": "اختصارات لوحة المفاتيح",
        "review": "مراجعة", "newComment": "تعليق جديد", "nextComment": "التعليق التالي", "prevComment": "التعليق السابق",
        "showComments": "إظهار التعليقات أو إخفاؤها", "trackChanges": "تعقب التغييرات", "acceptAll": "قبول كافة التغييرات",
        "rejectAll": "رفض كافة التغييرات", "nextChange": "التغيير التالي", "prevChange": "التغيير السابق",
        "acceptChange": "قبول والانتقال إلى التالي", "rejectChange": "رفض والانتقال إلى التالي", "userName": "تغيير اسم المستخدم…",
        "shapes": "الأشكال", "textBox": "مربع نص", "shLine": "خط", "shArrow": "سهم: خط", "shRect": "مستطيل", "shRoundRect": "مستطيل: زوايا مستديرة",
        "shOval": "شكل بيضاوي", "shTriangle": "مثلث", "shRightArrow": "سهم: لليمين", "shStar": "نجمة: 5 نقاط", "shCallout": "وسيلة شرح",
        "shMore": "مزيد من الأشكال…",
        "wrapText": "التفاف النص", "wrapInline": "على السطر مع النص", "wrapSquare": "مربع", "wrapTight": "ضيق", "wrapThrough": "خلال",
        "wrapTopBottom": "أعلى وأسفل", "wrapBehind": "خلف النص", "wrapFront": "أمام النص", "arrange": "ترتيب",
        "bringFront": "إحضار إلى المقدمة", "bringForward": "إحضار للأمام", "sendBackward": "إرسال للخلف", "sendBack": "إرسال إلى الخلفية",
        "crop": "اقتصاص الصورة",
    ],
    "en": [
        "about": "About Qalam", "settings": "Settings…", "services": "Services", "hide": "Hide Qalam", "hideOthers": "Hide Others",
        "showAll": "Show All", "quit": "Quit Qalam", "file": "File", "new": "New Document", "open": "Open…", "openRecent": "Open Recent",
        "clearRecent": "Clear Menu", "close": "Close", "save": "Save", "saveAs": "Save As…", "exportPDF": "Export as PDF…",
        "pageSetup": "Page Setup…", "print": "Print…", "edit": "Edit", "undo": "Undo", "redo": "Redo", "cut": "Cut", "copy": "Copy",
        "paste": "Paste", "pasteText": "Paste Text Only", "selectAll": "Select All", "find": "Find", "findDots": "Find…", "replace": "Replace…",
        "goTo": "Go To…", "spelling": "Spelling and Grammar", "showSpelling": "Show Spelling and Grammar", "checkNow": "Check Document Now",
        "checkWhileTyping": "Check Spelling While Typing", "format": "Format", "font": "Font…", "paragraph": "Paragraph…", "tabs": "Tabs…", "bold": "Bold",
        "italic": "Italic", "underline": "Underline", "alignLeft": "Align Left", "center": "Center", "alignRight": "Align Right",
        "justify": "Justify", "rtl": "Right-to-Left Text", "ltr": "Left-to-Right Text", "insert": "Insert", "table": "Table…",
        "picture": "Picture…", "link": "Link…", "pageBreak": "Page Break", "equation": "Equation", "symbol": "Symbol…", "footnote": "Footnote", "endnote": "Endnote", "caption": "Caption…", "crossRef": "Cross-reference…", "date": "Date & Time…", "header": "Header",
        "footer": "Footer", "pageNumber": "Page Number", "view": "View", "printLayout": "Print Layout", "webLayout": "Web Layout",
        "focus": "Focus Mode", "zoomIn": "Zoom In", "zoomOut": "Zoom Out", "actualSize": "Actual Size", "ruler": "Ruler",
        "navPane": "Navigation Pane", "darkMode": "Dark Mode", "liquidGlass": "Liquid Glass", "language": "Language", "window": "Window", "minimize": "Minimize",
        "zoom": "Zoom", "front": "Bring All to Front", "help": "Help", "shortcuts": "Keyboard Shortcuts",
        "review": "Review", "newComment": "New Comment", "nextComment": "Next Comment", "prevComment": "Previous Comment",
        "showComments": "Show or Hide Comments", "trackChanges": "Track Changes", "acceptAll": "Accept All Changes",
        "rejectAll": "Reject All Changes", "nextChange": "Next Change", "prevChange": "Previous Change",
        "acceptChange": "Accept and Move to Next", "rejectChange": "Reject and Move to Next", "userName": "Change User Name…",
        "shapes": "Shapes", "textBox": "Text Box", "shLine": "Line", "shArrow": "Line Arrow", "shRect": "Rectangle", "shRoundRect": "Rounded Rectangle",
        "shOval": "Oval", "shTriangle": "Triangle", "shRightArrow": "Arrow: Right", "shStar": "Star: 5 Points", "shCallout": "Speech Bubble",
        "shMore": "More Shapes…",
        "wrapText": "Wrap Text", "wrapInline": "In Line with Text", "wrapSquare": "Square", "wrapTight": "Tight", "wrapThrough": "Through",
        "wrapTopBottom": "Top and Bottom", "wrapBehind": "Behind Text", "wrapFront": "In Front of Text", "arrange": "Arrange",
        "bringFront": "Bring to Front", "bringForward": "Bring Forward", "sendBackward": "Send Backward", "sendBack": "Send to Back",
        "crop": "Crop Picture",
    ],
    "de": [
        "about": "Über Qalam", "settings": "Einstellungen …", "services": "Dienste", "hide": "Qalam ausblenden", "hideOthers": "Andere ausblenden",
        "showAll": "Alle einblenden", "quit": "Qalam beenden", "file": "Datei", "new": "Neues Dokument", "open": "Öffnen …", "openRecent": "Zuletzt verwendete öffnen",
        "clearRecent": "Liste löschen", "close": "Schließen", "save": "Speichern", "saveAs": "Speichern unter …", "exportPDF": "Als PDF exportieren …",
        "pageSetup": "Seite einrichten …", "print": "Drucken …", "edit": "Bearbeiten", "undo": "Rückgängig", "redo": "Wiederholen", "cut": "Ausschneiden", "copy": "Kopieren",
        "paste": "Einfügen", "pasteText": "Nur Text einfügen", "selectAll": "Alles markieren", "find": "Suchen", "findDots": "Suchen …", "replace": "Ersetzen …",
        "goTo": "Gehe zu …", "spelling": "Rechtschreibung und Grammatik", "showSpelling": "Rechtschreibung und Grammatik einblenden", "checkNow": "Dokument jetzt prüfen",
        "checkWhileTyping": "Rechtschreibung während der Eingabe prüfen", "format": "Format", "font": "Schriftart …", "paragraph": "Absatz …", "tabs": "Tabstopps …", "bold": "Fett",
        "italic": "Kursiv", "underline": "Unterstreichen", "alignLeft": "Linksbündig", "center": "Zentriert", "alignRight": "Rechtsbündig",
        "justify": "Blocksatz", "rtl": "Text von rechts nach links", "ltr": "Text von links nach rechts", "insert": "Einfügen", "table": "Tabelle …",
        "picture": "Bild …", "link": "Link …", "pageBreak": "Seitenumbruch", "equation": "Formel", "symbol": "Symbol …", "footnote": "Fußnote", "endnote": "Endnote", "caption": "Beschriftung …", "crossRef": "Querverweis …", "date": "Datum und Uhrzeit …", "header": "Kopfzeile",
        "footer": "Fußzeile", "pageNumber": "Seitenzahl", "view": "Ansicht", "printLayout": "Drucklayout", "webLayout": "Weblayout",
        "focus": "Fokusmodus", "zoomIn": "Vergrößern", "zoomOut": "Verkleinern", "actualSize": "Originalgröße", "ruler": "Lineal",
        "navPane": "Navigationsbereich", "darkMode": "Dunkelmodus", "liquidGlass": "Liquid Glass", "language": "Sprache", "window": "Fenster", "minimize": "Im Dock ablegen",
        "zoom": "Zoomen", "front": "Alle nach vorne bringen", "help": "Hilfe", "shortcuts": "Tastenkombinationen",
        "review": "Überprüfen", "newComment": "Neuer Kommentar", "nextComment": "Nächster Kommentar", "prevComment": "Vorheriger Kommentar",
        "showComments": "Kommentare ein- oder ausblenden", "trackChanges": "Änderungen nachverfolgen", "acceptAll": "Alle Änderungen annehmen",
        "rejectAll": "Alle Änderungen ablehnen", "nextChange": "Nächste Änderung", "prevChange": "Vorherige Änderung",
        "acceptChange": "Annehmen und zur nächsten wechseln", "rejectChange": "Ablehnen und zur nächsten wechseln", "userName": "Benutzernamen ändern …",
        "shapes": "Formen", "textBox": "Textfeld", "shLine": "Linie", "shArrow": "Linienpfeil", "shRect": "Rechteck", "shRoundRect": "Rechteck: abgerundete Ecken",
        "shOval": "Ellipse", "shTriangle": "Dreieck", "shRightArrow": "Pfeil: nach rechts", "shStar": "Stern: 5 Zacken", "shCallout": "Sprechblase",
        "shMore": "Weitere Formen …",
        "wrapText": "Textumbruch", "wrapInline": "Mit Text in Zeile", "wrapSquare": "Quadrat", "wrapTight": "Passend", "wrapThrough": "Transparent",
        "wrapTopBottom": "Oben und unten", "wrapBehind": "Hinter den Text", "wrapFront": "Vor den Text", "arrange": "Anordnen",
        "bringFront": "In den Vordergrund", "bringForward": "Ebene nach vorne", "sendBackward": "Ebene nach hinten", "sendBack": "In den Hintergrund",
        "crop": "Bild zuschneiden",
    ],
]

/// The interface languages, each named in its own language (View › Language).
let LANGUAGES: [(id: String, name: String)] = [("ar", "العربية"), ("en", "English"), ("de", "Deutsch")]

/// The interface language when the user hasn't picked one: the first of the Mac's preferred languages that Qalam has
/// (Arabic, German or English), else English. The page makes the same choice from the same list (src/core/i18n.ts),
/// which it gets as window.systemLanguages (see DocWindowController).
func systemLang() -> String {
    for tag in Locale.preferredLanguages {
        let code = tag.lowercased().split(whereSeparator: { $0 == "-" || $0 == "_" }).first.map(String.init) ?? ""
        if STRINGS[code] != nil { return code }
    }
    return "en"
}
/// The menus' language: the one the user picked (saved by saveLang), else the system's. The page says which it uses
/// when it starts ("ready") and when the user picks another ("lang").
var uiLang: String = UserDefaults.standard.string(forKey: "uiLang") ?? systemLang()
/// Developer test runs (QALAM_TEST_JS, see runTestHookIfRequested) leave no trace: private in-memory web storage, no saved settings.
let isTestRun = ProcessInfo.processInfo.environment["QALAM_TEST_JS"] != nil
func saveLang(_ l: String) { uiLang = l; if !isTestRun { UserDefaults.standard.set(l, forKey: "uiLang") } }
func T(_ key: String) -> String { STRINGS[uiLang]?[key] ?? STRINGS["en"]?[key] ?? key }

let accentBlue = NSColor(srgbRed: 0x2B / 255.0, green: 0x57 / 255.0, blue: 0x9A / 255.0, alpha: 1)

func jsonString(_ obj: Any) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: obj, options: [.fragmentsAllowed]), let s = String(data: data, encoding: .utf8) else { return "null" }
    return s
}

// MARK: - Serve the bundled web app from qalam://app/… (gives it a real origin: storage, fetch, etc.)

final class AppSchemeHandler: NSObject, WKURLSchemeHandler {
    let root: URL
    init(root: URL) { self.root = root }
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path
        if path.isEmpty || path == "/" { path = "/index.html" }
        let file = root.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(NSError(domain: NSURLErrorDomain, code: NSURLErrorFileDoesNotExist))
            return
        }
        let mime = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let response = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                       headerFields: ["Content-Type": mime, "Content-Length": "\(data.count)", "Cache-Control": "no-cache"])!
        task.didReceive(response)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Avoids a retain cycle between WKUserContentController and the window controller.
final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

// MARK: - Document window

/// Qalam's window. Its title bar is transparent (it shows the blue window background), and AppKit then ignores double-clicks
/// on it, so this handles them like any other Mac window, with the action chosen in System Settings › Desktop & Dock
/// ("Double-click a window's title bar to"): Zoom or Fill, Minimise, or Do Nothing.
final class QalamWindow: NSWindow {
    /// A double-click on the empty part of the title bar (not on the close / minimise / zoom buttons)?
    func isTitleBarDoubleClick(_ event: NSEvent) -> Bool {
        guard event.type == .leftMouseDown, event.clickCount == 2, let frameView = contentView?.superview else { return false }
        let p = event.locationInWindow
        guard p.y > contentLayoutRect.maxY, p.y <= frame.height else { return false }
        var hit = frameView.hitTest(frameView.convert(p, from: nil))
        while let v = hit { if v is NSControl { return false }; hit = v.superview }
        return true
    }
    func performTitleBarDoubleClickAction() {
        let d = UserDefaults.standard
        switch d.string(forKey: "AppleActionOnDoubleClick") {
        case "None"?: break
        case "Minimize"?: performMiniaturize(nil)
        case nil where d.bool(forKey: "AppleMiniaturizeOnDoubleClick"): performMiniaturize(nil)
        default: performZoom(nil)   // "Maximize" (Zoom) and "Fill"
        }
    }
    override func sendEvent(_ event: NSEvent) {
        if isTitleBarDoubleClick(event) { performTitleBarDoubleClickAction(); return }
        super.sendEvent(event)
    }
}

final class DocWindowController: NSWindowController, NSWindowDelegate, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    weak var app: AppDelegate?
    var webView: WKWebView!
    var index: Int
    /// The file this window was given ({name, path, data}). A page that isn't up yet gets it with "init".
    var initialFile: [String: Any]?
    var template: String?
    /// The page has said "ready" and been sent "init". Until then a file waits for "init" (see openFile).
    var ready = false
    var dirty = false
    /// What the page said with its last "title": an untouched new document.
    var pageIsPristine = true
    /// Free for a file opened from Finder: an untouched new document. Not once it has been given a file or a template,
    /// although its page reports the blank document it started with until that has loaded.
    var pristine: Bool { pageIsPristine && initialFile == nil && template == nil }
    var path: String?
    var allowClose = false
    /// Liquid Glass look: the real macOS material (the desktop behind the window, frosted) under a transparent page.
    let backdrop = NSVisualEffectView()
    /// …and on macOS 26+ real Liquid Glass panels (NSGlassEffectView) behind the page's tab row, ribbon groups, status bar
    /// and side panes, placed where the page reports them (src/ui/glass.ts).
    var glassLayer = NSView()
    let glassHolder = NSView()
    var glassPanels: [String: NSView] = [:]   // by the page's name for each element (tabs, g0, g1 …, status)
    var printCallbackId: Any?

    init(app: AppDelegate, index: Int, file: [String: Any]?, template: String?) {
        self.app = app
        self.index = index
        self.initialFile = file
        self.template = template
        let win = QalamWindow(contentRect: NSRect(x: 0, y: 0, width: 1320, height: 880),
                           styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        super.init(window: win)
        win.titlebarAppearsTransparent = true
        win.backgroundColor = accentBlue
        win.appearance = NSAppearance(named: .darkAqua) // white title text on the blue title bar
        win.minSize = NSSize(width: 820, height: 560)
        win.title = uiLang == "ar" ? "قلم" : "Qalam"
        win.delegate = self
        win.isReleasedWhenClosed = false

        let cfg = WKWebViewConfiguration()
        if isTestRun { cfg.websiteDataStore = .nonPersistent() }   // never touch the user's settings or recovery data
        let resources = Bundle.main.resourceURL!.appendingPathComponent("app")
        cfg.setURLSchemeHandler(AppSchemeHandler(root: resources), forURLScheme: "qalam")
        cfg.userContentController.add(WeakHandler(self), name: "qalam")
        // the Mac's preferred languages, there before the page's scripts run: the page picks its language from them
        cfg.userContentController.addUserScript(WKUserScript(source: "window.systemLanguages = \(jsonString(Locale.preferredLanguages));",
                                                             injectionTime: .atDocumentStart, forMainFrameOnly: true))
        cfg.preferences.javaScriptCanOpenWindowsAutomatically = false
        let container = NSView(frame: win.contentView!.bounds)
        backdrop.frame = container.bounds
        backdrop.autoresizingMask = [.width, .height]
        backdrop.material = .sidebar   // clear and vibrant: the desktop's colours come through, softened
        backdrop.blendingMode = .behindWindow
        backdrop.state = .followsWindowActiveState
        backdrop.isHidden = true
        container.addSubview(backdrop)
        if #available(macOS 26.0, *) {
            let merge = NSGlassEffectContainerView(frame: container.bounds)   // renders the panels together, efficiently
            merge.contentView = glassHolder
            glassLayer = merge
        } else { glassLayer.addSubview(glassHolder) }
        glassLayer.frame = container.bounds
        glassLayer.autoresizingMask = [.width, .height]
        glassHolder.frame = glassLayer.bounds
        glassHolder.autoresizingMask = [.width, .height]
        glassLayer.isHidden = true
        container.addSubview(glassLayer)
        webView = WKWebView(frame: container.bounds, configuration: cfg)
        webView.appearance = NSAppearance(named: .aqua)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsMagnification = false
        webView.allowsBackForwardNavigationGestures = false
        if #available(macOS 13.3, *) { webView.isInspectable = true }
        container.addSubview(webView)
        win.contentView = container
        // the page always starts below the title bar (in the Liquid Glass look the backdrop also runs under it)
        webView.translatesAutoresizingMaskIntoConstraints = false
        var pins = [webView.leadingAnchor.constraint(equalTo: container.leadingAnchor),
                    webView.trailingAnchor.constraint(equalTo: container.trailingAnchor),
                    webView.bottomAnchor.constraint(equalTo: container.bottomAnchor)]
        if let guide = win.contentLayoutGuide as? NSLayoutGuide { pins.append(webView.topAnchor.constraint(equalTo: guide.topAnchor)) }
        else { pins.append(webView.topAnchor.constraint(equalTo: container.topAnchor)) }
        NSLayoutConstraint.activate(pins)

        if index == 0 && !isTestRun {
            win.setFrameAutosaveName("QalamDocumentWindow")
            if !win.setFrameUsingName("QalamDocumentWindow") { win.center() }
        }
        webView.load(URLRequest(url: URL(string: "qalam://app/index.html")!))
    }
    required init?(coder: NSCoder) { fatalError() }

    /// Original look: the blue window. Liquid Glass: a clear window whose page lets the frosted desktop show through.
    func applyLook(glass: Bool, dark: Bool) {
        guard let win = window else { return }
        backdrop.isHidden = !glass
        glassLayer.isHidden = !glass
        if glass {
            win.styleMask.insert(.fullSizeContentView)
            win.isOpaque = false
            win.backgroundColor = .clear
            win.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
        } else {
            win.styleMask.remove(.fullSizeContentView)
            win.isOpaque = true
            win.backgroundColor = accentBlue
            win.appearance = NSAppearance(named: .darkAqua) // white title text on the blue title bar
        }
        // WKWebView has no public switch for its background on macOS; "drawsBackground" is the long-standing key for it
        if webView.responds(to: NSSelectorFromString("_setDrawsBackground:")) || webView.responds(to: NSSelectorFromString("setDrawsBackground:")) {
            webView.setValue(!glass, forKey: "drawsBackground")
        }
        if #available(macOS 12.0, *) { webView.underPageBackgroundColor = glass ? .clear : nil }
    }

    /// Real glass panels at the page's rectangles ({id, x, y, w, h, r} in page points, from the top left). When the page
    /// says the change came from switching tabs or panes, the glass flows into its new shape like liquid.
    func setGlassPanels(_ rects: [[String: Any]], animate: Bool) {
        guard #available(macOS 26.0, *) else { return }
        let wf = webView.frame
        var placed: [(view: NSGlassEffectView, frame: NSRect, appears: Bool)] = []
        var seen = Set<String>()
        for (i, r) in rects.enumerated() {
            func n(_ k: String) -> CGFloat { CGFloat((r[k] as? NSNumber)?.doubleValue ?? 0) }
            let id = (r["id"] as? String) ?? "panel\(i)"
            seen.insert(id)
            var appears = false
            let g: NSGlassEffectView
            if let existing = glassPanels[id] as? NSGlassEffectView { g = existing } else {
                g = NSGlassEffectView()
                g.style = .clear                       // the clear variant: see-through, with strong lensing at the edges
                glassHolder.addSubview(g)
                glassPanels[id] = g
                appears = true
            }
            if g.isHidden || g.alphaValue < 0.01 { appears = true }
            g.cornerRadius = n("r")
            g.style = (r["s"] as? String) == "regular" ? .regular : .clear
            // which edges it hangs from, so it stays in place while the window is resized (until the page's next update)
            var mask: NSView.AutoresizingMask = []
            switch r["v"] as? String {
            case "b"?: mask.insert(.maxYMargin)           // pinned to the bottom (the status bar)
            case "f"?: mask.insert(.height)               // top and bottom (side panes)
            default: mask.insert(.minYMargin)             // pinned to the top
            }
            switch r["hz"] as? String {
            case "w"?: mask.insert(.width)
            case "r"?: mask.insert(.minXMargin)           // pinned to the right
            default: mask.insert(.maxXMargin)             // pinned to the left
            }
            g.autoresizingMask = mask
            placed.append((g, NSRect(x: wf.minX + n("x"), y: wf.maxY - n("y") - n("h"), width: n("w"), height: n("h")), appears))
        }
        // panels whose element is gone vanish at once: the page has already put something else in their place
        for (key, v) in glassPanels where !seen.contains(key) && !v.isHidden { v.isHidden = true; v.alphaValue = 1 }
        if animate && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion {
            let appearing = placed.filter { $0.appears }, moving = placed.filter { !$0.appears }
            for p in appearing { p.view.frame = p.frame; p.view.alphaValue = 0; p.view.isHidden = false }
            NSAnimationContext.runAnimationGroup { ctx in          // the glass that stays flows into its new shape
                ctx.duration = 0.38
                ctx.timingFunction = CAMediaTimingFunction(controlPoints: 0.2, 1.0, 0.3, 1.0)   // a soft, springy settle
                ctx.allowsImplicitAnimation = true
                for p in moving { p.view.animator().frame = p.frame; p.view.animator().alphaValue = 1 }
            }
            NSAnimationContext.runAnimationGroup { ctx in          // new glass fades in quickly
                ctx.duration = 0.2
                ctx.timingFunction = CAMediaTimingFunction(name: .easeOut)
                for p in appearing { p.view.animator().alphaValue = 1 }
            }
        } else {
            for p in placed { p.view.frame = p.frame; p.view.alphaValue = 1; p.view.isHidden = false }
        }
        send(["type": "glassApplied", "count": placed.count, "visible": glassPanels.values.filter { !$0.isHidden }.count])
    }

    // MARK: JS bridge
    func send(_ obj: [String: Any]) {
        webView.evaluateJavaScript("App.native.receive(\(jsonString(obj)))", completionHandler: nil)
    }
    func reply(_ id: Any?, _ obj: [String: Any]) {
        guard let id = id else { return }
        webView.evaluateJavaScript("App.native.reply(\(jsonString(id)), \(jsonString(obj)))", completionHandler: nil)
    }
    func command(_ name: String, _ arg: Any? = nil) {
        var m: [String: Any] = ["type": "menu", "command": name]
        if let a = arg { m["arg"] = a }
        send(m)
    }

    static func fileDict(_ url: URL) -> [String: Any]? {
        guard let data = try? Data(contentsOf: url) else { return nil }
        return ["name": url.lastPathComponent, "path": url.path, "data": data.base64EncodedString()]
    }

    /// Opens a file in this window, which is taken at once: the next file gets a window of its own (AppDelegate.open), even
    /// when several come together (Finder › Open, or dropped on the Dock icon). Until the page is up there is no App.native
    /// to take the file, so it waits and "init" brings it.
    func openFile(_ url: URL) {
        guard var f = DocWindowController.fileDict(url) else { return }
        initialFile = f
        NSDocumentController.shared.noteNewRecentDocumentURL(url)
        guard ready else { return }
        f["type"] = "openFile"
        f["skipConfirm"] = true
        send(f)
    }

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let cmd = m["cmd"] as? String else { return }
        let id = m["id"]
        switch cmd {
        case "ready":
            // the page's language (picked by the user, or the system's): the menus follow it, but only a pick is saved
            if let l = m["lang"] as? String, l != uiLang, STRINGS[l] != nil { uiLang = l; app?.buildMenu() }
            var initMsg: [String: Any] = ["type": "init", "windowIndex": index, "userName": NSFullUserName()]
            if #available(macOS 26.0, *) { initMsg["nativeGlass"] = true }   // real Liquid Glass panels are available
            if let f = initialFile { initMsg["file"] = f }
            if let t = template { initMsg["template"] = t }
            send(initMsg)
            ready = true
            if index == 0 { runTestHookIfRequested() }
        case "glass":
            setGlassPanels((m["rects"] as? [[String: Any]]) ?? [], animate: (m["animate"] as? Bool) ?? false)
        case "look":
            applyLook(glass: (m["look"] as? String) == "glass", dark: (m["dark"] as? Bool) ?? false)
        case "lang":   // the user picked another language
            if let l = m["lang"] as? String, STRINGS[l] != nil { saveLang(l); app?.buildMenu() }
        case "title":
            let title = (m["title"] as? String) ?? ""
            dirty = (m["dirty"] as? Bool) ?? false
            pageIsPristine = (m["pristine"] as? Bool) ?? false
            path = m["path"] as? String
            window?.title = title
            window?.isDocumentEdited = dirty
            window?.representedURL = path.map { URL(fileURLWithPath: $0) }
        case "open":
            let panel = NSOpenPanel()
            panel.allowsMultipleSelection = false
            panel.canChooseDirectories = false
            if let exts = m["exts"] as? [String] { panel.allowedContentTypes = exts.compactMap { UTType(filenameExtension: $0) } }
            panel.appearance = NSApp.effectiveAppearance
            panel.beginSheetModal(for: window!) { resp in
                if resp == .OK, let url = panel.url, var f = DocWindowController.fileDict(url) {
                    f["ok"] = true
                    NSDocumentController.shared.noteNewRecentDocumentURL(url)
                    self.reply(id, f)
                } else { self.reply(id, ["ok": false]) }
            }
        case "read":
            if let p = m["path"] as? String, var f = DocWindowController.fileDict(URL(fileURLWithPath: p)) { f["ok"] = true; reply(id, f) }
            else { reply(id, ["ok": false]) }
        case "save":
            guard let b64 = m["data"] as? String, let data = Data(base64Encoded: b64) else { reply(id, ["ok": false]); return }
            let write: (URL) -> Void = { url in
                do {
                    try data.write(to: url, options: .atomic)
                    NSDocumentController.shared.noteNewRecentDocumentURL(url)
                    self.reply(id, ["ok": true, "path": url.path, "name": url.lastPathComponent])
                } catch {
                    self.alert(error.localizedDescription)
                    self.reply(id, ["ok": false])
                }
            }
            if let p = m["path"] as? String, !p.isEmpty { write(URL(fileURLWithPath: p)); return }
            let panel = NSSavePanel()
            panel.nameFieldStringValue = (m["name"] as? String) ?? "document"
            if let ext = m["ext"] as? String, let t = UTType(filenameExtension: ext) { panel.allowedContentTypes = [t] }
            panel.canCreateDirectories = true
            panel.isExtensionHidden = false
            panel.appearance = NSApp.effectiveAppearance
            panel.beginSheetModal(for: window!) { resp in
                if resp == .OK, let url = panel.url { write(url) } else { self.reply(id, ["ok": false]) }
            }
        case "print":
            printDocument(id: id, width: (m["width"] as? Double) ?? 595.28, height: (m["height"] as? Double) ?? 841.89,
                          pdf: (m["pdf"] as? Bool) ?? false, name: (m["name"] as? String) ?? "document", path: m["path"] as? String)
        case "openURL":
            if let s = m["url"] as? String, let u = URL(string: s) { NSWorkspace.shared.open(u) }
        case "newWindow":
            app?.newWindow(file: nil, template: m["template"] as? String)
        case "openInNewWindow":
            if let p = m["path"] as? String { app?.newWindow(file: DocWindowController.fileDict(URL(fileURLWithPath: p)), template: nil) }
            else if let n = m["name"] as? String, let d = m["data"] as? String { app?.newWindow(file: ["name": n, "data": d], template: nil) }
        case "noteRecent":
            if let p = m["path"] as? String { NSDocumentController.shared.noteNewRecentDocumentURL(URL(fileURLWithPath: p)) }
        case "paste":
            window?.makeFirstResponder(webView)
            webView.perform(#selector(NSText.paste(_:)), with: nil)
        case "close":
            window?.performClose(nil)
        case "closeNow":
            allowClose = true
            window?.close()
            if (m["quitting"] as? Bool) == true { app?.continueQuit() }
        case "closeCancelled":
            app?.cancelQuit()
        default:
            break
        }
    }

    /// Developer test hook: QALAM_TEST_JS=<script.js> [QALAM_TEST_OUT=<result.txt>] [QALAM_TEST_PNG=<shot.png>]
    /// runs the script (async function body) in the first window, saves the result and a snapshot, then quits.
    func runTestHookIfRequested() {
        let env = ProcessInfo.processInfo.environment
        guard let jsPath = env["QALAM_TEST_JS"], let js = try? String(contentsOfFile: jsPath, encoding: .utf8) else { return }
        if env["QALAM_TEST_RESET"] != nil { NSDocumentController.shared.clearRecentDocuments(nil) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) {
            self.webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
                var text = ""
                switch result {
                case .success(let v): text = "\(v)"
                case .failure(let e): text = "JSERROR: \(e)"
                }
                if let out = env["QALAM_TEST_OUT"] { try? text.write(toFile: out, atomically: true, encoding: .utf8) } else { print(text) }
                let finish = { self.allowClose = true; exit(0) }
                if let png = env["QALAM_TEST_PNG"] {
                    self.webView.takeSnapshot(with: nil) { img, _ in
                        if let img = img, let t = img.tiffRepresentation, let b = NSBitmapImageRep(data: t), let d = b.representation(using: .png, properties: [:]) {
                            try? d.write(to: URL(fileURLWithPath: png))
                        }
                        finish()
                    }
                } else { finish() }
            }
        }
    }

    func alert(_ text: String) {
        let a = NSAlert()
        a.messageText = text
        a.beginSheetModal(for: window!, completionHandler: nil)
    }

    // MARK: Printing / PDF
    func printDocument(id: Any?, width: Double, height: Double, pdf: Bool, name: String, path: String? = nil) {
        let info = (NSPrintInfo.shared.copy() as! NSPrintInfo)
        info.paperSize = NSSize(width: width, height: height)
        info.orientation = width > height ? .landscape : .portrait
        info.topMargin = 0; info.bottomMargin = 0; info.leftMargin = 0; info.rightMargin = 0
        info.horizontalPagination = .automatic
        info.verticalPagination = .automatic
        info.isHorizontallyCentered = false
        info.isVerticallyCentered = false
        let run: (URL?) -> Void = { url in
            if let url = url {
                info.jobDisposition = .save
                info.dictionary()[NSPrintInfo.AttributeKey.jobSavingURL] = url
            }
            let op = self.webView.printOperation(with: info)
            op.showsPrintPanel = url == nil
            op.showsProgressPanel = true
            op.jobTitle = name
            op.view?.frame = self.webView.bounds
            self.printCallbackId = id
            op.runModal(for: self.window!, delegate: self, didRun: #selector(self.printDone(_:success:contextInfo:)), contextInfo: nil)
        }
        if pdf, let p = path { run(URL(fileURLWithPath: p)); return }
        if pdf {
            let panel = NSSavePanel()
            panel.nameFieldStringValue = name + ".pdf"
            panel.allowedContentTypes = [.pdf]
            panel.appearance = NSApp.effectiveAppearance
            panel.beginSheetModal(for: window!) { resp in
                if resp == .OK, let url = panel.url { run(url) } else { self.reply(id, ["ok": false]) }
            }
        } else { run(nil) }
    }
    @objc func printDone(_ op: NSPrintOperation, success: Bool, contextInfo: UnsafeMutableRawPointer?) {
        reply(printCallbackId, ["ok": success])
        printCallbackId = nil
    }

    // MARK: Window
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if allowClose || !dirty { return true }
        webView.evaluateJavaScript("App.native.requestClose(false)", completionHandler: nil)
        return false
    }
    func windowWillClose(_ notification: Notification) {
        app?.windowClosed(self)
    }
    func windowDidBecomeKey(_ notification: Notification) { app?.keyController = self }

    // MARK: WebView delegates
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, url.scheme != "qalam", url.scheme != "about", url.scheme != "data", url.scheme != "blob" {
            NSWorkspace.shared.open(url)
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { NSWorkspace.shared.open(url) }
        return nil
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.appearance = NSApp.effectiveAppearance
        panel.beginSheetModal(for: window!) { resp in completionHandler(resp == .OK ? panel.urls : nil) }
    }
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert()
        a.messageText = message
        a.beginSheetModal(for: window!) { _ in completionHandler() }
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = NSAlert()
        a.messageText = message
        a.addButton(withTitle: "OK")
        a.addButton(withTitle: "Cancel")
        a.beginSheetModal(for: window!) { r in completionHandler(r == .alertFirstButtonReturn) }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        ready = false   // the reloaded page says "ready" again and gets "init", with this window's file, again
        webView.reload()
    }
}

// MARK: - Application

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate {
    var controllers: [DocWindowController] = []
    weak var keyController: DocWindowController?
    var pendingURLs: [URL] = []
    var launched = false
    var quitting = false
    var nextIndex = 0
    let recentMenu = NSMenu()

    func applicationWillFinishLaunching(_ notification: Notification) {
        UserDefaults.standard.register(defaults: ["WebContinuousSpellCheckingEnabled": true, "NSAutomaticSpellingCorrectionEnabled": false])
        buildMenu()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        launched = true
        if pendingURLs.isEmpty { newWindow(file: nil, template: nil) }
        else { pendingURLs.forEach { open($0) }; pendingURLs = [] }
        NSApp.activate(ignoringOtherApps: true)
        becomeAppForWordDocumentsOnce()
    }

    /// A double-clicked Word document should open in Qalam, but macOS gives .docx files to Pages whatever Qalam's Info.plist
    /// claims. So the first time Qalam runs, it makes itself their app, as if the user had picked it in Finder (Get Info ›
    /// Open with › Change All). Only once: if the user later picks another app there, that choice stands.
    func becomeAppForWordDocumentsOnce() {
        let doneKey = "becameAppForDocx"
        guard !isTestRun, !UserDefaults.standard.bool(forKey: doneKey), let docx = UTType("org.openxmlformats.wordprocessingml.document") else { return }
        if let current = NSWorkspace.shared.urlForApplication(toOpen: docx), Bundle(url: current)?.bundleIdentifier == Bundle.main.bundleIdentifier {
            UserDefaults.standard.set(true, forKey: doneKey)
            return
        }
        NSWorkspace.shared.setDefaultApplication(at: Bundle.main.bundleURL, toOpen: docx) { error in
            DispatchQueue.main.async {
                if let error = error { NSLog("Qalam couldn't become the app for Word documents: \(error.localizedDescription)") }
                else { UserDefaults.standard.set(true, forKey: doneKey) }
            }
        }
    }

    func application(_ application: NSApplication, open urls: [URL]) {
        if !launched { pendingURLs += urls; return }
        urls.forEach { open($0) }
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        if !flag { newWindow(file: nil, template: nil) }
        return true
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { false }

    /// The same file on disk? (Paths can differ in case or by a symlink and still name one file.)
    static func sameFile(_ a: URL, _ b: URL) -> Bool {
        let key: Set<URLResourceKey> = [.fileResourceIdentifierKey]
        if let x = try? a.resourceValues(forKeys: key).fileResourceIdentifier, let y = try? b.resourceValues(forKeys: key).fileResourceIdentifier {
            return x.isEqual(y)
        }
        return a.standardizedFileURL.path == b.standardizedFileURL.path
    }

    func open(_ url: URL) {
        NSDocumentController.shared.noteNewRecentDocumentURL(url)
        // already open (say it was just saved here and then double-clicked in Finder): bring its window forward, like Word,
        // rather than opening a second copy that could overwrite the first
        if let c = controllers.first(where: { c in
            guard let p = c.path ?? (c.initialFile?["path"] as? String) else { return false }
            return AppDelegate.sameFile(URL(fileURLWithPath: p), url)
        }) {
            c.window?.makeKeyAndOrderFront(nil)
            return
        }
        if let c = controllers.first(where: { $0.pristine && !$0.dirty }) {
            c.openFile(url)
            c.window?.makeKeyAndOrderFront(nil)
        } else {
            newWindow(file: DocWindowController.fileDict(url), template: nil)
        }
    }

    func newWindow(file: [String: Any]?, template: String?) {
        let c = DocWindowController(app: self, index: nextIndex, file: file, template: template)
        nextIndex += 1
        if let key = keyController?.window ?? controllers.last?.window, let w = c.window {
            w.setFrame(key.frame, display: false)
            w.setFrameTopLeftPoint(w.cascadeTopLeft(from: NSPoint(x: key.frame.minX, y: key.frame.maxY)))
        }
        controllers.append(c)
        c.showWindow(nil)
        keyController = c
    }

    func windowClosed(_ c: DocWindowController) {
        controllers.removeAll { $0 === c }
    }

    // MARK: Quit with unsaved documents
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if controllers.contains(where: { $0.dirty }) {
            quitting = true
            continueQuit()
            return .terminateLater
        }
        return .terminateNow
    }
    func continueQuit() {
        guard quitting else { return }
        if let c = controllers.first(where: { $0.dirty && !$0.allowClose }) {
            c.window?.makeKeyAndOrderFront(nil)
            c.webView.evaluateJavaScript("App.native.requestClose(true)", completionHandler: nil)
        } else {
            quitting = false
            NSApp.reply(toApplicationShouldTerminate: true)
        }
    }
    func cancelQuit() {
        if quitting { quitting = false; NSApp.reply(toApplicationShouldTerminate: false) }
    }

    // MARK: Actions
    var key: DocWindowController? { keyController ?? controllers.first }
    @objc func newDocument(_ sender: Any?) { newWindow(file: nil, template: nil) }
    @objc func openDocument(_ sender: Any?) {
        if let k = key, k.window?.isVisible == true { k.command("open"); return }
        let panel = NSOpenPanel()
        panel.allowedContentTypes = ["docx", "html", "htm", "txt", "md"].compactMap { UTType(filenameExtension: $0) }
        if panel.runModal() == .OK, let url = panel.url { open(url) }
    }
    @objc func jsCommand(_ sender: NSMenuItem) {
        guard let parts = sender.representedObject as? [Any], let name = parts.first as? String else { return }
        var arg: Any? = parts.count > 1 ? parts[1] : nil
        if name == "equation", NSApp.currentEvent?.type == .keyDown { arg = "key" } // ⌃= inside an equation leaves it, as in Word
        key?.command(name, arg)
    }
    @objc func openRecent(_ sender: NSMenuItem) { if let u = sender.representedObject as? URL { open(u) } }
    @objc func clearRecent(_ sender: Any?) { NSDocumentController.shared.clearRecentDocuments(nil) }
    @objc func closeWindow(_ sender: Any?) { NSApp.keyWindow?.performClose(nil) }

    func menuNeedsUpdate(_ menu: NSMenu) {
        guard menu === recentMenu else { return }
        menu.removeAllItems()
        for url in NSDocumentController.shared.recentDocumentURLs {
            let it = NSMenuItem(title: url.lastPathComponent, action: #selector(openRecent(_:)), keyEquivalent: "")
            it.representedObject = url
            it.target = self
            it.image = NSWorkspace.shared.icon(forFile: url.path)
            it.image?.size = NSSize(width: 16, height: 16)
            menu.addItem(it)
        }
        if !menu.items.isEmpty { menu.addItem(.separator()) }
        let clear = NSMenuItem(title: T("clearRecent"), action: #selector(clearRecent(_:)), keyEquivalent: "")
        clear.target = self
        menu.addItem(clear)
    }

    // MARK: Menu bar
    func js(_ title: String, _ cmd: String, _ key: String = "", _ mods: NSEvent.ModifierFlags = [.command], arg: Any? = nil) -> NSMenuItem {
        let it = NSMenuItem(title: T(title), action: #selector(jsCommand(_:)), keyEquivalent: key)
        it.keyEquivalentModifierMask = mods
        it.representedObject = arg == nil ? [cmd] : [cmd, arg!]
        it.target = self
        return it
    }
    func item(_ title: String, _ action: Selector?, _ key: String = "", _ mods: NSEvent.ModifierFlags = [.command], target: AnyObject? = nil) -> NSMenuItem {
        let it = NSMenuItem(title: T(title), action: action, keyEquivalent: key)
        it.keyEquivalentModifierMask = mods
        if let t = target { it.target = t }
        return it
    }
    func submenu(_ title: String, _ items: [NSMenuItem]) -> NSMenuItem {
        let m = NSMenu(title: T(title))
        items.forEach { m.addItem($0) }
        let it = NSMenuItem(title: T(title), action: nil, keyEquivalent: "")
        it.submenu = m
        return it
    }

    func buildMenu() {
        let main = NSMenu()
        let appName = ProcessInfo.processInfo.processName
        let appMenu = NSMenu(title: appName)
        appMenu.addItem(js("about", "about"))
        appMenu.addItem(.separator())
        appMenu.addItem(js("settings", "fileMenu", ","))
        appMenu.addItem(.separator())
        let services = NSMenu()
        NSApp.servicesMenu = services
        let sv = NSMenuItem(title: T("services"), action: nil, keyEquivalent: "")
        sv.submenu = services
        appMenu.addItem(sv)
        appMenu.addItem(.separator())
        appMenu.addItem(item("hide", #selector(NSApplication.hide(_:)), "h"))
        appMenu.addItem(item("hideOthers", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]))
        appMenu.addItem(item("showAll", #selector(NSApplication.unhideAllApplications(_:))))
        appMenu.addItem(.separator())
        appMenu.addItem(item("quit", #selector(NSApplication.terminate(_:)), "q"))
        let appItem = NSMenuItem()
        appItem.submenu = appMenu
        main.addItem(appItem)

        recentMenu.delegate = self
        // the Open Recent menu is reused when the menu bar is rebuilt (language switch): detach it from the old menu bar first,
        // or AppKit throws "Menu to be set as submenu is already a submenu of some menu"
        recentMenu.supermenu?.items.first(where: { $0.submenu === recentMenu })?.submenu = nil
        let recentItem = NSMenuItem(title: T("openRecent"), action: nil, keyEquivalent: "")
        recentItem.submenu = recentMenu
        main.addItem(submenu("file", [
            item("new", #selector(newDocument(_:)), "n", target: self),
            item("open", #selector(openDocument(_:)), "o", target: self),
            recentItem,
            .separator(),
            item("close", #selector(closeWindow(_:)), "w", target: self),
            js("save", "save", "s"),
            js("saveAs", "saveAs", "s", [.command, .shift]),
            js("exportPDF", "exportPDF"),
            .separator(),
            js("pageSetup", "pageSetup", "p", [.command, .shift]),
            js("print", "print", "p"),
        ]))
        main.addItem(submenu("edit", [
            js("undo", "undo", "z"),
            js("redo", "redo", "z", [.command, .shift]),
            .separator(),
            item("cut", #selector(NSText.cut(_:)), "x"),
            item("copy", #selector(NSText.copy(_:)), "c"),
            item("paste", #selector(NSText.paste(_:)), "v"),
            js("pasteText", "pasteText", "v", [.command, .option, .shift]),
            item("selectAll", #selector(NSText.selectAll(_:)), "a"),
            .separator(),
            submenu("find", [js("findDots", "find", "f"), js("replace", "replace", "h", [.command, .shift]), js("goTo", "goTo", "g")]),
            submenu("spelling", [
                item("showSpelling", #selector(NSText.showGuessPanel(_:)), ":"),
                item("checkNow", #selector(NSText.checkSpelling(_:)), ";"),
                item("checkWhileTyping", #selector(NSTextView.toggleContinuousSpellChecking(_:))),
            ]),
        ]))
        main.addItem(submenu("insert", [
            js("table", "insertTable"), js("picture", "picture"),
            submenu("shapes", [
                js("shLine", "shapes", arg: "line"), js("shArrow", "shapes", arg: "lineArrow"), .separator(),
                js("shRect", "shapes", arg: "rect"), js("shRoundRect", "shapes", arg: "roundRect"), js("shOval", "shapes", arg: "ellipse"),
                js("shTriangle", "shapes", arg: "triangle"), js("shRightArrow", "shapes", arg: "rightArrow"), js("shStar", "shapes", arg: "star5"),
                js("shCallout", "shapes", arg: "wedgeRoundRectCallout"), .separator(), js("shMore", "showShapes"),
            ]),
            js("textBox", "textBox"),
            js("link", "link", "k"),
            js("pageBreak", "pageBreak", "\r"), .separator(),
            // as in Word for Mac: Equation is ⌃= (Alt+= on Windows)
            js("equation", "equation", "=", [.control]), js("symbol", "symbol"), js("date", "dateTime"), .separator(),
            // as in Word for Mac: ⌘⌥F footnote, ⌘⌥E endnote (Replace is ⇧⌘H)
            js("footnote", "insertFootnote", "f", [.command, .option]), js("endnote", "insertEndnote", "e", [.command, .option]),
            js("caption", "insertCaption"), js("crossRef", "crossRef"), .separator(),
            js("header", "editHeader"), js("footer", "editFooter"), js("pageNumber", "pageNumber", arg: "bottom-center"), .separator(),
            js("newComment", "newComment", "a", [.command, .option]),
        ]))
        main.addItem(submenu("format", [
            js("font", "fontDialog", "d"), js("paragraph", "paragraphDialog"), js("tabs", "tabsDialog"), .separator(),
            js("bold", "bold", "b"), js("italic", "italic", "i"), js("underline", "underline", "u"), .separator(),
            js("alignRight", "alignRight", "r"), js("center", "alignCenter", "e"), js("alignLeft", "alignLeft", "l"), js("justify", "justify", "j"), .separator(),
            js("rtl", "rtl"), js("ltr", "ltr"), .separator(),
            // pictures, shapes and text boxes (does nothing unless one is selected), like Word's Format › Wrap Text / Arrange
            submenu("wrapText", [
                js("wrapInline", "shapeWrap", arg: "inline"), .separator(),
                js("wrapSquare", "shapeWrap", arg: "square"), js("wrapTight", "shapeWrap", arg: "tight"), js("wrapThrough", "shapeWrap", arg: "through"),
                js("wrapTopBottom", "shapeWrap", arg: "topBottom"), js("wrapBehind", "shapeWrap", arg: "behind"), js("wrapFront", "shapeWrap", arg: "front"),
            ]),
            submenu("arrange", [
                js("bringFront", "bringFront"), js("bringForward", "bringForward"), js("sendBackward", "sendBackward"), js("sendBack", "sendBack"),
            ]),
            js("crop", "picCrop"),
        ]))
        main.addItem(submenu("review", [
            js("trackChanges", "trackChanges", "e", [.command, .shift]), .separator(),
            js("acceptChange", "acceptChange"), js("rejectChange", "rejectChange"),
            js("acceptAll", "acceptAll"), js("rejectAll", "rejectAll"),
            js("prevChange", "prevChange"), js("nextChange", "nextChange"), .separator(),
            js("newComment", "newComment"), js("prevComment", "prevComment"), js("nextComment", "nextComment"),
            js("showComments", "showComments"), .separator(),
            js("userName", "userName"),
        ]))
        main.addItem(submenu("view", [
            js("printLayout", "printLayout"), js("webLayout", "webLayout"), js("focus", "focusMode"), .separator(),
            js("zoomIn", "zoomIn", "="), js("zoomOut", "zoomOut", "-"), js("actualSize", "zoom100", "0"), .separator(),
            js("ruler", "ruler"), js("navPane", "navPane"), js("darkMode", "darkMode"), js("liquidGlass", "liquidGlass"), .separator(),
            submenu("language", LANGUAGES.map { lang in
                let it = js("language", "uiLanguage", arg: lang.id)
                it.title = lang.name
                it.state = lang.id == uiLang ? .on : .off
                return it
            }),
        ]))
        let windowMenu = NSMenu(title: T("window"))
        windowMenu.addItem(item("minimize", #selector(NSWindow.performMiniaturize(_:)), "m"))
        windowMenu.addItem(item("zoom", #selector(NSWindow.performZoom(_:))))
        windowMenu.addItem(.separator())
        windowMenu.addItem(item("front", #selector(NSApplication.arrangeInFront(_:))))
        let windowItem = NSMenuItem(title: T("window"), action: nil, keyEquivalent: "")
        windowItem.submenu = windowMenu
        main.addItem(windowItem)
        NSApp.windowsMenu = windowMenu
        let helpMenuItem = submenu("help", [js("shortcuts", "shortcuts", "/"), js("about", "about")])
        main.addItem(helpMenuItem)
        NSApp.helpMenu = helpMenuItem.submenu
        NSApp.mainMenu = main
    }
}

if isTestRun { UserDefaults.standard.register(defaults: ["ApplePersistenceIgnoreState": true]) }   // test runs: no window restoration, no "reopen windows?" prompt
// Holding a key down types it again and again. macOS's press and hold (the accent menu) swallows the repeats of every
// letter key, even keys without accents, so a held key typed its letter only once. Registered before the app starts
// (only Qalam's own default: a choice the user makes still wins, e.g.
// `defaults write app.qalam.writer ApplePressAndHoldEnabled -bool true` brings the accent menu back).
UserDefaults.standard.register(defaults: ["ApplePressAndHoldEnabled": false])
let application = NSApplication.shared
let delegate = AppDelegate()
application.delegate = delegate
application.setActivationPolicy(.regular)
application.run()
