/* Qalam — templates: books. A cover (artwork across the whole page, the title over it) and a first chapter. Portrait books
 * are A5 (5.5 × 8.5 in on US paper); landscape books are on the paper of Options, turned. */
namespace App {
  const { add, L, s, p, P, h, title, pageBreak, fldPage, table, rect, tbox, pic, picP, anchor, fullPage, band, rule } = App.tk;
  const tt = App.tt, art = App.art;
  const pt = (px: number) => Math.round(px * 0.75);
  const portrait = (c: { us: boolean }): TplPage => (c.us ? { size: 'custom', w: 396, h: 612, m: 54, font: 'garamond', fs: 10.5 } : { size: 'A5', m: 54, font: 'garamond', fs: 10.5 });
  const landscape: TplPage = { land: true, m: 54, font: 'garamond', fs: 11 };

  /** The first chapter after the cover. */
  function chapter(f: string, c: string, o?: { sz?: number; a?: string; caps?: boolean }) {
    o = o || {};
    return pageBreak() + h(1, tt.chapter1, { f, c, sz: o.sz || 20, caps: o.caps, ls: o.caps ? 2 : 0 }, { a: o.a || 'center', mt: 70, mb: 26 }) +
      tt.story.map((x, i) => p(x, null, { a: 'justify', ti: i ? 18 : 0, lh: 1.25, mb: 0 })).join('');
  }
  const pageNo = (c = '#777777') => P(fldPage({ sz: 8.5, c }), { a: 'center' });
  /** A paragraph that starts y px below the top of the text column, right after the anchor (a 2 pt line). */
  const atY = (y: number) => Math.max(0, pt(y) - 2);
  const novel = L('رواية', 'A Novel', 'Roman');

