/* Qalam — templates: flyers and posters (for rent, for sale, tear-off, lost and found, events, a real estate flyer…)
 * and newsletters. */
namespace App {
  const { add, L, T, N, s, p, P, h, title, subtitle, ul, fldPage, table, rect, line, tbox, pic, picP, anchor, fullPage, band, rule, split } = App.tk;
  const tt = App.tt, art = App.art, ev = tt.event;
  const pt = (px: number) => Math.round(px * 0.75);
  const merge = (...o: object[]): any => Object.assign({}, ...o);
  const flyer: TplPage = { font: 'sans', fs: 11, m: [40, 40, 44, 44] };
  const lv = (k: L3, v: L3, kc: string, vc = '#333333', sz = 10) => P(s(k, { sz: sz - 1, b: true, c: kc }) + '<br>' + s(v, { sz, c: vc }), { mb: 6 });

  /* ================= flyers & posters ================= */
  add(
    {
      id: 'forRent', cat: 'flyers', name: L('إعلان شقة للإيجار', 'For Rent Flyer', 'Flyer „Zu vermieten“'), tags: 'apartment rent', page: flyer,
      build: (c) => {
        const g = c.g, gray = '#6F6F6F', w = g.CW;
        const left = p(L('شقة مشمسة في حي هادئ', 'Sunny flat in a quiet street', 'Helle Wohnung in ruhiger Lage'), { sz: 13, b: true }, { mb: 4 }) + p(tt.more, { sz: 10 }) +
          ul([L('غرفتا نوم وصالة واسعة', 'Two bedrooms and a large living room', 'Zwei Schlafzimmer, großes Wohnzimmer'), L('مطبخ مجهّز وموقف سيارة', 'Fitted kitchen and parking space', 'Einbauküche und Stellplatz'), L('قريبة من المدارس والمواصلات', 'Close to schools and transport', 'Nah an Schulen und Bus und Bahn')], { sz: 10 });
        const right = lv(ev.when, L('متاحة من ١ ديسمبر', 'Available from Dec 1', 'Frei ab 1. Dezember'), gray) + lv(ev.where, tt.street, gray) + lv(L('المساحة', 'Size', 'Größe'), L('٩٥ م²', '1,000 sq ft', '95 m²'), gray) + lv(L('للتواصل', 'Contact', 'Kontakt'), tt.email, gray);
        return P(rect(band(-g.MT, g.MT + 104), gray) + s(L('شقة للإيجار', 'Apartment for Rent', 'Wohnung zu vermieten'), { sz: 30, c: '#FFFFFF' }), { mb: 0 }) +
          p(L('٣٬٥٠٠ ريال شهرياً', '$1,400 / month', '1.200 € / Monat'), { sz: 15, b: true, c: '#FFFFFF' }, { mb: 22 }) +
          picP(w, w * 0.5, art.interior(w, w * 0.5), { mb: 10 }) +
          table([58, 42], [[{ h: left, va: 'top' }, { h: right, bg: '#EFEDE8', va: 'top' }]]) +
          p(tt.phone, { sz: 26, c: gray }, { a: 'end', mt: 12, mb: 0 });
      },
    },
    {
      id: 'forSale', cat: 'flyers', name: L('إعلان للبيع', 'For Sale Flyer', 'Flyer „Zu verkaufen“'), tags: 'sale sell', page: flyer,
      build: (c) => {
        const g = c.g, red = '#E23B3B', w = g.CW;
        return P(rect(band(-g.MT, g.MT + 78), red) + s(L('للبيع', 'FOR SALE', 'ZU VERKAUFEN'), { f: 'heavy', sz: 36, c: '#FFFFFF' }), { mb: 26 }) +
          picP(w, w * 0.66, art.bicycle(w, w * 0.66), { mb: 12 }) +
          table([44, 56], [[
            { h: p(L('درّاجة مدينة', 'City Bike', 'Stadtrad'), { sz: 20, b: true, c: '#FFFFFF' }, { mt: 8, mb: 0 }) + p(L('٦٠٠ ريال', '$300', '250 €'), { f: 'heavy', sz: 36, c: '#FFFFFF' }, { mb: 8 }), bg: red, va: 'middle' },
            { h: p(L('بحالة ممتازة، استُعملت قليلاً. تُسلَّم مع قفل وإنارة.', 'In great shape, lightly used. Comes with a lock and lights.', 'Sehr guter Zustand, wenig gefahren. Mit Schloss und Licht.'), { sz: 10.5, c: '#FFFFFF' }, { mt: 8 }) + p(T(tt.phone) + '  ·  ' + tt.email, { sz: 10, b: true, c: '#FFFFFF' }, { mb: 8 }), bg: '#4A4A4A', va: 'middle' },
          ]]);
      },
    },
    {
      id: 'tabFlyer', cat: 'flyers', name: L('إعلان بقصاصات', 'Tear-off Flyer', 'Abreißzettel'), tags: 'lessons tear tabs', page: flyer,
      build: (c) => {
        const g = c.g, red = '#D7263D', w = g.CW, n = 8, tabW = g.CW / n, tabH = 150, y0 = g.CH - tabH;
        let tabs = line({ x: 0, y: y0 - 6, w: g.CW, h: 0 }, '#999999', 1, { wrap: 'front', dash: 'dash' });
        for (let i = 0; i < n; i++) {
          const cx = i * tabW + tabW / 2, cy = y0 + tabH / 2;
          tabs += tbox({ x: cx - tabH / 2, y: cy - tabW / 2, w: tabH, h: tabW }, s(L('دروس بيانو', 'Piano lessons', 'Klavierunterricht'), { sz: 9, b: true, c: red }) + '<br>' + s(tt.phone, { sz: 8.5 }), { rot: -90, va: 'middle', a: 'center' });
          if (i) tabs += line({ x: i * tabW, y: y0, w: 0, h: tabH }, '#BBBBBB', 0.75, { wrap: 'front', dash: 'dash' });
        }
        return P(tabs + s(L('دروس بيانو', 'PIANO LESSONS', 'KLAVIERUNTERRICHT'), { f: 'heavy', sz: 36, c: red }), { mb: 2 }) +
          P(s(L('لجميع الأعمار: ١٢٠ ريالاً للحصة', 'For all ages: $30 a lesson', 'Für alle Altersgruppen: 30 € pro Stunde'), { sz: 16, b: true }), { bb: `2pt solid ${red}`, pb: 6, mb: 14 }) +
          picP(w, w * 0.56, art.piano(w, w * 0.56), { mb: 12 }) +
          p(L('تعلّم العزف بخطوات بسيطة ومتعة من الدرس الأول. حصص فردية في البيت أو عبر الإنترنت، للمبتدئين والمتقدمين.', 'Learn to play step by step, and enjoy it from the very first lesson. One-to-one lessons at home or online, for beginners and advanced players.', 'Schritt für Schritt spielen lernen – mit Freude ab der ersten Stunde. Einzelunterricht zu Hause oder online, für Anfänger und Fortgeschrittene.'), { sz: 11 }) +
          p(L('اتصل أو خذ رقماً من الأسفل!', 'Call me, or take a number below!', 'Rufen Sie an oder nehmen Sie einen Zettel mit!'), { sz: 12, b: true, c: red });
      },
    },
    {
      id: 'lostFound', cat: 'flyers', name: L('إعلان مفقودات', 'Lost & Found Flyer', 'Flyer „Gefunden“'), tags: 'lost found pet dog', page: flyer,
      build: (c) => {
        const w = c.g.CW, y = '#FFD84D', ink = '#222222';
        return table([100], [[{ h: p(L('وُجد كلب', 'FOUND DOG', 'HUND GEFUNDEN'), { f: 'heavy', sz: 40, c: ink }, { mt: 6, mb: 0 }) + p(tt.phone, { f: 'heavy', sz: 18, c: ink }, { mb: 6 }), bg: y }]]) +
          picP(w, w * 0.6, art.dog(w, w * 0.6, '#FFE68A'), { mt: 8, mb: 8 }) +
          table([56, 44], [[
            { h: p(L('وجدنا هذا الكلب الودود قرب الحديقة العامة صباح السبت. يرتدي طوقاً أحمر بلا اسم.', 'We found this friendly dog near the park on Saturday morning. It wears a red collar without a name tag.', 'Wir haben diesen freundlichen Hund am Samstagmorgen am Park gefunden. Er trägt ein rotes Halsband ohne Namen.'), { sz: 11 }, { mt: 6 }) + p(tt.picture, { sz: 9, c: '#555555' }), bg: y, va: 'top' },
            { h: lv(ev.when, L('السبت ٢٣ مايو', 'Saturday, May 23', 'Samstag, 23. Mai'), ink) + lv(ev.where, L('عند الحديقة العامة', 'Near the city park', 'Am Stadtpark'), ink) + lv(L('للتواصل', 'Contact', 'Kontakt'), tt.email, ink), bg: y, va: 'top' },
          ]]);
      },
    },
    {
      id: 'photoPoster', cat: 'flyers', name: L('ملصق صور', 'Photo Poster', 'Fotoplakat'), tags: 'exhibition poster', page: flyer,
      build: (c) => {
        const w = c.g.CW, acc = '#D9822B', ink = '#55606E';
        const col = (hh: L3, x: L3) => p(hh, { sz: 9.5, b: true, c: ink }, { mb: 2 }) + p(x, { sz: 9, c: '#555555' }, { a: 'justify' });
        return picP(w, w * 0.74, art.lake(w, w * 0.74), { mb: 10 }) +
          title(L('ضوء المساء', 'EVENING LIGHT', 'ABENDLICHT'), { f: 'light', sz: 40, c: '#7A8594', caps: true, ls: 2 }, { mb: 0 }) +
          p(L('معرض تصوير · ٢٣ مايو ٢٠٢٦', 'Photo exhibition · May 23, 2026', 'Fotoausstellung · 23. Mai 2026'), { sz: 11, c: acc }, { mb: 12 }) +
          table([33, 34, 33], [[col(L('عن المعرض', 'About', 'Über die Ausstellung'), tt.short), col(ev.when, L('٢٣ مايو – ٣٠ يونيو، يومياً من ١٠ صباحاً إلى ٦ مساءً', 'May 23 – June 30, daily 10 am – 6 pm', '23. Mai – 30. Juni, täglich 10–18 Uhr')), col(ev.where, L('قاعة المدينة للفنون، شارع النخيل ١٢', 'City Art Hall, 123 Main Street', 'Kunsthalle, Musterstraße 12'))]]);
      },
    },
    {
      id: 'eventPoster', cat: 'flyers', name: L('ملصق فعالية', 'Event Poster', 'Veranstaltungsplakat'), tags: 'festival event poster', page: flyer,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.56, navy = '#1B1F5E';
        const left = p(L('مهرجان للعائلة', 'A festival for the family', 'Ein Fest für die Familie'), { sz: 12, b: true, c: navy }, { mb: 10 }) +
          [ev.date, ev.time, tt.street, tt.web].map((x) => p(x, { sz: 10 }, { mb: 2 })).join('');
        return anchor(pic(band(-g.MT, artH), art.vbars(g.PW, artH)) + tbox({ x: 0, y: 0, w: g.CW * 0.8, h: 170 }, s(L('مهرجان\nالألوان', 'Colour\nFestival', 'Fest der\nFarben'), { f: 'heavy', sz: 44, c: '#FFFFFF' }))) +
          P('', { mt: pt(artH - g.MT) + 6, mb: 0 }) +
          table([34, 66], [[{ h: left, va: 'top' }, { h: p(tt.intro, { sz: 10 }, { a: 'justify' }) + p(tt.more, { sz: 10 }, { a: 'justify' }), va: 'top' }]]);
      },
    },
    {
      id: 'partyPoster', cat: 'flyers', name: L('ملصق حفلة', 'Party Poster', 'Partyplakat'), tags: 'party beach summer', page: flyer,
      build: (c) => {
        const w = c.g.CW, ph = w * 0.7, orange = '#E76F51';
        const badge = tbox({ x: 14, y: 14, w: 74, h: 84 }, s(L('يوليو', 'JULY', 'JULI'), { sz: 10, b: true, c: '#FFFFFF' }) + '<br>' + s(N('31'), { f: 'heavy', sz: 30, c: '#FFFFFF' }), { fill: orange, a: 'center', va: 'middle' });
        return P(badge + pic({ x: 0, y: 0, w, h: ph }, art.beach(w, ph), { wrap: 'inline' }), { mb: 6 }) +
          table([100], [[{ h: p(L('حفلة الغروب على الشاطئ', 'SUNSET BEACH PARTY', 'STRANDPARTY BEI SONNENUNTERGANG'), { f: 'slab', sz: 28, b: true, c: '#3B2A1A' }, { a: 'center', mt: 8, mb: 8 }), bg: '#F2C14E' }], [{
            h: p(T(ev.place) + ' · ' + T(ev.time), { f: 'slab', sz: 15, b: true, c: '#FFFFFF' }, { mt: 8, mb: 4 }) + p(tt.short, { sz: 10.5, c: '#FFFFFF' }) + p(tt.email, { sz: 10, b: true, c: '#FFFFFF' }, { mb: 8 }), bg: '#5FA8A0',
          }]]);
      },
    },
    {
      id: 'schoolPoster', cat: 'flyers', name: L('ملصق مدرسي', 'School Poster', 'Schulplakat'), tags: 'school science fair', page: flyer,
      build: (c) => {
        const w = c.g.CW, green = '#4C9A2A';
        return picP(w, w * 0.66, art.science(w, w * 0.66), { mb: 10 }) +
          p(L('مدرسة النور الابتدائية', 'Lakeside Elementary', 'Grundschule am See'), { f: 'slab', sz: 22, b: true, c: '#2F5F2F' }, { mb: 0 }) +
          title(L('معرض العلوم الربيعي', 'Spring Science Fair', 'Frühlings-Wissenschaftsmesse'), { f: 'slab', sz: 28, b: true, c: green }, { mb: 10 }) +
          table([100], [[{ h: p(L('صالة المدرسة · الخميس ٢٣ مايو · ٩ صباحاً – ١٢ ظهراً', 'School Hall · Thursday, May 23 · 9 am – 12 pm', 'Schulaula · Donnerstag, 23. Mai · 9–12 Uhr'), { sz: 12, b: true, c: '#FFFFFF' }, { mt: 6 }) + p(tt.short, { sz: 10.5, c: '#FFFFFF' }) + p(tt.web, { sz: 10, b: true, c: '#FFFFFF' }, { mb: 6 }), bg: '#6DAA3C' }]]);
      },
    },
    {
      id: 'typePoster', cat: 'flyers', name: L('ملصق نصّي', 'Type Poster', 'Typoplakat'), tags: 'typographic poster', page: flyer,
      build: (c) => {
        const g = c.g, red = '#E63946';
        const det = s(ev.time, { sz: 10, b: true, c: red }) + '<br>' + s(L('اسم الفعالية', 'An Event', 'Eine Veranstaltung'), { sz: 10, c: red }) + '<br>' + s(ev.place, { sz: 10, c: red }) + '<br>' + s(tt.street, { sz: 10, c: red }) + '<br>' + s(tt.web, { sz: 10, c: red });
        return anchor(rect(fullPage(), '#BDE3D9') + tbox({ x: 0, y: g.CH - 110, w: g.CW * 0.6, h: 110 }, det, { va: 'bottom' })) +
          P(s(L('يوم\nمفتوح\n٢٧.١١.٢٦\nالقاعة الكبرى', 'Open\nHouse\n11.27.26\nMain Hall', 'Tag der\noffenen Tür\n27.11.26\nGroße Halle'), { f: 'heavy', sz: 46, c: red }), { mt: 20, lh: 0.95, mb: 0 });
      },
    },
    {
      id: 'realEstateFlyer', cat: 'flyers', name: L('إعلان عقاري', 'Real Estate Flyer', 'Immobilien-Flyer'), tags: 'house home sale realtor', page: flyer,
      build: (c) => {
        const g = c.g, green = '#4F6F52', W = g.CW, w1 = W * 0.66 - 16, w2 = W * 0.34 - 16, h2 = w2 * 0.72;
        const agent = p(L('اسم الوكيل', 'Agent Name', 'Name Makler'), { sz: 10, b: true, c: '#FFFFFF' }, { mt: 6, mb: 0 }) + [tt.phone, tt.email, tt.web].map((x) => p(x, { sz: 9, c: '#FFFFFF' }, { mb: 0 })).join('');
        return title(L('شارع النخيل ١٢، المدينة', '4321 Palm Street, Anytown', 'Musterstraße 12, Musterstadt'), { f: 'classic', sz: 24, c: '#333333' }, { a: 'center', mb: 0 }) +
          p(L('السعر المطلوب ٩٨٠٬٠٠٠ ريال', 'Offered at $525,000', 'Kaufpreis 525.000 €'), { f: 'classic', sz: 12, c: '#C0602B' }, { a: 'center', mb: 10 }) +
          table([66, 34], [[{ h: picP(w1, h2 * 2 + 12, art.house(w1, h2 * 2 + 12)), rs: 2 }, picP(w2, h2, art.interior(w2, h2))], [picP(w2, h2, art.building(w2, h2))]]) +
          table([26, 74], [[{ h: picP(W * 0.26 - 16, W * 0.26 - 16, art.avatar(W * 0.26 - 16, W * 0.26 - 16)), va: 'top' }, {
            h: p(tt.more, { sz: 10 }, { mt: 4 }) + ul([L('٤ غرف نوم و٣ دورات مياه', '4 bedrooms, 3 bathrooms', '4 Schlafzimmer, 3 Bäder'), L('حديقة خلفية ومسبح', 'Back garden and pool', 'Garten und Pool'), L('مطبخ جديد بالكامل', 'Brand-new kitchen', 'Neue Küche'), L('قريب من الخدمات', 'Close to shops and schools', 'Nah an Geschäften und Schulen')], { sz: 10 }), va: 'top',
          }], [{ h: agent, bg: green, va: 'top' }, { h: p(L('اتصل اليوم لترتيب زيارة', 'Call today to arrange a viewing', 'Rufen Sie an und vereinbaren Sie eine Besichtigung'), { sz: 14, b: true, c: '#FFFFFF' }, { mt: 10 }), bg: green, va: 'middle' }]]);
      },
    },
    {
      id: 'grandOpening', cat: 'flyers', name: L('افتتاح كبير', 'Grand Opening', 'Große Eröffnung'), tags: 'shop store opening', page: flyer,
      build: (c) => {
        const g = c.g, w = g.CW, acc = '#8338EC';
        const foot = rect(band(g.CH - 40, g.MB + 40), acc) + tbox({ x: 0, y: g.CH - 30, w: g.CW, h: 34 }, s(T(tt.street) + '  ·  ' + tt.web, { sz: 11, b: true, c: '#FFFFFF' }), { a: 'center', va: 'middle' });
        return P(foot + pic({ x: 0, y: 0, w, h: w * 0.7 }, art.balloons(w, w * 0.7, '#F1E9FF'), { wrap: 'inline' }), { mb: 12 }) +
          title(L('افتتاح كبير', 'GRAND OPENING', 'GROSSE ERÖFFNUNG'), { f: 'heavy', sz: 40, c: acc }, { a: 'center', mb: 2 }) +
          p(L('السبت ٢٣ مايو · من ١٠ صباحاً', 'Saturday, May 23 · from 10 am', 'Samstag, 23. Mai · ab 10 Uhr'), { sz: 18, b: true, c: '#FF006E' }, { a: 'center', mb: 8 }) +
          p(L('ندعوكم للاحتفال معنا بافتتاح متجرنا الجديد: هدايا وخصومات لأول ١٠٠ زائر.', 'Celebrate the opening of our new store with us: gifts and discounts for the first 100 visitors.', 'Feiern Sie mit uns die Eröffnung unseres neuen Geschäfts: Geschenke und Rabatte für die ersten 100 Gäste.'), { sz: 12 }, { a: 'center', ms: 30, me: 30 });
      },
    },
  );

  /* ================= newsletters ================= */
  const newsPage: TplPage = { font: 'serif', fs: 10, m: [40, 40, 46, 46] };
  const col = (hh: L3, x: L3[], hc: string, r?: TplRun) => h(3, hh, { sz: 12, b: true, c: hc }, { mt: 4, mb: 4 }) + x.map((v) => p(v, merge({ sz: 9.5 }, r), { a: 'justify', mb: 6 })).join('');
  const nfoot = (x: L3, cl: string) => split(s(x, { sz: 8, c: cl }), fldPage({ sz: 8, c: cl }));
  add(
    {
      id: 'newsClassic', cat: 'news', name: L('نشرة كلاسيكية', 'Classic Newsletter', 'Klassischer Newsletter'), page: newsPage,
      build: (c) => {
        const coral = '#E8735A', teal = '#2A9D8F', W = c.g.CW, w = W * 0.66 - 16;
        const side = h(3, tt.news.inIssue, { sz: 11, b: true, c: coral }, { mt: 6, mb: 4 }) + ul([tt.news.a1, tt.news.a2, tt.news.a3], { sz: 9 }) +
          h(3, tt.news.a3, { sz: 11, b: true, c: coral }, { mt: 10, mb: 4 }) + tt.news.dates.map((x) => p(x, { sz: 9 }, { mb: 4 })).join('') +
          h(3, tt.news.a2, { sz: 11, b: true, c: coral }, { mt: 10, mb: 4 }) + p(tt.news.a2text, { sz: 9 }, { mb: 6 });
        return {
          html: split(s(L('اسم المؤسسة', 'Organization Name', 'Name der Organisation'), { sz: 8.5, c: teal }), s(tt.date, { sz: 8.5, c: teal })) + rule(coral, 1, 2, 4) +
            title(L('الأسبوعية', 'THE WEEKLY', 'DIE WOCHE'), { f: 'light', sz: 46, c: coral }, { a: 'center', mb: 0 }) +
            p(L('أخبار وأفكار ومواعيد لأعضائنا', 'News, ideas and dates for our members', 'Neuigkeiten, Ideen und Termine für unsere Mitglieder'), { sz: 11, c: teal }, { a: 'center', mb: 2 }) + rule(coral, 1, 2, 12) +
            table([34, 66], [[{ h: side, bg: '#EEF3F6', va: 'top' }, { h: picP(w, w * 0.55, art.pencils(w, w * 0.55)) + col(tt.news.a1, [tt.intro, tt.flow, tt.picture], '#2B4C7E'), va: 'top' }]]),
          footer: nfoot(L('الأسبوعية', 'The Weekly', 'Die Woche'), teal),
        };
      },
    },
    {
      id: 'newsJournal', cat: 'news', name: L('نشرة يومية', 'Journal Newsletter', 'Journal-Newsletter'), page: newsPage,
      build: (c) => {
        const teal = '#2A7F7F', red = '#C0392B', W = c.g.CW, w = W * 0.55;
        return {
          html: p(tt.date, { sz: 8.5, c: '#777777' }, { a: 'end', mb: 6 }) + picP(w, w * 0.62, art.flowers(w, w * 0.62), { a: 'end', mb: 10 }) +
            title(L('مجلة الحديقة', 'The Garden Journal', 'Das Gartenjournal'), { f: 'classic', sz: 32, c: teal }, { mb: 2 }) +
            p(L('أفكار موسمية ونصائح لكل من يحب الزراعة', 'Seasonal ideas and tips for everyone who loves to grow things', 'Ideen und Tipps für alle, die gern gärtnern'), { f: 'classic', sz: 12, i: true, c: red }, { mb: 12 }) +
            table([30, 70], [[p(tt.short, { sz: 9, c: '#777777' }, { mt: 4 }), table([50, 50], [[col(tt.news.a1, [tt.intro, tt.flow], teal), col(tt.news.a2, [tt.news.a2text, tt.picture], teal)]])]]),
          footer: nfoot(L('مجلة الحديقة', 'The Garden Journal', 'Das Gartenjournal'), teal),
        };
      },
    },
    {
      id: 'newsSimple', cat: 'news', name: L('نشرة بسيطة', 'Simple Newsletter', 'Einfacher Newsletter'), page: merge(newsPage, { font: 'sans' }),
      build: (c) => {
        const orange = '#E07A2E', W = c.g.CW;
        return {
          html: p(tt.date, { sz: 8.5, c: '#777777' }, { a: 'end', mb: 4 }) +
            title(L('أخبار وملاحظات', 'NEWS & NOTES', 'NEUES & NOTIZEN'), { f: 'heavy', sz: 40, c: '#555555' }, { mb: 0 }) +
            p(L('كل ما يهمك هذا الشهر في صفحة واحدة', 'Everything that matters this month, on one page', 'Alles Wichtige dieses Monats auf einer Seite'), { sz: 12, b: true, c: orange }, { mb: 10 }) +
            picP(W, W * 0.5, art.interior(W, W * 0.5), { mb: 10 }) +
            table([34, 33, 33], [[col(tt.news.a1, [tt.intro], '#333333'), col(tt.news.a2, [tt.news.a2text], '#333333'), col(tt.news.a3, tt.news.dates, '#333333')]]),
          footer: nfoot(L('أخبار وملاحظات', 'News & Notes', 'Neues & Notizen'), '#888888'),
        };
      },
    },
    {
      id: 'newsSerif', cat: 'news', name: L('نشرة بخط مزخرف', 'Serif Newsletter', 'Newsletter mit Serifen'), page: newsPage,
      build: (c) => {
        const navy = '#1D3A5F', teal = '#2A8C9E', W = c.g.CW, tw = W * 0.24 - 14, th = tw * 0.62;
        const thumb = (svg: string, x: L3) => picP(tw, th, svg, { mb: 2 }) + p(x, { sz: 7.5, b: true, c: '#555555', caps: true, ls: 0.5 }, { a: 'center', mb: 0 });
        return {
          html: table([28, 24, 24, 24], [[p(L('في هذا العدد: حكايات المكتبة ومواعيد الشهر', 'In this issue: stories from the library and this month’s dates', 'In dieser Ausgabe: Geschichten aus der Bibliothek und Termine'), { sz: 9, b: true, c: navy }, { mt: 6 }),
            thumb(art.flowers(tw, th), tt.news.a1), thumb(art.pencils(tw, th), tt.news.a2), thumb(art.bowls(tw, th, { salad: true }), tt.news.a3)]]) +
            rule(navy, 1, 4, 4) + title(L('النشرة', 'NEWSLETTER', 'NEWSLETTER'), { f: 'classic', sz: 50, c: navy }, { a: 'center', mb: 0 }) + rule(navy, 1, 0, 10) +
            picP(W, W * 0.45, art.bookshelf(W, W * 0.45), { mb: 8 }) +
            table([68, 32], [[col(L('حكايات من المكتبة', 'Stories from the Library', 'Geschichten aus der Bibliothek'), [tt.intro, tt.flow], teal), { h: p(tt.quote, { sz: 11, i: true, c: teal }, { a: 'center', mt: 20 }), va: 'top' }]]),
          footer: nfoot(L('النشرة', 'Newsletter', 'Newsletter'), navy),
        };
      },
    },
    {
      id: 'newsSchool', cat: 'news', name: L('نشرة مدرسية', 'School Newsletter', 'Schulnewsletter'), tags: 'school', page: merge(newsPage, { font: 'sans' }),
      build: (c) => {
        const red = '#E85D5D', W = c.g.CW, w = W * 0.7 - 16, cw = W * 0.3 - 16;
        const circle = (svg: string, x: L3) => picP(cw * 0.6, cw * 0.6, svg, { a: 'center', mb: 2 }, { pgeo: 'oval' }) + p(x, { sz: 8.5 }, { a: 'center', mb: 8 });
        const box = (n: string, x: L3, bg: string) => ({ h: p(N(n), { f: 'heavy', sz: 18, c: '#FFFFFF' }, { a: 'center', mt: 4, mb: 0 }) + p(x, { sz: 9, b: true, c: '#FFFFFF' }, { a: 'center', mb: 6 }), bg });
        return {
          html: table([70, 30], [[{ h: p(L('نشرة المدرسة', 'School Newsletter', 'Schulnachrichten'), { f: 'slab', sz: 26, b: true, c: '#FFFFFF' }, { mt: 6, mb: 6 }), bg: red, va: 'middle' }, { h: p(tt.news.issue, { sz: 9, b: true, c: '#FFFFFF' }, { a: 'end' }), bg: red, va: 'middle' }]]) +
            p(L('أخبار الصفوف ونشاطات الأسبوع', 'News from our classes and this week’s activities', 'Neues aus den Klassen und die Aktivitäten der Woche'), { sz: 11, b: true, c: '#3A86B4' }, { mt: 8, mb: 8 }) +
            table([70, 30], [[{ h: picP(w, w * 0.56, art.pencils(w, w * 0.56)) + col(tt.news.a1, [tt.intro, tt.flow], red), va: 'top' },
              { h: circle(art.science(cw, cw), L('أسبوع العلوم', 'Science week', 'Wissenschaftswoche')) + circle(art.storybook(cw, cw), L('ركن القراءة', 'Reading corner', 'Leseecke')) + circle(art.flowers(cw, cw), L('حديقة المدرسة', 'School garden', 'Schulgarten')), va: 'top' }]]) +
            table([25, 25, 25, 25], [[box('1', L('التسجيل', 'Sign-up', 'Anmeldung'), '#43AA8B'), box('2', L('الرحلة', 'Field trip', 'Ausflug'), '#3A86B4'), box('3', L('المعرض', 'Fair', 'Messe'), '#F3A712'), box('4', L('الحفل', 'Party', 'Fest'), '#E85D5D')]]),
          footer: nfoot(L('نشرة المدرسة', 'School Newsletter', 'Schulnachrichten'), '#888888'),
        };
      },
    },
    {
      id: 'newsBright', cat: 'news', name: L('نشرة مشرقة', 'Bright Newsletter', 'Heller Newsletter'), page: merge(newsPage, { font: 'light' }),
      build: (c) => {
        const g = c.g, artH = g.PH * 0.38, orange = '#F28C28';
        return {
          html: anchor(pic(band(-g.MT, artH), art.bowls(g.PW, artH, { salad: true, bg: '#EDE4D3' })) + tbox({ x: 0, y: artH - g.MT - 120, w: 120, h: 120 }, s(L('وصفة الأسبوع', 'Recipe of the week', 'Rezept der Woche'), { sz: 11, b: true, c: '#FFFFFF' }), { fill: orange, va: 'bottom' })) +
            title(L('مطبخ صحي', 'HEALTHY KITCHEN', 'GESUNDE KÜCHE'), { f: 'light', sz: 38, c: orange, caps: true }, { mt: pt(artH - g.MT) + 10, mb: 0 }) +
            p(L('وصفات بسيطة وطازجة لكل يوم', 'Simple, fresh recipes for every day', 'Einfache, frische Rezepte für jeden Tag'), { sz: 12, b: true, c: '#555555' }, { mb: 10, bb: `1pt solid ${orange}`, pb: 6 }) +
            table([50, 50], [[col(tt.news.a1, [tt.intro, tt.flow], orange), col(tt.news.a2, [tt.news.a2text, tt.picture], orange)]]),
          footer: nfoot(L('مطبخ صحي', 'Healthy Kitchen', 'Gesunde Küche'), orange),
        };
      },
    },
  );
  void subtitle; void fullPage;
}
