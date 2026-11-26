/* Qalam — templates: business documents and forms (invoice, quotation, receipt, minutes, memo, leave request, brochures)
 * and education (exam paper, lesson plan, timetable, weekly planner). */
namespace App {
  const { add, L, T, N, s, p, P, h, title, ul, fldPage, table, picP, rule, split } = App.tk;
  const tt = App.tt, art = App.art;
  const merge = (...o: object[]): any => Object.assign({}, ...o);
  const doc: TplPage = { font: 'sans', fs: 10.5, m: [54, 54, 60, 60] };
  /** A table cell paragraph. */
  const cp = (x: L3, r?: TplRun, b?: TplBlock) => p(x, merge({ sz: 10 }, r), merge({ mb: 0 }, b));
  const head = (x: L3, bg: string, a?: string) => ({ h: cp(x, { b: true, c: '#FFFFFF' }, a ? { a } : {}), bg });
  const box = '☐';
  /** A line to write on. */
  const writeLine = (n = 1, c = '#9AA5B1') => Array.from({ length: n }, () => P('', { mb: 6, bb: `0.75pt dotted ${c}`, pb: 4 })).join('');
  const field = (k: L3, c: string) => P(s(k, { b: true, c, sz: 10 }) + s(' ………………………………………………', { c: '#9AA5B1', sz: 10 }), { mb: 6 });

