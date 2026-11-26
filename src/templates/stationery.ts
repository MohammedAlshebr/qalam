/* Qalam — templates: stationery. Each style (Classic, Professional, Modern, Business, Elegant, Bold…) comes as a matching
 * letter, résumé, envelope and sheet of business cards, as in Pages. Also a formal letter with a letterhead (Arabic first)
 * and a German DIN 5008 letter. */
namespace App {
  const { add, L, T, N, s, p, P, h, title, ul, fldPage, table, pic, picP, anchor, rule, split, svgURI } = App.tk;
  const tt = App.tt, art = App.art, cv = tt.cv, lt = tt.letter;
  const pt = (px: number) => Math.round(px * 0.75);
  const merge = (...o: object[]): any => Object.assign({}, ...o);

  /** Three small squares (a logo placeholder of the Modern style). */
  const squares = (cols = ['#F4B400', '#DB4437', '#4285F4']) => svgURI(`<svg xmlns="http://www.w3.org/2000/svg" width="96" height="28" viewBox="0 0 48 14">${cols.map((c, i) => `<rect x="${i * 16}" y="1" width="12" height="12" fill="${c}"/>`).join('')}</svg>`);
  const logo = (cols?: string[]) => pic({ x: 0, y: 0, w: 34, h: 10 }, squares(cols), { wrap: 'inline', alt: 'Logo' });

  /* ---------------- shared pieces ---------------- */
  const contacts = (sep = '  ·  ') => [tt.street, tt.city, tt.phone, tt.email].map((x) => T(x)).join(sep);
  /** The letter from the date to the signature. */
  function letterMain(c: TplCtx, o: { r?: TplRun; dateA?: string; mt?: number; subject?: boolean; sign?: L3; signR?: TplRun; accent?: string }) {
    const r = o.r || {};
    const signA = c.rtl ? 'end' : 'start';
    let x = p(tt.date, r, { a: o.dateA || (c.rtl ? 'end' : 'start'), mt: o.mt == null ? 22 : o.mt, mb: 14 });
    x += [tt.recipient, tt.company, tt.street, tt.city].map((v, i) => p(v, i ? r : merge(r, { b: true }), { mb: 0 })).join('');
    if (o.subject !== false) x += p(lt.subject, merge(r, { b: true, c: o.accent || r.c }), { mt: 16, mb: 10 });
    x += p(lt.salutation, r, { mt: o.subject === false ? 16 : 0, mb: 8 });
    if (T(lt.greeting)) x += p(lt.greeting, r, { mb: 8 });
    x += lt.body.map((v) => p(v, r, { a: 'justify', mb: 8 })).join('');
    x += p(lt.closing, r, { mt: 6, mb: 34 });
    x += p(o.sign || tt.senderName, merge(r, { b: true }, o.signR), { a: signA, mb: 0 });
    x += p(tt.jobTitle, merge(r, { c: '#777777' }), { a: signA });
    return x;
  }
  interface CvStyle { h: TplRun; hb?: TplBlock; t?: TplRun; m?: TplRun; r?: TplRun; a?: string; bullets?: boolean; langs?: boolean; refs?: boolean; hl?: number }
  /** The sections of a résumé: profile, experience, education, skills (languages, awards). */
  function cvBody(o: CvStyle) {
    const a = o.a ? { a: o.a } : {}, r = o.r || {};
    const head = (x: L3) => h(o.hl || 2, x, o.h, merge({ mt: 16, mb: 6 }, o.hb, a));
    const tR = merge({ b: true }, r, o.t), mR = merge({ c: '#777777', sz: 9.5 }, o.m);
    let x = head(cv.profileH) + p(cv.profile, r, merge({ mb: 4 }, a));
    x += head(cv.expH) + cv.jobs.map((j) => P(s(j.title, tR) + s(o.a === 'center' ? '\n' : ' — ', mR) + s(j.org, mR), merge({ mb: 0, mt: 6 }, a)) +
      p(j.dates, mR, merge({ mb: 2 }, a)) + (o.bullets && !o.a ? ul([j.desc], r) : p(j.desc, r, merge({ mb: 4 }, a)))).join('');
    x += head(cv.eduH) + cv.edu.map((e) => P(s(e.deg, tR) + s(' — ', mR) + s(e.school, mR) + s(', ', mR) + s(e.year, mR), merge({ mb: 4 }, a))).join('');
    x += head(cv.skillsH) + (o.a ? p(cv.skills.map((k) => T(k)).join('  ·  '), r, a) : ul(cv.skills, r));
    if (o.langs !== false) x += head(cv.langH) + p(cv.langs.map((k) => T(k)).join('  ·  '), r, a);
    x += head(cv.awardsH) + p(cv.awards, r, a);
    if (o.refs) x += head(cv.refsH) + p(cv.refs, r, a);
    return x;
  }
  /** A sheet of 10 business cards (2 × 5): 85 × 55 mm on A4, 3.5 × 2 in on Letter. */
  const cardPage = (c: { us: boolean }): TplPage => (c.us ? { m: [36, 34, 54, 54], fs: 8 } : { m: [29, 28, 56.7, 56.7], fs: 8 });
  function cardSheet(c: TplCtx, cell: string, bg?: string) {
    const rowH = c.us ? 192 : 207.87;
    const row = [{ h: cell, bg }, { h: cell, bg }];
    return table([50, 50], [row, row, row, row, row], { rowH: [rowH, rowH, rowH, rowH, rowH] });
  }
  const cardP = (x: L3, r: TplRun, b?: TplBlock) => p(x, r, merge({ mb: 0, ms: 8, me: 8 }, b));
  /** Envelope: DL (220 × 110 mm) or US #10 (9.5 × 4.125 in). */
  const envPage = (c: { us: boolean }): TplPage => (c.us ? { size: 'custom', w: 684, h: 297, land: true, m: [30, 30, 36, 36], fs: 10 } : { size: 'custom', w: 623.6, h: 311.8, land: true, m: [28, 28, 34, 34], fs: 10 });
  function envRecipient(c: TplCtx, r: TplRun) {
    const ms = pt(c.g.CW * 0.46);
    return [tt.recipient, tt.company, tt.street, tt.city].map((x, i) => p(x, i ? r : merge(r, { b: true }), { mb: 0, ms })).join('');
  }

