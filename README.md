# قلم — Qalam

معالج نصوص **عربي أولاً** بواجهة مألوفة مثل Microsoft Word: شريط (Ribbon)، صفحات حقيقية، أنماط، جداول، صور، رأس وتذييل،
وحفظ وفتح ملفات Word ‏(‎.docx). يعمل كتطبيق ماك مستقل، ويمكن فتحه أيضاً في أي متصفح.

> An Arabic-first word processor with a Word-like interface. English instructions are further below.

---

## التشغيل

### تطبيق الماك (الطريقة الأسهل)
انقر نقراً مزدوجاً على **`Qalam.app`** داخل هذا المجلد. يمكنك نقله إلى مجلد التطبيقات (Applications) إن أردت.

بعد أي تعديل على الكود أعد بناء التطبيق:
```bash
./build-mac.sh
```
(يتطلب أدوات المطوّر من Apple — ‏Xcode Command Line Tools — وهي مثبتة على هذا الجهاز.)

### في المتصفح
افتح الملف `app/index.html` في Safari أو Chrome. أو شغّل خادماً محلياً:
```bash
python3 -m http.server 8765 --directory app
```
ثم افتح `http://localhost:8765`.

---

## المزايا

| الفئة | المزايا |
|---|---|
| **العربية** | واجهة عربية بالكامل ومعكوسة (من اليمين لليسار) · اتجاه النص لكل فقرة (Ctrl + Shift الأيمن/الأيسر مثل Word) · ترقيم عربي (١، ٢، ٣ / أ، ب، ت / أبجد) · تاريخ هجري وميلادي · بحث يتجاهل التشكيل والتطويل وأشكال الألف · خطوط عربية من النظام · تصدير ‎.docx مع خصائص الاتجاه والخط العربي (`bidi`/`rtl`/`bCs`/`szCs`) |
| **الصفحات** | صفحات حقيقية بتخطيط الطباعة (A4، Letter، …) · هوامش واتجاه عمودي/أفقي · انتقال الأسطر بين الصفحات تلقائياً · فواصل صفحات · تقسيم الجداول بين الصفحات · رأس وتذييل وأرقام صفحات «الصفحة X من Y» · مسطرة · تكبير/تصغير · تخطيط ويب · وضع التركيز |
| **التنسيق** | الخط والحجم واللون والتمييز · غامق/مائل/تسطير/يتوسطه خط/مرتفع/منخفض · تغيير حالة الأحرف · نسخ التنسيق · مسح التنسيق · المحاذاة · التباعد · المسافة البادئة · التظليل والحدود · قوائم نقطية ومرقمة متعددة المستويات |
| **الأنماط** | عادي، بلا تباعد، العنوان، عنوان فرعي، عنوان 1–4، اقتباس، اقتباس مكثف |
| **الإدراج** | جداول (منتقي الشبكة)، صور (سحب وإفلات/لصق، مع مقابض لتغيير الحجم)، ارتباطات، رموز، تاريخ ووقت، خط أفقي، صفحة فارغة |
| **الأشكال** | إدراج ← الأشكال: أكثر من 140 شكلاً بتصنيفات Word (خطوط وموصلات وأسهم، مستطيلات، أشكال أساسية، أسهم كتلية، أشكال المعادلات، مخطط انسيابي، نجوم وشعارات، وسائل شرح) ومربع نص · ارسم بالسحب (مع Shift لشكل متناسق) أو بنقرة واحدة · تحريك وتغيير الحجم وتدوير ومقابض صفراء لتعديل الشكل · كتابة نص داخل أي شكل · تبويب «تنسيق الشكل»: أنماط سريعة، تعبئة، مخطط، وزن، خطوط متقطعة، أسهم، ظل، محاذاة النص · التفاف النص (أمام النص، خلف النص، على السطر مع النص) · إحضار للأمام/إرسال للخلف، محاذاة، قلب وتدوير، الارتفاع والعرض · يُحفظ في ملفات Word ويُقرأ منها |
| **المراجعة** | تعقب التغييرات (⇧⌘E): الإضافات تظهر بخط تحتها والمحذوفات يتوسطها خط، بلون لكل مؤلف مع اسمه وتاريخ التغيير، وأشرطة تغيير في الهامش · قبول/رفض (هذا التغيير، أو الكل، أو الانتقال إلى التالي) · التغيير السابق/التالي · طرق العرض: علامات بسيطة، كافة العلامات، بلا علامات، الأصلي · تعليقات (⌥⌘A) في عمود بجانب الصفحة مع الردود وحل سلسلة المحادثة وإعادة فتحها وحذفها · كل ذلك يُحفظ في ملفات Word ويُقرأ منها |
| **الملفات** | حفظ/فتح ‎.docx · ‏‎.html · ‏‎.txt / ‎.md · تصدير PDF · طباعة مطابقة للشاشة · قوالب (رسالة رسمية، تقرير، سيرة ذاتية) · المستندات الأخيرة · حفظ تلقائي واسترداد |
| **أخرى** | تراجع/إعادة · بحث واستبدال · جزء التنقل (العناوين) · عدد الكلمات · قراءة بصوت عالٍ · بحث عن الأوامر (⌥Q) · الوضع الداكن · واجهة إنجليزية |