  /* ================= business & forms ================= */
  function itemsTable(blue: string, light: string) {
    const rows: [L3, string, string][] = [
      [L('تصميم الشعار والهوية', 'Logo and brand design', 'Logo- und Markendesign'), '1', '2,500.00'],
      [L('تصميم موقع إلكتروني', 'Website design', 'Webdesign'), '1', '6,000.00'],
      [L('استضافة سنوية', 'Annual hosting', 'Hosting (jährlich)'), '1', '600.00'],
      [L('ساعات دعم إضافية', 'Extra support hours', 'Zusätzliche Supportstunden'), '10', '900.00'],
    ];
    const money = (v: string) => cp(N(v), null, { a: 'end' });
    const tot = (k: L3, v: string, b = false) => [{ h: '', cs: 2 }, { h: cp(k, { b }, { a: 'end' }), bg: b ? light : undefined }, { h: cp(N(v), { b }, { a: 'end' }), bg: b ? light : undefined }];
    return table([52, 12, 18, 18], [
      [head(L('الوصف', 'Description', 'Beschreibung'), blue), head(L('الكمية', 'Qty', 'Menge'), blue, 'center'), head(L('سعر الوحدة', 'Unit price', 'Einzelpreis'), blue, 'end'), head(L('المبلغ', 'Amount', 'Betrag'), blue, 'end')],
      ...rows.map(([d, q, v], i) => [{ h: cp(d), bg: i % 2 ? light : undefined }, { h: cp(N(q), null, { a: 'center' }), bg: i % 2 ? light : undefined }, { h: money(v), bg: i % 2 ? light : undefined }, { h: money(v), bg: i % 2 ? light : undefined }]),
      tot(L('المجموع الفرعي', 'Subtotal', 'Zwischensumme'), '10,000.00'), tot(L('الضريبة (١٥٪)', 'Tax (15%)', 'MwSt. (19 %)'), '1,500.00'), tot(L('الإجمالي', 'Total', 'Gesamtbetrag'), '11,500.00', true),
    ]);
  }
  function billHeader(c: TplCtx, name: L3, blue: string, metaRows: [L3, L3][]) {
    const meta = metaRows.map(([k, v]) => P(s(k, { sz: 9.5, b: true, c: blue }) + s(' ', { sz: 9.5 }) + s(v, { sz: 9.5 }), { mb: 0, a: 'end' })).join('');
    const party = (k: L3, lines: L3[]) => p(k, { sz: 8.5, b: true, c: blue, caps: true, ls: 1 }, { mb: 2 }) + lines.map((x, i) => p(x, { sz: 10, b: !i }, { mb: 0 })).join('');
    void c;
    return P(s(tt.company, { sz: 10, b: true, c: blue, caps: true, ls: 1 }), { bt: `2pt solid ${blue}`, pt: 6, mb: 16 }) +
      table([50, 50], [[title(name, { f: 'light', sz: 30, c: blue }, { mb: 0 }), { h: meta, va: 'bottom' }]]) +
      table([50, 50], [[party(L('من', 'From', 'Von'), [tt.company, tt.street, tt.city, tt.phone]), party(L('إلى', 'Bill to', 'An'), [tt.recipient, tt.company, tt.street, tt.city])]]) + P('', { mb: 6 });
  }
  add(
    {
      id: 'invoice', cat: 'business', name: L('فاتورة', 'Invoice', 'Rechnung'), tags: 'bill payment', page: doc,
      build: (c) => {
        const blue = '#3A6EA5', light = '#EEF3F9';
        return {
          html: billHeader(c, L('فاتورة', 'INVOICE', 'RECHNUNG'), blue, [[L('رقم الفاتورة:', 'Invoice no.:', 'Rechnungsnr.:'), L('٠٠١٢٣', '00123', '00123')], [L('التاريخ:', 'Date:', 'Datum:'), tt.date], [L('تاريخ الاستحقاق:', 'Due date:', 'Fällig am:'), L('١٤ ديسمبر ٢٠٢٦', 'December 14, 2026', '14. Dezember 2026')]]) +
            itemsTable(blue, light) +
            p(L('طريقة الدفع', 'Payment', 'Zahlung'), { b: true, c: blue }, { mt: 16, mb: 2 }) + p(L('يُرجى التحويل إلى الحساب: IBAN SA00 0000 0000 0000 0000 خلال ٣٠ يوماً.', 'Please pay by bank transfer within 30 days: IBAN US00 0000 0000 0000.', 'Bitte überweisen Sie den Betrag innerhalb von 30 Tagen: IBAN DE00 0000 0000 0000 0000 00.'), { sz: 10 }) +
            p(L('شكراً لتعاملكم معنا!', 'Thank you for your business!', 'Vielen Dank für Ihren Auftrag!'), { sz: 12, b: true, c: blue }, { mt: 10 }),
          footer: rule('#C9D5E3', 0.75, 0, 4) + p(T(tt.company) + '  ·  ' + T(tt.street) + '  ·  ' + T(tt.phone) + '  ·  ' + tt.email, { sz: 8, c: '#777777' }, { a: 'center' }),
        };
      },
    },
    {
      id: 'quotation', cat: 'business', name: L('عرض سعر', 'Quotation', 'Angebot'), tags: 'quote estimate offer', page: doc,
      build: (c) => {
        const teal = '#1F7A6E', light = '#EAF5F3';
        return {
          html: billHeader(c, L('عرض سعر', 'QUOTATION', 'ANGEBOT'), teal, [[L('رقم العرض:', 'Quote no.:', 'Angebotsnr.:'), L('ع-٢٠٢٦-٠٤٥', 'Q-2026-045', 'A-2026-045')], [L('التاريخ:', 'Date:', 'Datum:'), tt.date], [L('صالح حتى:', 'Valid until:', 'Gültig bis:'), L('١٤ ديسمبر ٢٠٢٦', 'December 14, 2026', '14. Dezember 2026')]]) +
            itemsTable(teal, light) +
            p(L('الشروط والأحكام', 'Terms and conditions', 'Bedingungen'), { b: true, c: teal }, { mt: 16, mb: 2 }) +
            ul([L('الأسعار سارية حتى التاريخ المذكور أعلاه.', 'Prices are valid until the date above.', 'Die Preise gelten bis zum oben genannten Datum.'), L('يُدفع ٥٠٪ عند الموافقة والباقي عند التسليم.', '50% is due on acceptance, the rest on delivery.', '50 % bei Auftragserteilung, der Rest bei Lieferung.'), L('مدة التنفيذ أربعة أسابيع من تاريخ الموافقة.', 'Delivery within four weeks of acceptance.', 'Lieferung innerhalb von vier Wochen nach Auftrag.')], { sz: 10 }) +
            table([50, 50], [[P(s(L('الموافقة على العرض', 'Accepted by', 'Angenommen von'), { sz: 9, b: true, c: teal }), { mt: 20, mb: 22 }) + P('', { bb: '0.75pt solid #999999', mb: 2 }) + cp(L('الاسم والتوقيع', 'Name and signature', 'Name und Unterschrift'), { sz: 8, c: '#777777' }), P(s(L('التاريخ', 'Date', 'Datum'), { sz: 9, b: true, c: teal }), { mt: 20, mb: 22, ms: 30 }) + P('', { bb: '0.75pt solid #999999', mb: 2, ms: 30 })]]),
          footer: rule('#BFDCD7', 0.75, 0, 4) + p(T(tt.company) + '  ·  ' + T(tt.phone) + '  ·  ' + tt.email + '  ·  ' + tt.web, { sz: 8, c: '#777777' }, { a: 'center' }),
        };
      },
    },
    {
      id: 'receipt', cat: 'business', name: L('سند قبض', 'Receipt', 'Quittung'), tags: 'payment voucher', page: { size: 'A5', land: true, font: 'sans', fs: 11, m: [30, 30, 36, 36] },
      build: () => {
        const navy = '#23395B';
        const amount = table([50, 50], [[{ h: cp(L('المبلغ', 'Amount', 'Betrag'), { b: true, c: '#FFFFFF' }, { a: 'center' }), bg: navy }, { h: cp(L('.................', '$ ...............', '............... €'), { sz: 12, b: true }, { a: 'center' }) }]], { grid: true });
        return table([60, 40], [[{ h: title(L('سند قبض', 'RECEIPT', 'QUITTUNG'), { f: 'heavy', sz: 24, c: navy }, { mb: 0 }) + p(L('رقم: ٠٠٠١', 'No. 0001', 'Nr. 0001'), { sz: 10, c: '#777777' }, { mb: 0 }), va: 'middle' }, { h: amount, va: 'middle' }]]) +
          rule(navy, 1.5, 6, 12) +
          field(L('التاريخ:', 'Date:', 'Datum:'), navy) + field(L('استلمنا من السيد/ة:', 'Received from:', 'Erhalten von:'), navy) + field(L('مبلغاً وقدره:', 'The sum of:', 'Den Betrag von:'), navy) + field(L('وذلك عن:', 'For:', 'Für:'), navy) +
          P(s(L('طريقة الدفع:', 'Paid by:', 'Bezahlt per:'), { b: true, c: navy, sz: 10 }) + s(`   ${box} ${T(L('نقداً', 'Cash', 'Bar'))}   ${box} ${T(L('شيك', 'Cheque', 'Scheck'))}   ${box} ${T(L('تحويل بنكي', 'Bank transfer', 'Überweisung'))}`, { sz: 10 }), { mt: 4, mb: 18 }) +
          table([50, 50], [[cp(L('المستلم', 'Received by', 'Empfänger'), { b: true, c: navy }, { a: 'center' }) + P('', { mt: 22, bb: '0.75pt solid #999999', ms: 30, me: 30 }), cp(L('المحاسب', 'Accountant', 'Buchhaltung'), { b: true, c: navy }, { a: 'center' }) + P('', { mt: 22, bb: '0.75pt solid #999999', ms: 30, me: 30 })]]);
      },
    },
    {
      id: 'minutes', cat: 'business', name: L('محضر اجتماع', 'Meeting Minutes', 'Besprechungsprotokoll'), tags: 'meeting agenda notes', page: doc,
      build: () => {
        const blue = '#2E5B8A', light = '#EEF3F9';
        const kv = (k: L3, v: L3) => [{ h: cp(k, { b: true, c: blue }), bg: light }, cp(v)];
        return {
          html: title(L('محضر اجتماع', 'Meeting Minutes', 'Besprechungsprotokoll'), { sz: 26, b: true, c: blue }, { mb: 2 }) + p(L('اسم الفريق أو اللجنة', 'Team or Committee Name', 'Name des Teams oder Gremiums'), { sz: 12, c: '#666666' }, { mb: 12 }) +
            table([20, 30, 20, 30], [[...kv(L('التاريخ', 'Date', 'Datum'), tt.date), ...kv(L('الوقت', 'Time', 'Uhrzeit'), L('١٠:٠٠ – ١١:٣٠ صباحاً', '10:00 – 11:30 am', '10:00–11:30 Uhr'))],
              [...kv(L('المكان', 'Place', 'Ort'), L('قاعة الاجتماعات', 'Meeting room', 'Besprechungsraum')), ...kv(L('رئيس الاجتماع', 'Chair', 'Leitung'), L('الاسم', 'Name', 'Name'))],
              [...kv(L('الحضور', 'Attendees', 'Teilnehmende'), L('الأسماء…', 'Names…', 'Namen…')), ...kv(L('مقرر الاجتماع', 'Minutes by', 'Protokoll'), L('الاسم', 'Name', 'Name'))]], { grid: true }) +
            h(2, L('جدول الأعمال', 'Agenda', 'Tagesordnung'), { c: blue }, { mt: 16 }) + ul([L('اعتماد محضر الاجتماع السابق', 'Approve the minutes of the last meeting', 'Protokoll der letzten Sitzung genehmigen'), L('متابعة سير المشروع', 'Project progress', 'Projektstand'), L('الميزانية', 'Budget', 'Budget'), L('ما يستجد من أعمال', 'Other business', 'Verschiedenes')], null, null, { ol: true }) +
            h(2, L('القرارات والمهام', 'Decisions and Action Items', 'Beschlüsse und Aufgaben'), { c: blue }, { mt: 12 }) +
            table([6, 44, 26, 24], [[head('#', blue, 'center'), head(L('القرار أو المهمة', 'Decision or action', 'Beschluss oder Aufgabe'), blue), head(L('المسؤول', 'Owner', 'Verantwortlich'), blue), head(L('الموعد', 'Due', 'Termin'), blue)],
              ...[1, 2, 3].map((i) => [cp(N(String(i)), null, { a: 'center' }), cp(i === 1 ? L('اكتب القرار هنا', 'Write the decision here', 'Beschluss hier eintragen') : ''), cp(''), cp('')])], { grid: true }) +
            h(2, L('الاجتماع القادم', 'Next Meeting', 'Nächste Sitzung'), { c: blue }, { mt: 12 }) + p(L('الخميس ٢١ نوفمبر، الساعة ١٠ صباحاً', 'Thursday, November 21, 10 am', 'Donnerstag, 21. November, 10 Uhr')),
          footer: P(fldPage({ sz: 9, c: '#777777' }), { a: 'center' }),
        };
      },
    },
    {
      id: 'memo', cat: 'business', name: L('مذكرة داخلية', 'Memo', 'Aktennotiz'), tags: 'memorandum internal', page: doc,
      build: () => {
        const ink = '#333333', red = '#B23A48';
        const row = (k: L3, v: L3) => [cp(k, { b: true, c: '#777777', caps: true, ls: 1 }, { mb: 6 }), cp(v, null, { mb: 6 })];
        return P(s(L('مذكرة داخلية', 'MEMO', 'AKTENNOTIZ'), { f: 'heavy', sz: 40, c: ink }), { mb: 14, bb: `3pt solid ${red}`, pb: 6 }) +
          table([18, 82], [row(L('إلى', 'To', 'An'), L('الاسم أو الإدارة', 'Name or department', 'Name oder Abteilung')), row(L('من', 'From', 'Von'), tt.senderName), row(L('نسخة', 'CC', 'Kopie'), L('الأسماء', 'Names', 'Namen')), row(L('التاريخ', 'Date', 'Datum'), tt.date), row(L('الموضوع', 'Subject', 'Betreff'), L('اكتب موضوع المذكرة', 'Write the subject of the memo', 'Betreff der Notiz'))]) +
          rule('#CCCCCC', 0.75, 6, 14) + p(tt.intro, null, { a: 'justify' }) + p(tt.flow, null, { a: 'justify' }) + p(tt.save, null, { a: 'justify' });
      },
    },
    {
      id: 'leaveRequest', cat: 'business', name: L('طلب إجازة', 'Leave Request', 'Urlaubsantrag'), tags: 'vacation hr form إجازة', page: doc,
      build: () => {
        const blue = '#2C5F8D', light = '#EDF2F7';
        const kv = (k: L3) => [{ h: cp(k, { b: true, c: blue }), bg: light }, cp('')];
        const check = (x: L3) => s(`${box} ${T(x)}     `, { sz: 10.5 });
        return title(L('طلب إجازة', 'Leave Request', 'Urlaubsantrag'), { sz: 26, b: true, c: blue }, { a: 'center', mb: 14 }) +
          h(3, L('بيانات الموظف', 'Employee', 'Mitarbeiter/in'), { c: blue }, { mb: 4 }) +
          table([22, 28, 22, 28], [[...kv(L('الاسم', 'Name', 'Name')), ...kv(L('الرقم الوظيفي', 'Employee no.', 'Personalnr.'))], [...kv(L('الإدارة', 'Department', 'Abteilung')), ...kv(L('المسمى', 'Position', 'Position'))]], { grid: true }) +
          h(3, L('نوع الإجازة', 'Type of leave', 'Art des Urlaubs'), { c: blue }, { mt: 14, mb: 6 }) +
          P(check(L('سنوية', 'Annual', 'Erholungsurlaub')) + check(L('مرضية', 'Sick', 'Krankheit')) + check(L('اضطرارية', 'Emergency', 'Dringend')) + check(L('أخرى', 'Other', 'Sonstiges'))) +
          table([25, 25, 25, 25], [[...kv(L('من تاريخ', 'From', 'Von')), ...kv(L('إلى تاريخ', 'To', 'Bis'))], [...kv(L('عدد الأيام', 'Days', 'Tage')), ...kv(L('البديل', 'Covered by', 'Vertretung'))]], { grid: true }) +
          h(3, L('السبب', 'Reason', 'Grund'), { c: blue }, { mt: 14, mb: 6 }) + writeLine(3) +
          h(3, L('الاعتماد', 'Approval', 'Genehmigung'), { c: blue }, { mt: 14, mb: 4 }) +
          table([34, 22, 22, 22], [[head(L('الجهة', 'Approver', 'Stelle'), blue), head(L('الاسم', 'Name', 'Name'), blue), head(L('التوقيع', 'Signature', 'Unterschrift'), blue), head(L('التاريخ', 'Date', 'Datum'), blue)],
            [cp(L('المدير المباشر', 'Line manager', 'Vorgesetzte/r'), null, { mb: 10, mt: 10 }), cp(''), cp(''), cp('')], [cp(L('الموارد البشرية', 'Human resources', 'Personalabteilung'), null, { mb: 10, mt: 10 }), cp(''), cp(''), cp('')]], { grid: true });
      },
    },
    {
      id: 'brochureElegant', cat: 'business', name: L('كتيّب أنيق ثلاثي الطي', 'Elegant Brochure', 'Eleganter Faltflyer'), tags: 'brochure trifold travel', page: { land: true, m: 22, font: 'classic', fs: 9.5 },
      build: (c) => {
        const g = c.g, tan = '#E9E1D3', ink = '#5A4A3A', pw = g.CW * 0.31 - 16;
        const hd = (x: L3) => p(x, { f: 'classic', sz: 15, c: ink, caps: true, ls: 2.5 }, { a: 'center', mt: 14, mb: 8 });
        const txt = (x: L3) => p(x, { sz: 9, c: ink }, { a: 'center', ms: 8, me: 8 });
        const panel1 = P('', { mt: 36, mb: 0 }) + txt(tt.intro) + txt(tt.more) + picP(pw * 0.5, pw * 0.5, art.hibiscus(pw * 0.5, pw * 0.5), { a: 'center', mt: 20 });
        const panel2 = hd(L('اكتشف', 'Discover', 'Entdecken')) + picP(pw * 0.86, pw * 0.6, art.islandMap(pw * 0.86, pw * 0.6), { a: 'center', mb: 8 }) + txt(tt.short) +
          p(tt.company, { sz: 9, c: ink, caps: true, ls: 1.5 }, { a: 'center', mt: 20, mb: 2 }) + [tt.street, tt.phone, tt.web].map((x) => p(x, { sz: 8, c: ink }, { a: 'center', mb: 0 })).join('');
        const panel3 = hd(L('رحلة إلى الجزر', 'Travel in the Islands', 'Reise auf die Inseln')) + picP(pw, pw * 1.05, art.coast(pw, pw * 1.05), { a: 'center', mb: 8 }) + txt(tt.short);
        const inside = (hh: L3, svg: string) => hd(hh) + picP(pw * 0.9, pw * 0.56, svg, { a: 'center', mb: 8 }) + txt(tt.intro) + txt(tt.picture);
        const row = (cells: string[]) => [{ h: cells[0], bg: tan, va: 'top' }, '', { h: cells[1], bg: tan, va: 'top' }, '', { h: cells[2], bg: tan, va: 'top' }];
        const H = g.CH - 4;
        return table([31, 3.5, 31, 3.5, 31], [row([panel1, panel2, panel3])], { rowH: [H] }) + App.tk.pageBreak() +
          table([31, 3.5, 31, 3.5, 31], [row([inside(L('الشواطئ', 'Beaches', 'Strände'), art.sea(pw, pw * 0.56)), inside(L('الطبيعة', 'Nature', 'Natur'), art.leaves(pw, pw * 0.56)), inside(L('الغروب', 'Sunsets', 'Sonnenuntergänge'), art.beach(pw, pw * 0.56))])], { rowH: [H] });
      },
    },
    {
      id: 'brochureMuseum', cat: 'business', name: L('كتيّب متحف', 'Museum Brochure', 'Museumsflyer'), tags: 'brochure trifold exhibition', page: { land: true, m: 30, font: 'sans', fs: 9.5 },
      build: (c) => {
        const g = c.g, red = '#D7263D', pw = g.CW * 0.333 - 18;
        const col1 = p(L('عالم كامل تحت سطح البحر ينتظرك.', 'A whole world beneath the waves is waiting for you.', 'Eine ganze Welt unter den Wellen wartet auf Sie.'), { sz: 14, b: true, c: '#222222' }, { mb: 8 }) +
          p(tt.intro, { sz: 9, c: red }, { a: 'justify' }) + p(tt.more, { sz: 9, c: red }, { a: 'justify' }) + h(3, L('ساعات الزيارة', 'Opening hours', 'Öffnungszeiten'), { sz: 11, c: '#222222' }) + p(L('يومياً ٩ صباحاً – ٦ مساءً', 'Daily 9 am – 6 pm', 'Täglich 9–18 Uhr'), { sz: 9, c: red });
        const col2 = h(3, L('كيف تصل إلينا', 'Getting here', 'Anfahrt'), { sz: 13, c: red }) + p(tt.short, { sz: 9, c: '#333333' }, { a: 'justify' }) + picP(pw, pw * 0.8, art.cityMap(pw, pw * 0.8), { mt: 6, mb: 6 }) + p(T(tt.street) + ' · ' + T(tt.city), { sz: 8.5, b: true, c: '#333333' });
        const col3 = title(L('عجائب\nالأعماق', 'Deep Sea\nWonders', 'Wunder\nder Tiefsee'), { sz: 24, b: true, c: '#111111' }, { mb: 4, lh: 1 }) + p(L('معرض جديد في متحف المدينة', 'A new exhibition at the City Museum', 'Neue Ausstellung im Stadtmuseum'), { sz: 9.5, c: red }, { mb: 8 }) + picP(pw, pw * 1.15, art.jellyfish(pw, pw * 1.15));
        return table([33.3, 33.3, 33.4], [[{ h: col1, va: 'top' }, { h: col2, va: 'top' }, { h: col3, va: 'top' }]]);
      },
    },
  );

