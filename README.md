# قلم — Qalam

معالج نصوص **عربي أولاً** بواجهة مألوفة مثل Microsoft Word: شريط (Ribbon)، صفحات حقيقية، أنماط، جداول، صور، رأس وتذييل،
وحفظ وفتح ملفات Word ‏(‎.docx). يعمل كتطبيق ماك مستقل، ويمكن فتحه أيضاً في أي متصفح.

> An Arabic-first word processor with a Word-like interface. English instructions are further below.

---

## التشغيل

### تطبيق الماك (الطريقة الأسهل)
انقر نقراً مزدوجاً على **`Qalam.app`** داخل هذا المجلد. يمكنك نقله إلى مجلد التطبيقات (Applications) إن أردت.

بعد أي تعديل على الكود أعد بناء التطبيق (يحوّل كود TypeScript في `src/` إلى JavaScript مضغوط ثم يبني التطبيق):
```bash
./build-mac.sh
```
ولتثبيته في مجلد التطبيقات (Applications) بعد البناء: `./build-mac.sh --install`
(يتطلب أدوات المطوّر من Apple — ‏Xcode Command Line Tools — و‏Node.js، وكلاهما مثبت على هذا الجهاز.)

### ويندوز
ابنِ مُثبّت ويندوز موقَّعاً بشهادة توقيع الكود (يتطلب Node.js):
```bash
./build-windows.sh
```
ينتج `windows/dist/Qalam-Setup-1.0.0-x64.exe` و`-arm64.exe` (و`Qalam-Setup-1.0.0.exe` الذي يختار المعمارية بنفسه).
بلا شهادة خاصة بك يُنشئ السكربت شهادة ذاتية التوقيع في `windows/certs/` ويعيد استخدامها — احتفظ بهذا المجلد سرّاً ولا ترفعه.
لشهادة صادرة عن جهة موثوقة: `WIN_CSC_LINK=cert.pfx WIN_CSC_KEY_PASSWORD=… ./build-windows.sh`.
مع الشهادة ذاتية التوقيع يعرض ويندوز تحذير SmartScreen عند تشغيل المثبّت بعد تنزيله: اختر «مزيد من المعلومات» (More info) ثم «تشغيل على أي حال» (Run anyway).
لتجنّبه على أجهزتك انقل المثبّت بذاكرة USB، أو افتح خصائص الملف المنزَّل وفعّل «إلغاء الحظر» (Unblock). وعلى أجهزة Windows 11 التي فُعّل فيها
«التحكم الذكي في التطبيقات» (Smart App Control) يُمنع تشغيله تماماً. ولا يختفي التحذير عند الآخرين إلا بشهادة من جهة موثوقة، وبعد أن تكتسب سمعة لدى Microsoft.

### في المتصفح
ثبّت مرة واحدة حزمة Anthropic التي يستخدمها مساعد Claude ‏(`npm install`)، ثم حوّل كود TypeScript بالأمر `tsc` (أو `tsc --watch` ليُعاد التحويل عند كل حفظ)، ثم افتح الملف `app/index.html` في Safari أو Chrome. أو شغّل خادماً محلياً:
```bash
python3 -m http.server 8765 --directory app
```
ثم افتح `http://localhost:8765`.
يحتاج مساعد Claude أيضاً إلى الملف `app/vendor/anthropic-sdk.js`، ويبنيه `./build-web.sh` (شغّله مرة واحدة).

### النشر على الإنترنت
ابنِ نسخة الويب للنشر (مثل Cloudflare Pages):
```bash
./build-web.sh
```
ينتج `dist/web/`: نسخة من `app/` بكود JavaScript مضغوط (minified: بلا تعليقات ولا مسافات، وبأسماء قصيرة) وبلا ملفات `.map` التي تحمل كود TypeScript الأصلي كاملاً. وكل ملف يحمّله `index.html` يأخذ عنواناً فيه بصمة محتواه (`?v=…`)، فيرى الزوار النسخة الجديدة عند أول تحديث للصفحة بعد النشر، مع أن المتصفح يحتفظ بالملفات 4 ساعات.
في Cloudflare Pages: أمر البناء `bash build-web.sh` ومجلد الناتج `dist/web`، ويُنشر الموقع من جديد مع كل رفع (push) إلى `main`.
يستخدمه `./build-mac.sh` و`./build-windows.sh` أيضاً، فتطبيقا الماك وويندوز يحملان الكود المضغوط. ولتتبّع الأخطاء ابنِ نسخة مقروءة: `QALAM_MINIFY=0 ./build-mac.sh` (ولا تنشرها).
الضغط يصعّب قراءة الكود ولا يخفيه: لا تضع كلمات مرور أو مفاتيح API في كود الموقع (مساعد Claude يستخدم مفتاح كل مستخدم الذي يُدخله بنفسه ويُحفظ على جهازه).

