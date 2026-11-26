/* Qalam — templates: cards and invitations (postcards, invitations, greeting cards, an Eid card, a wedding invitation)
 * and certificates. Portrait cards are A5 (5 × 7 in on US paper), postcards A6 (6 × 4 in); certificates are landscape. */
namespace App {
  const { add, L, T, N, s, p, P, title, table, rect, tbox, pic, picP, anchor, fullPage, band, rule } = App.tk;
  const tt = App.tt, art = App.art, ev = tt.event;
  const pt = (px: number) => Math.round(px * 0.75);
  const cardV = (c: { us: boolean }): TplPage => (c.us ? { size: 'custom', w: 360, h: 504, m: 28, font: 'sans', fs: 10 } : { size: 'A5', m: 28, font: 'sans', fs: 10 });
  const cardH = (c: { us: boolean }): TplPage => (c.us ? { size: 'custom', w: 432, h: 288, land: true, m: 24, font: 'sans', fs: 10 } : { size: 'custom', w: 419.5, h: 297.6, land: true, m: 24, font: 'sans', fs: 10 });
  const cert: TplPage = { land: true, m: 40, font: 'classic', fs: 12 };
  const invited = L('أنتم مدعوون', 'You’re invited', 'Sie sind eingeladen');
  /** A paragraph that starts y px below the top of the text column, right after the anchor (a 2 pt line). */
  const atY = (y: number) => Math.max(0, pt(y) - 2);
  const center = (x: L3, r: TplRun, b?: TplBlock) => p(x, r, Object.assign({ a: 'center', mb: 2 }, b));