  /* ---------------- the styles ---------------- */
  interface Style {
    id: string; name: L3; font: string; fs?: number;
    head: (c: TplCtx) => string; foot?: (c: TplCtx) => string; letter?: (c: TplCtx) => string;
    cv: (c: TplCtx) => string | TplOut; env: (c: TplCtx) => string; card?: (c: TplCtx) => string; cardBg?: string;
  }
  const STYLES: Style[] = [
    {
      id: 'Classic', name: L('كلاسيكي', 'Classic', 'Klassisch'), font: 'classic',
      head: () => p(tt.senderName, { sz: 17, b: true }, { a: 'center', mb: 2 }) + [tt.street, tt.city, tt.phone, tt.email].map((x) => p(x, { sz: 9.5, c: '#444444' }, { a: 'center', mb: 0 })).join(''),
      cv: () => title(tt.yourName, { f: 'classic', sz: 26, b: true }, { a: 'center', mb: 0 }) + p(tt.jobTitle, { sz: 11, c: '#555555' }, { a: 'center', mb: 2 }) +
        p(contacts(), { sz: 9, c: '#555555' }, { a: 'center', mb: 8 }) + cvBody({ h: { sz: 12, b: true, c: '#222222', caps: true, ls: 1 }, hb: { bb: '0.75pt solid #999999', pb: 2 } }),
      env: () => p(tt.senderName, { f: 'classic', sz: 12, b: true }, { mb: 0 }) + p(tt.street, { sz: 9 }, { mb: 0 }) + p(tt.city, { sz: 9 }, { mb: 0 }),
      card: () => cardP(tt.yourName, { f: 'classic', sz: 12, b: true }, { a: 'end', mt: 12 }) + cardP(tt.jobTitle, { f: 'classic', sz: 8, i: true }, { a: 'end', mb: 22 }) +
        [tt.street, tt.city, tt.phone, tt.email].map((x) => cardP(x, { f: 'classic', sz: 7.5 })).join(''),
    },
    {
      id: 'Professional', name: L('مهني', 'Professional', 'Professionell'), font: 'garamond',
      head: () => p(lt.fromDesk, { sz: 8, b: true, c: '#2F5F8F', caps: true, ls: 1.5 }, { a: 'center', mb: 0 }) + p(tt.senderName, { sz: 20, c: '#2F5F8F' }, { a: 'center', mb: 8 }),
      foot: () => p(contacts('   '), { sz: 7.5, c: '#2F5F8F', caps: true, ls: 1 }, { a: 'center' }),
      cv: () => ({
        html: p(tt.jobTitle, { sz: 9, b: true, c: '#2F5F8F', caps: true, ls: 1.5 }, { a: 'center', mb: 0 }) + title(tt.yourName, { f: 'garamond', sz: 26, c: '#2F5F8F' }, { a: 'center', mb: 6 }) +
          cvBody({ h: { sz: 10, b: true, c: '#2F5F8F', caps: true, ls: 1.5 }, t: { c: '#2F5F8F' } }),
        footer: p(contacts('   '), { sz: 7.5, c: '#2F5F8F', caps: true, ls: 1 }, { a: 'center' }),
      }),
      env: () => p(tt.senderName, { f: 'garamond', sz: 13, c: '#2F5F8F' }, { mb: 0 }) + p(tt.street, { sz: 9, caps: true, ls: 0.5 }, { mb: 0 }) + p(tt.city, { sz: 9, caps: true, ls: 0.5 }, { mb: 0 }),
      card: () => cardP(tt.jobTitle, { f: 'garamond', sz: 7, b: true, c: '#2F5F8F', caps: true, ls: 1 }, { a: 'center', mt: 22 }) + cardP(tt.yourName, { f: 'garamond', sz: 14, c: '#2F5F8F' }, { a: 'center', mb: 16 }) +
        cardP(contacts('  '), { f: 'garamond', sz: 7, caps: true }, { a: 'center' }),
    },
    {
      id: 'Contemporary', name: L('معاصر', 'Contemporary', 'Zeitgemäß'), font: 'modern',
      head: () => P(s(tt.senderName, { f: 'heavy', sz: 20, c: '#1D3557', caps: true, ls: 1 }), { a: 'center', mb: 2 }) + rule('#B5C94C', 3, 0, 10),
      foot: () => rule('#B5C94C', 1.5, 0, 4) + p(contacts('  |  '), { sz: 7.5, b: true, c: '#1D3557', caps: true, ls: 0.5 }, { a: 'center' }),
      cv: (c) => {
        const navy = '#1D3557', side = [tt.phone, tt.email, tt.street, tt.city].map((x) => p(x, { sz: 9, c: navy }, { mb: 2 })).join('');
        return P(s(tt.yourName, { f: 'heavy', sz: 22, c: navy, caps: true, ls: 1 }), { mb: 2, bb: `2pt solid ${navy}`, pb: 4 }) +
          table([28, 72], [[{ h: P('', { mt: 8 }) + side, va: 'top' }, { h: cvBody({ h: { sz: 10.5, b: true, c: '#2B6CB0', caps: true, ls: 1 }, hb: { mt: 10 } }), va: 'top' }]]);
      },
      env: () => p(tt.senderName, { f: 'heavy', sz: 12, c: '#1D3557', caps: true }, { mb: 0 }) + p(tt.street, { sz: 8.5 }, { mb: 0 }) + p(tt.city, { sz: 8.5 }, { mb: 0 }),
      card: () => cardP(tt.yourName, { f: 'heavy', sz: 11, c: '#1D3557', caps: true, ls: 0.5 }, { mt: 14, bb: '2pt solid #B5C94C', pb: 3, mb: 4, me: 90 }) + cardP(tt.jobTitle, { sz: 8, c: '#555555' }, { mb: 18 }) +
        [tt.phone, tt.email, tt.street].map((x) => cardP(x, { sz: 7.5, c: '#1D3557' })).join(''),
    },
    {
      id: 'Personal', name: L('شخصي', 'Personal', 'Persönlich'), font: 'serif',
      head: () => p(lt.fromDesk, { sz: 8, c: '#E26D5A', caps: true, ls: 1.5 }, { a: 'center', mb: 0 }) + p(tt.senderName, { f: 'didone', sz: 22, c: '#E26D5A' }, { a: 'center', mb: 6 }),
      foot: () => rule('#E26D5A', 0.75, 0, 4) + p(contacts('   '), { sz: 7.5, c: '#E26D5A', caps: true, ls: 1 }, { a: 'center' }),
      cv: () => ({
        html: title(tt.yourName, { f: 'didone', sz: 28, c: '#E26D5A' }, { a: 'center', mb: 6 }) + cvBody({ h: { sz: 9.5, c: '#E26D5A', caps: true, ls: 2, b: true }, m: { caps: true, sz: 8.5, ls: 0.5 } }),
        footer: rule('#E26D5A', 0.75, 0, 4) + p(contacts('   '), { sz: 7.5, c: '#E26D5A', caps: true, ls: 1 }, { a: 'center' }),
      }),
      env: () => p(tt.senderName, { f: 'didone', sz: 14, c: '#E26D5A' }, { mb: 0 }) + p(tt.street, { sz: 9 }, { mb: 0 }) + p(tt.city, { sz: 9 }, { mb: 0 }),
      card: () => cardP(tt.yourName, { f: 'didone', sz: 15, c: '#E26D5A' }, { a: 'center', mt: 26 }) + cardP(tt.jobTitle, { sz: 7.5, c: '#E26D5A', caps: true, ls: 1.5 }, { a: 'center', mb: 14 }) +
        cardP(T(tt.phone) + '  ·  ' + tt.email, { sz: 7.5, c: '#555555' }, { a: 'center' }),
    },
    {
      id: 'Modern', name: L('حديث', 'Modern', 'Modern'), font: 'humanist',
      head: () => P(logo() + s(' ') + s(tt.senderName, { sz: 14, c: '#555555' }), { mb: 2 }) + p(contacts('   '), { sz: 8, c: '#888888' }, { mb: 10 }),
      cv: () => P(logo() + s(' ') + s(tt.yourName, { sz: 22, c: '#444444' }), { mb: 2 }) + p(contacts('   '), { sz: 8.5, c: '#888888' }, { mb: 6 }) +
        cvBody({ h: { sz: 13, c: '#333333' }, t: { b: true } }),
      env: () => P(logo() + s(' ') + s(tt.senderName, { sz: 12, c: '#555555' }), { mb: 0 }) + p(T(tt.street) + '  ' + T(tt.city), { sz: 8, c: '#777777' }, { mb: 0 }),
      card: () => P(logo() + s(' ') + s(tt.yourName, { sz: 11, c: '#444444' }), { mb: 0, ms: 8, mt: 14 }) + cardP(tt.jobTitle, { sz: 7.5, c: '#888888' }, { ms: 52, mb: 24 }) +
        cardP(T(tt.phone) + '   ' + tt.email, { sz: 7.5, c: '#555555' }) + cardP(T(tt.street) + '   ' + T(tt.city), { sz: 7.5, c: '#555555' }),
    },
    {
      id: 'Business', name: L('أعمال', 'Business', 'Geschäftlich'), font: 'sans',
      head: () => P(s(tt.company, { sz: 9, b: true, c: '#2F6DB5', caps: true, ls: 1 }), { mb: 14, bt: '2pt solid #2F6DB5', pt: 6 }),
      letter: (c) => {
        const blue = '#2F6DB5', side = [tt.phone, tt.email, '', tt.street, tt.city].map((x) => p(x, { sz: 8.5, c: blue }, { mb: 0 })).join('');
        return table([27, 73], [[{ h: P('', { mt: 22 }) + side, va: 'top' }, { h: letterMain(c, { r: { sz: 10.5 }, mt: 22 }), va: 'top' }]]);
      },
      cv: () => {
        const blue = '#2F6DB5', side = [tt.phone, tt.email, '', tt.street, tt.city].map((x) => p(x, { sz: 9, c: blue }, { mb: 0 })).join('');
        return P(s(tt.yourName, { sz: 11, b: true, c: blue, caps: true, ls: 1 }), { mb: 10, bt: `2pt solid ${blue}`, pt: 6 }) +
          table([27, 73], [[{ h: P('', { mt: 10 }) + side, va: 'top' }, { h: p(cv.profile, { sz: 10.5 }, { mt: 10 }) + cvBody({ h: { sz: 11, b: true, c: blue }, hb: { mt: 12 } }).replace(/^[\s\S]*?<\/p>/, ''), va: 'top' }]]);
      },
      env: () => P(s(tt.senderName, { sz: 9, b: true, c: '#2F6DB5', caps: true, ls: 0.5 }), { mb: 2, bt: '2pt solid #2F6DB5', pt: 4, me: 260 }) + p(tt.street, { sz: 8 }, { mb: 0 }) + p(tt.city, { sz: 8 }, { mb: 0 }),
      card: () => cardP(tt.yourName, { sz: 9, b: true, c: '#2F6DB5', caps: true, ls: 0.5 }, { mt: 12, bt: '1.5pt solid #2F6DB5', pt: 4, mb: 0 }) + cardP(tt.jobTitle, { sz: 7.5, c: '#555555' }, { mb: 14 }) +
        [tt.phone, tt.email, tt.street, tt.city].map((x) => cardP(x, { sz: 7.5, c: '#2F6DB5' })).join(''),
    },
    {
      id: 'Traditional', name: L('تقليدي', 'Traditional', 'Traditionell'), font: 'garamond',
      head: () => p(lt.fromDesk, { sz: 8, c: '#555555', caps: true, ls: 1.5 }, { a: 'center', mb: 2 }) + p(tt.senderName, { sz: 15, caps: true, ls: 2.5 }, { a: 'center', mb: 10 }),
      foot: () => p(contacts('    '), { sz: 7.5, c: '#555555', caps: true, ls: 1 }, { a: 'center' }),
      cv: () => p(tt.yourName, { f: 'garamond', sz: 20, caps: true, ls: 3 }, { a: 'center', mb: 2 }) + p(tt.jobTitle, { sz: 9, c: '#555555', caps: true, ls: 1.5 }, { a: 'center', mb: 8 }) +
        cvBody({ h: { sz: 10, caps: true, ls: 2, b: true, c: '#333333' }, hb: { bb: '0.5pt solid #888888', pb: 2 } }),
      env: () => p(tt.senderName, { f: 'garamond', sz: 11, caps: true, ls: 2 }, { mb: 0 }) + p(tt.street, { sz: 8.5 }, { mb: 0 }) + p(tt.city, { sz: 8.5 }, { mb: 0 }),
    },
    {
      id: 'Photo', name: L('بصورة', 'Photo', 'Mit Foto'), font: 'classic',
      head: () => picP(64, 64, art.avatar(64, 64), { a: 'center', mb: 4 }, { pgeo: 'oval' }) + p(tt.senderName, { sz: 15 }, { a: 'center', mb: 8 }),
      foot: () => p(contacts('    '), { sz: 8, c: '#555555' }, { a: 'center' }),
      cv: (c) => {
        const acc = '#3D6B7D', head = [p(tt.yourName, { f: 'classic', sz: 24, b: true, c: acc }, { mb: 0, mt: 6 }), p(tt.jobTitle, { sz: 11, c: '#555555' }, { mb: 6 }),
          p(T(tt.phone) + '  ·  ' + tt.email, { sz: 9, c: '#555555' }, { mb: 0 }), p(T(tt.street) + '  ·  ' + T(tt.city), { sz: 9, c: '#555555' }, { mb: 0 })].join('');
        return table([24, 76], [[picP(104, 128, art.avatar(104, 128), { mb: 0 }, { line: acc, lw: 2 }), { h: head, va: 'middle' }]]) +
          cvBody({ h: { sz: 11, b: true, c: '#FFFFFF' }, hb: { bg: acc, pt: 2, pb: 2, ms: 0 }, t: { c: acc } });
      },
      env: () => p(tt.senderName, { f: 'classic', sz: 12 }, { mb: 0 }) + p(tt.street, { sz: 8.5 }, { mb: 0 }) + p(tt.city, { sz: 8.5 }, { mb: 0 }),
    },
    {
      id: 'Elegant', name: L('أنيق', 'Elegant', 'Elegant'), font: 'didone',
      head: () => P(s(tt.company, { f: 'copper', sz: 13, c: '#666666', caps: true, ls: 3 }), { a: 'center', bt: '0.5pt solid #999999', bb: '0.5pt solid #999999', pt: 5, pb: 5, mb: 4 }) + p(contacts('   '), { sz: 7.5, c: '#777777' }, { a: 'center', mb: 10 }),
      foot: () => p(contacts('    '), { sz: 7.5, c: '#777777' }, { a: 'center' }),
      cv: () => P(s(tt.yourName, { f: 'copper', sz: 17, c: '#555555', caps: true, ls: 3 }), { a: 'center', bt: '0.5pt solid #999999', bb: '0.5pt solid #999999', pt: 6, pb: 6, mb: 6 }) +
        cvBody({ h: { sz: 9.5, c: '#666666', caps: true, ls: 2.5 }, a: 'center', m: { caps: true, sz: 8, ls: 1 } }),
      env: () => p(tt.company, { f: 'copper', sz: 11, c: '#666666', caps: true, ls: 2 }, { mb: 0, bb: '0.5pt solid #999999', pb: 2, me: 250 }) + p(T(tt.street) + '  ·  ' + T(tt.city), { sz: 8, c: '#777777' }, { mb: 0 }),
      card: () => cardP(tt.company, { f: 'copper', sz: 9, c: '#666666', caps: true, ls: 2 }, { a: 'center', mt: 12, bt: '0.5pt solid #999999', bb: '0.5pt solid #999999', pt: 2, pb: 2, mb: 10 }) +
        cardP(tt.yourName, { f: 'didone', sz: 10, caps: true, ls: 1.5 }, { a: 'center' }) + cardP(tt.jobTitle, { f: 'didone', sz: 7.5, i: true, c: '#666666' }, { a: 'center', mb: 10 }) +
        cardP(T(tt.street) + ' · ' + T(tt.city), { sz: 7, c: '#666666' }, { a: 'center' }) + cardP(T(tt.phone) + ' · ' + tt.email, { sz: 7, c: '#666666' }, { a: 'center' }),
    },
    {
      id: 'Bold', name: L('عريض', 'Bold Type', 'Fettdruck'), font: 'sans',
      head: () => p(tt.senderName, { f: 'sans', sz: 34, b: true, c: '#E0177A' }, { mb: 4, lh: 1 }),
      foot: () => [tt.street, tt.city, tt.phone, tt.email].map((x) => p(x, { sz: 8, c: '#666666' }, { mb: 0 })).join(''),
      letter: (c) => letterMain(c, { mt: 14 }),
      cv: () => ({
        html: title(tt.yourName, { f: 'sans', sz: 36, b: true, c: '#E0177A' }, { mb: 6, lh: 1 }) + cvBody({ h: { sz: 12, b: true, c: '#222222' }, m: { sz: 9 } }),
        footer: [tt.street, tt.city, tt.phone, tt.email].map((x) => p(x, { sz: 8, c: '#666666' }, { mb: 0 })).join(''),
      }),
      env: () => p(tt.senderName, { f: 'sans', sz: 18, b: true, c: '#E0177A' }, { mb: 0, lh: 1 }) + p(tt.street, { sz: 8.5 }, { mb: 0 }) + p(tt.city, { sz: 8.5 }, { mb: 0 }),
      card: () => cardP(tt.yourName, { f: 'sans', sz: 17, b: true, c: '#E0177A' }, { mt: 12, lh: 1, mb: 30 }) +
        [tt.street, tt.phone, tt.email].map((x) => cardP(x, { sz: 7.5, c: '#555555' })).join(''),
    },
    {
      id: 'Informal', name: L('غير رسمي', 'Informal', 'Locker'), font: 'modern',
      head: () => p(tt.senderName, { sz: 11, b: true, c: '#3A8FD6' }, { mb: 16 }),
      foot: () => table([33, 33, 34], [[tt.phoneLbl, tt.addressLbl, tt.emailLbl].map((k, i) => P(s(k, { sz: 7, b: true, c: '#3A8FD6', caps: true, ls: 1 }) + '<br>' + s([tt.phone, T(tt.street) + ', ' + T(tt.city), tt.email][i], { sz: 7.5, c: '#555555' }), { mb: 0 }))]) ,
      cv: () => ({
        html: p(tt.yourName, { sz: 13, b: true, c: '#3A8FD6' }, { mb: 8 }) + cvBody({ h: { sz: 9, b: true, c: '#3A8FD6', caps: true, ls: 1.5 }, t: { sz: 9.5 }, r: { sz: 9.5 } }),
        footer: table([33, 33, 34], [[tt.phoneLbl, tt.addressLbl, tt.emailLbl].map((k, i) => P(s(k, { sz: 7, b: true, c: '#3A8FD6', caps: true, ls: 1 }) + '<br>' + s([tt.phone, T(tt.street) + ', ' + T(tt.city), tt.email][i], { sz: 7.5, c: '#555555' }), { mb: 0 }))]) ,
      }),
      env: () => p(tt.senderName, { sz: 10, b: true, c: '#3A8FD6' }, { mb: 0 }) + p(T(tt.street) + '  ' + T(tt.city), { sz: 8, c: '#555555', caps: true, ls: 0.5 }, { mb: 0 }),
      card: () => split(s(tt.yourName, { sz: 9.5, b: true, c: '#3A8FD6' }), s(L('مرحباً', 'Hello.', 'Hallo.'), { sz: 11, b: true, c: '#3A8FD6' }), { mt: 10 }) +
        cardP(tt.jobTitle, { sz: 7, c: '#555555', caps: true, ls: 1 }, { mb: 22 }) + cardP(T(tt.street) + '  ' + T(tt.city), { sz: 7, c: '#555555', caps: true, ls: 0.5 }) + cardP(T(tt.phone) + '   ' + tt.email, { sz: 7, c: '#555555' }),
    },
  ];

