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

عند النقر مرتين على ملف Word ‏(‎.docx‎) يُفتح في قلم: في أول تشغيل يجعل قلم نفسه التطبيق الذي يفتح هذه الملفات (فالماك يعطيها لـPages مهما أعلن التطبيق)، كما لو اخترته في Finder من «إظهار المعلومات ← فتح باستخدام ← تغيير الكل». يحدث ذلك مرة واحدة فقط، فإن اخترت تطبيقاً آخر بعدها يبقى اختيارك. ويعرضها Finder بأيقونة قلم، وإن كان الملف مفتوحاً من قبل تتقدّم نافذته بدل فتح نسخة ثانية.

### ويندوز
ابنِ مُثبّت ويندوز موقَّعاً بشهادة توقيع الكود (يتطلب Node.js، ويعمل على هذا الماك):
```bash
./build-windows.sh
```
ينتج `windows/dist/Qalam-Setup-1.0.0-x64.exe` و`-arm64.exe` (و`Qalam-Setup-1.0.0.exe` الذي يختار المعمارية بنفسه). ولبناء x64 وحده: `./build-windows.sh --x64`.
بلا شهادة خاصة بك يُنشئ السكربت شهادة ذاتية التوقيع في `windows/certs/` ويعيد استخدامها — احتفظ بهذا المجلد سرّاً ولا ترفعه.
لشهادة صادرة عن جهة موثوقة: `WIN_CSC_LINK=cert.pfx WIN_CSC_KEY_PASSWORD=… ./build-windows.sh`.
مع الشهادة ذاتية التوقيع يعرض ويندوز تحذير SmartScreen عند تشغيل المثبّت بعد تنزيله: اختر «مزيد من المعلومات» (More info) ثم «تشغيل على أي حال» (Run anyway).
لتجنّبه على أجهزتك انقل المثبّت بذاكرة USB، أو افتح خصائص الملف المنزَّل وفعّل «إلغاء الحظر» (Unblock). وعلى أجهزة Windows 11 التي فُعّل فيها
«التحكم الذكي في التطبيقات» (Smart App Control) يُمنع تشغيله تماماً. ولا يختفي التحذير عند الآخرين إلا بشهادة من جهة موثوقة، وبعد أن تكتسب سمعة لدى Microsoft.

يسجّل المثبّت قلم لملفات Word ‏(‎.docx‎) ويضعه في «فتح باستخدام» وفي «الإعدادات ← التطبيقات ← التطبيقات الافتراضية». إن لم يُختر تطبيق آخر لملفات Word تُفتح في قلم مباشرة، وإلا يسأل ويندوز مرة واحدة «كيف تريد فتح هذا الملف؟»: اختر قلم ثم «دائماً»، فويندوز لا يسمح لأي برنامج بأن يجعل نفسه الافتراضي. ويظهر قلم أيضاً في «فتح باستخدام» لصفحات الويب والملفات النصية ‏(‎.html و‎.htm و‎.txt و‎.md‎) دون أن يغيّر التطبيق الذي يفتحها، كما في الماك (والتحديث من نسخة أقدم من قلم يعيد إليها تطبيقها السابق). يتكلم المثبّت العربية أو الإنجليزية أو الألمانية بحسب لغة ويندوز، وبها يسمّي المستكشف أنواع هذه الملفات. وإن كان الملف مفتوحاً من قبل تتقدّم نافذته بدل فتح نسخة ثانية، والملفات التي تُفتح معاً (عدة ملفات محددة في المستكشف) يأخذ كل منها نافذته.

### في المتصفح
حوّل كود TypeScript أولاً بالأمر `tsc` (أو `tsc --watch` ليُعاد التحويل عند كل حفظ)، ثم افتح الملف `app/index.html` في Safari أو Chrome. أو شغّل خادماً محلياً:
```bash
python3 -m http.server 8765 --directory app
```
ثم افتح `http://localhost:8765`.

### النشر على الإنترنت
ابنِ نسخة الويب للنشر (مثل Cloudflare Pages):
```bash
./build-web.sh
```
ينتج `dist/web/`: نسخة من `app/` بكود JavaScript مضغوط (minified: بلا تعليقات ولا مسافات، وبأسماء قصيرة) وبلا ملفات `.map` التي تحمل كود TypeScript الأصلي كاملاً. وكل ملف يحمّله `index.html` يأخذ عنواناً فيه بصمة محتواه (`?v=…`)، فيرى الزوار النسخة الجديدة عند أول تحديث للصفحة بعد النشر، مع أن المتصفح يحتفظ بالملفات 4 ساعات.
في Cloudflare Pages: أمر البناء `bash build-web.sh` ومجلد الناتج `dist/web`، ويُنشر الموقع من جديد مع كل رفع (push) إلى `main`.
يستخدمه `./build-mac.sh` و`./build-windows.sh` أيضاً، فتطبيقا الماك وويندوز يحملان الكود المضغوط. ولتتبّع الأخطاء ابنِ نسخة مقروءة: `QALAM_MINIFY=0 ./build-mac.sh` (ولا تنشرها).
الضغط يصعّب قراءة الكود ولا يخفيه: لا تضع كلمات مرور أو مفاتيح API في كود الموقع.

### تثبيت الموقع كتطبيق (Edge وChrome)
يمكن تثبيت نسخة الويب كتطبيق: من «ملف ← تثبيت قلم» أو من زر التثبيت في شريط العنوان. بعدها يظهر قلم في «فتح باستخدام» لملفات Word ‏(‎.docx‎) في ويندوز والماك، فيفتح الملف عند النقر عليه مرتين (اختر «استخدام هذا التطبيق دائمًا» ليصبح الافتراضي، ويبقى LibreOffice أو Word خيارًا ثانيًا في «فتح باستخدام»)، والحفظ يكتب في الملف نفسه. يعتمد ذلك على `app/manifest.webmanifest` و`app/sw.js` (يُبقي آخر نسخة تعمل دون إنترنت).

---

## المزايا