### تثبيت الموقع كتطبيق (Edge وChrome)
يمكن تثبيت نسخة الويب كتطبيق: من «ملف ← تثبيت قلم» أو من زر التثبيت في شريط العنوان. بعدها يظهر قلم في «فتح باستخدام» لملفات Word ‏(‎.docx‎) في ويندوز والماك، فيفتح الملف عند النقر عليه مرتين (اختر «استخدام هذا التطبيق دائمًا» ليصبح الافتراضي، ويبقى LibreOffice أو Word خيارًا ثانيًا في «فتح باستخدام»)، والحفظ يكتب في الملف نفسه. يعتمد ذلك على `app/manifest.webmanifest` و`app/sw.js` (يُبقي آخر نسخة تعمل دون إنترنت).

---

## المزايا

| الفئة | المزايا |
|---|---|
| **العربية** | واجهة عربية بالكامل ومعكوسة (من اليمين لليسار) · اتجاه النص لكل فقرة (Ctrl + Shift الأيمن/الأيسر مثل Word) · ترقيم عربي (١، ٢، ٣ / أ، ب، ت / أبجد) · تاريخ هجري وميلادي · بحث يتجاهل التشكيل والتطويل وأشكال الألف · خطوط عربية من النظام · تصدير ‎.docx مع خصائص الاتجاه والخط العربي (`bidi`/`rtl`/`bCs`/`szCs`) |
| **الصفحات** | صفحات حقيقية بتخطيط الطباعة (A4، Letter، …) · هوامش واتجاه عمودي/أفقي · انتقال الأسطر بين الصفحات تلقائياً · فواصل صفحات · تقسيم الجداول بين الصفحات · رأس وتذييل وأرقام صفحات «الصفحة X من Y» · مسطرة · تكبير/تصغير · تخطيط ويب · وضع التركيز |
| **التنسيق** | الخط والحجم واللون والتمييز · غامق/مائل/تسطير/يتوسطه خط/مرتفع/منخفض · تغيير حالة الأحرف · نسخ التنسيق · مسح التنسيق · المحاذاة · التباعد · المسافة البادئة · التظليل والحدود · قوائم نقطية ومرقمة متعددة المستويات |
| **الأنماط** | عادي، بلا تباعد، العنوان، عنوان فرعي، عنوان 1–4، اقتباس، اقتباس مكثف |
| **الإدراج** | جداول (منتقي الشبكة؛ ومن تبويب «جدول»: إدراج الصفوف والأعمدة وحذفها، دمج الخلايا وتقسيمها، صف الرأس، الحدود، التظليل؛ والسحب عبر الخلايا يحددها ككتلة مثل Word فيُطبَّق التنسيق والحذف والكتابة والنسخ على الخلايا كاملة)، صور (من الملف أو بالسحب والإفلات أو اللصق)، ارتباطات، رموز، تاريخ ووقت، خط أفقي، صفحة فارغة |
| **الصور** | تبويب «تنسيق الصورة» مثل Word: تصحيحات (السطوع والتباين)، اللون (التشبع وإعادة التلوين: تدرّج رمادي، بني داكن، باهت، أبيض وأسود)، الشفافية، تغيير الصورة، إعادة تعيين الصورة · أنماط الصور (12 نمطاً: إطارات، ظلال، زوايا مستديرة، بيضاوي، انعكاس، حواف ناعمة) وحد الصورة وتأثيراتها · اقتصاص بسحب المقابض السوداء · **التفاف النص** كما في Word: على السطر مع النص، مربع، ضيق، خلال، أعلى وأسفل، خلف النص، أمام النص — من زر «خيارات التخطيط» بجانب الصورة أو من الشريط أو القائمة المختصرة أو قائمة «تنسيق» في شريط قوائم الماك؛ يلتف النص على الجانب الأعرض وتتحرك الصورة مع فقرتها · الموضع (على السطر أو 9 مواضع في الصفحة) · إحضار للأمام/إرسال للخلف، محاذاة، تدوير وقلب، الارتفاع والعرض مع الحفاظ على النسبة · نص بديل · كل ذلك يُحفظ في ملفات Word ويُقرأ منها |
| **الأشكال** | إدراج ← الأشكال: أكثر من 140 شكلاً بتصنيفات Word (خطوط وموصلات وأسهم، مستطيلات، أشكال أساسية، أسهم كتلية، أشكال المعادلات، مخطط انسيابي، نجوم وشعارات، وسائل شرح) ومربع نص · ارسم بالسحب (مع Shift لشكل متناسق) أو بنقرة واحدة · تحريك وتغيير الحجم وتدوير ومقابض صفراء لتعديل الشكل · كتابة نص داخل أي شكل · تبويب «تنسيق الشكل»: أنماط سريعة، تعبئة، مخطط، وزن، خطوط متقطعة، أسهم، ظل، محاذاة النص · التفاف النص بخياراته السبعة كما في الصور · إحضار للأمام/إرسال للخلف، محاذاة، قلب وتدوير، الارتفاع والعرض · يُحفظ في ملفات Word ويُقرأ منها |
| **المراجعة** | تعقب التغييرات (⇧⌘E): الإضافات تظهر بخط تحتها والمحذوفات يتوسطها خط، بلون لكل مؤلف مع اسمه وتاريخ التغيير، وأشرطة تغيير في الهامش · قبول/رفض (هذا التغيير، أو الكل، أو الانتقال إلى التالي) · التغيير السابق/التالي · طرق العرض: علامات بسيطة، كافة العلامات، بلا علامات، الأصلي · تعليقات (⌥⌘A) في عمود بجانب الصفحة مع الردود وحل سلسلة المحادثة وإعادة فتحها وحذفها · كل ذلك يُحفظ في ملفات Word ويُقرأ منها |
| **Claude** | مساعد ذكي مثل Copilot في Word: زر «✦ Claude» في آخر صف التبويبات يفتح جزءاً بجانب الصفحة تسأل فيه Claude (من Anthropic) عن مستندك وتطلب منه الكتابة · إجراءات سريعة على النص المحدد (من سهم الزر، أو القائمة المختصرة، أو اقتراحات الجزء): تحسين الكتابة، اختصار، توسيع، تصحيح الإملاء والقواعد، تغيير الأسلوب، ترجمة، شرح، تلخيص · وللمستند كله: تلخيص، اقتراح عنوان، مراجعة الكتابة، متابعة الكتابة · الإجابة تستبدل النص المحدد أو تُدرج عند المؤشر بتنسيقها (عناوين وقوائم وجداول)، ومع تعقب التغييرات تظهر تعديلاته باسم «Claude» · يحتاج مفتاح Anthropic API خاصاً بك، يُحفظ على جهازك فقط (ملف ← خيارات ← Claude، ومنها اختيار النموذج؛ الافتراضي Claude Opus 5.5) |
| **الملفات** | حفظ/فتح ‎.docx · ‏‎.html · ‏‎.txt / ‎.md · تصدير PDF · طباعة مطابقة للشاشة · قوالب (رسالة رسمية، تقرير، سيرة ذاتية) · المستندات الأخيرة · حفظ تلقائي واسترداد |
| **أخرى** | تراجع/إعادة · بحث واستبدال · جزء التنقل (العناوين) · عدد الكلمات · قراءة بصوت عالٍ · بحث عن الأوامر (⌥Q) · الوضع الداكن · مظهر «الزجاج السائل» الاختياري في تطبيق الماك (عرض ← الزجاج السائل) بطبقات زجاجية شفافة مثل أحدث macOS، والمظهر الأصلي يبقى الافتراضي · واجهة إنجليزية |