  /* ================= portrait ================= */
  add(
    {
      id: 'bookBlank', cat: 'booksP', name: L('كتاب فارغ', 'Blank Book', 'Leeres Buch'), page: portrait,
      build: () => ({
        html: title(L('عنوان الكتاب', 'Book Title', 'Buchtitel'), { f: 'garamond', sz: 30 }, { a: 'center', mt: 150, mb: 10 }) +
          p(tt.authorName, { f: 'garamond', sz: 12, caps: true, ls: 2, c: '#555555' }, { a: 'center' }) + chapter('garamond', '#222222'),
        footer: pageNo(),
      }),
    },
    {
      id: 'bookPhoto', cat: 'booksP', name: L('كتاب صور بسيط', 'Basic Photo', 'Einfaches Fotobuch'), page: portrait,
      build: (c) => {
        const w = c.g.CW, acc = '#C0392B';
        return {
          html: p(tt.authorName, { f: 'sans', sz: 9, b: true, c: acc }, { mb: 2 }) +
            title(L('رمال وسماء', 'Sand and Sky', 'Sand und Himmel'), { f: 'sans', sz: 26, b: true, c: '#3A3A3A' }, { mb: 26 }) +
            picP(w, w * 1.05, art.dunes(w, w * 1.05)) + chapter('sans', '#3A3A3A', { sz: 16, a: 'start' }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'novelContemporary', cat: 'booksP', name: L('رواية معاصرة', 'Contemporary Novel', 'Zeitgenössischer Roman'), page: portrait,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.6;
        return {
          html: P(pic(band(-g.MT, artH), art.nightLights(g.PW, artH)) + s(tt.authorName, { f: 'sans', sz: 10, b: true, c: '#FFFFFF' }), { mt: 0, mb: 0 }) +
            P(s(L('مدينة\nالأضواء', 'CITY\nOF LIGHTS', 'STADT\nDER LICHTER'), { f: 'heavy', sz: 38, c: '#2E86DE' }), { lh: 0.92, mt: pt(artH - g.MT) - 2, mb: 0 }) +
            chapter('heavy', '#2E86DE', { sz: 18 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'novelElegant', cat: 'booksP', name: L('رواية أنيقة', 'Elegant Novel', 'Eleganter Roman'), page: portrait,
      build: (c) => {
        const g = c.g, mag = '#A0215F';
        return {
          html: anchor(pic(fullPage(), art.crystal(g.PW, g.PH))) +
            p(novel, { f: 'didone', i: true, sz: 11, c: mag }, { a: 'center', mt: atY(24), mb: 2 }) +
            p(tt.authorName, { f: 'didone', sz: 22, c: mag }, { a: 'center', mb: 0 }) +
            title(L('بريق\nهادئ', 'Quiet\nRadiance', 'Stilles\nLeuchten'), { f: 'didone', sz: 46, b: true, c: '#7D1446' }, { a: 'center', mt: 70, mb: 8, lh: 0.95 }) +
            p(L('حكاية عن الضوء الذي نحمله في داخلنا', 'A story of the light we carry', 'Eine Geschichte vom Licht in uns'), { f: 'didone', sz: 9.5, c: mag }, { a: 'center' }) +
            chapter('didone', mag),
          footer: pageNo(mag),
        };
      },
    },
    {
      id: 'novelPersonal', cat: 'booksP', name: L('رواية شخصية', 'Personal Novel', 'Persönlicher Roman'), page: portrait,
      build: (c) => {
        const g = c.g, navy = '#1F2A50';
        return {
          html: anchor(pic(fullPage(), art.mountains(g.PW, g.PH))) +
            title(L('رسائل\nمن\nالجبال', 'Letters\nfrom the\nMountains', 'Briefe\naus den\nBergen'), { f: 'classic', sz: 38, b: true, c: navy }, { mt: atY(6), mb: 6, lh: 0.95 }) +
            p(tt.authorName, { f: 'classic', sz: 26, c: '#4F5E92' }, { lh: 1 }) + chapter('classic', navy),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'novelEdgy', cat: 'booksP', name: L('رواية جريئة', 'Edgy Novel', 'Kühner Roman'), page: portrait,
      build: (c) => {
        const g = c.g, red = '#E53935';
        return {
          html: anchor(pic(fullPage(), art.shatter(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 46, w: g.CW, h: 46 }, s(tt.authorName, { f: 'condensed', sz: 22, c: red, caps: true }), { va: 'bottom' })) +
            P(s(L('زجاج\nمكسور', 'BROKEN\nGLASS', 'SPLITTER-\nGLAS'), { f: 'condensed', sz: 66, c: red }), { mt: atY(0), lh: 0.86, mb: 0 }) + chapter('condensed', red, { sz: 22 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'novelSimple', cat: 'booksP', name: L('رواية بسيطة', 'Simple Novel', 'Schlichter Roman'), page: portrait,
      build: (c) => {
        const g = c.g, ink = '#2F3A2F', top = g.CH * 0.42;
        return {
          html: anchor(rect(fullPage(), '#F7F5EF') + pic(band(top, g.PH - g.MT - top), art.sprig(g.PW, g.PH - g.MT - top, { bg: 'none' }))) +
            p(novel, { f: 'didone', i: true, sz: 9, c: '#5E6B5E' }, { a: 'center', mt: atY(20), mb: 6 }) +
            title(L('الغصن الأخضر', 'THE GREEN BRANCH', 'DER GRÜNE ZWEIG'), { f: 'condensed', sz: 30, c: ink }, { a: 'center', mb: 6, bb: '0.5pt solid #9AA79A', pb: 10 }) +
            p(tt.authorName, { f: 'classic', sz: 9, caps: true, ls: 2, c: '#5E6B5E' }, { a: 'center', mt: 4 }) + chapter('condensed', ink, { sz: 18 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'novelModern', cat: 'booksP', name: L('رواية حديثة', 'Modern Novel', 'Moderner Roman'), page: portrait,
      build: (c) => {
        const g = c.g;
        return {
          html: anchor(pic(fullPage(), art.starryForest(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 40, w: g.CW, h: 40 }, s(tt.authorName, { f: 'classic', sz: 11, b: true, c: '#FFFFFF', caps: true, ls: 2 }), { a: 'center', va: 'bottom' })) +
            p(novel, { f: 'classic', i: true, sz: 12, c: '#FFFFFF' }, { a: 'center', mt: atY(18), mb: 4 }) +
            title(L('تحت ألف\nنجمة', 'UNDER A\nTHOUSAND\nSTARS', 'UNTER\nTAUSEND\nSTERNEN'), { f: 'heavy', sz: 34, c: '#FFFFFF' }, { a: 'center', lh: 1, mb: 0 }) + chapter('heavy', '#1B2A4A', { sz: 18 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'novelTraditional', cat: 'booksP', name: L('رواية تقليدية', 'Traditional Novel', 'Klassischer Roman'), page: portrait,
      build: (c) => {
        const g = c.g, brown = '#3B2412';
        return {
          html: anchor(pic(fullPage(), art.autumn(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 40, w: g.CW, h: 40 }, s(tt.authorName, { f: 'classic', sz: 13, c: '#FFFFFF' }), { a: 'center', va: 'bottom' })) +
            title(L('الخريف\nالأخير', 'The Last\nAutumn', 'Der letzte\nHerbst'), { f: 'classic', sz: 36, b: true, c: brown }, { a: 'center', mt: atY(20), lh: 1, mb: 0 }) + chapter('classic', brown),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookProfessional', cat: 'booksP', name: L('كتاب مهني', 'Professional Book', 'Fachbuch'), page: portrait,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.46, ink = '#2A2A2A';
        return {
          html: anchor(pic(band(-g.MT, artH), art.puzzle(g.PW, artH)) + rect(band(artH - g.MT, g.PH - artH), '#F5C842')) +
            P(s(L('دليل عملي', 'A PRACTICAL GUIDE', 'EIN PRAXISBUCH'), { f: 'classic', sz: 8, b: true, ls: 1.5, c: '#A0461E' }), { mt: atY(artH - g.MT + 30), mb: 6, bt: `0.75pt solid ${ink}`, pt: 6 }) +
            title(L('القطعة\nالناقصة', 'The Missing\nPiece', 'Das fehlende\nTeil'), { f: 'classic', sz: 32, b: true, c: ink }, { mb: 8, lh: 0.95 }) +
            p(L('كيف تجد ما يكمّل فريقك', 'How to find what completes your team', 'Wie Sie finden, was Ihr Team ergänzt'), { f: 'classic', sz: 11, c: ink }, { mb: 10 }) +
            P(s(tt.authorBy, { f: 'classic', i: true, sz: 10, c: ink }) + s(' ') + s(tt.authorName, { f: 'classic', i: true, sz: 10, c: ink }), { bb: `0.75pt solid ${ink}`, pb: 8 }) + chapter('classic', ink),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookInstructional', cat: 'booksP', name: L('كتاب إرشادي', 'Instructional', 'Ratgeber'), page: portrait,
      build: (c) => {
        const g = c.g;
        return {
          html: anchor(rect(fullPage(), '#FF8A1F') + rect(band(-g.MT, 10), '#1A1A1A') + tbox({ x: 0, y: g.CH - 40, w: g.CW, h: 40 }, s(L('تأليف اسم الكاتب', 'BY AUTHOR NAME', 'VON AUTORENNAME'), { f: 'condensed', sz: 15, c: '#FFFFFF' }), { va: 'bottom' })) +
            P(s(L('كيف\nتسافر\nبحقيبة\nخفيفة', 'HOW TO:\nTRAVEL\nLIGHT\nAND FAR', 'SO REISEN\nSIE MIT\nLEICHTEM\nGEPÄCK'), { f: 'condensed', sz: 52, c: '#FFFFFF' }), { mt: atY(40), lh: 0.9, mb: 0 }) + chapter('condensed', '#E06A00', { sz: 22 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookTextbook', cat: 'booksP', name: L('كتاب مدرسي', 'Textbook', 'Lehrbuch'), tags: 'school education', page: portrait,
      build: (c) => {
        const g = c.g, bw = g.CW * 0.92, bx = (g.CW - bw) / 2;
        const txt = s(tt.authorName, { f: 'geo', sz: 8, b: true, c: '#FFFFFF', caps: true, ls: 2 }) + '<br>' +
          s(L('مقدمة في\nعلم الأحياء', 'INTRODUCTION\nTO BIOLOGY', 'EINFÜHRUNG IN\nDIE BIOLOGIE'), { f: 'geo', sz: 19, b: true, c: '#FFFFFF', caps: true, ls: 1.5 }) + '<br>' +
          s(L('الطبعة الأولى', 'FIRST EDITION', 'ERSTE AUFLAGE'), { f: 'geo', sz: 8, b: true, c: '#F7C6E0', caps: true, ls: 2 });
        return {
          html: anchor(pic(fullPage(), art.cells(g.PW, g.PH)) + tbox({ x: bx, y: 10, w: bw, h: 150 }, txt, { fill: '#2B0A3D', a: 'center', va: 'middle' })) +
            P('<br>', { mt: 0 }) + chapter('geo', '#6A1B9A', { sz: 18, caps: true }),
          footer: pageNo(),
        };
      },
    },
  );

  /* ================= landscape ================= */
  add(
    {
      id: 'bookBlankL', cat: 'booksL', name: L('كتاب أفقي فارغ', 'Blank Book Landscape', 'Leeres Buch quer'), page: landscape,
      build: () => ({
        html: title(L('عنوان الكتاب', 'Book Title', 'Buchtitel'), { f: 'garamond', sz: 36 }, { a: 'center', mt: 170, mb: 10 }) +
          p(tt.authorName, { f: 'garamond', sz: 13, caps: true, ls: 2, c: '#555555' }, { a: 'center' }) + chapter('garamond', '#222222'),
        footer: pageNo(),
      }),
    },
    {
      id: 'bookBasicL', cat: 'booksL', name: L('كتاب أفقي أساسي', 'Basic Landscape', 'Einfach quer'), page: landscape,
      build: (c) => {
        const g = c.g, w = g.CW * 0.56 - 16, hh = g.CH - 14, ink = '#2B2B2B';
        const left = P(s(tt.authorName, { f: 'sans', sz: 9, b: true, c: ink }), { mb: 4, bb: '0.75pt solid #2B2B2B', pb: 4 }) +
          title(L('حكايات\nالبحر', 'Sea\nStories', 'Meeres-\ngeschichten'), { f: 'classic', sz: 40, c: ink }, { mt: 26, mb: 22, lh: 1 }) +
          p(L('أجمل ما رأيت في رحلاتي', 'Highlights from my travels', 'Das Schönste meiner Reisen'), { f: 'classic', sz: 12, c: '#444444' });
        return {
          html: table([44, 56], [[{ h: left, va: 'top' }, picP(w, hh, art.sea(w, hh))]], { rowH: [g.CH - 4] }) + chapter('classic', ink),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookGuide', cat: 'booksL', name: L('دليل', 'Guide Book', 'Reiseführer'), page: landscape,
      build: (c) => {
        const g = c.g;
        return {
          html: anchor(pic(fullPage(), art.underwater(g.PW, g.PH))) +
            P(s(tt.authorName, { f: 'sans', sz: 10, b: true, c: '#FFFFFF' }), { mt: atY(10), mb: 4, bb: '1pt solid #FFFFFF', pb: 6, me: pt(g.CW * 0.55) }) +
            title(L('استكشاف\nالأعماق', 'Exploring\nthe Deep', 'Die Tiefsee\nentdecken'), { f: 'sans', sz: 40, b: true, c: '#FFFFFF' }, { mt: 8, lh: 1 }) + chapter('sans', '#0A5A9E', { sz: 20 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookTraining', cat: 'booksL', name: L('دليل تدريب', 'Training Book', 'Schulungshandbuch'), page: landscape,
      build: (c) => {
        const g = c.g, artH = g.PH * 0.7;
        return {
          html: P(pic(band(-g.MT, artH), art.bakery(g.PW, artH)) + s(L('إصدار ٢٠٢٦', '2026 Edition', 'Ausgabe 2026'), { f: 'sans', sz: 10, b: true, c: '#3A2A1A' }), { mt: 0, mb: 0 }) +
            title(L('أساسيات المخبز', 'Bakery Basics', 'Backstube: Grundlagen'), { f: 'sans', sz: 34, b: true, c: '#1F1F1F' }, { mt: pt(artH - g.MT) - 4, mb: 0 }) +
            p(L('دليل التدريب', 'Training Manual', 'Schulungshandbuch'), { f: 'sans', sz: 14, b: true, c: '#555555' }) + chapter('sans', '#8A5A33', { sz: 20, a: 'start' }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookPhotoL', cat: 'booksL', name: L('كتاب صور', 'Photo Book', 'Fotobuch'), page: landscape,
      build: (c) => {
        const g = c.g, navy = '#1C2541';
        return {
          html: anchor(pic(fullPage(), art.stripes(g.PW, g.PH))) +
            title(L('خطوط\nوضوء', 'LINES &\nLIGHT', 'LINIEN &\nLICHT'), { f: 'heavy', sz: 48, c: navy }, { mt: atY(g.CH * 0.22), lh: 0.95, mb: 6 }) +
            p(L('تصوير معماري', 'ARCHITECTURAL PHOTOGRAPHY', 'ARCHITEKTURFOTOGRAFIE'), { f: 'sans', sz: 11, b: true, c: navy, ls: 1 }) + chapter('heavy', navy, { sz: 20 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookCook', cat: 'booksL', name: L('كتاب طبخ', 'Cookbook', 'Kochbuch'), tags: 'recipes food', page: landscape,
      build: (c) => {
        const g = c.g, ink = '#1E1E1E';
        return {
          html: anchor(pic(fullPage(), art.bowls(g.PW, g.PH)) + tbox({ x: 0, y: g.CH - 150, w: g.CW * 0.55, h: 150 }, s(L('نودلز\nفي البيت', 'Noodles\nat Home', 'Nudeln\nzu Hause'), { f: 'classic', sz: 46, b: true, c: ink }), { va: 'bottom' })) +
            P(s(L('وصفات لعشاء دافئ', 'Recipes for Cozy Dinners', 'Rezepte für gemütliche Abende'), { f: 'classic', sz: 16, b: true, c: ink }), { mt: atY(8), mb: 4, bb: '1pt solid #1E1E1E', pb: 6, me: pt(g.CW * 0.62) }) +
            P(s(tt.authorBy, { f: 'classic', i: true, sz: 12, c: ink }) + s(' ') + s(tt.authorName, { f: 'classic', i: true, sz: 12, c: ink })) + chapter('classic', ink),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookReportL', cat: 'booksL', name: L('تقرير أفقي', 'Report Book', 'Bericht quer'), page: landscape,
      build: (c) => {
        const g = c.g, blue = '#1E5A8C', w = g.CW * 0.86, hh = g.CH * 0.62;
        return {
          html: title(L('الحياة في السافانا', 'Life on the Savanna', 'Leben in der Savanne'), { f: 'classic', sz: 32, b: true, c: blue }, { a: 'center', mb: 4 }) +
            P(s(tt.authorName, { f: 'sans', sz: 9, b: true, c: '#555555', caps: true, ls: 2 }), { a: 'center', mb: 10, bb: `2pt solid ${blue}`, pb: 8, ms: 60, me: 60 }) +
            picP(w, hh, art.savanna(w, hh), { a: 'center' }) + chapter('classic', blue),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookStory', cat: 'booksL', name: L('قصة للأطفال', 'Story Book', 'Kinderbuch'), tags: 'kids children', page: landscape,
      build: (c) => {
        const g = c.g, w = g.CW, hh = g.CH * 0.66, teal = '#2C8C88';
        return {
          html: picP(w, hh, art.storybook(w, hh)) +
            title(L('كيكي تستكشف', 'Kiki Goes Exploring', 'Kiki auf Entdeckungstour'), { f: 'rounded', sz: 28, c: '#555555' }, { mt: 14, mb: 0 }) +
            P(s(tt.authorBy, { f: 'rounded', sz: 13, c: teal }) + s(' ') + s(tt.authorName, { f: 'rounded', sz: 13, c: teal }), { bb: '0.75pt solid #BBBBBB', pb: 6 }) + chapter('rounded', teal, { sz: 22 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookLesson', cat: 'booksL', name: L('درس', 'Lesson', 'Lektion'), tags: 'school education', page: landscape,
      build: (c) => {
        const g = c.g, bw = g.CW * 0.4, bh = 140;
        const txt = s(tt.authorName, { f: 'sans', sz: 9, c: '#CFEFD8' }) + '<br>' + s(L('مدخل إلى\nعالم النبات', 'Introduction\nto Plants', 'Einführung in\ndie Pflanzenwelt'), { f: 'sans', sz: 24, b: true, c: '#FFFFFF' });
        return {
          html: anchor(pic(fullPage(), art.leaves(g.PW, g.PH)) + tbox({ x: g.CW - bw, y: g.CH - bh - 20, w: bw, h: bh }, txt, { fill: '#1B4D3E', va: 'middle' })) +
            P('<br>') + chapter('sans', '#2E7D4F', { sz: 20 }),
          footer: pageNo(),
        };
      },
    },
    {
      id: 'bookVisualTextbook', cat: 'booksL', name: L('كتاب مدرسي مصوّر', 'Visual Textbook', 'Bildlehrbuch'), tags: 'school education', page: landscape,
      build: (c) => {
        const g = c.g, start = c.rtl ? g.MR : g.ML, panel = g.PW * 0.42;
        return {
          html: anchor(rect({ x: -start, y: -g.MT, w: panel, h: g.PH }, '#2B3440') + pic({ x: panel - start, y: -g.MT, w: g.PW - panel, h: g.PH }, art.cell(g.PW - panel, g.PH))) +
            p(tt.authorName, { f: 'sans', sz: 10, b: true, c: '#7FD8F2' }, { mt: atY(30), mb: 10, me: pt(g.CW - panel + start) }) +
            title(L('الخلية\nالحية', 'THE\nLIVING\nCELL', 'DIE\nLEBENDE\nZELLE'), { f: 'condensed', sz: 54, c: '#F7E733' }, { lh: 0.92, mb: 14, me: pt(g.CW - panel + start) }) +
            p(L('مدخل إلى اللبنات الأولى للحياة', 'An introduction to the building blocks of life', 'Eine Einführung in die Bausteine des Lebens'), { f: 'sans', sz: 11, c: '#FFFFFF' }, { me: pt(g.CW - panel + start + 20) }) +
            chapter('condensed', '#2B3440', { sz: 24 }),
          footer: pageNo(),
        };
      },
    },
  );
  void table; void rule;
}