  /** Names of each style's documents (Arabic and German adjectives agree with the noun). */
  const NAMES: Record<string, L3[]> = {
    Classic: [L('رسالة كلاسيكية', 'Classic Letter', 'Klassischer Brief'), L('سيرة ذاتية كلاسيكية', 'Classic Resume', 'Klassischer Lebenslauf'), L('ظرف كلاسيكي', 'Classic Envelope', 'Klassischer Umschlag'), L('بطاقات عمل كلاسيكية', 'Classic Business Cards', 'Klassische Visitenkarten')],
    Professional: [L('رسالة مهنية', 'Professional Letter', 'Professioneller Brief'), L('سيرة ذاتية مهنية', 'Professional Resume', 'Professioneller Lebenslauf'), L('ظرف مهني', 'Professional Envelope', 'Professioneller Umschlag'), L('بطاقات عمل مهنية', 'Professional Business Cards', 'Professionelle Visitenkarten')],
    Contemporary: [L('رسالة معاصرة', 'Contemporary Letter', 'Zeitgemäßer Brief'), L('سيرة ذاتية معاصرة', 'Contemporary Resume', 'Zeitgemäßer Lebenslauf'), null, L('بطاقات عمل معاصرة', 'Contemporary Business Cards', 'Zeitgemäße Visitenkarten')],
    Personal: [L('رسالة شخصية', 'Personal Letter', 'Persönlicher Brief'), L('سيرة ذاتية شخصية', 'Personal Resume', 'Persönlicher Lebenslauf'), null, L('بطاقات عمل شخصية', 'Personal Business Cards', 'Persönliche Visitenkarten')],
    Modern: [L('رسالة حديثة', 'Modern Letter', 'Moderner Brief'), L('سيرة ذاتية حديثة', 'Modern Resume', 'Moderner Lebenslauf'), L('ظرف حديث', 'Modern Envelope', 'Moderner Umschlag'), L('بطاقات عمل حديثة', 'Modern Business Cards', 'Moderne Visitenkarten')],
    Business: [L('رسالة أعمال', 'Business Letter', 'Geschäftsbrief'), L('سيرة ذاتية للأعمال', 'Business Resume', 'Lebenslauf „Business“'), L('ظرف أعمال', 'Business Envelope', 'Geschäftsumschlag'), L('بطاقات عمل للشركات', 'Business Cards', 'Geschäftliche Visitenkarten')],
    Traditional: [L('رسالة تقليدية', 'Traditional Letter', 'Traditioneller Brief'), L('سيرة ذاتية تقليدية', 'Traditional Resume', 'Traditioneller Lebenslauf'), null, null],
    Photo: [L('رسالة بصورة', 'Photo Letter', 'Brief mit Foto'), L('سيرة ذاتية بصورة', 'Resume with Photo', 'Lebenslauf mit Foto'), null, null],
    Elegant: [L('رسالة أنيقة', 'Elegant Letter', 'Eleganter Brief'), L('سيرة ذاتية أنيقة', 'Elegant Resume', 'Eleganter Lebenslauf'), L('ظرف أنيق', 'Elegant Envelope', 'Eleganter Umschlag'), L('بطاقات عمل أنيقة', 'Elegant Business Cards', 'Elegante Visitenkarten')],
    Bold: [L('رسالة بخط عريض', 'Bold Type Letter', 'Brief in Fettschrift'), L('سيرة ذاتية بخط عريض', 'Bold Type Resume', 'Lebenslauf in Fettschrift'), L('ظرف بخط عريض', 'Bold Type Envelope', 'Umschlag in Fettschrift'), L('بطاقات عمل بخط عريض', 'Bold Type Business Cards', 'Visitenkarten in Fettschrift')],
    Informal: [L('رسالة ودّية', 'Informal Letter', 'Lockerer Brief'), L('سيرة ذاتية ودّية', 'Informal Resume', 'Lockerer Lebenslauf'), L('ظرف ودّي', 'Informal Envelope', 'Lockerer Umschlag'), L('بطاقات عمل ودّية', 'Informal Business Cards', 'Lockere Visitenkarten')],
  };
  STYLES.forEach((st) => {
    const [nLetter, nCv, nEnv, nCard] = NAMES[st.id];
    add({
      id: 'letter' + st.id, cat: 'letters', name: nLetter, page: { font: st.font, fs: st.fs || 10.5, m: [54, 54, 72, 72] },
      build: (c) => ({ html: st.head(c) + (st.letter ? st.letter(c) : letterMain(c, {})), footer: st.foot ? st.foot(c) : '' }),
    });
    add({ id: st.id === 'Classic' ? 'cv' : 'resume' + st.id, cat: 'resumes', name: nCv, tags: 'cv resume', page: { font: st.font, fs: 10, m: [54, 54, 64, 64] }, build: (c) => st.cv(c) });
    if (nEnv) add({ id: 'envelope' + st.id, cat: 'envelopes', name: nEnv, page: (c) => merge(envPage(c), { font: st.font }), build: (c) => table([100], [[{ h: st.env(c), va: 'top' }]], { rowH: [Math.round(c.g.CH * 0.4)] }) + envRecipient(c, { sz: 10.5 }) });
    if (nCard && st.card) add({ id: 'cards' + st.id, cat: 'bcards', name: nCard, page: (c) => merge(cardPage(c), { font: st.font }), build: (c) => cardSheet(c, st.card(c), st.cardBg) });
  });