### اختصارات مفيدة
`⌘S` حفظ · `⌘O` فتح · `⌘P` طباعة · `⌘Z / ⇧⌘Z` تراجع/إعادة · `⌘B ⌘I ⌘U` غامق/مائل/تسطير · `⌘F` بحث · `⌘H` استبدال ·
`⌘K` ارتباط · `⌘↩` فاصل صفحات · `⌘⌥1/2/3` عنوان 1/2/3 · `⌘⇧N` عادي · `⌘] ⌘[` تكبير/تصغير الخط · `Tab / ⇧Tab` مستوى القائمة ·
`⇧⌘E` تعقب التغييرات · `⌥⌘A` تعليق جديد (و`⌘↩` داخل التعليق لنشره) ·
`Ctrl + Shift الأيمن/الأيسر` اتجاه الفقرة. القائمة الكاملة: تعليمات ← اختصارات لوحة المفاتيح.

---

## English

**Run:** double-click `Qalam.app` (macOS). Rebuild after changes with `./build-mac.sh` (it compiles the TypeScript too);
`./build-mac.sh --install` also installs it in /Applications.
In a browser: run `npm install` once (Anthropic's SDK, for the Claude assistant), then `tsc` (or `tsc --watch`), then open
`app/index.html` (or serve it: `python3 -m http.server 8765 --directory app`). The assistant also needs
`app/vendor/anthropic-sdk.js`, which `./build-web.sh` makes (run it once).

**Publish (web):** `./build-web.sh` compiles the TypeScript and copies `app/` to `dist/web/` with the JavaScript minified
by esbuild (no comments or spaces, short local names) and without source maps, which would carry the full TypeScript
source. Every file `index.html` loads gets a versioned address (`?v=` + the start of its SHA-1): browsers may keep
those files for 4 hours, but `index.html` is checked on every visit, so a new version shows at the next reload. On Cloudflare Pages: build command `bash build-web.sh`, build output directory `dist/web`; every push to `main`
deploys. `./build-mac.sh` and `./build-windows.sh` package `dist/web/` too, so the apps ship minified code. Put
`QALAM_MINIFY=0` before any of the three for a readable build with source maps (for debugging; don't publish it).
Minified code is hard to read, not secret: never put passwords or API keys in the web app. (The Claude assistant uses
each person's own API key, which they type in and which stays on their device.)

**Install the website as an app (Edge, Chrome):** File › Install Qalam (shown when the browser offers it) or the install
button in the address bar. The installed app is listed under *Open with* for Word files (`.docx`) on Windows and macOS,
so a double-click opens the file in Qalam (pick *Always use this app* to make it the default; LibreOffice or Word stay in
*Open with*), and Save writes back into that file. `app/manifest.webmanifest` declares the file handler (each file opens
in its own window at `/?file`, which skips restoring the last session); `src/main.ts` (`App.install`) receives the file
from `launchQueue`; `app/sw.js` is a network-first service worker that also keeps the last version working offline.

**Windows:** `./build-windows.sh` builds a signed installer (needs Node.js; runs on this Mac): the web app from
`dist/web/` (see *Publish*) inside an Electron shell (`windows/main.js`, which speaks the same `App.native` bridge as the Mac app), packaged
with NSIS into `windows/dist/Qalam-Setup-<version>-x64.exe`, `-arm64.exe`, and `Qalam-Setup-<version>.exe` (both, picks
the right one). `--x64` builds x64 only. The app, uninstaller and installer are Authenticode-signed (SHA-256, timestamped).
- *Certificate:* pass your own with `WIN_CSC_LINK=/path/cert.pfx WIN_CSC_KEY_PASSWORD=… ./build-windows.sh`. Without one,
  the script makes a self-signed certificate once in `windows/certs/` (key in `Qalam-CodeSigning.pfx`, password in
  `password.txt` — keep the folder private and back it up; it is git-ignored) and reuses it.
- *Self-signed means Windows doesn't know the publisher.* A downloaded installer gets SmartScreen's "Windows protected
  your PC" screen (click *More info › Run anyway*). On a PC with Smart App Control turned on (some new Windows 11
  installs) it is blocked outright, with no Run anyway option. Trusting `windows/certs/Qalam-CodeSigning.cer` on a PC
  (as administrator: `certutil -addstore Root Qalam-CodeSigning.cer` and `certutil -addstore TrustedPublisher Qalam-CodeSigning.cer`)
  makes Windows show "Qalam" as the publisher, but it is no fix for SmartScreen, which judges reputation online.
- *On your own PCs*, skip SmartScreen by copying the installer over on a USB stick, or by unblocking the download
  (right-click › Properties › tick *Unblock*): SmartScreen only checks files marked as downloaded from the internet.
  Once installed, Qalam opens without the warning.
- *For other people*, sign with a certificate from a certificate authority (`WIN_CSC_LINK`) or Microsoft Artifact Signing
  (formerly Trusted Signing). Even then SmartScreen warns until the certificate builds up reputation from downloads
  (EV certificates no longer skip this). An MSIX package published in the Microsoft Store is re-signed by Microsoft and doesn't warn.
- The installer lets you pick the folder, adds Start-menu and desktop shortcuts, and offers Qalam for .docx, .html, .txt and .md.

The interface is Arabic by default; switch to English from **View › English** (عرض ← English) or **File › Options**.

**Tables:** Insert › Table (grid picker or dialog). The Table tab, shown while the caret is in a table, inserts and deletes
rows and columns, merges and splits cells (Merge Cells joins the selected block of cells, Split Cells divides cells into
columns and rows) and sets the header row, borders and cell shading. Merged cells are saved to and read from Word files.
Dragging across cells selects them as a block, like Word: formatting goes to each cell, Delete clears them, typing or
pasting replaces their contents, and copy/cut take them as a table.

**Shapes:** Insert › Shapes offers 140+ shapes in Word's categories (lines and connectors, rectangles, basic shapes, block arrows,
equation shapes, flowchart, stars and banners, callouts) plus Text Box. Drag to draw (Shift keeps proportions) or click for a
default size; move, resize, rotate and use the yellow handles; type text into any shape. The Shape Format tab has quick styles,
fill, outline, weight, dashes, arrows, shadow, text alignment, wrapping (the same seven options as pictures, below),
order, align, rotate/flip and size. Shapes are saved to and read from Word files (as Word's own shape types).

**Draw:** the Draw tab writes and draws on the page with ink, like Word: Pen, Pencil (grainy) and Highlighter (see-through),
each with its own colour and thickness (click a chosen pen again, or its arrow); Eraser rubs out whole strokes; Lasso Select
lifts the strokes inside a loop into their own drawing; Select (or Esc, or another tab) goes back to editing. Strokes drawn
close together form one ink drawing, which floats in front of the text and is moved, resized, rotated, wrapped, recoloured
(Shape Outline) and thickened (Weight) like a shape. Ink to Shape turns lines, rectangles, diamonds, triangles and ovals you
draw into neat shapes; Ink Replay draws the ink again stroke by stroke. Ink is saved to Word files as freeform shapes, which
Word shows and Qalam opens as ink again.

**Pictures:** insert from Insert › Pictures, or drag and drop / paste. As in Word, a selected picture gets the Picture Format
tab: Corrections (brightness/contrast), Color (saturation; recolor to grayscale, sepia, washout, black and white),
Transparency, Change Picture, Reset Picture; Picture Styles (12 presets: frames, shadows, rounded, oval, reflected, soft
edges), Picture Border and Picture Effects; Alt Text; Position (in line, or one of 9 spots on the page), Wrap Text, Bring
Forward/Send Backward, Align, Rotate; Crop (drag the black handles, Esc or Enter to finish) and exact Height/Width (aspect
ratio kept). Text wrapping works like Word's: In Line with Text, Square, Tight, Through, Top and Bottom, Behind Text,
In Front of Text. Pick it from the Layout Options button beside the picture, the ribbon, the right-click menu, or
Format › Wrap Text in the Mac menu bar. Text flows around the picture on its wider side and the picture moves with its
paragraph. Cropping, corrections, styles, wrapping and position are saved to and read from Word files.

**Liquid Glass** (Mac app): an optional look after Apple's latest macOS design: tabs as capsules, every ribbon group a floating glass
card, glass menus, dialogs and status bar, Apple's system font and blue, in light and dark. The window
itself turns to real macOS glass, so your desktop shows through, frosted, and on macOS 26 or later the tab row, ribbon
groups, status bar and side panes are Apple's own Liquid Glass material (NSGlassEffectView, placed behind the page by
`src/ui/glass.ts`), in Apple's clear variant. It moves like liquid, too: the selection pill flows to the next tab (and up and down in the File tab and the Navigation pane),
the glass panels morph into the new ribbon layout, menus and dialogs spring open, buttons give when pressed and light
follows the pointer across the glass (all of it off when macOS's Reduce Motion is on). Turn it on from
**View › Liquid Glass** (also in the Mac menu bar) or **File › Options › Look**; the original look stays the default.
The browser and the Windows app don't offer it (`App.native.glass` is false there): they can't show the desktop behind
their window, and imitating the glass with CSS blur looks different and moves less smoothly.

**Review:** Track Changes (⇧⌘E) keeps insertions and deletions with author, date and a color per author; Accept/Reject
(this change, all, or move to next), Previous/Next, and four views (Simple Markup, All Markup, No Markup, Original).
Comments (⌥⌘A) appear in a column beside the page, with replies, resolve/reopen and delete. Both are saved to and read from
Word files. Your name comes from **Review › Change User Name** (on the Mac it defaults to your account name).

**Claude** (the AI assistant, like Copilot in Word): the **✦ Claude** button at the end of the tab row opens a pane beside
the page where you ask Claude, Anthropic's AI model, about your document or have it write. Quick actions for selected text
(the button's arrow, the right-click menu, or the pane's suggestions): Improve Writing, Make Shorter, Make Longer, Fix
Spelling and Grammar, Change Tone, Translate, Explain, Summarize; for the whole document: Summarize, Suggest a Title, Review
My Writing, Continue Writing. An answer can replace the selected text or go in at the cursor, with its formatting
(headings, lists, tables, bold); with Track Changes on, Claude's edits are tracked under the name "Claude", and Undo takes
them back. It needs your own Anthropic API key (console.anthropic.com), asked for the first time you open the pane and kept
in that browser's local storage on your device; change it, or the model, in **File › Options › Claude** (Claude Opus 5.5 by
default; Sonnet 5.5 and Haiku 5.5 are faster and cost less). What you ask goes from the app straight to Anthropic's API,
with the selected text and the document as Markdown; the document is sent again only when it has changed. How it works:
- `src/io/claude.ts` talks to the API through Anthropic's official TypeScript SDK (`package.json`), which `build-web.sh`
  installs (`npm ci`) and bundles for the browser into `app/vendor/anthropic-sdk.js` (its licences in
  `anthropic-sdk.LICENSE.txt` beside it); the app loads it the first time the assistant is used. Replies stream in; a
  request a model declines for safety reasons is answered by another model where the API offers one (server-side
  fallbacks); quick edits use low effort, questions medium.
- `src/ui/assistant.ts` is the pane, the quick actions and putting answers into the document. The conversation only ever
  grows (earlier turns, and the fixed system prompt, are never edited), so Claude's earlier reasoning stays valid and the
  prompt cache keeps working; a request that fails or is stopped is taken back out whole.
- `src/editor/markdown.ts` turns Claude's Markdown into safe HTML (escaped text, a fixed set of tags; the document gets it
  through `App.sanitize`) and the document into Markdown.