| الفئة | المزايا |
|---|---|
| **العربية** | واجهة عربية بالكامل ومعكوسة (من اليمين لليسار) · اتجاه النص لكل فقرة (Ctrl + Shift الأيمن/الأيسر مثل Word) · ترقيم عربي (١، ٢، ٣ / أ، ب، ت / أبجد) · تاريخ هجري وميلادي · بحث يتجاهل التشكيل والتطويل وأشكال الألف · أدوات التشكيل (إدراج ← تشكيل): لوحة حركات تضع الحركة على الحرف الذي قبل المؤشر، وإزالة التشكيل من التحديد أو من المستند كله · خطوط عربية من النظام · تصدير ‎.docx مع خصائص الاتجاه والخط العربي (`bidi`/`rtl`/`bCs`/`szCs`) |
| **الصفحات** | صفحات حقيقية بتخطيط الطباعة (A4، Letter، …) · هوامش واتجاه عمودي/أفقي · انتقال الأسطر بين الصفحات تلقائياً · فواصل صفحات · تقسيم الجداول بين الصفحات · رأس وتذييل وأرقام صفحات «الصفحة X من Y» · مسطرة · تكبير/تصغير · تخطيط ويب · وضع التركيز |
| **التنسيق** | شريط الأدوات المصغر مثل Word (الخط والحجم وغامق ومائل وتسطير ولون الخط والتمييز ونسخ التنسيق والتعداد النقطي والأنماط وتعليق جديد) فوق القائمة المختصرة، ويظهر باهتاً عند تحديد نص بالفأرة (يمكن إيقافه من ملف ← خيارات) · الخط والحجم واللون والتمييز · غامق/مائل/تسطير/يتوسطه خط/مرتفع/منخفض · تغيير حالة الأحرف · نسخ التنسيق · مسح التنسيق · المحاذاة · التباعد · المسافة البادئة · التظليل والحدود · قوائم نقطية ومرقمة متعددة المستويات، وترقيم 1. و1.1. و1.1.1.، وتبدأ القائمة بكتابة «1.» أو «*» ثم مسافة · تباعد الأسطر «على الأقل» و«بالضبط» · علامات الجدولة كل 1.27 سم كما في Word |
| **الأنماط** | عادي، بلا تباعد، العنوان، عنوان فرعي، عنوان 1–4، اقتباس، اقتباس مكثف · عناوين مرقّمة 1. و1.1. و1.1.1. كما في Word (الترقيم على عنوان يبقيه عنواناً، وTab وShift+Tab في أوله يغيّران مستواه) |
| **الإدراج** | جداول (منتقي الشبكة؛ ومن تبويب «تصميم الجدول» كما في Word: معرض «أنماط الجداول» بأنماط Word المضمّنة الـ105 (جداول عادية، وجداول الشبكة والقوائم بالأسود وألوان التمييز الستة) تُعاين على الجدول بمجرد مرور المؤشر فوقها، و«خيارات نمط الجدول» (صف الرأس، صف الإجمالي، صفوف ذات نطاقات، العمود الأول، العمود الأخير، أعمدة ذات نطاقات)، والتظليل والحدود؛ وتُحفظ الأنماط في ملفات Word وتُقرأ منها بأسمائها؛ ومن تبويب «تخطيط الجدول»: إدراج الصفوف والأعمدة وحذفها، دمج الخلايا وتقسيمها؛ والسحب عبر الخلايا يحددها ككتلة مثل Word فيُطبَّق التنسيق والحذف والكتابة والنسخ على الخلايا كاملة؛ وتحديد أجزاء الجدول كما في Word: نقرة على الحافة الداخلية لبداية الخلية تحدد الخلية ونقرتان تحددان صفها، ونقرة بجانب الصف في الهامش تحدد الصف، ونقرة فوق الحد العلوي للعمود تحدد العمود، والمقبض في زاوية الجدول يحدده كله، والمربع الصغير في زاويته السفلى يغيّر حجم الجدول كله بالسحب (Shift يحافظ على النسب)؛ وBackspace يحذف الصفوف أو الأعمدة المحددة أو الجدول، ولغيرها يفتح «حذف خلايا»)، صور (من الملف أو بالسحب والإفلات أو اللصق)، ارتباطات، رموز، تاريخ ووقت، خط أفقي، صفحة فارغة |
| **المعادلات** | إدراج ← معادلة (π) أو `⌃=` (`Alt+=` في ويندوز): معادلة جديدة «اكتب المعادلة هنا.» أو إحدى معادلات Word المضمّنة (مساحة الدائرة، نظرية ذات الحدين، الصيغة التربيعية، متسلسلة فورييه…) · تُحرَّر في مكانها كما في Word: نقرة تضع المؤشر فيها، والأسهم تتنقل بين أجزائها، وتبقى من اليسار لليمين داخل النص العربي · الكتابة بالصيغة الخطية مثل Word (`x^2` و`a/b` و`\sqrt(x)` و`\alpha` و`\int_0^1`…) تُبنى عند المسافة · تبويب «معادلة»: احترافي وخطي ونص عادي، والرموز بمجموعات Word الثماني، والتراكيب الإحدى عشرة (كسر، مرتفع ومنخفض، جذر، تكامل، عامل كبير، قوس، دالة، علامة، النهاية واللوغاريتم، عامل، مصفوفة) بقوالبها · معادلة وحدها في فقرتها معادلة عرض في الوسط · تُحفظ في ملفات Word معادلات حقيقية (OMML) وتُقرأ منها، واللصق من Word ومن صفحات الويب (MathML) يعطي معادلات |
| **الصور** | تبويب «تنسيق الصورة» مثل Word: تصحيحات (السطوع والتباين)، اللون (التشبع وإعادة التلوين: تدرّج رمادي، بني داكن، باهت، أبيض وأسود)، الشفافية، تغيير الصورة، إعادة تعيين الصورة · أنماط الصور (12 نمطاً: إطارات، ظلال، زوايا مستديرة، بيضاوي، انعكاس، حواف ناعمة) وحد الصورة وتأثيراتها · اقتصاص بسحب المقابض السوداء · **التفاف النص** كما في Word: على السطر مع النص، مربع، ضيق، خلال، أعلى وأسفل، خلف النص، أمام النص — من زر «خيارات التخطيط» بجانب الصورة أو من الشريط أو القائمة المختصرة أو قائمة «تنسيق» في شريط قوائم الماك؛ يلتف النص على الجانب الأعرض وتتحرك الصورة مع فقرتها · الموضع (على السطر أو 9 مواضع في الصفحة) · إحضار للأمام/إرسال للخلف، محاذاة، تدوير وقلب، الارتفاع والعرض مع الحفاظ على النسبة · نص بديل · كل ذلك يُحفظ في ملفات Word ويُقرأ منها |
| **الأشكال** | إدراج ← الأشكال: أكثر من 140 شكلاً بتصنيفات Word (خطوط وموصلات وأسهم، مستطيلات، أشكال أساسية، أسهم كتلية، أشكال المعادلات، مخطط انسيابي، نجوم وشعارات، وسائل شرح) ومربع نص · ارسم بالسحب (مع Shift لشكل متناسق) أو بنقرة واحدة · تحريك وتغيير الحجم وتدوير ومقابض صفراء لتعديل الشكل · كتابة نص داخل أي شكل · تبويب «تنسيق الشكل»: أنماط سريعة، تعبئة، مخطط، وزن، خطوط متقطعة، أسهم، ظل، محاذاة النص · التفاف النص بخياراته السبعة كما في الصور · إحضار للأمام/إرسال للخلف، محاذاة، قلب وتدوير، الارتفاع والعرض · يُحفظ في ملفات Word ويُقرأ منها |
| **المراجعة** | تعقب التغييرات (⇧⌘E): الإضافات تظهر بخط تحتها والمحذوفات يتوسطها خط، بلون لكل مؤلف مع اسمه وتاريخ التغيير، وأشرطة تغيير في الهامش · قبول/رفض (هذا التغيير، أو الكل، أو الانتقال إلى التالي) · التغيير السابق/التالي · طرق العرض: علامات بسيطة، كافة العلامات، بلا علامات، الأصلي · تعليقات (⌥⌘A) في عمود بجانب الصفحة مع الردود وحل سلسلة المحادثة وإعادة فتحها وحذفها · كل ذلك يُحفظ في ملفات Word ويُقرأ منها |
| **الملفات** | حفظ/فتح ‎.docx (يتبع وراثة الأنماط في Word: خط المستند وخطوط السمة، وشكل العناوين والأنماط الخاصة، واتجاه النمط «عادي»، والرأس والتذييل من مقطع سابق، والنص المخفي، والحرف الاستهلالي، والضبط بالكشيدة، ورموز Symbol وWingdings، وبداية ترقيم القوائم؛ واللصق من Word يعطي قوائم حقيقية) · ‏‎.html · ‏‎.txt / ‎.md · تصدير PDF · طباعة مطابقة للشاشة · المستندات الأخيرة · حفظ تلقائي واسترداد |
| **القوالب** | ملف ← جديد: أكثر من ١٢٠ قالباً في ١٤ فئة على طريقة Pages (أساسي، تقارير وأبحاث، كتب عمودية وأفقية، رسائل، سير ذاتية، إعلانات وملصقات، نشرات إخبارية، بطاقات ودعوات، أظرف، بطاقات عمل، شهادات، تعليم، أعمال ونماذج) بالعربية والإنجليزية والألمانية، ومنها قوالب عربية أولاً: خطاب رسمي بترويسة، غلاف بحث جامعي، بطاقة تهنئة بالعيد، دعوة زفاف، شهادة شكر وتقدير، ورقة اختبار، تحضير درس، جدول حصص، سند قبض، طلب إجازة · بحث في القوالب وأزرار للفئات · رسوم أصلية مرسومة بالشيفرة تُستبدل بصورك («تغيير الصورة») · تأخذ الخطوط من المثبّت في الجهاز، وتنعكس التصاميم للعربية · كل قالب مستند عادي يُحرَّر ويُحفظ بصيغة Word |
| **أخرى** | تراجع/إعادة · بحث واستبدال · جزء التنقل (العناوين) · عدد الكلمات · قراءة بصوت عالٍ · بحث عن الأوامر (⌥Q) · الوضع الداكن · مظهر «الزجاج السائل» الاختياري في تطبيق الماك (عرض ← الزجاج السائل) بطبقات زجاجية شفافة مثل أحدث macOS، والمظهر الأصلي يبقى الافتراضي · واجهة إنجليزية |