  /* ---------------- formal letter with a letterhead (Arabic first) ---------------- */
  add({
    id: 'letter', cat: 'letters', name: L('خطاب رسمي', 'Formal Letter', 'Formeller Brief'), tags: 'letterhead official', page: { font: 'naskh', fs: 12, m: [42, 54, 60, 60], fd: 24 },
    build: (c) => {
      const navy = '#1F4E79', gold = '#B8964C';
      const org = (x: L3, other: boolean) => P(s(x, { sz: 15, b: true, c: navy }) + '<br>' + s(other ? 'Organization Name' : L('الإدارة العامة', 'General Administration', 'Hauptverwaltung'), { sz: 9.5, c: '#555555' }), { mb: 0, a: other ? 'end' : 'start' });
      // Arabic letterheads carry the name in both languages; elsewhere the other side has the contact details
      const endSide = c.rtl ? org('Organization Name', true) : [tt.street, tt.city, tt.phone, tt.email].map((x) => p(x, { sz: 9, c: '#555555' }, { a: 'end', mb: 0 })).join('');
      const meta = (k: L3, v: L3) => P(s(k, { b: true, c: navy, sz: 10.5 }) + s(' ', { sz: 10.5 }) + s(v, { sz: 10.5 }), { mb: 0, a: 'end' });
      return {
        html: table([40, 20, 40], [[org(L('اسم الجهة', 'Organization Name', 'Name der Organisation'), false), picP(66, 66, art.emblem(66, 66, navy), { a: 'center' }), endSide]]) +
          rule(gold, 2.5, 4, 2) + rule(navy, 0.75, 0, 12) +
          meta(L('الرقم:', 'Ref.:', 'Az.:'), L('١٢٣ / ٤٥', '123/45', '123/45')) + meta(L('التاريخ:', 'Date:', 'Datum:'), tt.date) + meta(L('المرفقات:', 'Enclosures:', 'Anlagen:'), L('لا يوجد', 'None', 'Keine')) +
          p(L('سعادة/ اسم المرسَل إليه المحترم', 'Recipient Name', 'Name Empfänger'), { b: true }, { mt: 14, mb: 0 }) + p(L('المسمى الوظيفي — اسم الجهة', 'Title — Organization', 'Funktion — Organisation'), null, { mb: 10 }) +
          (T(lt.greeting) ? p(lt.greeting) : '') + p(lt.subject, { b: true, c: navy }, { a: 'center', mt: 4, mb: 10 }) + (c.rtl ? '' : p(lt.salutation)) +
          lt.body.map((x) => p(x, null, { a: 'justify' })).join('') + p(lt.closing, null, { mt: 4 }) +
          p(tt.senderName, { b: true }, { a: 'end', mt: 22, mb: 0, me: 30 }) + p(tt.jobTitle, { c: '#555555' }, { a: 'end', mb: 2, me: 30 }) + p(L('التوقيع: ..................', 'Signature: ..................', 'Unterschrift: ..................'), { c: '#555555' }, { a: 'end', me: 30 }),
        footer: rule(navy, 0.75, 0, 4) + p(contacts('  ·  '), { sz: 8.5, c: '#555555' }, { a: 'center', mb: 0 }),
      };
    },
  });