### اختصارات مفيدة
`⌘S` حفظ · `⌘O` فتح · `⌘P` طباعة · `⌘Z / ⇧⌘Z` تراجع/إعادة · `⌘B ⌘I ⌘U` غامق/مائل/تسطير · `⌘F` بحث · `⌘H` استبدال ·
`⌘K` ارتباط · `⌘↩` فاصل صفحات · `⌘⌥1/2/3` عنوان 1/2/3 · `⌘⇧N` عادي · `⌘] ⌘[` تكبير/تصغير الخط · `Tab / ⇧Tab` مستوى القائمة ·
`⇧⌘E` تعقب التغييرات · `⌥⌘A` تعليق جديد (و`⌘↩` داخل التعليق لنشره) ·
`Ctrl + Shift الأيمن/الأيسر` اتجاه الفقرة. القائمة الكاملة: تعليمات ← اختصارات لوحة المفاتيح.

---

## English

**Run:** double-click `Qalam.app` (macOS). Rebuild after changes with `./build-mac.sh`.
Or open `app/index.html` in a browser (or serve it: `python3 -m http.server 8765 --directory app`).

The interface is Arabic by default; switch to English from **View › English** (عرض ← English) or **File › Options**.

**Shapes:** Insert › Shapes offers 140+ shapes in Word's categories (lines and connectors, rectangles, basic shapes, block arrows,
equation shapes, flowchart, stars and banners, callouts) plus Text Box. Drag to draw (Shift keeps proportions) or click for a
default size; move, resize, rotate and use the yellow handles; type text into any shape. The Shape Format tab has quick styles,
fill, outline, weight, dashes, arrows, shadow, text alignment, wrapping (In Front of Text, Behind Text, In Line with Text),
order, align, rotate/flip and size. Shapes are saved to and read from Word files (as Word's own shape types).

**Review:** Track Changes (⇧⌘E) keeps insertions and deletions with author, date and a color per author; Accept/Reject
(this change, all, or move to next), Previous/Next, and four views (Simple Markup, All Markup, No Markup, Original).
Comments (⌥⌘A) appear in a column beside the page, with replies, resolve/reopen and delete. Both are saved to and read from
Word files. Your name comes from **Review › Change User Name** (on the Mac it defaults to your account name).

---

## Making it better (how the code is organised)

Everything is plain HTML/CSS/JavaScript, no build step and no dependencies. The macOS app is a small Swift program that shows
the same web app in a native window.

```
app/
  index.html              page skeleton + script load order
  css/ui.css              interface styles (logical properties → mirrors for RTL automatically)
  js/core/                app.js (namespace, events, prefs, native bridge) · i18n.js (Arabic/English strings)
                          icons.js (SVG icons) · commands.js (command registry + shortcuts) · history.js (undo/redo)
  js/editor/              editor.js (editing surface) · format.js (formatting, styles, lists, fonts)
                          layout.js (pages, pagination, zoom, header/footer, ruler, print) · tables.js · images.js
                          track.js (Track Changes, accept/reject, current user) · comments.js (comments + side column)
                          shape-defs.js (★ the shape library) · shapes.js (drawing, handles, shape text, Shape Format)
                          selection.js · sanitize.js (paste cleanup) · doc-styles.js (document CSS)
  js/io/                  zip.js · docx.js (Word import/export) · files.js (formats registry, open/save, autosave)
  js/ui/                  ribbon-spec.js (★ the ribbon definition) · ribbon.js · components.js (menus, dialogs…)
                          dialogs.js · panes.js (status bar, navigation pane) · backstage.js (File tab, templates)
mac/                      main.swift (native shell) · Info.plist · make_icon.swift
build-mac.sh              builds Qalam.app
```

### Add a button
1. Register a command (any `js` file, e.g. `js/editor/format.js`):
   ```js
   App.commands.register('wordArt', {
     label: 'cmd.wordArt', icon: 'style', shortcut: 'Mod+Shift+W',
     run: () => App.editor.change(() => App.editor.insertHTML('<p class="st-title">…</p>')),
   });
   ```
2. Add the label to both languages in `js/core/i18n.js`: `'cmd.wordArt': 'نص فني'` / `'cmd.wordArt': 'WordArt'`.
3. Put it on the ribbon in `js/ui/ribbon-spec.js`: `{ cmd: 'wordArt', size: 'big' }`.

The same command automatically works in the command search box (⌥Q) and from its keyboard shortcut.
Wrap document changes in `App.editor.change(fn)` so undo/redo and pagination stay correct.

### Add a file format
```js
App.formats.register({ id: 'rtf', ext: ['rtf'], label: 'fmt.rtf', desc: 'fmt.rtf.desc', icon: 'txt', mime: 'application/rtf',
  open: async (arrayBuffer, name) => ({ html, header: '', footer: '', settings: App.files.defaultSettings() }),
  save: async (doc) => new Blob([...]) });
```

### Add a shape
Add a definition to `DEFS` in `js/editor/shape-defs.js` and its id to a category:
```js
myBadge: { ar: 'شارة', en: 'Badge', prst: 'octagon', paths: (w, h) => [{ d: `M0 0H${w}V${h}H0Z` }] },
```
`paths` returns SVG path data for a w×h box; `prst` is the DrawingML preset used in Word files. Optional: `adj` (default
adjust values), `handles` (yellow handles), `text` (where text goes inside the shape).

### Add a template
Push an object to `App.templates` in `js/ui/backstage.js` (`{ id, label, html: { ar, en } }`).

### Add a language
Add an object to `STRINGS` in `js/core/i18n.js` (missing keys fall back to English) and list it in `App.i18n.languages`.

### Testing hook (developers)
The Mac app can run a script and take a snapshot, then quit — handy for automated checks:
```bash
QALAM_TEST_JS=test.js QALAM_TEST_OUT=result.txt QALAM_TEST_PNG=shot.png ./Qalam.app/Contents/MacOS/Qalam
```
`test.js` is the body of an async function, e.g. `return App.layout.pages;`.

---

### How review markup is stored
Tracked insertions/deletions are `<ins>`/`<del>` elements with `data-a` (author) and `data-d` (date); an inserted or deleted
paragraph mark (or table, page break) is flagged on the element with `data-tc="ins|del"`, `data-tca`, `data-tcd`.
Comment anchors are `<span class="cmt" data-cid="…">`; the comment text, replies and resolved state live in `App.doc.comments`.
Export maps them to `<w:ins>`/`<w:del>`, `comments.xml` and `commentsExtended.xml` (replies, resolved).

### Version control
The project is a git repository (branch `main`). `Qalam.app` is build output and is not committed — run `./build-mac.sh`.

## Not in this first version (ideas for next steps)
Text flowing around shapes (Square/Tight wrapping) · grouping shapes · freeform drawing · gradient fills and 3-D effects ·
Footnotes · columns · text wrapping around pictures · merged table cells · draggable ruler indents · table of contents ·
equations · Track Changes for formatting (bold, styles…) and table rows/columns (whole inserted tables are tracked) ·
moves are tracked as a deletion plus an insertion · comments are not printed and cannot be added in headers/footers ·
Word-level `.docx` fidelity for every feature (current export/import covers paragraph styles, character formatting, lists,
tables, images, links, page breaks, header/footer with page numbers, page setup, tracked changes and comments).