---

## Making it better (how the code is organised)

The app is written in TypeScript (in `src/`) and compiled by `tsc` to plain JavaScript in `app/js/`, the files
`index.html` loads. For publishing and for the apps, `./build-web.sh` also minifies it with esbuild (fetched by `npx`).
The one package is Anthropic's SDK for the Claude assistant (`package.json`, installed into `node_modules/`, which `tsc`
reads its types from); there are no other build tools or dependencies. The macOS app is a small Swift program that shows the
same web app in a native window.

```
src/                      TypeScript sources (compiled to app/js/ — that folder is build output, not in git)
  core/                   app.ts (namespace, events, prefs, native bridge) · i18n.ts (Arabic/English strings)
                          icons.ts (SVG icons) · commands.ts (command registry + shortcuts) · history.ts (undo/redo)
  editor/                 editor.ts (editing surface) · format.ts (formatting, styles, lists, fonts)
                          layout.ts (pages, pagination, zoom, header/footer, ruler, print) · tables.ts · images.ts
                          track.ts (Track Changes, accept/reject, current user) · comments.ts (comments + side column)
                          shape-defs.ts (★ the shape library) · shapes.ts (drawing, handles, shape text, Shape Format,
                          wrapping, stacking order) · pictures.ts (Picture Format: crop, corrections, styles, position)
                          ink.ts (the Draw tab: pens, eraser, lasso, Ink to Shape, Ink Replay)
                          selection.ts · sanitize.ts (paste cleanup) · doc-styles.ts (document CSS)
                          markdown.ts (Markdown ↔ document, for the Claude assistant)
  io/                     zip.ts · docx.ts (Word import/export) · files.ts (formats registry, open/save, autosave)
                          claude.ts (Claude: the API key, the model, streaming requests through Anthropic's SDK)
  ui/                     ribbon-spec.ts (★ the ribbon definition) · ribbon.ts · components.ts (menus, dialogs…)
                          dialogs.ts · panes.ts (status bar, navigation pane) · backstage.ts (File tab, templates)
                          assistant.ts (the Claude pane and quick actions) · glass.ts (where the Mac app draws real Liquid Glass)
  main.ts · globals.d.ts  start-up · declarations for browser APIs and the Mac bridge
app/
  index.html              page skeleton + script load order
  css/ui.css              interface styles (logical properties → mirrors for RTL automatically)
  css/glass.css           the Mac app's optional Liquid Glass look (everything under :root[data-look="glass"])
  vendor/                 Anthropic's SDK bundled for the browser, and its licences (made by build-web.sh, not in git)
mac/                      main.swift (native shell) · Info.plist · make_icon.swift
windows/                  main.js (Electron shell) · preload.js · package.json (installer settings)
tsconfig.json             TypeScript settings
package.json              the one package: Anthropic's SDK (exact version; package-lock.json pins it)
build-web.sh              compiles the TypeScript and builds the minified web app in dist/web/ (what gets published)
build-mac.sh              builds Qalam.app around dist/web/
build-windows.sh          builds the signed Windows installers around dist/web/
```

