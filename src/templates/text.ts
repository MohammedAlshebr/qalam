/* Qalam — sample text the templates share, in Arabic, English and German: placeholder paragraphs that tell how to use
 * the template, contact details, and the content of a letter, a résumé, a report, an essay, a newsletter and a story. */
namespace App {
  const { L } = App.tk;

  export const tt = {
    /* ---- placeholder paragraphs ---- */
    intro: L('للبدء، انقر هذا النص واكتب ما تريد مكانه. يمكنك تغيير الخطوط والألوان وأنماط الفقرات من علامة التبويب «الصفحة الرئيسية» ليبقى مظهر المستند موحّداً.',
      'To get started, click this placeholder text and start typing. You can change fonts, colours and paragraph styles on the Home tab to keep a consistent look throughout your document.',
      'Klicken Sie zum Beginnen auf diesen Platzhaltertext und schreiben Sie los. Schriftarten, Farben und Absatzformatvorlagen ändern Sie auf der Registerkarte „Start“, damit das ganze Dokument einheitlich aussieht.'),
    picture: L('لاستبدال صورة حدّدها واختر «تغيير الصورة» من علامة التبويب «تنسيق الصورة»، أو احذفها وأدرج صورتك من «إدراج › صور». يمكن تحريك الصور والأشكال وتغيير أحجامها.',
      'To replace a picture, select it and choose Change Picture on the Picture Format tab, or delete it and add your own with Insert › Pictures. Pictures and shapes can be moved and resized.',
      'Um ein Bild zu ersetzen, markieren Sie es und wählen Sie auf der Registerkarte „Bildformat“ die Option „Bild ändern“ – oder löschen Sie es und fügen Sie über „Einfügen › Bilder“ ein eigenes ein. Bilder und Formen lassen sich verschieben und in der Größe ändern.'),
    styles: L('استخدم أنماط العناوين لتنظيم المستند؛ فهي تظهر في جزء التنقل وتبقى كما هي عند الحفظ بصيغة Word.',
      'Use the heading styles to organise your document: they appear in the Navigation Pane and stay as they are when you save to Word.',
      'Gliedern Sie das Dokument mit den Überschriften-Formatvorlagen: Sie erscheinen im Navigationsbereich und bleiben beim Speichern als Word-Datei erhalten.'),
    flow: L('هذا القالب مُعدّ لمعالجة النصوص: كلما كتبت انتقل النص من صفحة إلى أخرى، وتُضاف صفحات جديدة تلقائياً عند الوصول إلى نهاية الصفحة.',
      'This template is set up for word processing: as you type, text flows from page to page, and new pages are added automatically when you reach the end of one.',
      'Diese Vorlage ist für die Textverarbeitung eingerichtet: Beim Schreiben fließt der Text von Seite zu Seite, und am Ende einer Seite kommen automatisch neue Seiten hinzu.'),
    tables: L('لإضافة جدول اختر «إدراج › جدول». يمنحه «تصميم الجدول» نمطاً بنقرة واحدة، وتبقى صفوفه وأعمدته قابلة للتحرير.',
      'To add a table, choose Insert › Table. Table Design gives it a style with one click, and its rows and columns stay editable.',
      'Eine Tabelle fügen Sie über „Einfügen › Tabelle“ ein. Unter „Tabellenentwurf“ erhält sie mit einem Klick eine Formatvorlage; Zeilen und Spalten bleiben bearbeitbar.'),
    hf: L('انقر نقراً مزدوجاً أعلى الصفحة أو أسفلها لتحرير الرأس أو التذييل، وأضف فيهما أرقام الصفحات أو التاريخ أو اسمك.',
      'Double-click the top or bottom of a page to edit its header or footer, where you can add page numbers, a date or your name.',
      'Doppelklicken Sie oben oder unten auf eine Seite, um Kopf- oder Fußzeile zu bearbeiten – etwa für Seitenzahlen, ein Datum oder Ihren Namen.'),
    save: L('عند الانتهاء احفظ المستند بصيغة Word ‏(.docx)، أو صدّره بتنسيق PDF من قائمة «ملف».',
      'When you’re done, save your document as a Word file (.docx), or export it as a PDF from the File menu.',
      'Wenn Sie fertig sind, speichern Sie das Dokument als Word-Datei (.docx) oder exportieren Sie es über das Menü „Datei“ als PDF.'),
    shapes: L('الأشكال ومربعات النص تُحرَّك إلى أي مكان في الصفحة، وتتغير ألوانها من علامة التبويب «تنسيق الشكل».',
      'Shapes and text boxes can be moved anywhere on the page; change their colours on the Shape Format tab.',
      'Formen und Textfelder lassen sich überall auf der Seite platzieren; ihre Farben ändern Sie auf der Registerkarte „Formformat“.'),
    caption: L('اكتب هنا تعليقاً قصيراً على الصورة.', 'Write a short caption for the picture here.', 'Schreiben Sie hier eine kurze Bildunterschrift.'),
    quote: L('«الاقتباس البارز يلفت النظر: استخدمه للجملة التي لا ينبغي أن تفوت القارئ.»',
      '“A pull quote catches the eye: use it for the one sentence a reader should not miss.”',
      '„Ein hervorgehobenes Zitat fällt ins Auge: Nutzen Sie es für den einen Satz, den niemand verpassen soll.“'),
    more: L('أضف هنا مزيداً من التفاصيل: ما الذي يميّز هذا الموضوع، ولماذا يهمّ القارئ، وما الخطوة التالية.',
      'Add more details here: what makes this subject special, why it matters to the reader, and what comes next.',
      'Ergänzen Sie hier weitere Einzelheiten: Was das Thema besonders macht, warum es für die Leser wichtig ist und wie es weitergeht.'),
    short: L('نص قصير يصف الفكرة في سطرين أو ثلاثة.', 'A short text that describes the idea in two or three lines.', 'Ein kurzer Text, der die Idee in zwei oder drei Zeilen beschreibt.'),

    /* ---- people, places, contact ---- */
    yourName: L('اسمك', 'Your Name', 'Ihr Name'),
    senderName: L('اسم المرسل', 'Sender Name', 'Name Absender'),
    recipient: L('اسم المرسَل إليه', 'Recipient Name', 'Name Empfänger'),
    company: L('اسم الشركة', 'Company Name', 'Firmenname'),
    jobTitle: L('المسمى الوظيفي', 'Job Title', 'Berufsbezeichnung'),
    street: L('شارع النخيل ١٢', '123 Main Street', 'Musterstraße 12'),
    city: L('المدينة ١٢٣٤٥', 'Anytown, ST 12345', '12345 Musterstadt'),
    cityOnly: L('المدينة', 'Anytown', 'Musterstadt'),
    phone: L('+٩٦٦ ٥٥ ١٢٣ ٤٥٦٧', '(555) 123-4567', '+49 30 123 4567'),
    email: 'name@example.com',
    web: 'www.example.com',
    date: L('١٤ نوفمبر ٢٠٢٦', 'November 14, 2026', '14. November 2026'),
    phoneLbl: L('الهاتف', 'Phone', 'Telefon'),
    emailLbl: L('البريد', 'Email', 'E-Mail'),
    webLbl: L('الموقع', 'Web', 'Web'),
    addressLbl: L('العنوان', 'Address', 'Adresse'),

    /* ---- letter ---- */
    letter: {
      subject: L('الموضوع: اكتب موضوع الرسالة هنا', 'Subject: Write the subject of your letter here', 'Betreff: Schreiben Sie hier den Betreff'),
      salutation: L('السيد/ اسم المرسَل إليه المحترم،', 'Dear Recipient Name,', 'Sehr geehrte Damen und Herren,'),
      greeting: L('السلام عليكم ورحمة الله وبركاته، وبعد:', '', ''),
      body: [
        L('أكتب إليكم بخصوص الموضوع المذكور أعلاه. للبدء انقر هذا النص واكتب رسالتك مكانه، فيبقى التنسيق كما هو.',
          'I am writing to you regarding the matter above. To get started, click this text and type your letter in its place — the formatting stays as it is.',
          'ich wende mich in der oben genannten Angelegenheit an Sie. Klicken Sie zum Beginnen auf diesen Text und schreiben Sie Ihren Brief an seiner Stelle – die Formatierung bleibt erhalten.'),
        L('يمكنك تغيير الخطوط والألوان من علامة التبويب «الصفحة الرئيسية»، وتعديل الهوامش وحجم الورق من «تخطيط › إعداد الصفحة». وإذا احتاجت رسالتك إلى أكثر من صفحة أُضيفت الصفحات تلقائياً.',
          'You can change fonts and colours on the Home tab, and the margins and paper size under Layout › Page Setup. If your letter needs more than one page, pages are added automatically.',
          'Schriftarten und Farben ändern Sie auf der Registerkarte „Start“, Seitenränder und Papierformat unter „Layout › Seite einrichten“. Braucht Ihr Brief mehr als eine Seite, kommen weitere Seiten automatisch hinzu.'),
        L('شاكرين لكم حسن تعاونكم، ونتطلع إلى ردّكم الكريم.', 'Thank you for your time and consideration. I look forward to hearing from you.', 'Vielen Dank für Ihre Zeit. Ich freue mich auf Ihre Antwort.'),
      ],
      closing: L('وتفضلوا بقبول فائق الاحترام والتقدير،', 'Sincerely,', 'Mit freundlichen Grüßen'),
      fromDesk: L('من مكتب', 'From the desk of', 'Vom Schreibtisch von'),
    },

    /* ---- résumé ---- */
    cv: {
      profileH: L('نبذة', 'Profile', 'Profil'),
      profile: L('اكتب جملتين أو ثلاثاً عن نفسك وأبرز ما تُتقنه ونوع العمل الذي تبحث عنه، واجعلها قصيرة يفهمها القارئ من النظرة الأولى.',
        'Write two or three sentences about who you are, what you do best and the kind of role you are looking for. Keep it short: a reader should get it at a glance.',
        'Beschreiben Sie in zwei, drei Sätzen, wer Sie sind, was Sie am besten können und welche Stelle Sie suchen. Fassen Sie sich kurz: Man soll es auf einen Blick erfassen.'),
      expH: L('الخبرات العملية', 'Experience', 'Berufserfahrung'),
      jobs: [
        { title: L('المسمى الوظيفي', 'Job Title', 'Berufsbezeichnung'), org: L('اسم الشركة، المدينة', 'Company Name, City', 'Unternehmen, Ort'), dates: L('٢٠٢٢ – الآن', '2022 – Present', '2022 – heute'),
          desc: L('لخّص مسؤولياتك الرئيسية وما أنجزته، بالأرقام إن أمكن (مثلاً: «خفّضت مدة التسليم ٢٠٪»).', 'Summarise your main responsibilities and what you achieved, with numbers where you can (for example, “cut delivery times by 20%”).', 'Fassen Sie Ihre wichtigsten Aufgaben und Erfolge zusammen, wenn möglich mit Zahlen (z. B. „Lieferzeiten um 20 % verkürzt“).') },
        { title: L('المسمى الوظيفي', 'Job Title', 'Berufsbezeichnung'), org: L('اسم الشركة، المدينة', 'Company Name, City', 'Unternehmen, Ort'), dates: L('٢٠١٨ – ٢٠٢٢', '2018 – 2022', '2018 – 2022'),
          desc: L('صِف مشروعاً قُدتَه أو مشكلة حللتَها، وما نتج عن ذلك.', 'Describe a project you led or a problem you solved, and the result.', 'Beschreiben Sie ein Projekt, das Sie geleitet, oder ein Problem, das Sie gelöst haben – und das Ergebnis.') },
        { title: L('المسمى الوظيفي', 'Job Title', 'Berufsbezeichnung'), org: L('اسم الشركة، المدينة', 'Company Name, City', 'Unternehmen, Ort'), dates: L('٢٠١٥ – ٢٠١٨', '2015 – 2018', '2015 – 2018'),
          desc: L('اختصر الوظائف الأقدم؛ يكفي غالباً سطر واحد.', 'Keep earlier roles short: one line is often enough.', 'Halten Sie frühere Stationen kurz – oft genügt eine Zeile.') },
      ],
      eduH: L('التعليم', 'Education', 'Ausbildung'),
      edu: [
        { deg: L('الدرجة العلمية، التخصص', 'Degree, Field of Study', 'Abschluss, Studienfach'), school: L('اسم الجامعة', 'University Name', 'Hochschule'), year: L('٢٠١٥', '2015', '2015') },
      ],
      skillsH: L('المهارات', 'Skills', 'Kenntnisse'),
      skills: [L('إدارة المشاريع', 'Project management', 'Projektmanagement'), L('تحليل البيانات', 'Data analysis', 'Datenanalyse'), L('العرض والتقديم', 'Presenting', 'Präsentieren'), L('قيادة الفرق', 'Team leadership', 'Teamführung')],
      langH: L('اللغات', 'Languages', 'Sprachen'),
      langs: [L('العربية — اللغة الأم', 'English — native', 'Deutsch – Muttersprache'), L('الإنجليزية — بطلاقة', 'Arabic — fluent', 'Englisch – fließend'), L('الألمانية — مستوى مبتدئ', 'German — conversational', 'Arabisch – Grundkenntnisse')],
      awardsH: L('الجوائز والشهادات', 'Awards', 'Auszeichnungen'),
      awards: L('اذكر الجوائز أو الشهادات أو الأعمال التطوعية المتعلقة بالوظيفة.', 'List awards, certificates or volunteer work that are relevant to the job.', 'Nennen Sie Auszeichnungen, Zertifikate oder ehrenamtliche Tätigkeiten, die zur Stelle passen.'),
      refsH: L('المعرّفون', 'References', 'Referenzen'),
      refs: L('تُقدَّم عند الطلب.', 'Available on request.', 'Auf Anfrage.'),
    },

    /* ---- reports ---- */
    h: {
      intro: L('المقدمة', 'Introduction', 'Einleitung'),
      background: L('الخلفية', 'Background', 'Hintergrund'),
      findings: L('النتائج', 'Findings', 'Ergebnisse'),
      recs: L('التوصيات', 'Recommendations', 'Empfehlungen'),
      conclusion: L('الخاتمة', 'Conclusion', 'Fazit'),
      next: L('الخطوات التالية', 'Next Steps', 'Nächste Schritte'),
      summary: L('الملخّص التنفيذي', 'Executive Summary', 'Zusammenfassung'),
      budget: L('الميزانية', 'Budget', 'Budget'),
      heading: L('عنوان', 'Heading', 'Überschrift'),
      subheading: L('عنوان فرعي', 'Subheading', 'Zwischenüberschrift'),
    },
    authorName: L('اسم الكاتب', 'Author Name', 'Name des Verfassers'),
    subtitleText: L('عنوان فرعي', 'Subtitle', 'Untertitel'),
    findings: [L('النتيجة الأولى وما تعنيه', 'The first finding and what it means', 'Das erste Ergebnis und was es bedeutet'), L('النتيجة الثانية مع رقم يدعمها', 'The second finding, with a number to back it up', 'Das zweite Ergebnis, mit einer Zahl belegt'), L('النتيجة الثالثة', 'The third finding', 'Das dritte Ergebnis')],

    /* ---- essays and papers ---- */
    essay: {
      student: L('اسم الطالب', 'Student Name', 'Name des Studierenden'),
      instructor: L('اسم المعلّم', 'Instructor Name', 'Name der Lehrkraft'),
      course: L('اسم المقرر', 'Course Name', 'Kursname'),
      paras: [
        L('ابدأ مقالتك بفقرة تمهّد للموضوع وتعرض فكرتك الرئيسية بوضوح. هذا القالب مُعدّ بمسافة بادئة في أول كل فقرة وتباعد مريح بين الأسطر، كما تطلب معظم المدارس والجامعات.',
          'Begin your essay with a paragraph that introduces the topic and states your main idea clearly. This template is set up with a first-line indent and comfortable line spacing, as most schools and universities ask for.',
          'Beginnen Sie Ihren Aufsatz mit einem Absatz, der in das Thema einführt und Ihre zentrale These klar benennt. Diese Vorlage hat einen Erstzeileneinzug und einen angenehmen Zeilenabstand, wie es die meisten Schulen und Hochschulen verlangen.'),
        L('في كل فقرة تالية عالج نقطة واحدة تدعم فكرتك، وأيّدها بالأمثلة والشواهد. انقر أي فقرة واكتب نصك مكانها؛ يبقى التنسيق كما هو.',
          'In each following paragraph, make one point that supports your idea, and back it up with examples and evidence. Click any paragraph and type your text in its place; the formatting stays as it is.',
          'Behandeln Sie in jedem weiteren Absatz einen Punkt, der Ihre These stützt, und belegen Sie ihn mit Beispielen. Klicken Sie auf einen Absatz und schreiben Sie Ihren Text an seiner Stelle – die Formatierung bleibt erhalten.'),
        L('اختم بفقرة تلخّص ما عرضته وتبيّن أهميته. يتضمن التذييل رقم الصفحة، ويمكنك تحريره بالنقر المزدوج أسفل الصفحة.',
          'End with a paragraph that sums up what you have shown and why it matters. The footer holds the page number; double-click the bottom of the page to edit it.',
          'Schließen Sie mit einem Absatz, der das Gezeigte zusammenfasst und seine Bedeutung erklärt. Die Fußzeile enthält die Seitenzahl; doppelklicken Sie unten auf die Seite, um sie zu bearbeiten.'),
      ],
      citedH: L('المراجع', 'Works Cited', 'Literaturverzeichnis'),
      cited: [
        L('اسم المؤلف. عنوان الكتاب. اسم الناشر، ٢٠٢٤.', 'Author, First Name. Title of the Book. Publisher, 2024.', 'Nachname, Vorname: Titel des Buches. Verlag, 2024.'),
        L('اسم المؤلف. «عنوان المقالة». اسم المجلة، العدد ٣، ٢٠٢٣، ص ١٢–٢٠.', 'Author, First Name. “Title of the Article.” Journal Name, vol. 3, 2023, pp. 12–20.', 'Nachname, Vorname: „Titel des Aufsatzes“. In: Zeitschrift 3 (2023), S. 12–20.'),
      ],
    },

    /* ---- newsletters ---- */
    news: {
      a1: L('خبر هذا الشهر', 'Big News This Month', 'Die große Neuigkeit des Monats'),
      a2: L('تعرّف إلى الفريق', 'Meet the Team', 'Das Team stellt sich vor'),
      a3: L('مواعيد مهمة', 'Dates for Your Calendar', 'Termine zum Vormerken'),
      a2text: L('قدّم شخصاً أو فريقاً في بضعة أسطر وأضف صورة؛ فالقرّاء يحبون رؤية الوجوه. اذكر ما يعملون عليه الآن وما يحبونه في عملهم.',
        'Introduce a person or a team in a few lines and add a photo: readers like to see faces. Say what they are working on now and what they love about it.',
        'Stellen Sie eine Person oder ein Team in ein paar Zeilen vor und fügen Sie ein Foto hinzu – Leser sehen gern Gesichter. Erzählen Sie, woran sie gerade arbeiten und was ihnen daran gefällt.'),
      inIssue: L('في هذا العدد', 'In This Issue', 'In dieser Ausgabe'),
      dates: [L('١٠ مايو — اجتماع الأعضاء', 'May 10 — Members’ meeting', '10. Mai – Mitgliederversammlung'), L('٢٢ مايو — يوم مفتوح', 'May 22 — Open day', '22. Mai – Tag der offenen Tür'), L('٥ يونيو — الحفل السنوي', 'June 5 — Annual party', '5. Juni – Sommerfest')],
      issue: L('العدد ١٢ · مايو ٢٠٢٦', 'Issue 12 · May 2026', 'Ausgabe 12 · Mai 2026'),
    },

    /* ---- stories and books ---- */
    story: [
      L('في الصباح الذي وصلت فيه الرسالة كان البيت لا يزال نائماً. وجدتها ميرا على عتبة الباب، مطويّة مرتين ومختومة بشمع أزرق، وعليها اسمها بخطٍّ لم تره منذ سنوات.',
        'The morning the letter arrived, the house was still asleep. Mira found it on the doorstep, folded twice and sealed with blue wax, her name written in a hand she had not seen in years.',
        'Am Morgen, als der Brief kam, schlief das Haus noch. Mira fand ihn auf der Türschwelle, zweimal gefaltet und mit blauem Wachs versiegelt, ihr Name in einer Handschrift, die sie seit Jahren nicht gesehen hatte.'),
      L('قلّبتها بين يديها طويلاً قبل أن تفتحها. في الخارج كان الشارع يستيقظ: جرس درّاجة، وباب المخبز يُرفع، ومذياع يعزف في مكانٍ بعيد. ثم كسرت الختم.',
        'She turned it over in her hands for a long time before opening it. Outside, the street was waking up: a bicycle bell, the baker’s shutters, a radio playing somewhere far away. Then she broke the seal.',
        'Lange drehte sie ihn in den Händen, bevor sie ihn öffnete. Draußen erwachte die Straße: eine Fahrradklingel, die Rollläden des Bäckers, irgendwo in der Ferne ein Radio. Dann brach sie das Siegel.'),
      L('لتكتب قصتك ضع نصك مكان هذا النص. يمكن أن يبدأ كل فصل في صفحة جديدة: ضع المؤشر قبل عنوانه واختر «إدراج › فاصل صفحات».',
        'To write your own story, replace this text with yours. Each chapter can start on a new page: put the cursor before its title and choose Insert › Page Break.',
        'Ersetzen Sie diesen Text durch Ihre eigene Geschichte. Jedes Kapitel kann auf einer neuen Seite beginnen: Setzen Sie den Cursor vor die Überschrift und wählen Sie „Einfügen › Seitenumbruch“.'),
    ],
    chapter1: L('الفصل الأول', 'Chapter One', 'Erstes Kapitel'),
    authorBy: L('تأليف', 'by', 'von'),

    /* ---- events ---- */
    event: {
      date: L('السبت ٢٣ مايو', 'Saturday, May 23', 'Samstag, 23. Mai'),
      time: L('٧ – ١٠ مساءً', '7 – 10 pm', '19 – 22 Uhr'),
      place: L('اسم المكان', 'Name of the Place', 'Veranstaltungsort'),
      rsvp: L('يُرجى تأكيد الحضور قبل ١٥ مايو: name@example.com', 'Please reply by May 15: name@example.com', 'Bitte antworten Sie bis zum 15. Mai: name@example.com'),
      when: L('الموعد', 'When', 'Wann'), where: L('المكان', 'Where', 'Wo'),
    },
  };
}