  /* ================= cards ================= */
  add(
    {
      id: 'eventCardV', cat: 'cards', name: L('بطاقة دعوة لفعالية', 'Event Postcard', 'Einladungskarte'), tags: 'invitation party', page: cardV,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.56, navy = '#1D3557';
        return anchor(pic(band(-g.MT, artH), art.partyHat(g.PW, artH)) + rect(band(artH - g.MT, g.PH - artH), '#C8F031')) +
          center(invited, { sz: 10, b: true, c: navy }, { mt: atY(artH - g.MT + 16) }) +
          title(L('حفل\nالاحتفال', 'Celebration\nEvent', 'Feier\nund Fest'), { f: 'heavy', sz: 26, c: navy }, { a: 'center', lh: 1, mb: 6 }) +
          center(T(ev.date) + ' · ' + T(ev.time), { sz: 9.5, c: navy }) + center(ev.place, { sz: 9.5, c: navy }) + center(ev.rsvp, { sz: 7.5, c: navy }, { mt: 6 });
      },
    },
    {
      id: 'multiImageCard', cat: 'cards', name: L('بطاقة متعددة الصور', 'Multi-Image Postcard', 'Karte mit mehreren Bildern'), tags: 'invitation party', page: cardV,
      build: (c) => {
        const g = c.g, h1 = g.PH * 0.34, h2 = g.PH * 0.22, red = '#E63946', start = c.rtl ? g.MR : g.ML;
        return anchor(pic(band(-g.MT, h1), art.gifts(g.PW, h1)) + pic({ x: -start, y: h1 - g.MT, w: g.PW / 2, h: h2 }, art.flowers(g.PW / 2, h2)) + pic({ x: g.PW / 2 - start, y: h1 - g.MT, w: g.PW / 2, h: h2 }, art.popper(g.PW / 2, h2))) +
          center(invited, { sz: 9.5, b: true, c: red }, { mt: atY(h1 + h2 - g.MT + 14) }) +
          title(L('احتفال\nالربيع', 'Spring\nCelebration', 'Frühlings-\nfest'), { f: 'heavy', sz: 24, c: red }, { a: 'center', lh: 1, mb: 6 }) +
          center(T(ev.date) + ' · ' + T(ev.time), { sz: 9, c: red }) + center(ev.rsvp, { sz: 7.5, c: red }, { mt: 4 });
      },
    },
    {
      id: 'partyInvitation', cat: 'cards', name: L('دعوة حفلة', 'Party Invitation', 'Partyeinladung'), tags: 'birthday invitation', page: cardV,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.64, blue = '#1F4FBF';
        return anchor(pic(band(-g.MT, artH), art.balloons(g.PW, artH)) + rect(band(artH - g.MT, g.PH - artH), '#FFF8E8')) +
          center(invited, { sz: 9.5, b: true, c: blue }, { mt: atY(artH - g.MT + 16) }) +
          title(L('حفلة عيد ميلاد!', 'Birthday Party!', 'Geburtstagsparty!'), { f: 'classic', sz: 28, b: true, c: blue }, { a: 'center', mb: 4 }) +
          center(T(ev.date) + ' · ' + T(ev.time) + ' · ' + T(ev.place), { sz: 8.5, c: '#444444' });
      },
    },
    {
      id: 'photoCardV', cat: 'cards', name: L('بطاقة بصورة', 'Photo Card', 'Fotokarte'), tags: 'invitation', page: cardV,
      build: (c) => {
        const g = c.g, w = g.CW * 0.86;
        return anchor(rect(fullPage(), '#9ADCD2')) + picP(w, w * 1.0, art.popper(w, w), { a: 'center', mt: 6, mb: 0 }, { line: '#FFFFFF', lw: 8 }) +
          title(L('أنتم\nمدعوون', 'You’re\nInvited', 'Sie sind\neingeladen'), { f: 'heavy', sz: 30, c: '#FFFFFF' }, { a: 'center', mt: 12, lh: 0.95, mb: 6 }) +
          center(T(ev.date) + ' · ' + T(ev.place), { sz: 9, b: true, c: '#FFFFFF' });
      },
    },
    {
      id: 'thankYouCard', cat: 'cards', name: L('بطاقة شكر', 'Thank You Card', 'Dankeskarte'), tags: 'thanks', page: cardH,
      build: (c) => {
        const g = c.g;
        return anchor(pic(fullPage(), art.sunset(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 70, w: g.CW, h: 70 }, s(L('شكراً لكم', 'THANK YOU', 'DANKE'), { f: 'light', sz: 36, c: '#FFFFFF', ls: 4 }), { a: 'center', va: 'bottom' })) +
          center(L('مع خالص الامتنان', 'With heartfelt thanks', 'Von Herzen'), { f: 'classic', i: true, sz: 11, c: '#FFFFFF' }, { mt: atY(20) });
      },
    },
    {
      id: 'birthdayCard', cat: 'cards', name: L('بطاقة عيد ميلاد', 'Birthday Card', 'Geburtstagskarte'), tags: 'birthday greeting', page: cardV,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.52, coral = '#E26D5A';
        return anchor(pic(band(g.PH - artH - g.MT, artH), art.balloonPattern(g.PW, artH))) +
          title(L('عيد ميلاد سعيد', 'Happy Birthday', 'Alles Gute zum Geburtstag'), { f: 'classic', sz: 28, c: coral }, { a: 'center', mt: atY(40), mb: 8 }) +
          center(L('أطيب الأمنيات بعامٍ مليء بالفرح', 'Wishing you a year full of joy', 'Auf ein Jahr voller Freude!'), { f: 'classic', i: true, sz: 12, c: '#555555' }) +
          center(tt.senderName, { f: 'classic', sz: 11, c: coral }, { mt: 14 });
      },
    },
    {
      id: 'movingCard', cat: 'cards', name: L('بطاقة انتقال', 'Moving Postcard', 'Umzugskarte'), tags: 'new address moved', page: cardH,
      build: (c) => {
        const g = c.g, start = c.rtl ? g.MR : g.ML, half = g.PW * 0.5, ms = pt(half - start + 12);
        return anchor(pic({ x: -start, y: -g.MT, w: half, h: g.PH }, art.boxes(half, g.PH)) + rect({ x: half - start, y: -g.MT, w: g.PW - half, h: g.PH }, '#D9D2C5')) +
          p(L('انتقلنا!', 'We’ve Moved.', 'Wir sind umgezogen!'), { f: 'sans', sz: 18, b: true, c: '#2F2F2F' }, { ms, mt: atY(6), mb: 6 }) +
          p(L('عنواننا الجديد بالأسفل؛ يسعدنا أن تزورونا قريباً.', 'Here is our new address — we hope you’ll visit soon.', 'Hier ist unsere neue Adresse – besuchen Sie uns bald!'), { sz: 8.5, c: '#3A3A3A' }, { ms, mb: 10 }) +
          [tt.senderName, tt.street, tt.city].map((x, i) => p(x, { sz: 8.5, b: !i, c: '#3A3A3A' }, { ms, mb: 0 })).join('');
      },
    },
    {
      id: 'realEstateCard', cat: 'cards', name: L('بطاقة عقارية', 'Real Estate Postcard', 'Immobilienkarte'), tags: 'house home', page: cardH,
      build: (c) => {
        const g = c.g, start = c.rtl ? g.MR : g.ML, wA = g.PW * 0.62, teal = '#1F6E7A', ms = pt(wA - start + 10);
        return anchor(pic({ x: -start, y: -g.MT, w: wA, h: g.PH }, art.building(wA, g.PH)) + rect({ x: wA - start, y: -g.MT, w: g.PW - wA, h: g.PH }, teal)) +
          p(L('للبيع', 'For Sale', 'Zu verkaufen'), { sz: 15, b: true, c: '#FFFFFF' }, { ms, mt: atY(4), mb: 4 }) +
          p(L('شارع النخيل ١٢', '4321 Palm Street', 'Musterstraße 12'), { f: 'classic', sz: 10, c: '#FFFFFF' }, { ms, mb: 0 }) +
          p(L('٩٨٠٬٠٠٠ ريال', '$525,000', '525.000 €'), { f: 'classic', sz: 10, b: true, c: '#F2C14E' }, { ms, mb: 8 }) +
          [L('٣ غرف نوم', '3 bedrooms', '3 Zimmer'), L('شرفة وموقف', 'Balcony and parking', 'Balkon und Stellplatz')].map((x) => p(x, { sz: 8, c: '#FFFFFF' }, { ms, mb: 0 })).join('') +
          p(tt.phone, { sz: 8.5, b: true, c: '#FFFFFF' }, { ms, mt: 10 });
      },
    },
    {
      id: 'eventCardH', cat: 'cards', name: L('بطاقة فعالية أفقية', 'Event Postcard Horizontal', 'Veranstaltungskarte quer'), tags: 'invitation festival', page: cardH,
      build: (c) => {
        const g = c.g;
        return anchor(pic(fullPage(), art.fans(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 84, w: g.CW * 0.55, h: 84 }, s(ev.date, { sz: 8, b: true, c: '#FFFFFF' }) + '<br>' + s(ev.time, { sz: 8, c: '#FFFFFF' }) + '<br>' + s(ev.place, { sz: 8, c: '#FFFFFF' }) + '<br>' + s(tt.web, { sz: 8, c: '#FFFFFF' }), { va: 'bottom' })) +
          title(L('مهرجان\nالصيف', 'Summer\nFair', 'Sommer-\nfest'), { f: 'heavy', sz: 24, c: '#FFFFFF' }, { mt: atY(0), lh: 1, mb: 0 });
      },
    },
    {
      id: 'eidCard', cat: 'cards', name: L('بطاقة تهنئة بالعيد', 'Eid Greeting Card', 'Karte zum Eid-Fest'), tags: 'eid ramadan islamic greeting عيد رمضان', page: cardV,
      build: (c) => {
        const g = c.g, gold = '#F2C14E';
        return anchor(pic(fullPage(), art.eid(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 36, w: g.CW, h: 36 }, s(L('من: اسم المرسل', 'From: Sender Name', 'Von: Name Absender'), { sz: 9, c: '#CFE3EA' }), { a: 'center', va: 'bottom' })) +
          title(L('عيد مبارك', 'Eid Mubarak', 'Eid Mubarak'), { f: 'script', sz: c.rtl ? 46 : 38, c: gold }, { a: 'center', mt: atY(g.CH * 0.4), mb: 6 }) +
          center(L('كل عام وأنتم بخير', 'Wishing you joy, peace and happiness', 'Ein gesegnetes Fest voller Freude und Frieden'), { f: 'classic', sz: 12, c: '#FFFFFF' });
      },
    },
    {
      id: 'weddingInvitation', cat: 'cards', name: L('دعوة زفاف', 'Wedding Invitation', 'Hochzeitseinladung'), tags: 'wedding marriage زفاف', page: cardV,
      build: (c) => {
        const g = c.g, gold = '#A8843C', ink = '#4A4036';
        return anchor(pic(fullPage(), art.ornamentFrame(g.PW, g.PH, { c: gold, bg: '#FBF7EF' }))) +
          center(L('بكل الحب والسرور', 'Together with their families', 'Gemeinsam mit ihren Familien'), { f: 'classic', sz: 9, c: ink, caps: true, ls: 1.5 }, { mt: atY(g.CH * 0.16) }) +
          title(L('ليلى\nو\nعمر', 'Layla\n&\nOmar', 'Anna\n&\nLukas'), { f: 'script', sz: 30, c: gold }, { a: 'center', mt: 10, mb: 10, lh: 1 }) +
          center(L('يتشرفان بدعوتكم لحضور حفل زفافهما', 'invite you to celebrate their wedding', 'laden Sie herzlich zu ihrer Hochzeit ein'), { f: 'classic', sz: 10, i: true, c: ink }, { mb: 10 }) +
          rule(gold, 0.75, 0, 8, Math.round(g.CW * 0.75 * 0.35)) +
          center(L('الخميس ٢٠ أغسطس ٢٠٢٦', 'Thursday, August 20, 2026', 'Donnerstag, 20. August 2026'), { f: 'classic', sz: 10.5, b: true, c: ink }) +
          center(L('الساعة الثامنة مساءً', 'at seven o’clock in the evening', 'um 19 Uhr'), { f: 'classic', sz: 9.5, c: ink }) +
          center(L('قاعة الأفراح، المدينة', 'The Garden Hall, Anytown', 'Gartensaal, Musterstadt'), { f: 'classic', sz: 9.5, c: ink }, { mb: 10 }) +
          center(ev.rsvp, { sz: 7.5, c: '#7A6E62' });
      },
    },
  );

  /* ================= certificates ================= */
  add(
    {
      id: 'certTechnical', cat: 'certs', name: L('شهادة تقنية', 'Technical Certificate', 'Technische Urkunde'), tags: 'achievement course', page: { land: true, m: [40, 40, 0, 50], font: 'sans', fs: 11 },
      build: (c) => {
        const g = c.g, bandW = g.PW * 0.22, blue = '#3366FF', purple = '#8E44D9', start = c.rtl ? g.MR : g.ML;
        const lineP = (x: L3) => P(s(x, { sz: 10, c: blue }), { mb: 6, bb: '0.75pt solid #B9C8F5', pb: 4 });
        const right = lineP(L('تشهد هذه الوثيقة بأن', 'This certifies that', 'Hiermit wird bestätigt, dass')) +
          p(L('اسم المستلم', 'Recipient Name', 'Name des Empfängers'), { sz: 34, c: purple }, { mb: 56 }) +
          lineP(L('أتمّ بنجاح البرنامج / الدورة / الفعالية', 'has successfully completed the program / course / event', 'das Programm / den Kurs / die Veranstaltung erfolgreich abgeschlossen hat')) +
          p(L('الخوارزميات', 'Algorithms', 'Algorithmen'), { sz: 26, c: purple }, { mb: 130 }) +
          table([50, 50], [[lineP(L('التاريخ', 'Date', 'Datum')) + p(tt.date, { sz: 10, c: purple }), lineP(L('المدرّب', 'Instructor', 'Kursleitung')) + p(L('الاسم', 'Name', 'Name'), { sz: 10, c: purple })]]);
        return anchor(pic({ x: -start, y: -g.MT, w: bandW, h: g.PH }, art.triangles(bandW, g.PH, blue)) +
          tbox({ x: bandW / 2 - start - g.PH * 0.42, y: g.CH / 2 - 24, w: g.PH * 0.84, h: 48 }, s(L('شهادة إنجاز في البرمجة', 'Certificate of Achievement in Code', 'Urkunde für Leistungen im Programmieren'), { sz: 20, c: '#FFFFFF' }), { rot: -90, a: 'center', va: 'middle', fill: blue })) +
          table([24, 76], [['', { h: right, va: 'top' }]]);
      },
    },
    {
      id: 'certClassic', cat: 'certs', name: L('شهادة كلاسيكية', 'Classic Certificate', 'Klassische Urkunde'), tags: 'completion course award', page: cert,
      build: (c) => {
        const g = c.g, navy = '#2F4A6B', orange = '#C0602B';
        return anchor(pic(fullPage(), art.guilloche(g.PW, g.PH, '#3D6B8C'))) +
          title(L('شهادة', 'CERTIFICATE', 'URKUNDE'), { f: 'didone', sz: 40, c: navy, ls: 6 }, { a: 'center', mt: atY(100), mb: 0 }) +
          center(L('إتمام', 'OF COMPLETION', 'ÜBER DIE TEILNAHME'), { f: 'didone', i: true, sz: 14, c: navy, ls: 3 }, { mb: 14 }) +
          center(L('تشهد هذه الوثيقة بأن', 'This certifies that', 'Hiermit wird bestätigt, dass'), { f: 'didone', i: true, sz: 11, c: '#555555' }) +
          center(L('اسم المستلم', 'Recipient Name', 'Name des Empfängers'), { f: 'script', sz: 28, c: orange }, { mt: 6, mb: 6 }) +
          center(L('قد أتمّ بنجاح متطلبات البرنامج التدريبي', 'has successfully completed the training program requirements for', 'die Anforderungen des Lehrgangs erfolgreich erfüllt hat:'), { f: 'didone', i: true, sz: 11, c: '#555555' }) +
          center(L('اسم الدورة', 'COURSE NAME', 'NAME DES KURSES'), { f: 'sans', sz: 13, b: true, c: navy, ls: 3 }, { mt: 8, mb: 56 }) +
          table([12, 32, 12, 32, 12], [['', P(s(tt.date, { f: 'script', sz: 13, c: orange }), { a: 'center', mb: 0, bb: '0.75pt solid #8A9BB0', pb: 2 }) + center(L('التاريخ', 'DATE', 'DATUM'), { sz: 7.5, c: '#555555', ls: 1 }), '',
            P(s(L('الاسم', 'Name', 'Name'), { f: 'script', sz: 13, c: orange }), { a: 'center', mb: 0, bb: '0.75pt solid #8A9BB0', pb: 2 }) + center(L('المدرّب', 'INSTRUCTOR', 'KURSLEITUNG'), { sz: 7.5, c: '#555555', ls: 1 }), '']]);
      },
    },
    {
      id: 'certKids', cat: 'certs', name: L('شهادة للأطفال', 'Kids Certificate', 'Kinderurkunde'), tags: 'children school award', page: cert,
      build: (c) => {
        const g = c.g, teal = '#2E9C92', orange = '#EE6C3B', ink = '#4A4A4A', ph = 120;
        const side = (v: L3, k: L3) => P(s(v, { sz: 11, b: true, c: ink }), { a: 'center', mb: 0, bb: `1pt solid ${ink}`, pb: 2, mt: 46, ms: 14, me: 14 }) + center(k, { sz: 8, c: ink, ls: 1 });
        return anchor(pic(fullPage(), art.scallop(g.PW, g.PH, { c: orange }))) +
          center(L('تشهد هذه الوثيقة بأن', 'THIS IS TO CERTIFY THAT', 'HIERMIT WIRD BESTÄTIGT, DASS'), { f: 'rounded', sz: 12, c: ink, ls: 2 }, { mt: atY(34), mb: 8 }) +
          table([30, 40, 30], [[side(tt.date, L('التاريخ', 'DATE', 'DATUM')), picP(ph, ph, art.avatar(ph, ph, '#FCE3D8', '#F2A07B'), { a: 'center', mb: 0 }, { pgeo: 'oval', line: orange, lw: 6 }), side(L('الاسم', 'Name', 'Name'), L('المعلّم', 'TEACHER', 'LEHRKRAFT'))]]) +
          P(tbox({ x: (g.CW - 300) / 2, y: -8, w: 300, h: 46 }, s(L('اسم الطفل', 'RECIPIENT NAME', 'NAME DES KINDES'), { f: 'rounded', sz: 16, b: true, c: '#FFFFFF' }), { shape: 'ribbon2', fill: teal, a: 'center', va: 'middle', mirror: false }) + '<br>', { mt: 6, mb: 26 }) +
          center(L('شارك في', 'HAS PARTICIPATED IN', 'HAT TEILGENOMMEN AN'), { f: 'rounded', sz: 12, c: ink, ls: 2 }, { mb: 4 }) +
          center(L('اسم النشاط', 'COURSE NAME', 'NAME DES KURSES'), { f: 'rounded', sz: 36, b: true, c: teal });
      },
    },
    {
      id: 'certAppreciation', cat: 'certs', name: L('شهادة شكر وتقدير', 'Certificate of Appreciation', 'Dankesurkunde'), tags: 'thanks award appreciation شكر تقدير', page: cert,
      build: (c) => {
        const g = c.g, green = '#1F6E5A', gold = '#B8923A', ink = '#333333';
        return anchor(pic(fullPage(), art.starBorder(g.PW, g.PH, { c: green, c2: gold }))) +
          title(L('شهادة شكر وتقدير', 'Certificate of Appreciation', 'Dankesurkunde'), { f: 'script', sz: c.rtl ? 40 : 34, c: gold }, { a: 'center', mt: atY(100), mb: 14 }) +
          center(L('يسرّ إدارة اسم الجهة أن تتقدّم بخالص الشكر والتقدير إلى', 'The management of Organization Name proudly presents this certificate to', 'Die Leitung von Name der Organisation dankt herzlich'), { sz: 12, c: ink }, { mb: 8 }) +
          center(L('اسم المكرَّم', 'Recipient Name', 'Name des Empfängers'), { sz: 28, b: true, c: green }, { mb: 8 }) +
          center(L('تقديراً لجهوده المتميزة وعطائه المخلص، متمنّين له دوام التوفيق والنجاح.', 'in recognition of outstanding dedication and service, with best wishes for continued success.', 'für herausragendes Engagement und wünscht weiterhin viel Erfolg.'), { sz: 12, c: ink }, { mb: 76, ms: 60, me: 60 }) +
          table([12, 30, 16, 30, 12], [['', P('<br>', { mb: 0, bb: `0.75pt solid ${gold}` }) + center(L('المدير العام', 'General Manager', 'Geschäftsführung'), { sz: 10, c: ink }), center(tt.date, { sz: 10, c: ink }, { mt: 12 }), P('<br>', { mb: 0, bb: `0.75pt solid ${gold}` }) + center(L('الختم', 'Seal', 'Siegel'), { sz: 10, c: ink }), '']]);
      },
    },
  );
  void N;
}