### TypeScript
Each file is one `namespace App { … }` block. What it `export`s becomes part of the global `App` object (e.g.
`export const shapes = S;` is `App.shapes`), everything else stays private to the file, and the files load in the order
listed in `index.html`. Modules call each other as `App.layout.paginate()`, and the compiler checks those calls across
files. Run `tsc` to compile and type-check, or `tsc --watch` while you work. IntelliJ/WebStorm picks up `tsconfig.json`
and shows errors as you type. `./build-mac.sh` refuses to build while there are type errors. The settings start
permissive (`strict: false`, untyped parameters are allowed); the next step is to turn on `noImplicitAny` and then
`strictNullChecks`, file by file.

### Add a button
1. Register a command (any file in `src/`, e.g. `src/editor/format.ts`):
   ```ts
   App.commands.register('wordArt', {
     label: 'cmd.wordArt', icon: 'style', shortcut: 'Mod+Shift+W',
     run: () => App.editor.change(() => App.editor.insertHTML('<p class="st-title">…</p>')),
   });
   ```
2. Add the label to both languages in `src/core/i18n.ts`: `'cmd.wordArt': 'نص فني'` / `'cmd.wordArt': 'WordArt'`.
3. Put it on the ribbon in `src/ui/ribbon-spec.ts`: `{ cmd: 'wordArt', size: 'big' }`.