### اختصارات مفيدة
`⌘S` حفظ · `⌘O` فتح · `⌘P` طباعة · `⌘Z / ⇧⌘Z` تراجع/إعادة · `⌘B ⌘I ⌘U` غامق/مائل/تسطير · `⌘F` بحث · `⌘H` استبدال ·
`⌘K` ارتباط · `⌘↩` فاصل صفحات · `⌘⌥1/2/3` عنوان 1/2/3 · `⌘⇧N` عادي · `⌘] ⌘[` تكبير/تصغير الخط · `Tab / ⇧Tab` مستوى القائمة ·
`⌃=` معادلة جديدة (`Alt+=` في ويندوز) · `⇧⌘E` تعقب التغييرات · `⌥⌘A` تعليق جديد (و`⌘↩` داخل التعليق لنشره) · `⌥⌘R` طي الشريط أو تثبيته (`Ctrl+F1` في ويندوز) ·
`Ctrl + Shift الأيمن/الأيسر` اتجاه الفقرة. القائمة الكاملة: تعليمات ← اختصارات لوحة المفاتيح.

---

## English

**Run:** double-click `Qalam.app` (macOS). Rebuild after changes with `./build-mac.sh` (it compiles the TypeScript too);
`./build-mac.sh --install` also installs it in /Applications.
In a browser: run `tsc` (or `tsc --watch`), then open `app/index.html` (or serve it: `python3 -m http.server 8765 --directory app`).

**Publish (web):** `./build-web.sh` compiles the TypeScript and copies `app/` to `dist/web/` with the JavaScript minified
by esbuild (no comments or spaces, short local names) and without source maps, which would carry the full TypeScript
source. Every file `index.html` loads gets a versioned address (`?v=` + the start of its SHA-1): browsers may keep
those files for 4 hours, but `index.html` is checked on every visit, so a new version shows at the next reload. On Cloudflare Pages: build command `bash build-web.sh`, build output directory `dist/web`; every push to `main`
deploys. `./build-mac.sh` and `./build-windows.sh` package `dist/web/` too, so the apps ship minified code. Put
`QALAM_MINIFY=0` before any of the three for a readable build with source maps (for debugging; don't publish it).
Minified code is hard to read, not secret: never put passwords or API keys in the web app.

**Templates:** File › New shows 120+ templates in 14 categories modelled on Pages (Basic, Reports, Books in portrait and
landscape, Letters, Resumes, Flyers & Posters, Newsletters, Cards & Invitations, Envelopes, Business Cards, Certificates,
Education, Business & Forms), each in Arabic, English and German, with search and category buttons. The designs are
original: the artwork is drawn in code (`src/templates/art.ts`), so it is small, sharp and free to use, and Picture Format ›
Change Picture swaps in a photo. Fonts are picked from those installed, Arabic layouts are mirrored, and a template opens
as an ordinary document that saves to Word like any other.

**Install the website as an app (Edge, Chrome):** File › Install Qalam (shown when the browser offers it) or the install
button in the address bar. The installed app is listed under *Open with* for Word files (`.docx`) on Windows and macOS,
so a double-click opens the file in Qalam (pick *Always use this app* to make it the default; LibreOffice or Word stay in
*Open with*), and Save writes back into that file. `app/manifest.webmanifest` declares the file handler (each file opens
in its own window at `/?file`, which skips restoring the last session); `src/ui/install.ts` (`App.install`) receives the file
from `launchQueue`; `app/sw.js` is the service worker: it keeps the last version working offline, and when the network
doesn't answer within 3 seconds Qalam opens from that copy instead of waiting on a white page (files named `?v=<hash>`
never change, so they come from the copy at once). `index.html` has `translate="no"`, so Chrome's automatic translation
never rewrites the interface or the document.