  /* ---------------- DIN 5008 (Form B) ---------------- */
  add({
    id: 'letterDIN', cat: 'letters', name: L('رسالة DIN 5008', 'DIN 5008 Letter', 'DIN-5008-Brief'), only: ['de'], tags: 'din geschäftsbrief', page: { size: 'A4', font: 'sans', fs: 11, m: [48, 56, 70.9, 56.7] },
    build: (c) => {
      const info = (k: string, v: string) => P(s(k, { sz: 8, c: '#555555' }) + '<br>' + s(v, { sz: 10 }), { mb: 4 });
      const left = P(s('Ihr Name · Musterstraße 12 · 12345 Musterstadt', { sz: 7, u: true }), { mb: 8 }) +
        ['Firma Muster GmbH', 'Frau Erika Mustermann', 'Beispielweg 3', '54321 Beispielstadt'].map((x) => p(x, null, { mb: 0 })).join('');
      const right = info('Ihr Zeichen, Ihre Nachricht vom', 'ab-12, 01.11.2026') + info('Unser Zeichen, unsere Nachricht vom', 'xy-34') + info('Telefon', '030 123 4567') + info('Datum', '14.11.2026');
      void c;
      return {
        html: p('Ihr Name', { sz: 18, b: true, c: '#1F3A5F' }, { a: 'end', mb: 0 }) + p('Musterstraße 12 · 12345 Musterstadt · name@example.com', { sz: 8.5, c: '#555555' }, { a: 'end', mb: 0 }) +
          P('', { mt: 40, mb: 0 }) + table([58, 42], [[{ h: left, va: 'top' }, { h: right, va: 'top' }]]) +
          p('Betreff: Schreiben Sie hier den Betreff Ihres Briefes', { b: true }, { mt: 34, mb: 16 }) + p('Sehr geehrte Frau Mustermann,', null, { mb: 10 }) +
          lt.body.map((x) => p(x, null, { mb: 10 })).join('') + p('Mit freundlichen Grüßen', null, { mt: 4, mb: 36 }) + p('Ihr Name', null, { mb: 0 }),
        footer: table([33, 34, 33], [[p('Ihr Name\nMusterstraße 12\n12345 Musterstadt', { sz: 7.5, c: '#555555' }, { mb: 0 }), p('Telefon 030 123 4567\nname@example.com\nwww.example.com', { sz: 7.5, c: '#555555' }, { mb: 0 }), p('Bank: Musterbank\nIBAN DE00 0000 0000 0000 0000 00\nBIC MUSTDEXXX', { sz: 7.5, c: '#555555' }, { mb: 0 })]]),
      };
    },
  });