The same command automatically works in the command search box (⌥Q) and from its keyboard shortcut.
Wrap document changes in `App.editor.change(fn)` so undo/redo and pagination stay correct.

### Add a file format
```ts
App.formats.register({ id: 'rtf', ext: ['rtf'], label: 'fmt.rtf', desc: 'fmt.rtf.desc', icon: 'txt', mime: 'application/rtf',
  open: async (arrayBuffer, name) => ({ html, header: '', footer: '', settings: App.files.defaultSettings() }),
  save: async (doc) => new Blob([...]) });
```

### Add a shape
Add a definition to `DEFS` in `src/editor/shape-defs.ts` and its id to a category:
```ts
myBadge: { ar: 'شارة', en: 'Badge', prst: 'octagon', paths: (w, h) => [{ d: `M0 0H${w}V${h}H0Z` }] },
```
`paths` returns SVG path data for a w×h box; `prst` is the DrawingML preset used in Word files. Optional: `adj` (default
adjust values), `handles` (yellow handles), `text` (where text goes inside the shape).

### Add a template
Push an object to `App.templates` in `src/ui/backstage.ts` (`{ id, label, html: { ar, en } }`).

### Add a language
Add an object to `STRINGS` in `src/core/i18n.ts` (missing keys fall back to English) and list it in `App.i18n.languages`.

