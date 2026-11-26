/* Qalam — templates: Basic (blank documents, notes, a to-do list) and Reports (reports, essays, papers, a proposal,
 * a university cover page). */
namespace App {
  const { add, L, s, p, P, h, title, subtitle, ul, pageBreak, fldPage, table, rect, pic, picP, anchor, fullPage, band, rule, split } = App.tk;
  const tt = App.tt, art = App.art;
  const body = (x: L3, b?: TplBlock) => p(x, null, Object.assign({ a: 'justify' }, b));
  const small = (x: L3, c = '#6B7785', more?: TplRun) => s(x, Object.assign({ sz: 9, c }, more));
  const foot = (x: L3, c = '#6B7785', more?: TplRun) => split(small(x, c, more), fldPage({ sz: 9, c }));
  const caption = (c = '#666666') => p(tt.caption, { sz: 9, i: true, c }, { mt: 4, mb: 12 });

  /* ================= Basic ================= */
  add(
    { id: 'blank', cat: 'basic', name: L('مستند فارغ', 'Blank document', 'Leeres Dokument'), page: { user: true }, build: () => '<p><br></p>' },
    { id: 'blankLandscape', cat: 'basic', name: L('مستند فارغ أفقي', 'Blank Landscape', 'Leer im Querformat'), tags: 'landscape wide', page: { user: true, land: true }, build: () => '<p><br></p>' },
    {
      id: 'notes', cat: 'basic', name: L('تدوين الملاحظات', 'Note Taking', 'Notizen'), tags: 'notes meeting class', page: { font: 'sans', fs: 11, m: [60, 60, 72, 72] },
      build: () => {
        const blue = '#2F6FB2';
        const li = (x: L3) => `<li>${s(x)}</li>`;
        return {
          html: p(tt.date, { sz: 9.5, c: '#7A7A7A' }, { mb: 8 }) +
            P(s(L('العنوان', 'Title', 'Titel'), { sz: 22, c: '#1F1F1F' }), { mb: 10, bb: '0.75pt solid #C8C8C8', pb: 6 }) +
            h(2, L('الموضوع', 'Subject', 'Thema'), { c: blue, sz: 13 }, { mt: 12 }) +
            `<ul>${li(L('انقر هنا وابدأ الكتابة لتضع ملاحظاتك مكان هذه النقاط.', 'Click here and start typing to replace these bullets with your notes.', 'Klicken Sie hier und schreiben Sie los, um diese Punkte durch Ihre Notizen zu ersetzen.'))}` +
            `<li>${s(L('للقوائم أزرار «تعداد نقطي» و«ترقيم» في علامة التبويب «الصفحة الرئيسية».', 'The Bullets and Numbering buttons on the Home tab make more lists.', 'Weitere Listen erstellen Sie mit „Aufzählungszeichen“ und „Nummerierung“ auf der Registerkarte „Start“.'))}` +
            `<ul>${li(L('وتستطيع إنشاء نقاط فرعية بزيادة المسافة البادئة.', 'Increase the indent to make sub-points.', 'Mit einem größeren Einzug entstehen Unterpunkte.'))}${li(L('اضغط Enter مرتين لإنهاء القائمة.', 'Press Enter twice to end a list.', 'Zweimal Enter beendet die Liste.'))}</ul></li>` +
            `${li(L('ملاحظاتك محفوظة تلقائياً لاستعادتها إن أُغلق البرنامج فجأة.', 'Your notes are saved for recovery in case Qalam closes unexpectedly.', 'Ihre Notizen werden zur Wiederherstellung gesichert, falls Qalam unerwartet geschlossen wird.'))}</ul>` +
            h(2, L('مهام للمتابعة', 'Follow-up', 'Zu erledigen'), { c: blue, sz: 13 }, { mt: 12 }) +
            `<ul>${li(L('المهمة الأولى — المسؤول، الموعد', 'First action — owner, due date', 'Erste Aufgabe – wer, bis wann'))}${li(L('المهمة الثانية', 'Second action', 'Zweite Aufgabe'))}</ul>`,
          footer: P(fldPage({ sz: 9, c: '#7A7A7A' }), { a: 'center' }),
        };
      },
    },
    {
      id: 'todo', cat: 'basic', name: L('قائمة المهام', 'To-Do List', 'Aufgabenliste'), tags: 'checklist tasks', page: { font: 'modern', fs: 12, m: [54, 54, 64, 64] },
      build: (c) => {
        const acc = '#3D5A80', g = c.g;
        const item = (x: L3) => P(s('☐', { sz: 15, c: acc }) + ' ' + s(x), { mb: 4, bb: '0.5pt solid #D5DCE4', pb: 3 });
        const sect = (x: L3, items: L3[]) => h(2, x, { c: acc, sz: 14, b: true }, { mt: 16, mb: 6 }) + items.map(item).join('');
        const blank = L('', '', '');
        return P(rect(band(-g.MT, g.MT + 96), acc) + s(L('قائمة المهام', 'To-Do List', 'Aufgabenliste'), { sz: 30, b: true, c: '#FFFFFF' }), { mt: 0, mb: 0 }) +
          p(L('الأسبوع: ……………', 'Week of: ……………', 'Woche vom: ……………'), { sz: 11, c: '#E0E8F2' }, { mb: 30 }) +
          sect(L('اليوم', 'Today', 'Heute'), [L('أهم مهمة اليوم', 'The most important task today', 'Die wichtigste Aufgabe heute'), L('مكالمة أو رسالة يجب إرسالها', 'A call to make or an email to send', 'Ein Anruf oder eine E-Mail'), blank, blank]) +
          sect(L('هذا الأسبوع', 'This Week', 'Diese Woche'), [L('مهمة لها موعد نهائي', 'A task with a deadline', 'Eine Aufgabe mit Frist'), blank, blank, blank]) +
          sect(L('لاحقاً', 'Later', 'Später'), [L('فكرة تستحق التجربة', 'An idea worth trying', 'Eine Idee, die einen Versuch wert ist'), blank, blank]) +
          h(2, L('ملاحظات', 'Notes', 'Notizen'), { c: acc, sz: 14, b: true }, { mt: 16, mb: 6 }) + P('', { bb: '0.5pt solid #D5DCE4', pb: 3, mb: 4 }) + P('', { bb: '0.5pt solid #D5DCE4', pb: 3, mb: 4 });
      },
    },
  );