  /* ---------------- a tabular CV ---------------- */
  add({
    id: 'resumeCV', cat: 'resumes', name: L('سيرة ذاتية جدولية', 'Curriculum Vitae', 'Tabellarischer Lebenslauf'), tags: 'cv resume lebenslauf', page: { font: 'humanist', fs: 10, m: [54, 54, 60, 60] },
      build: () => {
        const lbl = (x: L3) => P(s(x, { sz: 7.5, b: true, c: '#777777', caps: true, ls: 0.5 }), { a: 'end', mb: 4 });
        const val = (x: L3, r?: TplRun) => p(x, merge({ sz: 10 }, r), { mb: 4 });
        const row = (k: L3, v: string) => [lbl(k), v];
        const sec = (x: L3) => [{ h: P(s(x, { sz: 12, c: '#333333' }), { mt: 14, mb: 4, a: 'end' }) }, { h: P('', { mt: 14 }) }];
        const job = (j) => [row(L('التاريخ', 'Dates', 'Zeitraum'), val(j.dates)), row(L('المنصب', 'Position', 'Position'), val(j.title, { b: true })), row(L('المهام', 'Responsibilities', 'Aufgaben'), val(j.desc)), row(L('جهة العمل', 'Employer', 'Arbeitgeber'), val(j.org))];
        const rows: any[] = [
          sec(L('المعلومات الشخصية', 'Personal Information', 'Persönliche Daten')),
          row(L('الاسم', 'Name', 'Name'), val(tt.yourName, { b: true })), row(tt.addressLbl, val(T(tt.street) + '، ' + T(tt.city))), row(tt.phoneLbl, val(tt.phone)), row(tt.emailLbl, val(tt.email)),
          row(L('تاريخ الميلاد', 'Date of birth', 'Geburtsdatum'), val(L('١ يناير ١٩٩٠', 'January 1, 1990', '01.01.1990'))),
          sec(cv.expH), ...job(cv.jobs[0]), [{ h: P('', { mb: 6 }) }, { h: P('', { mb: 6 }) }], ...job(cv.jobs[1]),
          sec(cv.eduH), row(L('التاريخ', 'Dates', 'Zeitraum'), val(L('٢٠١١ – ٢٠١٥', '2011 – 2015', '2011 – 2015'))), row(L('المؤهل', 'Qualification', 'Abschluss'), val(cv.edu[0].deg, { b: true })), row(L('الجهة', 'Institution', 'Einrichtung'), val(cv.edu[0].school)),
          sec(cv.langH), row(L('اللغات', 'Languages', 'Sprachen'), val(cv.langs.map((x) => T(x)).join('، '))),
          sec(cv.skillsH), row(L('المهارات', 'Skills', 'Kenntnisse'), val(cv.skills.map((x) => T(x)).join('، '))),
        ];
        return P(logo() + s(' ') + s(L('السيرة الذاتية', 'Curriculum Vitae', 'Lebenslauf'), { sz: 13, c: '#444444' }), { mb: 6 }) + table([30, 70], rows);
      },
  });
  void N; void anchor; void pt;
}