### Testing hook (developers)
The Mac app can run a script and take a snapshot, then quit — handy for automated checks:
```bash
QALAM_TEST_JS=test.js QALAM_TEST_OUT=result.txt QALAM_TEST_PNG=shot.png ./Qalam.app/Contents/MacOS/Qalam
```
`test.js` is the body of an async function, e.g. `return App.layout.pages;`. A test run gets private in-memory storage
and never restores windows or saves settings, so it can't touch your preferences or unsaved-document recovery.
The Windows shell has the same hook (without the snapshot): `cd windows && QALAM_TEST_JS=test.js npx electron .`
Error messages from the minified app name short local variables; build with `QALAM_MINIFY=0 ./build-mac.sh` for readable ones.

---

### How review markup is stored
Tracked insertions/deletions are `<ins>`/`<del>` elements with `data-a` (author) and `data-d` (date); an inserted or deleted
paragraph mark (or table, page break) is flagged on the element with `data-tc="ins|del"`, `data-tca`, `data-tcd`.
Comment anchors are `<span class="cmt" data-cid="…">`; the comment text, replies and resolved state live in `App.doc.comments`.
Export maps them to `<w:ins>`/`<w:del>`, `comments.xml` and `commentsExtended.xml` (replies, resolved).

### How pictures and shapes are stored
Both are `<span class="shape" data-shape="…" contenteditable="false">` at the start of their anchor paragraph (a picture holds
`.pic-box > img`). The `data-*` attributes are the source of truth and the drawing is rebuilt from them when a file loads:
`data-wrap` (inline · square · tight · through · topBottom · behind · front), `data-z` (stacking order: one order for
everything above the text, another for Behind Text), `data-distl/r/t/b` (distance from text), and for pictures `data-crop`
(left,top,right,bottom fractions), `data-bright` · `data-contrast` · `data-sat` · `data-recolor` · `data-transp` and
`data-pgeo` (rect · round · oval · diag). An ink drawing (`data-shape="ink"`) keeps its strokes in `data-ink`
(`tool;#RRGGBB;width;x,y x,y …|…`, tool p pen · c pencil · h highlighter) measured at the size in `data-inkw`/`data-inkh`,
so resizing scales them. Text wrapping is done in `layout.ts`: the text flow gets exclusion floats beside
each wrapped object (`pg-ex` on the left, `pg-exr` on the right), recomputed until the layout is stable. Word export uses
DrawingML (`wp:inline`/`wp:anchor` with `wrapSquare`/`wrapTight`/`wrapThrough`/`wrapTopAndBottom`/`wrapNone`).