  /* ================= education ================= */
  add(
    {
      id: 'exam', cat: 'edu', name: L('ورقة اختبار', 'Exam Paper', 'Klassenarbeit'), tags: 'test quiz school teacher اختبار امتحان', page: { font: 'sans', fs: 11, m: [40, 40, 50, 50] },
      build: () => {
        const navy = '#1F3A68', light = '#EEF2F8';
        const sideL = [L('المملكة …… — وزارة التعليم', 'Ministry of Education', 'Schule am Musterplatz'), L('مدرسة ……', 'School Name', 'Klasse 8b'), L('العام الدراسي ٢٠٢٦ / ٢٠٢٧', 'School year 2026/27', 'Schuljahr 2026/27')].map((x, i) => p(x, { sz: 9.5, b: !i, c: navy }, { mb: 0 })).join('');
        const sideR = [L('المادة: ……', 'Subject: ……', 'Fach: ……'), L('الصف: ……', 'Grade: ……', 'Datum: ……'), L('الزمن: ٤٥ دقيقة', 'Time: 45 minutes', 'Zeit: 45 Minuten')].map((x) => p(x, { sz: 9.5, c: navy }, { mb: 0, a: 'end' })).join('');
        const q = (n: number, x: L3) => P(s(T(L('السؤال', 'Question', 'Aufgabe')) + ' ' + N(String(n)) + ': ', { b: true, c: navy }) + s(x, { b: true }), { mt: 14, mb: 6, bb: '0.75pt solid #C5D0E0', pb: 3 });
        const mc = (x: L3, opts: L3[]) => p(x, null, { mb: 2 }) + table([25, 25, 25, 25], [opts.map((o, i) => cp(`${box} ${'abcd'[i]}) ${T(o)}`, { sz: 10 }))]);
        const tf = (x: L3) => [cp(x), cp('', null, { a: 'center' })];
        return {
          html: table([38, 24, 38], [[sideL, picP(60, 60, art.emblem(60, 60, navy), { a: 'center', mb: 0 }), sideR]]) + rule(navy, 1.5, 4, 8) +
            title(L('اختبار الفترة الأولى', 'Mid-term Test', 'Klassenarbeit Nr. 1'), { sz: 18, b: true, c: navy }, { a: 'center', mb: 8 }) +
            table([50, 25, 25], [[{ h: cp(L('اسم الطالب: ………………………', 'Name: ………………………', 'Name: ………………………'), null, { mt: 4, mb: 4 }) }, { h: cp(L('الصف: ………', 'Class: ………', 'Klasse: ………'), null, { mt: 4, mb: 4 }) }, { h: cp(L('الدرجة:      / ٢٠', 'Score:      / 20', 'Punkte:      / 20'), { b: true }, { mt: 4, mb: 4 }), bg: light }]], { grid: true }) +
            table([100], [[{ h: cp(L('التعليمات: اقرأ الأسئلة جيداً، وأجب عنها جميعاً بخط واضح.', 'Instructions: read every question carefully and answer all of them clearly.', 'Hinweise: Lies alle Aufgaben genau durch und beantworte sie sauber.'), { sz: 9.5, i: true }, { mt: 3, mb: 3 }), bg: light }]]) +
            q(1, L('اختر الإجابة الصحيحة:', 'Choose the correct answer:', 'Kreuze die richtige Antwort an:')) +
            mc(L('١. ما عاصمة اليابان؟', '1. What is the capital of Japan?', '1. Was ist die Hauptstadt von Japan?'), [L('بكين', 'Beijing', 'Peking'), L('طوكيو', 'Tokyo', 'Tokio'), L('سيول', 'Seoul', 'Seoul'), L('بانكوك', 'Bangkok', 'Bangkok')]) +
            mc(L('٢. كم يوماً في الأسبوع؟', '2. How many days are in a week?', '2. Wie viele Tage hat eine Woche?'), [L('٥', '5', '5'), L('٦', '6', '6'), L('٧', '7', '7'), L('٨', '8', '8')]) +
            q(2, L('ضع علامة ✓ أمام العبارة الصحيحة وعلامة ✗ أمام الخاطئة:', 'Mark each statement true (✓) or false (✗):', 'Richtig (✓) oder falsch (✗)?')) +
            table([86, 14], [[head(L('العبارة', 'Statement', 'Aussage'), navy), head('✓ / ✗', navy, 'center')], tf(L('الماء يغلي عند ١٠٠ درجة مئوية.', 'Water boils at 100 °C.', 'Wasser kocht bei 100 °C.')), tf(L('الشمس تدور حول الأرض.', 'The sun goes around the earth.', 'Die Sonne kreist um die Erde.')), tf(L('للمثلث ثلاثة أضلاع.', 'A triangle has three sides.', 'Ein Dreieck hat drei Seiten.'))], { grid: true }) +
            q(3, L('أكمل الفراغ:', 'Fill in the blanks:', 'Ergänze die Lücken:')) +
            p(L('١. أكبر كوكب في المجموعة الشمسية هو ………………', '1. The largest planet in the solar system is ………………', '1. Der größte Planet unseres Sonnensystems ist ………………'), null, { mb: 4 }) +
            p(L('٢. يتكوّن الماء من الهيدروجين و………………', '2. Water is made of hydrogen and ………………', '2. Wasser besteht aus Wasserstoff und ………………')) +
            q(4, L('أجب بإيجاز:', 'Answer briefly:', 'Beantworte kurz:')) + p(L('لماذا نحتاج إلى النوم؟', 'Why do we need sleep?', 'Warum brauchen wir Schlaf?'), null, { mb: 8 }) + writeLine(3),
          footer: split(s(L('مع تمنياتي بالتوفيق!', 'Good luck!', 'Viel Erfolg!'), { sz: 9, i: true, c: navy }), fldPage({ sz: 9, c: navy })),
        };
      },
    },
    {
      id: 'lessonPlan', cat: 'edu', name: L('تحضير درس', 'Lesson Plan', 'Unterrichtsentwurf'), tags: 'teacher lesson plan تحضير', page: doc,
      build: () => {
        const green = '#2E7D5B', light = '#EAF4EF';
        const kv = (k: L3, v: L3) => [{ h: cp(k, { b: true, c: green }), bg: light }, cp(v)];
        return title(L('تحضير درس', 'Lesson Plan', 'Unterrichtsentwurf'), { sz: 26, b: true, c: green }, { mb: 10 }) +
          table([18, 32, 18, 32], [[...kv(L('المادة', 'Subject', 'Fach'), L('العلوم', 'Science', 'Biologie')), ...kv(L('الصف', 'Grade', 'Klasse'), L('الخامس', 'Grade 5', '5b'))],
            [...kv(L('الوحدة', 'Unit', 'Einheit'), L('النبات', 'Plants', 'Pflanzen')), ...kv(L('الدرس', 'Lesson', 'Stunde'), L('أجزاء النبات', 'Parts of a plant', 'Teile einer Pflanze'))],
            [...kv(L('التاريخ', 'Date', 'Datum'), tt.date), ...kv(L('المدة', 'Duration', 'Dauer'), L('٤٥ دقيقة', '45 minutes', '45 Minuten'))]], { grid: true }) +
          h(2, L('أهداف الدرس', 'Objectives', 'Lernziele'), { c: green }, { mt: 14 }) + p(L('في نهاية الدرس يكون الطالب قادراً على:', 'By the end of the lesson, students will be able to:', 'Am Ende der Stunde können die Schülerinnen und Schüler:'), null, { mb: 2 }) +
          ul([L('أن يسمّي أجزاء النبات الرئيسية.', 'name the main parts of a plant;', 'die wichtigsten Teile einer Pflanze benennen;'), L('أن يبيّن وظيفة كل جزء.', 'explain what each part does;', 'die Aufgabe jedes Teils erklären;'), L('أن يرسم نباتاً ويكتب أسماء أجزائه.', 'draw a plant and label its parts.', 'eine Pflanze zeichnen und beschriften.')], null, null, { ol: true }) +
          h(2, L('الوسائل', 'Materials', 'Material'), { c: green }) + ul([L('نبتة حقيقية أو صورتها', 'A real plant or a picture of one', 'Eine echte Pflanze oder ein Bild'), L('بطاقات وأقلام ملوّنة', 'Cards and coloured pencils', 'Karten und Buntstifte')]) +
          h(2, L('سير الدرس', 'Procedure', 'Verlauf'), { c: green }) +
          table([22, 60, 18], [[head(L('المرحلة', 'Stage', 'Phase'), green), head(L('النشاط', 'Activity', 'Aktivität'), green), head(L('الزمن', 'Time', 'Zeit'), green, 'center')],
            [cp(L('التمهيد', 'Warm-up', 'Einstieg'), { b: true }), cp(L('سؤال مثير: لماذا لا يستطيع النبات المشي؟', 'Hook question: why can’t plants walk?', 'Einstiegsfrage: Warum können Pflanzen nicht laufen?')), cp(L('٥ د', '5 min', '5 Min.'), null, { a: 'center' })],
            [cp(L('العرض', 'Teaching', 'Erarbeitung'), { b: true }), cp(L('عرض النبتة وتسمية أجزائها مع الطلاب.', 'Show the plant and name its parts together.', 'Pflanze zeigen und Teile gemeinsam benennen.')), cp(L('١٥ د', '15 min', '15 Min.'), null, { a: 'center' })],
            [cp(L('التطبيق', 'Practice', 'Übung'), { b: true }), cp(L('عمل في مجموعات: رسم نبات وكتابة الأسماء.', 'Group work: draw a plant and label it.', 'Gruppenarbeit: Pflanze zeichnen und beschriften.')), cp(L('٢٠ د', '20 min', '20 Min.'), null, { a: 'center' })],
            [cp(L('الختام', 'Wrap-up', 'Abschluss'), { b: true }), cp(L('مراجعة سريعة وتكليف منزلي.', 'Quick review and homework.', 'Kurze Wiederholung und Hausaufgabe.')), cp(L('٥ د', '5 min', '5 Min.'), null, { a: 'center' })]], { grid: true }) +
          h(2, L('التقويم', 'Assessment', 'Lernkontrolle'), { c: green }, { mt: 12 }) + p(L('أسئلة شفهية وملاحظة عمل المجموعات.', 'Oral questions and watching the group work.', 'Mündliche Fragen und Beobachtung der Gruppenarbeit.')) +
          h(2, L('الواجب', 'Homework', 'Hausaufgabe'), { c: green }) + p(L('ارسم نبتة من بيتك واكتب أسماء أجزائها.', 'Draw a plant at home and label its parts.', 'Zeichne zu Hause eine Pflanze und beschrifte sie.'));
      },
    },
    {
      id: 'timetable', cat: 'edu', name: L('جدول الحصص', 'Class Timetable', 'Stundenplan'), tags: 'schedule school week جدول', page: { land: true, font: 'sans', fs: 10.5, m: [40, 40, 44, 44] },
      build: () => {
        const navy = '#26476E';
        const days = [L('الأحد', 'Monday', 'Montag'), L('الاثنين', 'Tuesday', 'Dienstag'), L('الثلاثاء', 'Wednesday', 'Mittwoch'), L('الأربعاء', 'Thursday', 'Donnerstag'), L('الخميس', 'Friday', 'Freitag')];
        const subj: [L3, string][] = [[L('رياضيات', 'Math', 'Mathe'), '#FDE2E4'], [L('لغتي', 'English', 'Deutsch'), '#E2ECF9'], [L('علوم', 'Science', 'Bio'), '#E3F4E1'], [L('إنجليزي', 'Spanish', 'Englisch'), '#FFF1D6'], [L('فنية', 'Art', 'Kunst'), '#EFE3F7'], [L('رياضة', 'P.E.', 'Sport'), '#DDF3F2']];
        const header = [head(L('اليوم', 'Day', 'Tag'), navy, 'center'), ...[1, 2, 3, 4, 5, 6, 7].map((n) => ({ h: cp(N(String(n)), { b: true, c: '#FFFFFF' }, { a: 'center' }) + cp(N(['7:30', '8:15', '9:00', '10:00', '10:45', '11:30', '12:15'][n - 1]), { sz: 8, c: '#DCE6F2' }, { a: 'center' }), bg: navy }))];
        const rows = days.map((d, di) => [{ h: cp(d, { b: true, c: navy }, { a: 'center' }), bg: '#F1F4F8' }, ...[0, 1, 2, 3, 4, 5, 6].map((k) => { const [n, bg] = subj[(di * 3 + k * 2) % subj.length]; return { h: cp(n, null, { a: 'center', mt: 24, mb: 24 }), bg }; })]);
        return title(L('جدول الحصص الأسبوعي', 'Class Timetable', 'Stundenplan'), { sz: 26, b: true, c: navy }, { a: 'center', mb: 2 }) +
          p(L('الصف: ……      الفصل الدراسي: ……', 'Class: ……      Term: ……', 'Klasse: ……      Halbjahr: ……'), { sz: 11, c: '#666666' }, { a: 'center', mb: 12 }) +
          table([14, 12.3, 12.3, 12.3, 12.3, 12.3, 12.3, 12.2], [header, ...rows], { grid: true });
      },
    },
    {
      id: 'weeklyPlanner', cat: 'edu', name: L('مخطط أسبوعي', 'Weekly Planner', 'Wochenplaner'), tags: 'planner week organizer', page: { land: true, font: 'modern', fs: 10, m: [36, 36, 40, 40] },
      build: () => {
        const cols = ['#E76F51', '#F4A261', '#E9C46A', '#2A9D8F', '#264653', '#8E7DBE', '#457B9D'];
        const days = [L('السبت', 'Monday', 'Montag'), L('الأحد', 'Tuesday', 'Dienstag'), L('الاثنين', 'Wednesday', 'Mittwoch'), L('الثلاثاء', 'Thursday', 'Donnerstag'), L('الأربعاء', 'Friday', 'Freitag'), L('الخميس', 'Saturday', 'Samstag'), L('الجمعة', 'Sunday', 'Sonntag')];
        const cell = (d: L3, c: string) => ({ h: P(s(d, { b: true, c: '#FFFFFF', sz: 11 }), { mb: 6, bg: c, pt: 2, pb: 2 }) + writeLine(8, '#C9CED6'), va: 'top' });
        const notes = { h: P(s(L('ملاحظات', 'Notes', 'Notizen'), { b: true, c: '#FFFFFF', sz: 11 }), { mb: 6, bg: '#6C757D', pt: 2, pb: 2 }) + writeLine(8, '#C9CED6'), va: 'top' };
        return split(s(L('مخطط أسبوعي', 'Weekly Planner', 'Wochenplaner'), { sz: 24, b: true, c: '#264653' }), s(L('الأسبوع: ……………', 'Week of: ……………', 'Woche vom: ……………'), { sz: 11, c: '#666666' })) + P('', { mb: 4 }) +
          table([25, 25, 25, 25], [days.slice(0, 4).map((d, i) => cell(d, cols[i])), [...days.slice(4).map((d, i) => cell(d, cols[i + 4])), notes]]);
      },
    },
  );
}