**Phone layout (like Word for iPhone and Android):** on a phone (a touch screen up to 640 px wide, or up to 520 px high
when turned) `src/ui/mobile.ts` replaces the title bar, tabs, ribbon, rulers and status bar with a top bar (File, the
name, Undo, Redo, Find, More), Word's *Mobile View* (Web Layout with a narrow margin, so the text fills the screen; More
switches to Print Layout, fitted to the screen's width, and the phone remembers the choice) and a formatting bar at the
bottom. Its first button opens the ribbon as a sheet over the lower half of the screen: a row of tabs, contextual ones
such as Table Design included, and each tab's groups, built from `ribbonSpec` with `App.ribbon.build`. So every desktop
command is there, except cut, copy and paste (the system's own text menu has them) and the ruler, Focus mode and
shortcuts. Menus, colour pickers and dialogs open as sheets from the bottom, the File tab and its template gallery fit
the screen, comments show in a panel above the bar, and the Navigation pane covers the screen. The on-screen keyboard
comes up when you tap the text and goes away for the ribbon sheet, menus and dialogs, or with the bar's last button: the
text then gets `inputmode="none"`, which keeps the cursor and selection. On iPhones the page is sized to the part the
keyboard leaves visible, and `interactive-widget=resizes-content` in index.html does the same on Android. Fingers work
the objects as in Word for iPhone: Insert › Table's grid lights up under a sliding finger and inserts the size where it
lifts; a picked shape goes in at once at its usual size on the cursor's line (there is no mouse to draw it); a tap selects
a shape or picture, a finger on the selected one or on its handles (each takes a finger from a ring around it) moves,
sizes or turns it, and a second tap types in it (`App.shapes.onTouch` hands the touch to the mouse drags; a finger on a
shape that isn't selected still scrolls the page). A selected object gets Word's little menu above it, since a phone
has no Delete key: Cut, Copy, Delete and, for a shape that holds text, Edit Text. Cut and Copy write the object to the
clipboard themselves (`App.shapes.copyOut`), because WebKit collapses the range around a floating object and the
browser's own copy finds nothing selected; Paste is in the system's menu when you hold a finger on the text. The menu
hides while a finger is on the object and comes back 0.4 s after it lifts: content appearing during a tap makes iOS take
the tap for a hover and drop its click. Tablets keep the desktop ribbon, as Word for iPad does. To try it on a computer, use the browser's device mode (Chrome DevTools ⇧⌘M),
which reports a touch screen.

**On a phone or tablet:** a bar at the bottom offers to install Qalam, and File › Install Qalam does the same. On Android
(Chrome, Edge, Samsung Internet) its Install button opens the browser's own install dialog once the browser offers it
(Chrome waits until the page has been used for a moment); browsers that don't offer it get the steps for their menu in
File › Install. iPhones and iPads have no install dialog for websites in any browser, so there the bar's *Show me how*
shows how to add Qalam to the Home Screen from the browser's Share menu, for Safari, Chrome and the others. Either way
Qalam then opens from its own icon, full screen. The bar shows a moment after start-up, at most once a visit, never in
the installed app, and its × hides it for 90 days. `src/ui/install.ts` (the same file in Jadwal and Bayan) does all of
this. The home-screen icons fill the whole square, because phones round the corners themselves: `img/apple-touch-icon.png`
(iOS) and the manifest's maskable `img/icon-maskable-512.png` (Android). After changing the icon, draw them again with
`swiftc -o /tmp/make-icon mac/make_icon.swift -framework Cocoa && /tmp/make-icon --phone app/img`.

**Feedback:** Help › Feedback (`src/ui/feedback.ts`, the same in Qalam, Jadwal and Bayan) sends a problem, an idea or
anything else, with an optional email address and, unless unticked, the version, Mac / Windows / web and the browser, to
https://diwanoffice.com/api/feedback. Documents are never sent. You read it in the inbox at diwanoffice.com/inbox (the
Diwan-Site repo, which also has the setup).

**Search engines:** `index.html` gives Google a title and description (Arabic and English), the canonical address
(qalam.diwanoffice.com, so the `*.pages.dev` copy doesn't compete with it), a link preview and structured data
(schema.org `WebApplication`); `app/robots.txt` and `app/sitemap.xml` point search engines to it, and `app/_headers`
keeps the `*.pages.dev` addresses out of search results. On the website a new, untouched document's tab is titled
"Qalam – free Arabic word processor in your browser" (in the interface language), as Google reads the title the page shows.

**Opening files:** a double-clicked Word document (`.docx`) opens in Qalam. macOS gives `.docx` files to Pages whatever
an app's Info.plist claims, so the first time Qalam runs it makes itself their app, as Finder's *Get Info › Open with ›
Change All* would (`becomeAppForWordDocumentsOnce` in `mac/main.swift`); only once, so a later choice of another app
stands. Finder shows them with Qalam's document icon (drawn by `mac/make_icon.swift` with the app icon) and names them
in Arabic, English or German (`mac/*.lproj/InfoPlist.strings`). A file that is already open brings its window forward
instead of opening twice.

**Windows:** `./build-windows.sh` builds a signed installer (needs Node.js; runs on this Mac): the web app from
`dist/web/` (see *Publish*) inside an Electron shell (`windows/main.js`, which speaks the same `App.native` bridge as the Mac app), packaged
with NSIS into `windows/dist/Qalam-Setup-<version>-x64.exe`, `-arm64.exe`, and `Qalam-Setup-<version>.exe` (both, picks
the right one). `--x64` builds x64 only. The app, uninstaller and installer are Authenticode-signed (SHA-256, timestamped).
- *Opening files:* the installer registers `.docx` for Qalam and, through `windows/build/installer.nsh`, lists it under
  *Open with* and in *Settings › Apps › Default apps*. Where no app was picked for Word files a double-click opens Qalam;
  otherwise Windows asks once *How do you want to open this file?* (pick Qalam and *Always*): Windows lets no program make
  itself the default. Web pages and text files (`.html`, `.htm`, `.txt`, `.md`) only get Qalam under *Open with* and in
  Default apps, as on the Mac: whatever opens them stays (updating from an older Qalam, which took them where no app was
  picked, gives them back their old app). Explorer names these file types in the installer's language (Arabic, German,
  otherwise English). A file that is already open brings its window forward, and files opened together (several selected
  in Explorer) each get a window of their own.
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
- The installer speaks English, Arabic or German (Windows' language), lets you pick the folder, adds Start-menu and
  desktop shortcuts, and offers Qalam for .docx, .html, .htm, .txt and .md.

The interface speaks Arabic, English and German. The website opens in English the first time; the Mac and Windows apps
follow the system's language (Arabic, German, otherwise English). Switch from **View › Language** (عرض ← اللغة) or
**File › Options**; the choice is remembered.

**Mini toolbar:** Word's mini toolbar has font, size, bold, italic, underline, font color, highlight, Format Painter,
bullets, styles and New Comment. Right-clicking text opens it above the menu, and it stays open while you use it.
Selecting text with the mouse shows it faded above the pointer, like Word for Windows: it comes clear as the pointer
nears it and goes away when the pointer moves off (File › Options › Show Mini Toolbar on selection turns that off).
It closes when you click elsewhere, type, press Escape or pick a command from the menu.

**Ruler and tab stops:** the rulers work as in Word (View › Ruler shows them). On the horizontal ruler you drag the
first-line indent (top triangle), the hanging indent (bottom triangle), the left indent (the box under them, which moves
both) and the right indent of the selected paragraphs, and the page's left and right margins (the edge between gray and
white); the vertical ruler drags the top and bottom margins. A tooltip names each marker and shows the value while you
drag (snapped to 0.25 cm or 1/8 inch; hold Alt to place it freely). The button at the ruler's corner picks what a click
on the ruler sets: a left, center, right, decimal or bar tab stop, or a first-line or hanging indent. Tab stops can be
dragged along the ruler and dragged off it to remove them; small marks show the default stops. In a table the ruler's
column markers resize the columns. Double-clicking the ruler opens Page Setup (on the gray margins), Paragraph (on an
indent) or Tabs (on a tab stop or the white area). The Tabs dialog (the Tabs… button in Paragraph, Format › Tabs in the
Mac app, or search for Tabs) sets stops by position with alignment and a leader (dots, hyphens or a line) and changes
the default tab stops. Tabs are laid out as Word does: text after a right tab ends at it, after a center tab is centred
on it and after a decimal tab lines up on its decimal point; after a paragraph's own stops come the default stops every
0.5 inch from the margin, a hanging indent is a stop ("1.<Tab>text"), and a bar tab draws a vertical line. In a
right-to-left paragraph all of this is mirrored, measured from the right margin. Tab stops are saved to and read from
Word files (those of the paragraph styles too, as in a table of contents or Word's Header and Footer styles).

**Columns:** Layout › Columns sets text in One, Two or Three columns, as in Word: with nothing selected for the whole
document (or for the section the caret is in), with paragraphs selected for just those (Word's continuous section
breaks: the text before and after stays in one column, and the columns of the section's last page are balanced). More
Columns sets up to six columns, the spacing between them, a line between, and what they apply to (whole document, this
point forward, selected text, this section), with a preview. Text fills each column to the foot of the page and goes on
at the top of the next column, then the next page; a paragraph or list item that crosses the foot of a page's last
column is split there and keeps two lines together at the foot, as Word's widow/orphan control does. Layout › Breaks ›
Column (Ctrl+Shift+Enter, ⌘⇧↩) starts the next column (outside columns, the next page). Right-to-left text runs its
columns from the right; footnotes, tab stops and the ruler (which shows the caret's column and the space between
columns) work inside columns. Word files keep columns as sections with w:cols (number, spacing, line between) and
continuous section breaks, column breaks as w:br column breaks; a Word file's sections with columns open as columns, and
its sections that start on a new page get a page break there. Web Layout shows the text in one column, as Word does.

**Table of contents:** References › Table of Contents puts Automatic Table 1 (titled Contents) or Automatic Table 2
(Table of Contents) at the caret, in the document's language (المحتويات and جدول المحتويات in a right-to-left document);
choosing one again replaces the table that is there, as in Word. It lists Heading 1–3, numbered headings with their
numbers, each indented by level with a dot leader and its page number at the end of the line, and it keeps itself up to
date: renaming, adding or moving headings, or text that pushes them onto other pages, changes it at once (Update Table
refreshes it on demand). Ctrl+click (⌘+click) on an entry goes to its heading. Add Text puts the paragraph into the
table at Level 1–3 (a heading style) or leaves a heading out (Do Not Show in Table of Contents). Custom Table of
Contents (also on right-click, with Update Table and Remove Table of Contents) sets the levels shown (1–6), page
numbers, their alignment and the tab leader, with a preview. Word files keep it as Word does (a TOC field in a Table of
Contents content control, entries linking to bookmarks on their headings, page numbers as PAGEREF fields, TOC Heading
and TOC 1–6 styles), and a Word file's table of contents opens as a live one; in Web Layout the entries show without
page numbers.

**Footnotes and endnotes:** References › Insert Footnote (Ctrl+Alt+F, ⌘⌥F on the Mac) puts a numbered mark after the
selection and the caret in its note at the bottom of the page; Insert Endnote (Ctrl+Alt+D, ⌘⌥E) puts the note after the
document's last paragraph. As in Word, a page keeps room at its bottom for the footnotes of the marks on it, under a
short separator line, and a line whose mark's note would not fit moves to the next page together with that note. Notes
are edited where they are shown: click into one and type, with all the usual formatting and undo; Escape (or a
double-click on the note's number) goes back to the mark, and a double-click on a mark opens its note. Pointing at a
mark shows its note's text. Marks are numbered and renumbered by themselves; deleting a mark deletes its note, and
copying, cutting and pasting text takes its notes along. Next Footnote (with Previous Footnote, Next and Previous
Endnote) and Show Notes move between marks and notes. The Footnote and Endnote dialog (the Footnotes group's corner
button, or a right-click on a mark) sets the number format (1, 2, 3; a, b, c; i, ii, iii; *, †, ‡; ١، ٢، ٣; أ، ب، ت; أ،
ب، ج، د), the first number, numbering that starts again on each page, a custom mark such as *, and converts footnotes to
endnotes or the other way. Right-to-left notes, Web Layout (all notes after the text), printing and PDF are covered, and
footnotes and endnotes are saved to and read from Word files (Footnote Text and Footnote Reference styles, custom marks
and numbering options included).

**Equations:** Insert › Equation (π; ⌃= on the Mac, Alt+= on Windows, as in Word) puts a new equation at the caret ("Type
equation here."), and its arrow has Word's built-in equations (Area of Circle, Binomial Theorem, Expansion of a Sum,
Fourier Series, Pythagorean Theorem, Quadratic Formula, Taylor Expansion, two trig identities). An equation is an object
in the text: inline in a line, or alone in its paragraph as a centred display equation (it becomes inline when text is
typed beside it, and its handle offers Change to Inline/Display, Justification and Remove Equation; in right-to-left
text the handle sits on the equation's left, after it as one reads). It is edited in place: a click puts a
caret in it, the arrows move through fractions, scripts and roots (Up and Down between them) and out at its ends,
Backspace selects a structure before deleting it (and deletes an empty equation), and it stays left to right inside Arabic
text. As in Word, Enter builds the equation up and ends its paragraph, so the next line is normal text; ⌃= / Alt+= inside
an equation goes on after it on the same line, and Escape leaves it; Undo and Redo keep the caret in the equation. Typing is
Word's linear format: x^2, a_i, a/b, (a+b)/c, \sqrt(x), √(n&x), \int_0^1, \sum_(k=0)^n, sin x, lim_(n→∞), brackets,
accents, ■(a&b@c&d) build up on a space or an operator, and Math AutoCorrect turns \alpha into α and <= into ≤.
The contextual Equation tab has Professional, Linear and Normal Text, the Symbols gallery with Word's eight sets, and the
eleven Structures (Fraction, Script, Radical, Integral, Large Operator, Bracket, Function, Accent, Limit and Log,
Operator, Matrix) with Word's templates; one picked over a selection puts the selection inside it. Bold and Italic change
the math style; size, colour and highlight apply to the whole equation. Equations are saved to Word files as OMML
(m:oMath, m:oMathPara), so Word and LibreOffice open them as real equations, and Word's equations open as editable ones;
pasting from Word, or MathML from a web page (Wikipedia, MathJax, KaTeX), gives equations, and copied equations carry
their linear text as plain text.

**Captions and cross-references:** References › Insert Caption (also on the right-click menu of a picture, a shape or a
table) adds a numbered caption in the Caption style, as in Word: Figure 1, Table 1, Equation 1 (شكل، جدول، معادلة in a
right-to-left document, Abbildung, Tabelle, Formel in German) or a label of your own (New Label, kept for every
document), above or below the selected picture or table (tables default to above, centred under a centred picture), else
after the current paragraph; Exclude label leaves just the number. Numbering sets the format (1, 2, 3; a, b, c; A, B, C;
i, ii, iii; I, II, III; ١، ٢، ٣; أ، ب، ت; أ، ب، ج) and chapter numbers (Figure 2-1: the number of the last numbered
Heading 1–4 before it, a separator, the count starting again in each chapter). Numbers renumber by themselves as
captions are added, moved or deleted. Cross-reference (also on Insert › Links) inserts a reference to a heading (its
text, page, number in relative, no or full context, above/below), a footnote or endnote (its number, plain or formatted
as a mark, page, above/below) or a caption (entire caption, only label and number, only caption text, page,
above/below), as a hyperlink (Ctrl/⌘+click goes there) and with Include above/below; references follow every change,
and one whose target is deleted shows Word's "Error! Reference source not found.". Insert Table of Figures lists one
label's captions with dot leaders and page numbers (with or without their labels and numbers) and keeps itself up to
date (Update Table refreshes it). Word files keep it all as Word does: the Caption and Table of Figures styles, SEQ
fields (STYLEREF and SEQ \s for chapter numbers, with Word's non-breaking hyphen), hidden _Ref bookmarks on what a
reference points to (the caption, its label and number or its text, a heading, a note's mark), REF, PAGEREF and NOTEREF
fields with their switches, and a TOC \c field; a Word file's captions, cross-references and tables of figures open as
live ones (a reference to anything else keeps its text).

**Sections, headers and footers:** Layout › Breaks › Section Breaks inserts Next Page, Continuous, Even Page and Odd Page
breaks, as in Word (an even or odd page break adds a blank page when the next page's number needs it). Each section has
its own headers and footers, a first-page one (Different First Page) and, with Different Odd & Even Pages, even-page ones;
a new section shows the one before's (Link to Previous, "Same as Previous" on the header's tab) until it is unlinked, and
deleting a break keeps the headers. The Header & Footer tab has Go to Header/Footer, Previous, Next, Link to Previous,
the two options and the header's and footer's distance from the edge. Page Number › Format Page Numbers sets a section's
number format (1, - 1 -, a, A, i, I, ١، أ، أبجد) and Start at; tables of contents and cross-references show those numbers.
Word files keep it all (section breaks and their types, header/footer references by type, titlePg, pgNumType,
evenAndOddHeaders); a Word file's sections open as Qalam's. Not yet: a section's own orientation, margins or paper size.

**Tables:** Insert › Table (grid picker or dialog). As in Word, two tabs show while the caret is in a table. Table Layout
inserts and deletes rows and columns and merges and splits cells (Merge Cells joins the selected block of cells, Split
Cells divides cells into columns and rows). Table Design has the table styles, cell shading and borders. Merged cells are
saved to and read from Word files.

**Table styles:** Table Design › Table Styles is Word's gallery of 105 built-in table styles: Table Grid, Grid Table Light
and Plain Table 1–5, then Grid Table 1–7 and List Table 1–7, each in black and the six accent colours of the Office theme.
One row shows in the ribbon (the arrows scroll it); More opens all of them in Word's groups, with Clear. Pointing to a
style previews it on the table; clicking applies it and, like Word's "Apply (and Clear Formatting)", removes the shading
and borders set on the table and its cells by hand (right-click a style for "Apply and Maintain Formatting"). Over a style,
Borders › No Border takes away its lines and All Borders draws a full grid over them. Table Style Options turn
the style's special parts on and off: Header Row, Total Row, Banded Rows, First Column, Last Column, Banded Columns
(a table's first style turns on Header Row, First Column and Banded Rows, as Word does for new tables). The thumbnails
follow the options and the table's direction. Styles work with merged cells, right-to-left tables and tables that run
over a page break. A table without a style keeps Qalam's default look, where Header Row shades the first row. Styles are
saved to Word files as Word's own styles (Word's names, definitions in styles.xml, the options in tblLook), so Word and
LibreOffice show and change them, and Word's built-in styles are recognised when a file is opened. Qalam's .html files
carry the CSS of the styles they use.
Dragging across cells selects them as a block, like Word: formatting goes to each cell, Delete clears them, typing or
pasting replaces their contents, and copy/cut take them as a table. Parts of a table are selected the way Word does it:
click the start edge inside a cell (left in a left-to-right table, right in a right-to-left one, where the pointer turns
into a small black arrow) to select the cell, double-click there to select its row; click beside a row in the margin to
select the row; click just above a column's top border (black down arrow) to select the column; drag to select more, or
Shift+click to extend; the handle at the table's top corner selects the whole table, and Table › Select does the same
from the ribbon. The small square at the table's bottom corner (bottom right in a left-to-right table, bottom left in
a right-to-left one, as in Word) resizes the whole table: a dashed outline shows the new size while you drag, Shift keeps
the proportions, and the columns and rows keep theirs. Table width, row heights and centring are saved to and read
from Word files. Backspace deletes whole selected rows, columns or the table; for other selected cells it opens Delete
Cells (shift cells sideways or up, or delete entire rows or columns).

**Shapes:** Insert › Shapes offers 140+ shapes in Word's categories (lines and connectors, rectangles, basic shapes, block arrows,
equation shapes, flowchart, stars and banners, callouts) plus Text Box. Drag to draw (Shift keeps proportions) or click for a
default size; move, resize, rotate and use the yellow handles; type text into any shape. The Shape Format tab has quick styles,
fill, outline, weight, dashes, arrows, shadow, text alignment, wrapping (the same seven options as pictures, below),
order, align, rotate/flip and size. Shapes are saved to and read from Word files (as Word's own shape types).

**Draw:** the Draw tab writes and draws on the page with ink, like Word: Pen, Pencil (grainy) and Highlighter (see-through),
each with its own colour and thickness (click a chosen pen again, or its arrow); Eraser rubs out whole strokes; Lasso Select
lifts the strokes inside a loop into their own drawing; Select (or Esc, or another tab) goes back to editing. Pens draw on
the paper only: not between or beside the pages, and a stroke that runs off its page is cut off at the edge. Strokes drawn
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

**Lists and numbered headings:** Numbering (or Bullets) on a heading keeps it a heading and numbers the headings 1.,
1.1., 1.1.1. through the document, in the chosen number style (Arabic-Indic digits too); at the start of a numbered
heading Tab and Shift+Tab move it a level down or up and Backspace takes the number away, as in Word, and the
Navigation pane shows the numbers. Numbering › 1.1. numbers a list that way at every level. Typing 1., ١., أ., * or -
and then Space starts a list. Numbered headings, 1.1. lists, a list's first number and a list interrupted by a paragraph
(it numbers on) are saved to and read from Word files.

**Word files:** opening a `.docx` follows Word's style inheritance: the document's font and size (theme fonts too, with
look-alike fallbacks for fonts this computer lacks), the look and spacing of its headings, title, quotes and its own
styles, and the right-to-left direction its Normal style sets. A section without its own header or footer carries on
the previous section's (Word's Link to Previous); hidden text is kept (Show/Hide ¶ shows it); drop caps, Arabic
kashida justification, Exactly and At least line spacing (both in Paragraph › Line spacing), tab stops with their leaders,
footnotes and endnotes and the document's default tab stop are kept, and Symbol, Wingdings and Wingdings 2 characters (bullets, arrows, check marks, form boxes) become
their Unicode symbols. A TOC Heading stays out of the Navigation pane. Default tab stops are every 0.5 inch, as in Word.
Pasting from Word turns its lists (paragraphs with a typed bullet or number) into real lists.

---

## Making it better (how the code is organised)

The app is written in TypeScript (in `src/`) and compiled by `tsc` to plain JavaScript in `app/js/`, the files
`index.html` loads. For publishing and for the apps, `./build-web.sh` also minifies it with esbuild (fetched by `npx`);
there are no other build tools or dependencies. The macOS app is a small Swift program that shows the
same web app in a native window.

```
src/                      TypeScript sources (compiled to app/js/ — that folder is build output, not in git)
  core/                   app.ts (namespace, events, prefs, native bridge) · i18n.ts (Arabic/English strings)
                          icons.ts (SVG icons) · commands.ts (command registry + shortcuts) · history.ts (undo/redo)
  editor/                 editor.ts (editing surface) · format.ts (formatting, styles, lists, fonts)
                          layout.ts (pages, pagination, zoom, header/footer, print) · tables.ts · table-select.ts · images.ts
                          ruler.ts (the rulers: indents, margins, tab stops, table columns) · tabstops.ts (tab stops: layout, leaders)
                          notes.ts (footnotes and endnotes: marks, numbering, the room on each page, editing, the dialog)
                          toc.ts (tables of contents and of figures: entries from the headings or captions, page numbers, dialogs)
                          captions.ts (captions: numbering, chapter numbers, labels, the dialogs; cross-references)
                          sections.ts (section breaks, each section's headers and footers, Link to Previous, page numbers)
                          columns.ts (column sections: a multi-column box per page, split paragraphs, the dialog)
                          table-styles.ts (★ the table style library, Table Style Options, gallery thumbnails and preview)
                          track.ts (Track Changes, accept/reject, current user) · comments.ts (comments + side column)
                          tashkeel.ts (harakat palette, remove diacritics)
                          shape-defs.ts (★ the shape library) · shapes.ts (drawing, handles, shape text, Shape Format,
                          wrapping, stacking order) · pictures.ts (Picture Format: crop, corrections, styles, position)
                          ink.ts (the Draw tab: pens, eraser, lasso, Ink to Shape, Ink Replay)
                          eq-model.ts (equations: the model, its MathML drawing, MathML read back) · eq-data.ts (★ Word's
                          built-in equations, structure templates and symbol sets) · eq-linear.ts (Word's linear format,
                          Math AutoCorrect) · eq-omml.ts (OMML for Word files and Word's clipboard) · equations.ts (editing
                          equations in place, the Equation tab, Insert › Equation)
                          selection.ts · sanitize.ts (paste cleanup) · doc-styles.ts (document CSS)
  io/                     zip.ts · docx.ts (Word import/export) · files.ts (formats registry, open/save, autosave)
  ui/                     ribbon-spec.ts (★ the ribbon and mini toolbar definitions) · ribbon.ts · mini-toolbar.ts
                          components.ts (menus, dialogs…)
                          dialogs.ts · panes.ts (status bar, navigation pane) · backstage.ts (File tab, templates)
                          install.ts (installing the website as an app, on computers, phones and tablets)
                          mobile.ts (the phone layout: top bar, Mobile View, formatting bar, the ribbon as a sheet)
                          glass.ts (tells the Mac app where to draw real Liquid Glass)
  templates/              kit.ts (★ the registry, categories and the helpers templates are written with) · art.ts (artwork
                          drawn as SVG) · text.ts (shared sample text in ar/en/de) · the templates by category:
                          basic-reports.ts · books.ts · stationery.ts (letters, resumes, envelopes, business cards) ·
                          flyers-news.ts · cards-certs.ts · business-edu.ts
  main.ts · globals.d.ts  start-up · declarations for browser APIs and the Mac bridge
app/
  index.html              page skeleton + script load order
  css/ui.css              interface styles (logical properties → mirrors for RTL automatically)
  css/glass.css           the Mac app's optional Liquid Glass look (everything under :root[data-look="glass"])
mac/                      main.swift (native shell) · Info.plist · make_icon.swift
windows/                  main.js (Electron shell) · preload.js · package.json (installer settings)
tsconfig.json             TypeScript settings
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
Call `App.tk.add()` in one of the files in `src/templates/` (or a new one, listed in `app/index.html` after `kit.js`):
```ts
const { add, L, p, title, picP } = App.tk;
add({ id: 'myFlyer', cat: 'flyers', name: L('إعلاني', 'My Flyer', 'Mein Flyer'), page: { font: 'sans', m: 40 },
  build: (c) => title(L('عنوان', 'Title', 'Titel'), { sz: 30, c: '#E23B3B' }) + picP(c.g.CW, 200, App.art.beach(c.g.CW, 200)) + p(App.tt.intro) });
```
`build(c)` returns the document's HTML (or `{ html, header, footer }`); `c` has the language, direction and page geometry
in px (`c.g.CW` is the text width). Text is `L(arabic, english, german)`; runs take `{ f: font role, sz, c, b, i, caps,
ls }`, paragraphs `{ a: 'start'|'center'|'end', mt, mb, lh, ms, me, bt, bb, bg }`. Shapes (`rect`, `tbox`, `pic`) are
positioned from the start edge of the paragraph they are in, so Arabic templates mirror; `fullPage()` and `band()` give
boxes from page edge to page edge. `cat` is one of `App.templateCats`; `only: ['de']` limits a template to one language.

### Add a language
Add an object to `STRINGS` in `src/core/i18n.ts` (missing keys fall back to English) and list it in `App.i18n.languages`.

### Testing hook (developers)
The Mac app can run a script and take a snapshot, then quit — handy for automated checks:
```bash
QALAM_TEST_JS=test.js QALAM_TEST_OUT=result.txt QALAM_TEST_PNG=shot.png ./Qalam.app/Contents/MacOS/Qalam
```
`test.js` is the body of an async function, e.g. `return App.layout.pages;`. A test run gets private in-memory storage
and never restores windows or saves settings, so it can't touch your preferences or unsaved-document recovery.
The Windows shell has the same hook (without the snapshot), with private in-memory storage too, and a test run never hands
its files to a Qalam that is open: `cd windows && QALAM_TEST_JS=test.js npx electron .`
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
A table style is `data-tstyle` on the table (Word's style id, e.g. `GridTable4-Accent1`) and its Table Style Options are
classes: `tbl-header` (Header Row), `tbl-total`, `tbl-firstcol`, `tbl-lastcol`, `tbl-bandrows`, `tbl-bandcols`. The styles
are defined once in `table-styles.ts`, as Word defines them: the whole table and its conditional parts (header and total
row, first and last column, banded rows and columns, corner cells), each with shading, text colour, bold/italic and borders.
`App.tableStyles.decorate()` works out from the table's grid which parts each cell belongs to and which table edges it
touches, and marks it with classes (`ts`, `ts-fr`, `ts-b1h`, `ts-es`…) that the style's CSS keys on; `data-tsv` names the
style shown, which is another one while a style is previewed. These marks are not saved (`Layout.cleanHTML` strips them)
and are worked out again before every layout pass. Word export writes the definitions of the styles in use to styles.xml.
A selection from one cell to another is a block of cells (`App.tables.block()`): the cells get the `q-cellsel` class (a
tint; the browser's own highlight, which runs through the cells in reading order, is hidden), and formatting commands run
once per cell through `App.commands.around`. A single cell is a block only when it was picked as a cell
(`App.tables.pick`, remembered in `App.tables.picked`). `table-select.ts` finds what the mouse is over (cell selection
bar, row beside the table, column above it, the move and resize handles), draws Word's pointers and turns presses and
drags into picked blocks, or into a new size for the table (`App.tables.resize`: a width in px, row heights as minimums).

### How equations are stored
An equation is `<span class="eq" contenteditable="false" data-eq="…">` in the text, with `data-mode="display"` when it is
alone in its paragraph (Word's math paragraph; `data-jc` its justification), `data-linear` while it is shown as linear text,
and its size and colour in its own style. `data-eq` is the equation as JSON, modelled on OMML: an argument is an array of
atoms, a character (`"x"`, or `{"c": "x", "s": "p"}` with a style: p upright, b bold, bi bold italic, n normal text) or a
structure `{"k": "f", "a": [[…], […]], "o": {"t": "skw"}}` (the kinds are listed at the top of eq-model.ts: f, sSup, sSub,
sSubSup, sPre, rad, nary, d, func, acc, bar, groupChr, limLow, limUpp, borderBox, box, phant, eqArr, m). The MathML inside
the span is only its drawing: it is made again from `data-eq` whenever a document loads or something is pasted. While an
equation is edited the document's own caret waits just after it and what is typed there goes into the equation; its caret
and selection are drawn in `#overlay`. Word export writes `m:oMath` / `m:oMathPara` (eq-omml.ts).

### Version control
The project is a git repository (branch `main`). `Qalam.app` and `dist/` are build output and are not committed — run
`./build-mac.sh` or `./build-web.sh`.

## Not in this first version (ideas for next steps)
Tight and Through wrap around the object's box (no Edit Wrap Points) · objects inside table cells don't push text aside, and
pictures in headers/footers are in line only · Remove Background, Artistic Effects, Compress Pictures and Crop to Shape ·
grouping shapes · Ink to Math, Drawing Canvas, pen pressure, and Word's own ink (InkML), which opens as a picture · gradient fills and 3-D effects · LibreOffice draws an oval or rounded picture that is
also cropped or recolored as a plain shape (Word shows it correctly) ·
unequal column widths (Word's Left and Right presets) · index and citations (References) · AutoCaption, captions inside headers, footers and notes, and cross-references to numbered paragraphs and bookmarks (one in a Word file keeps its text) · tab stops in a table cell's own text (cells hold no paragraphs) · Find & Replace and
Word Count leave footnotes and endnotes out, and a footnote too long for its page moves on whole instead of being split ·
Ink Equation, LaTeX input and Save as New Equation, and Track Changes inside an equation · Track Changes for formatting (bold, styles…) and table rows/columns (whole inserted tables are tracked) ·
moves are tracked as a deletion plus an insertion · comments are not printed and cannot be added in headers/footers ·
Word-level `.docx` fidelity for every feature (current export/import covers paragraph styles, character formatting, lists,
tables, pictures and shapes with their wrapping, links, page breaks, header/footer with page numbers, page setup, tracked
changes and comments).