### How tables are stored
Merged cells are ordinary `colspan`/`rowspan` cells; `tables.ts` works on a table's grid of slots (`App.tables.grid`), so
row/column commands keep merged cells whole. Set column widths live in a `<colgroup>` (percentages): with
`table-layout: fixed` the browser would otherwise take them from the first row, where a merged cell evens out the columns
it spans. Tables without set widths have equal columns. Word export writes `gridSpan` and `vMerge`.
A selection from one cell to another is a block of cells (`App.tables.block()`): the cells get the `q-cellsel` class (a
tint; the browser's own highlight, which runs through the cells in reading order, is hidden), and formatting commands run
once per cell through `App.commands.around`.

### Version control
The project is a git repository (branch `main`). `Qalam.app` and `dist/` are build output and are not committed — run
`./build-mac.sh` or `./build-web.sh`.

## Not in this first version (ideas for next steps)
Tight and Through wrap around the object's box (no Edit Wrap Points) · objects inside table cells don't push text aside, and
pictures in headers/footers are in line only · Remove Background, Artistic Effects, Compress Pictures and Crop to Shape ·
grouping shapes · Ink to Math, Drawing Canvas, pen pressure, and Word's own ink (InkML), which opens as a picture · gradient fills and 3-D effects · LibreOffice draws an oval or rounded picture that is
also cropped or recolored as a plain shape (Word shows it correctly) ·
Footnotes · columns · draggable ruler indents · table of contents ·
equations · Track Changes for formatting (bold, styles…) and table rows/columns (whole inserted tables are tracked) ·
moves are tracked as a deletion plus an insertion · comments are not printed and cannot be added in headers/footers ·
Word-level `.docx` fidelity for every feature (current export/import covers paragraph styles, character formatting, lists,
tables, pictures and shapes with their wrapping, links, page breaks, header/footer with page numbers, page setup, tracked
changes and comments).