  /* ================= Reports ================= */
  add(
    {
      id: 'report', cat: 'reports', name: L('تقرير بسيط', 'Simple Report', 'Einfacher Bericht'), page: { font: 'sans', fs: 11 },
      build: () => {
        const acc = '#2B4C7E', name = L('عنوان التقرير', 'Report Title', 'Titel des Berichts');
        return {
          html: title(name, { sz: 26, b: true, c: '#1E2B3A' }, { a: 'center', mb: 2 }) +
            subtitle(tt.subtitleText, { c: '#6B7785', sz: 13 }, { a: 'center', mb: 20 }) +
            body(tt.intro) + body(tt.flow) + body(tt.styles) +
            h(1, tt.h.heading, { c: acc, sz: 15 }, { mt: 16 }) + body(tt.tables) + body(tt.hf) +
            P(s(tt.quote, { i: true, sz: 14, c: acc }), { a: 'center', mt: 14, mb: 14, ms: 36, me: 36, bt: `0.75pt solid ${acc}`, bb: `0.75pt solid ${acc}`, pt: 8, pb: 8 }) +
            body(tt.save),
          footer: foot(name),
        };
      },
    },
    {
      id: 'essay', cat: 'reports', name: L('مقالة', 'Essay', 'Aufsatz'), tags: 'school student', page: { font: 'garamond', fs: 12 },
      build: () => {
        const teal = '#2A7F7F', e = tt.essay, name = L('عنوان المقالة', 'Essay Title', 'Titel des Aufsatzes');
        return {
          html: [e.student, e.instructor, e.course, tt.date].map((x) => p(x, null, { mb: 0, lh: 1.5 })).join('') +
            title(name, { sz: 26, c: teal }, { a: 'center', mt: 30, mb: 0 }) + p(tt.subtitleText, { sz: 13, c: '#5E8A8A' }, { a: 'center', mb: 18 }) +
            e.paras.map((x) => p(x, null, { ti: 36, lh: 2, mb: 0 })).join('') + p(tt.picture, null, { ti: 36, lh: 2, mb: 0 }),
          footer: foot(name, '#6F7F7F', { caps: true, ls: 1 }),
        };
      },
    },
    {
      id: 'contemporaryReport', cat: 'reports', name: L('تقرير عصري', 'Contemporary Report', 'Moderner Bericht'), page: { font: 'sans', fs: 11 },
      build: (c) => {
        const w = c.g.CW, lead = tt.intro;
        const leadP = c.rtl ? body(lead) : (() => { const x = App.tk.T(lead); return P(s(x.charAt(0), { sz: 38, b: true, f: 'serif', c: '#111111' }) + s(x.slice(1)), { a: 'justify' }); })();
        return {
          html: p(L('تصميم المنزل ببساطة', 'Simple Home Styling', 'Wohnen leicht gemacht'), { sz: 11, c: '#555555' }, { mb: 0 }) +
            title(L('ديكور سهل', 'Easy Decorating', 'Einfach schön einrichten'), { f: 'heavy', sz: 30, c: '#111111' }, { mb: 14 }) +
            leadP + body(tt.flow) + picP(w, w * 0.6, art.interior(w, w * 0.6)) + caption() + body(tt.picture) + body(tt.styles) + body(tt.save),
          footer: P(fldPage({ sz: 9, c: '#777777' }), { a: 'start' }),
        };
      },
    },
    {
      id: 'photoReport', cat: 'reports', name: L('تقرير مصوّر', 'Photo Report', 'Fotobericht'), page: { font: 'modern', fs: 11 },
      build: (c) => {
        const acc = '#3E4FD1', w = c.g.CW, name = L('تقرير مصوّر', 'Photo Report', 'Fotobericht');
        return {
          html: P(s(tt.authorName, { sz: 10, c: acc }) + s(' – ', { sz: 10, c: acc }) + s(tt.date, { sz: 10, c: acc }), { mb: 2 }) +
            title(name, { sz: 30, c: acc }, { mb: 14, bb: `3pt solid ${acc}`, pb: 6 }) +
            picP(w, w * 0.82, art.reef(w, w * 0.82)) + caption() + body(tt.intro) + body(tt.picture) + body(tt.save),
          footer: foot(name, '#8A93C9', { caps: true, ls: 1 }),
        };
      },
    },
    {
      id: 'termPaper', cat: 'reports', name: L('تقرير نهاية الفصل', 'Term Paper', 'Semesterarbeit'), tags: 'school student cover', page: { font: 'classic', fs: 11.5 },
      build: (c) => {
        const acc = '#6B5446', w = c.g.CW * 0.86, name = L('تقرير علم الأرض ١٠١', 'Geology 101 Report', 'Bericht Geologie 101');
        return {
          html: title(name, { sz: 26, c: acc }, { a: 'center', mt: 50, mb: 2 }) + subtitle(tt.h.subheading, { c: '#9A8576', sz: 12 }, { a: 'center', mb: 16 }) +
            picP(w, w * 0.66, art.canyon(w, w * 0.66), { a: 'center' }) +
            p(tt.authorName, { c: acc, sz: 11 }, { a: 'center', mt: 20, mb: 2 }) + p(L('خريف ٢٠٢٦', 'Fall 2026', 'Herbst 2026'), { c: acc, sz: 11 }, { a: 'center' }) +
            pageBreak() + h(1, tt.h.intro, { f: 'classic', c: acc }) + body(tt.intro) + body(tt.flow) +
            h(1, tt.h.findings, { f: 'classic', c: acc }) + ul(tt.findings) + body(tt.tables) + h(1, tt.h.conclusion, { f: 'classic', c: acc }) + body(tt.save),
          footer: foot(name, '#9A8576', { caps: true, ls: 1 }),
        };
      },
    },
    {
      id: 'schoolReport', cat: 'reports', name: L('تقرير مدرسي', 'School Report', 'Schulreferat'), tags: 'school student', page: { font: 'serif', fs: 11 },
      build: (c) => {
        const acc = '#2B8C8C', w = c.g.CW, name = L('رحلة إلى القطب الشمالي', 'A Journey to the Arctic', 'Eine Reise in die Arktis');
        return {
          html: title(name, { f: 'classic', sz: 28, b: true, c: acc }, { mb: 2 }) + p(tt.subtitleText, { sz: 12, b: true, c: '#333333' }, { mb: 8 }) +
            P(small(tt.authorName, '#555555') + small(' · ', '#555555') + small(tt.date, '#555555'), { bt: '0.75pt solid #9FBDBD', bb: '0.75pt solid #9FBDBD', pt: 4, pb: 4, mb: 14 }) +
            picP(w, w * 0.6, art.polar(w, w * 0.6)) + caption() + body(tt.intro) + h(2, tt.h.heading, { c: acc }) + body(tt.picture) + body(tt.save),
          footer: foot(name, acc, { caps: true, ls: 1 }),
        };
      },
    },
    {
      id: 'visualReport', cat: 'reports', name: L('تقرير بصري', 'Visual Report', 'Visueller Bericht'), page: { font: 'sans', fs: 11 },
      build: (c) => {
        const acc = '#E8542F', teal = '#2A9D8F', W = c.g.CW, pad = 16;
        const w1 = W * 0.6 - pad, w2 = W * 0.4 - pad, h2 = w2 * 0.78, h1 = h2 * 2 + 14;
        return {
          html: split(small(tt.authorName, teal, { caps: true, ls: 1 }), small(tt.date, teal, { caps: true, ls: 1 })) + rule(teal, 1.5, 2, 16) +
            title(L('الحياة البرية في السافانا', 'Wildlife of the Savanna', 'Tierwelt der Savanne'), { f: 'heavy', sz: 28, c: acc }, { a: 'center', mb: 2 }) +
            p(tt.subtitleText, { b: true, c: '#333333', sz: 12 }, { a: 'center', mb: 14 }) +
            table([60, 40], [[{ h: picP(w1, h1, art.savanna(w1, h1)), rs: 2 }, picP(w2, h2, art.leaves(w2, h2))], [picP(w2, h2, art.dunes(w2, h2))]]) +
            body(tt.intro, { mt: 10 }) + body(tt.picture),
          footer: foot(L('تقرير عن الحياة البرية', 'Report on Wildlife', 'Bericht über die Tierwelt'), teal, { caps: true, ls: 1 }),
        };
      },
    },
    {
      id: 'academicReport', cat: 'reports', name: L('تقرير أكاديمي', 'Academic Report', 'Wissenschaftlicher Bericht'), tags: 'university cover', page: { font: 'classic', fs: 11.5 },
      build: () => {
        const navy = '#22346B', e = tt.essay, name = L('تقرير أكاديمي', 'Academic Report', 'Wissenschaftlicher Bericht');
        const ctr = (x: L3, r?: TplRun) => p(x, Object.assign({ sz: 11, c: '#333333' }, r), { a: 'center', mb: 2 });
        return {
          html: title(name, { sz: 32, b: true, c: navy }, { a: 'center', mt: 190, mb: 4 }) + subtitle(tt.subtitleText, { sz: 14, c: '#5B6B8C' }, { a: 'center', mb: 0 }) +
            p(tt.authorName, { sz: 11, c: '#333333', b: true }, { a: 'center', mt: 200, mb: 2 }) + ctr(e.instructor) + ctr(e.course) + ctr(tt.date) +
            pageBreak() + h(1, tt.h.intro, { c: navy }) + body(tt.intro) + body(tt.flow) + h(1, tt.h.background, { c: navy }) + body(tt.styles) +
            h(1, tt.h.findings, { c: navy }) + ul(tt.findings) + h(1, tt.h.conclusion, { c: navy }) + body(tt.save),
          footer: foot(name, '#5B6B8C'),
        };
      },
    },
    {
      id: 'researchPaper', cat: 'reports', name: L('ورقة بحثية', 'Research Paper', 'Forschungsarbeit'), tags: 'mla paper university', page: { font: 'times', fs: 12 },
      build: () => {
        const e = tt.essay, dbl = { lh: 2, mb: 0 };
        return {
          header: P(s(L('اسم العائلة', 'Last Name', 'Nachname')) + ' ' + fldPage(), { a: 'end' }),
          html: [e.student, e.instructor, e.course, tt.date].map((x) => p(x, null, dbl)).join('') +
            p(L('عنوان البحث', 'Title of the Paper', 'Titel der Arbeit'), null, Object.assign({ a: 'center' }, dbl)) +
            e.paras.map((x) => p(x, null, Object.assign({ ti: 36 }, dbl))).join('') + p(tt.styles, null, Object.assign({ ti: 36 }, dbl)) +
            pageBreak() + p(e.citedH, null, Object.assign({ a: 'center' }, dbl)) + e.cited.map((x) => p(x, null, Object.assign({ ms: 36, ti: -36 }, dbl))).join(''),
        };
      },
    },
    {
      id: 'modernReport', cat: 'reports', name: L('تقرير حديث', 'Modern Report', 'Zeitgemäßer Bericht'), page: { font: 'modern', fs: 11 },
      build: (c) => {
        const acc = '#E2522B', w = c.g.CW, e = tt.essay;
        return {
          html: [tt.authorName, e.instructor, e.course, tt.date].map((x) => p(x, { sz: 9, c: '#444444' }, { a: 'end', mb: 0 })).join('') +
            title(L('العمارة الحديثة', 'Modern Architecture', 'Moderne Architektur'), { sz: 22, b: true, c: acc }, { mt: 34, mb: 10 }) +
            picP(w, w * 0.66, art.facade(w, w * 0.66)) + caption() + body(tt.intro) + body(tt.picture) + body(tt.flow),
          footer: P(fldPage({ sz: 9, c: acc }), { a: 'end' }),
        };
      },
    },
    {
      id: 'professionalReport', cat: 'reports', name: L('تقرير احترافي', 'Professional Report', 'Professioneller Bericht'), tags: 'monthly business cover', page: { font: 'modern', fs: 11 },
      build: (c) => {
        const navy = '#16365F', blue = '#2E7BC4', g = c.g;
        return {
          html: anchor(pic(fullPage(), art.archLines(g.PW, g.PH))) +
            p(tt.date, { sz: 12, b: true, c: blue, caps: true }, { mt: 270, mb: 8 }) +
            p(L('أضف عنواناً فرعياً هنا', 'Add a subtitle here', 'Untertitel hier einfügen'), { sz: 11, b: true, c: navy, caps: true, ls: 0.5 }, { mb: 4 }) +
            P(s(L('التقرير\nالشهري', 'MONTHLY\nREPORT', 'MONATS-\nBERICHT'), { f: 'heavy', sz: 54, c: navy }), { lh: 0.92, mb: 0 }) +
            pageBreak() + h(1, tt.h.summary, { c: navy }) + body(tt.intro) + body(tt.flow) + h(1, tt.h.findings, { c: navy }) + ul(tt.findings) +
            h(1, tt.h.next, { c: navy }) + body(tt.save),
          footer: foot(L('التقرير الشهري', 'Monthly Report', 'Monatsbericht'), blue),
        };
      },
    },
    {
      id: 'proposal', cat: 'reports', name: L('مقترح مشروع', 'Project Proposal', 'Projektvorschlag'), tags: 'business budget', page: { font: 'modern', fs: 11 },
      build: (c) => {
        const blue = '#2B6CB0', w = c.g.CW;
        const meta = (k: L3, v: L3) => P(s(k, { sz: 9.5, b: true, c: '#55606B' }) + s(' ', { sz: 9.5 }) + s(v, { sz: 9.5, c: '#55606B' }), { mb: 1 });
        const cell = (x: L3, r?: TplRun, b?: TplBlock) => P(s(x, Object.assign({ sz: 10 }, r)), Object.assign({ mb: 0 }, b));
        const hd = (x: L3) => ({ h: cell(x, { b: true, c: '#FFFFFF' }), bg: blue });
        const money = (v: string) => cell(v, null, { a: 'end' });
        return {
          html: P(s(tt.company, { sz: 9, b: true, c: blue, caps: true, ls: 1 }), { bt: `2pt solid ${blue}`, pt: 6, mb: 20 }) +
            picP(w, w * 0.6, art.archSketch(w, w * 0.6), null, { line: '#D3DAE2', lw: 1 }) +
            title(L('مقترح مشروع', 'Project Proposal', 'Projektvorschlag'), { f: 'light', sz: 32, c: '#5F6B78' }, { mt: 18, mb: 8 }) +
            meta(L('مُعدّ لـ:', 'Prepared for:', 'Erstellt für:'), L('اسم الجهة، المسمى', 'Recipient Name, Title', 'Name, Funktion')) +
            meta(L('إعداد:', 'Prepared by:', 'Erstellt von:'), L('اسمك، المسمى', 'Your Name, Title', 'Ihr Name, Funktion')) +
            meta(L('التاريخ:', 'Date:', 'Datum:'), tt.date) + meta(L('رقم المقترح:', 'Proposal number:', 'Angebotsnummer:'), L('١٢٣٤٥', '12345', '12345')) +
            pageBreak() + h(1, tt.h.summary, { c: blue }) + body(tt.intro) + body(tt.flow) +
            h(1, L('الأهداف', 'Objectives', 'Ziele'), { c: blue }) + ul([L('الهدف الأول وكيف يُقاس', 'The first goal and how it is measured', 'Das erste Ziel und wie es gemessen wird'), L('الهدف الثاني', 'The second goal', 'Das zweite Ziel'), L('الهدف الثالث', 'The third goal', 'Das dritte Ziel')]) +
            h(1, tt.h.budget, { c: blue }) +
            table([55, 15, 30], [
              [hd(L('البند', 'Item', 'Posten')), hd(L('الكمية', 'Qty', 'Menge')), hd(L('التكلفة', 'Cost', 'Kosten'))],
              [cell(L('التخطيط والتصميم', 'Planning and design', 'Planung und Entwurf')), money('1'), money(App.tk.N('12,000'))],
              [cell(L('التنفيذ', 'Construction', 'Umsetzung')), money('1'), money(App.tk.N('48,500'))],
              [cell(L('المتابعة والصيانة', 'Support and maintenance', 'Betreuung und Wartung')), money(App.tk.N('12')), money(App.tk.N('6,000'))],
              [{ h: cell(L('الإجمالي', 'Total', 'Summe'), { b: true }), cs: 2, bg: '#E8F0FA' }, { h: cell(App.tk.N('66,500'), { b: true }, { a: 'end' }), bg: '#E8F0FA' }],
            ], { grid: true }) + body(tt.tables, { mt: 8 }) + h(1, tt.h.next, { c: blue }) + body(tt.save),
          footer: foot(tt.company, blue),
        };
      },
    },
    {
      id: 'researchCover', cat: 'reports', name: L('غلاف بحث جامعي', 'University Cover Page', 'Deckblatt Hausarbeit'), tags: 'university student cover title page', page: { font: 'classic', fs: 12, m: [80, 70, 80, 80] },
      build: (c) => {
        const navy = '#1F4E79', g = c.g;
        const ctr = (x: L3, r?: TplRun, b?: TplBlock) => p(x, Object.assign({ c: '#2B2B2B' }, r), Object.assign({ a: 'center', mb: 2 }, b));
        const row = (k: L3, v: L3) => [P(s(k, { b: true, c: navy }), { mb: 6 }), P(s(v), { mb: 6 })];
        return anchor(pic(fullPage(), art.ornamentFrame(g.PW, g.PH, { c: navy, bg: '#FFFFFF', c2: '#B8964C' }))) +
          ctr(L('جامعة اسم الجامعة', 'University Name', 'Name der Universität'), { sz: 18, b: true, c: navy }, { mt: 14 }) +
          ctr(L('كلية …… — قسم ……', 'Faculty of …… · Department of ……', 'Fakultät für …… · Institut für ……'), { sz: 12, c: '#4A4A4A' }, { mb: 16 }) +
          picP(84, 84, art.emblem(84, 84, navy), { a: 'center' }) +
          ctr(L('بحث بعنوان', 'A research paper on', 'Hausarbeit zum Thema'), { sz: 13, i: true, c: '#555555' }, { mt: 40, mb: 8 }) +
          title(L('عنوان البحث هنا', 'Title of the Research Paper', 'Titel der Hausarbeit'), { sz: 28, b: true, c: navy }, { a: 'center', mb: 8 }) +
          ctr(L('مقدَّم استكمالاً لمتطلبات مقرر ……', 'Submitted for the course ……', 'Vorgelegt im Seminar ……'), { sz: 12, c: '#555555' }, { mb: 50 }) +
          table([38, 62], [
            row(L('إعداد الطالب:', 'Student:', 'Vorgelegt von:'), tt.essay.student),
            row(L('الرقم الجامعي:', 'Student ID:', 'Matrikelnummer:'), L('١٢٣٤٥٦٧', '1234567', '1234567')),
            row(L('إشراف:', 'Supervisor:', 'Betreuung:'), L('د. اسم المشرف', 'Dr. Supervisor Name', 'Prof. Dr. Name')),
            row(L('الفصل الدراسي:', 'Semester:', 'Semester:'), L('الفصل الأول ٢٠٢٦', 'Fall 2026', 'Wintersemester 2026/27')),
          ]) + ctr(L('العام الجامعي ١٤٤٨هـ / ٢٠٢٦م', 'November 2026', 'November 2026'), { sz: 12, c: navy, b: true }, { mt: 40 });
      },
    },
  );
}
