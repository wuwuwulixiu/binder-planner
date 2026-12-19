/* Sticker art for Binder Planner — all original, simple pastel shapes. */
(() => {
  const O = '#5b4a52'; // soft outline / face colour
  const face = (x, y, s = 1) => `
    <circle cx="${x - 7 * s}" cy="${y}" r="${2.2 * s}" fill="${O}"/><circle cx="${x + 7 * s}" cy="${y}" r="${2.2 * s}" fill="${O}"/>
    <path d="M${x - 3 * s} ${y + 4 * s} q${3 * s} ${3 * s} ${6 * s} 0" stroke="${O}" stroke-width="${1.8 * s}" fill="none" stroke-linecap="round"/>
    <ellipse cx="${x - 12 * s}" cy="${y + 5 * s}" rx="${3.2 * s}" ry="${2 * s}" fill="#f2a7a7" opacity=".7"/><ellipse cx="${x + 12 * s}" cy="${y + 5 * s}" rx="${3.2 * s}" ry="${2 * s}" fill="#f2a7a7" opacity=".7"/>`;

  const ART = {
    heart: `<path d="M50 86 C20 66 8 50 8 33 C8 20 18 11 30 11 C39 11 46 16 50 24 C54 16 61 11 70 11 C82 11 92 20 92 33 C92 50 80 66 50 86Z" fill="#f2b8b5"/><path d="M24 26 q6 -6 13 -2" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".8"/>${face(50, 44, .9)}`,
    star: `<path d="M50 7 L61 35 L91 37 L68 56 L76 86 L50 70 L24 86 L32 56 L9 37 L39 35Z" fill="#f7df8b" stroke="#ecc960" stroke-width="2" stroke-linejoin="round"/>${face(50, 50, .8)}`,
    flower: `<g fill="#f6c3cf">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="50" cy="27" rx="15" ry="20" transform="rotate(${a} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="15" fill="#f7df8b"/><circle cx="45" cy="47" r="1.8" fill="${O}"/><circle cx="55" cy="47" r="1.8" fill="${O}"/><path d="M47 53 q3 2.5 6 0" stroke="${O}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    cloud: `<path d="M24 74 C10 74 6 60 14 52 C10 38 26 30 36 36 C40 22 62 20 68 34 C80 30 94 40 88 54 C96 62 90 74 78 74Z" fill="#fff" stroke="#cfe0ef" stroke-width="3"/>${face(51, 54, 1)}`,
    sun: `<g stroke="#f2c96b" stroke-width="5" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="50" y1="8" x2="50" y2="17" transform="rotate(${a} 50 50)"/>`).join('')}</g><circle cx="50" cy="50" r="26" fill="#f9e09a"/>${face(50, 49, 1)}`,
    bow: `<path d="M50 48 C36 30 14 28 14 44 C14 60 36 60 50 50Z M50 48 C64 30 86 28 86 44 C86 60 64 60 50 50Z" fill="#f2b8c6"/><path d="M46 52 L36 82 L44 78 L48 86 L50 54Z M54 52 L64 82 L56 78 L52 86 L50 54Z" fill="#eba3b6"/><circle cx="50" cy="49" r="8" fill="#e895aa"/>`,
    coffee: `<path d="M22 40 H70 V66 C70 78 60 86 46 86 C32 86 22 78 22 66Z" fill="#f4ddd0"/><path d="M70 46 C84 46 84 66 70 66" stroke="#f4ddd0" stroke-width="6" fill="none"/><ellipse cx="46" cy="40" rx="24" ry="5" fill="#b98d77"/><path d="M46 56 c-4 -6 -12 -1 -6 5 l6 5 l6 -5 c6 -6 -2 -11 -6 -5z" fill="#ee9fa6"/><path d="M38 30 q-4 -6 0 -12 M50 30 q-4 -6 0 -12" stroke="#d9c4bb" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    bible: `<path d="M50 30 C40 22 22 22 12 26 V80 C22 76 40 76 50 84Z" fill="#fff" stroke="#d8c5bd" stroke-width="2.5"/><path d="M50 30 C60 22 78 22 88 26 V80 C78 76 60 76 50 84Z" fill="#fff" stroke="#d8c5bd" stroke-width="2.5"/><path d="M50 30 V84" stroke="#d8c5bd" stroke-width="2.5"/><path d="M69 38 V62 M61 46 H77" stroke="#e3a9a2" stroke-width="4" stroke-linecap="round"/><path d="M20 40 H40 M20 48 H40 M20 56 H38" stroke="#eadfd7" stroke-width="2.5" stroke-linecap="round"/><path d="M58 76 V94 l4 -4 l4 4 V78" fill="#e3a9a2"/>`,
    leaf: `<path d="M50 92 C50 70 52 40 70 12" stroke="#9fbf8e" stroke-width="3.5" fill="none" stroke-linecap="round"/>${[[56, 70, -40], [44, 56, 40], [60, 44, -40], [52, 30, 40], [66, 22, -40]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="13" fill="#c8ddb9" transform="rotate(${r} ${x} ${y})"/>`).join('')}`,
    rainbow: `<g fill="none" stroke-linecap="round" stroke-width="9"><path d="M14 72 A36 36 0 0 1 86 72" stroke="#f2b8b5"/><path d="M24 72 A26 26 0 0 1 76 72" stroke="#f7df8b"/><path d="M34 72 A16 16 0 0 1 66 72" stroke="#bcd8ea"/></g><circle cx="16" cy="76" r="10" fill="#fff" stroke="#e8e0f2" stroke-width="2"/><circle cx="84" cy="76" r="10" fill="#fff" stroke="#e8e0f2" stroke-width="2"/>`,
    strawberry: `<path d="M50 90 C26 78 18 54 26 40 C34 28 66 28 74 40 C82 54 74 78 50 90Z" fill="#f29b9b"/><path d="M30 34 L40 22 L46 32 L50 18 L54 32 L60 22 L70 34 C60 40 40 40 30 34Z" fill="#9fbf8e"/>${[[38, 52], [52, 48], [62, 58], [44, 66], [56, 72], [34, 62]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="1.6" ry="2.4" fill="#fde7a4"/>`).join('')}`,
    sparkles: `<path d="M40 14 C43 34 48 39 68 42 C48 45 43 50 40 70 C37 50 32 45 12 42 C32 39 37 34 40 14Z" fill="#f7df8b"/><path d="M74 56 C75.5 66 78 68.5 88 70 C78 71.5 75.5 74 74 84 C72.5 74 70 71.5 60 70 C70 68.5 72.5 66 74 56Z" fill="#f2b8c6"/><path d="M74 12 C75 18 76.5 19.5 82 20 C76.5 20.5 75 22 74 28 C73 22 71.5 20.5 66 20 C71.5 19.5 73 18 74 12Z" fill="#bcd8ea"/>`,
    cat: `<path d="M18 40 L22 12 L40 28 C46 26 54 26 60 28 L78 12 L82 40 C88 52 84 82 50 84 C16 82 12 52 18 40Z" fill="#fbf3ea" stroke="#e3cfc4" stroke-width="2.5" stroke-linejoin="round"/><path d="M25 22 L28 34 L35 29Z M75 22 L72 34 L65 29Z" fill="#f6c3cf"/>${face(50, 54, 1)}<path d="M20 58 H8 M20 64 H10 M80 58 H92 M80 64 H90" stroke="#d8c5bd" stroke-width="1.6" stroke-linecap="round"/>`,
    cherry: `<path d="M34 64 C40 40 50 22 66 12 M70 60 C66 40 64 24 66 12" stroke="#9fbf8e" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M66 12 C76 8 86 12 88 20 C78 22 70 20 66 12Z" fill="#b8d3a6"/><circle cx="32" cy="72" r="16" fill="#ec8f98"/><circle cx="70" cy="70" r="16" fill="#ec8f98"/><circle cx="26" cy="66" r="4" fill="#fff" opacity=".7"/><circle cx="64" cy="64" r="4" fill="#fff" opacity=".7"/>`,
    tulip: `<path d="M50 92 V54" stroke="#9fbf8e" stroke-width="4" stroke-linecap="round"/><path d="M50 82 C36 82 28 72 28 62 C40 62 48 70 50 80Z" fill="#b8d3a6"/><path d="M30 22 L40 32 L50 16 L60 32 L70 22 C74 44 66 58 50 58 C34 58 26 44 30 22Z" fill="#f2b8c6"/>`,
    moon: `<path d="M62 14 C40 16 24 34 24 54 C24 74 42 90 62 88 C48 82 40 68 40 52 C40 36 48 22 62 14Z" fill="#f7df8b"/><path d="M76 30 l2.5 6 l6 2.5 l-6 2.5 l-2.5 6 l-2.5 -6 l-6 -2.5 l6 -2.5Z M70 64 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 l4 -1.6Z" fill="#cdbff0"/><circle cx="34" cy="56" r="1.8" fill="${O}"/><path d="M30 64 q4 3 8 0" stroke="${O}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`,
    cross: `<path d="M44 10 H56 V34 H76 V46 H56 V90 H44 V46 H24 V34 H44Z" fill="#f3e7d6" stroke="#dcc6ac" stroke-width="2.5" stroke-linejoin="round"/><path d="M14 80 q8 -10 16 0 M70 22 q8 -10 16 0" stroke="#f2b8c6" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    dove: `<path d="M20 58 C30 40 50 36 64 44 L82 34 L76 50 C80 66 66 80 46 78 C34 77 24 70 20 58Z" fill="#fff" stroke="#d5e3ee" stroke-width="2.5" stroke-linejoin="round"/><path d="M40 52 C48 38 62 34 70 40 C62 52 52 58 40 52Z" fill="#eef4f9"/><circle cx="70" cy="46" r="2" fill="${O}"/><path d="M82 34 l8 -2 l-6 6Z" fill="#f7df8b"/><path d="M26 80 q10 4 18 -2" stroke="#9fbf8e" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  };

  const LABELS = [
    ['today ♡', '#f3cfca'], ['blessed', '#ddd4f2'], ['you got this!', '#d3e3c8'], ['pray', '#cde3f1'],
    ['rest day', '#f9d9bf'], ['yay!', '#f7e7a8'], ['important!', '#f2b8b5'], ['grateful', '#e6dccf'],
    ['deadline', '#f2c1c9'], ['self care', '#d9ead0'],
  ];
  const POSTITS = ['#fbe7a2', '#f8d3cf', '#d6e8c8', '#d3e5f3', '#e3dbf5', '#fbdcc4'];
  const WASHI = {
    stripes: (c) => `<pattern id="p" width="14" height="40" patternUnits="userSpaceOnUse"><rect width="7" height="40" fill="${c}"/></pattern>`,
    dots: (c) => `<pattern id="p" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="3" fill="${c}"/></pattern>`,
    gingham: (c) => `<pattern id="p" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="8" height="16" fill="${c}" opacity=".55"/><rect width="16" height="8" fill="${c}" opacity=".55"/></pattern>`,
    hearts: (c) => `<pattern id="p" width="22" height="20" patternUnits="userSpaceOnUse"><path d="M11 15 C5 11 4 8 4 6.5 C4 4.5 6 3 8 3 C9.4 3 10.4 4 11 5 C11.6 4 12.6 3 14 3 C16 3 18 4.5 18 6.5 C18 8 17 11 11 15Z" fill="${c}"/></pattern>`,
  };
  const WASHI_SET = [['stripes', '#f3cfca', '#fdf0ee'], ['dots', '#9fbf8e', '#eef5e8'], ['gingham', '#bcd8ea', '#f3f8fb'], ['hearts', '#e3a9a2', '#fff6f2'], ['stripes', '#f7df8b', '#fffaf0'], ['dots', '#b7a8e0', '#f4f0fb']];

  function svg(kind, ref) {
    if (kind === 'art') return `<svg viewBox="0 0 100 100" aria-hidden="true">${ART[ref] || ''}</svg>`;
    if (kind === 'label') {
      const [text, col] = LABELS[ref] || LABELS[0];
      return `<svg viewBox="0 0 200 64" aria-hidden="true"><rect x="3" y="6" width="194" height="52" rx="26" fill="${col}"/><text x="100" y="42" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="34" fill="#5b4a52">${text}</text></svg>`;
    }
    if (kind === 'washi') {
      const [pat, c, bg] = WASHI_SET[ref] || WASHI_SET[0];
      const id = 'w' + Math.random().toString(36).slice(2, 8);
      return `<svg viewBox="0 0 300 48" preserveAspectRatio="none" aria-hidden="true"><defs>${WASHI[pat](c).replace('id="p"', `id="${id}"`)}</defs>
        <path d="M4 2 L296 2 L292 9 L298 16 L292 24 L298 32 L292 40 L296 46 L4 46 L8 40 L2 32 L8 24 L2 16 L8 9Z" fill="${bg}" opacity=".9"/>
        <path d="M4 2 L296 2 L292 9 L298 16 L292 24 L298 32 L292 40 L296 46 L4 46 L8 40 L2 32 L8 24 L2 16 L8 9Z" fill="url(#${id})" opacity=".85"/></svg>`;
    }
    return '';
  }
  window.StickerArt = { ART, LABELS, POSTITS, WASHI_SET, svg };
})();
