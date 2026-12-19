const NS = 'http://www.w3.org/2000/svg';

function svg(viewBox, className, markup) {
  const image = document.createElementNS(NS, 'svg');
  image.setAttribute('viewBox', viewBox);
  image.setAttribute('class', className);
  image.setAttribute('aria-hidden', 'true');
  image.setAttribute('focusable', 'false');
  // Only the fixed illustrations and icon paths in this module supply markup.
  image.innerHTML = markup;
  return image;
}

const icons = {
  today: '<path d="M3 10.5 12 3l9 7.5M5.5 9v11.5h13V9M9.5 20.5v-5a2.5 2.5 0 0 1 5 0v5"/>',
  sprout: '<path d="M12 20.5v-8M12 15C7 15 4.5 12.5 4 7c4.5 0 7.5 2 8 6m0-1c0-5.5 3-8 8-8-.1 5.5-3.5 8-8 8M7.5 21h9"/>',
  track: '<path d="M8.5 4.5H6a2 2 0 0 0-2 2v13A2 2 0 0 0 6 21h12a2 2 0 0 0 2-1.5v-13a2 2 0 0 0-2-2h-2.5M9 3h6v4H9zM7.5 14h2.75l1.5-3.5 2.25 6 1.25-2.5h1.75"/>',
  safe: '<path d="M12 2.75c3 2 5.4 2.9 8 3.25v6c0 4.2-3.5 7.4-8 9.25C7.5 19.4 4 16.2 4 12V6c2.6-.35 5-1.25 8-3.25Zm-3.4 9.25 2.2 2.2 4.6-4.6"/>',
  plan: '<rect x="4" y="5" width="16" height="16" rx="2.5"/><path d="M8 3v4m8-4v4M4 10h16m-11 6 2 2 4-4"/>',
  flower: '<path d="M12 5.4c2.7-4.4 7.9-1.5 6 2.9 4.9.4 5 6.3.3 7.2 2.1 4.7-3 7.3-6.3 3.3-3.3 4-8.4 1.4-6.3-3.3-4.7-.9-4.6-6.8.3-7.2-1.9-4.4 3.3-7.3 6-2.9Z"/><circle cx="12" cy="12" r="2.3"/>',
  settings: '<path d="m10 3-.6 2.5-2 .9-2.2-.9-1.7 2.9 1.9 1.7v2.3L3.5 14l1.7 2.9 2.2-.8 2 1L10 20h3.5l.6-2.9 2-1 2.2.8L20 14l-1.9-1.6v-2.3L20 8.4l-1.7-2.9-2.2.9-2-.9-.6-2.5Z"/><circle cx="11.75" cy="11.6" r="3"/>',
  tape: '<rect x="3.5" y="8" width="17" height="8" rx="1"/><path d="M7.5 8v3m4-3v4m4-4v3"/>',
  weight: '<path d="M7 8h10l3 11H4L7 8Z"/><circle cx="12" cy="5.5" r="2.5"/>',
  sac: '<circle cx="12" cy="12" r="8.5"/><circle cx="13.5" cy="13" r="1.5" fill="currentColor" stroke="none"/>',
  grow: '<path d="M12 20V4m-5 5 5-5 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.75"/><path d="m15 15 4.5 4.5"/>',
  'safe-ok': '<circle cx="12" cy="12" r="9"/><path d="m8 12 2.7 2.7 5.3-5.3"/>',
  'safe-limit': '<path d="M11 4.7a1.15 1.15 0 0 1 2 0l7.3 12.9a1.15 1.15 0 0 1-1 1.7H4.7a1.15 1.15 0 0 1-1-1.7Zm1 5v4m0 2.5v.2"/>',
  'safe-ask': '<path d="m12 2.8 9.2 9.2-9.2 9.2L2.8 12ZM9.8 10a2.25 2.25 0 1 1 4 1.45c-.9 1.05-1.8.8-1.8 2.15m0 2.6v.1"/>',
  'safe-skip': '<rect x="4.5" y="4.5" width="15" height="15" rx="2.5"/><path d="M10 9v6m4-6v6"/>',
  'safe-avoid': '<path d="M8.4 3.5h7.2l4.9 4.9v7.2l-4.9 4.9H8.4l-4.9-4.9V8.4ZM9 9l6 6m0-6-6 6"/>',
  left: '<path d="m14 5-7 7 7 7"/>',
  right: '<path d="m10 5 7 7-7 7"/>',
  camera: '<path d="M5 7h3l1.5-2h5L16 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13.5" r="3.5"/>',
  play: '<path d="M8 5v14l11-7Z" fill="currentColor"/>',
  pause: '<path d="M9 6v12m6-12v12" stroke-width="2.5"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  minus: '<path d="M6 12h12"/>',
  heart: '<path d="M12 20s-8.5-5.3-8.5-10.2a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.4C20.5 14.7 12 20 12 20Z"/>',
  brain: '<path d="M12 6a3.2 3.2 0 0 0-6.2-1.1A4 4 0 0 0 4 11.2a4 4 0 0 0 2 6.3 3.1 3.1 0 0 0 6-.5V6Zm0 0a3.2 3.2 0 0 1 6.2-1.1 4 4 0 0 1 1.8 6.3 4 4 0 0 1-2 6.3 3.1 3.1 0 0 1-6-.5M4 11.2c1.7-.9 3.5.1 4 1.8m12-1.8c-1.7-.9-3.5.1-4 1.8M6 5c0 1 .6 2 1.5 2.5M18 5c0 1-.6 2-1.5 2.5"/>',
  eye: '<path d="M2.5 12s3.8-5.2 9.5-5.2 9.5 5.2 9.5 5.2-3.8 5.2-9.5 5.2S2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.2"/>',
  ear: '<path d="M6 9a6 6 0 0 1 12 0c0 3-1.5 4.3-3.2 5.8C12.9 16.4 13.5 21 10 21a3 3 0 0 1-3-3m3-9a2 2 0 1 1 4 0c0 2-3 2.6-3 5.2"/>',
  hand: '<path d="M7 13V6.5a1.4 1.4 0 0 1 2.8 0V11 4.5a1.4 1.4 0 0 1 2.8 0V11 5.5a1.4 1.4 0 0 1 2.8 0V12 8a1.4 1.4 0 0 1 2.8 0v7.5a5.5 5.5 0 0 1-5.5 5.5H11a5 5 0 0 1-4-2l-3.2-4.4a1.5 1.5 0 0 1 2.3-1.9L8 15"/>',
  bone: '<path d="m8 14 6-6a2.4 2.4 0 1 1 3.9-2.4A2.4 2.4 0 1 1 16 10l-6 6a2.4 2.4 0 1 1-3.9 2.4A2.4 2.4 0 1 1 8 14Z"/>',
  lungs: '<path d="M12 3.5v6m-3 2 3-2 3 2M9 7c-2.2-1.6-5.7 3.2-6.1 9.3-.3 3.2 1.5 4.2 4.6 2.5L9 18V7Zm6 0c2.2-1.6 5.7 3.2 6.1 9.3.3 3.2-1.5 4.2-4.6 2.5L15 18V7Z"/>',
  move: '<path d="M3 10a5 5 0 0 1 8.3-2.3L13 9.5m-4 0h4v-4m8 8.5a5 5 0 0 1-8.3 2.3L11 14.5m4 0h-4v4"/>',
  sleep: '<path d="M13 3.5A8.7 8.7 0 1 0 20.5 16a8.7 8.7 0 0 1-7.5-12.5Zm5 1v5m-2.5-2.5h5"/>',
  leaf: '<path d="M20.5 3.5c-8.8 0-14 3.5-14 9a4.9 4.9 0 0 0 5 5c5.5 0 9-5.2 9-14ZM4 20l10-10"/>',
};

export function icon(name) {
  return svg('0 0 24 24', 'icon', icons[name]);
}

export function kickCardArt() {
  return svg('0 0 52 52', 'kick-card-art', `
    <circle cx="26" cy="26" r="25" fill="#eee0f4"/>
    <path d="M26 29c-1 5-2 10-1 16" fill="none" stroke="#718056" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M25 41c-6 1-11-2-12-7 6-1 10 2 12 7Zm0 0c1-5 5-8 10-8-1 5-5 8-10 8Z" fill="#b4bf92" stroke="#718056" stroke-width="1.2"/>
    <path d="M25 12c3-6 10-4 10 3 7-1 10 6 4 10 3 6-2 11-8 7-3 6-10 6-12 0-7 3-12-3-8-8-5-4-2-11 5-10 0-6 7-8 9-2Z" fill="#fff3db" stroke="#a378aa" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M25 27c-2-2-6-4-6-7 0-3 4-4 6-1 2-3 6-2 6 1 0 3-4 6-6 7Z" fill="#b8719a" stroke="#864969" stroke-width="1.1" stroke-linejoin="round"/>
  `);
}

export function contractionCardArt() {
  return svg('0 0 52 52', 'kick-card-art', `
    <circle cx="26" cy="26" r="25" fill="#eee0f4"/>
    <path d="M23 14v-4m11 8 3-3" fill="none" stroke="#79548d" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="18.5" y="6.5" width="9" height="4.5" rx="1.6" fill="#c8acda" stroke="#79548d" stroke-width="1.5"/>
    <circle cx="23" cy="28" r="14" fill="#d8c0e5" stroke="#79548d" stroke-width="1.6"/>
    <circle cx="23" cy="28" r="10.5" fill="#fff3db" stroke="#a583b2" stroke-width="1.2"/>
    <path d="M23 21v7l4 3m-4 4v1m-7-8h-1m16 0h-1" fill="none" stroke="#79548d" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30 46c6-3 11-10 13-19" fill="none" stroke="#718056" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M36 41c-4-1-5-5-4-8 4 1 6 4 4 8Zm3-3c2-4 5-5 9-4-2 4-5 6-9 4Zm3-9c-2-3-1-6 2-8 2 4 1 7-2 8Z" fill="#b4bf92" stroke="#718056" stroke-width="1.1" stroke-linejoin="round"/>
  `);
}

export function kickFlower(count, finished = false) {
  const petals = Array.from({ length: 10 }, (_, index) => {
    const filled = index < count;
    return `<g transform="rotate(${index * 36} 110 110)">
      <path d="M110 61c-11-6-22-19-22-33 0-13 10-21 22-21s22 8 22 21c0 14-11 27-22 33Z" fill="${filled ? '#573073' : 'none'}" stroke="#573073" stroke-width="2" stroke-linejoin="round"/>
      ${filled ? '<path d="M110 49c-4-6-7-13-7-21" fill="none" stroke="#bc9bcd" stroke-width="1.5" stroke-linecap="round"/>' : ''}
    </g>`;
  });
  const check = '<path d="m89 110 14 14 28-28" fill="none" stroke="#573073" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>';
  return svg('0 0 220 220', 'kick-flower-art', `
    <circle cx="110" cy="110" r="109" fill="#f3e8f6" stroke="#d8c5e3" stroke-width="1.5"/>
    ${petals.join('')}
    <circle cx="110" cy="110" r="51" fill="#fff9f0" stroke="#cbb2d8" stroke-width="1.5"/>
    ${finished ? check : ''}
  `);
}

export function photoReminderArt() {
  return svg('0 0 64 60', 'bump-reminder-art', `
    <path d="M4 34C3 20 15 11 30 10c17-1 29 8 29 23 0 13-9 21-26 22C16 55 5 48 4 34Z" fill="#efe2f3"/>
    <path d="M43 35c6-8 10-20 13-30m-6 19c-2-5-4-7-8-9" fill="none" stroke="#87946c" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M55 10c-2-4 0-7 3-9 2 3 0 7-3 9Zm-2 7c-4-1-6-4-5-7 4 1 6 4 5 7Zm0 0c2-4 5-6 9-5-1 4-5 6-9 5Zm-4 8c-4-1-7-4-7-8 4 1 7 4 7 8Zm1-1c2-4 5-5 9-4-2 4-5 5-9 4Z" fill="#a57eb8"/>
    <path d="M13 25h6l3.5-6h10l3.5 6h7a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V29a4 4 0 0 1 4-4Z" fill="#d8c1e4" stroke="#77568c" stroke-width="1.5"/>
    <circle cx="28" cy="37" r="8" fill="#fff6eb" stroke="#77568c" stroke-width="1.5"/>
    <circle cx="28" cy="37" r="4.2" fill="#ad90c0"/>
    <path d="M39 30h3m-29 0h3" stroke="#77568c" stroke-width="1.5" stroke-linecap="round"/>
  `);
}

export function bumpEmptyArt() {
  return svg('0 0 180 158', 'bump-empty-art', `
    <path d="M24 89C20 55 47 24 88 23c40-1 68 23 68 57 0 31-27 58-68 59-39 1-61-17-64-50Z" fill="#efe1ef"/>
    <ellipse cx="94" cy="130" rx="46" ry="6" fill="#e2cfdf"/>
    <rect x="51" y="36" width="72" height="86" rx="6" transform="rotate(-12 87 79)" fill="#f0dce8" stroke="#ae91b7"/>
    <g transform="rotate(9 98 84)">
      <rect x="61" y="40" width="74" height="88" rx="6" fill="#fff8ee" stroke="#ae91b7"/>
      <rect x="68" y="47" width="60" height="61" rx="3" fill="#e6d6ec"/>
      <path d="M98 98c0-10 1-18 6-29m-5 19c-8 0-13-4-15-10 7 0 13 4 15 10Zm1-7c3-8 9-11 15-11-2 7-7 11-15 11Z" fill="#a8b18a" stroke="#77865e" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M104 71c-3-4-2-9 2-12 3 4 2 9-2 12Z" fill="#b18ac6"/>
    </g>
    <path d="M35 47v12m-6-6h12m107 45v12m-6-6h12" stroke="#aa82bb" stroke-width="1.6" stroke-linecap="round"/>
  `);
}

export function sprout() {
  return svg('0 0 108 114', 'sprout-art', `
    <path d="M54 51c.2-9 0-16 5-23" fill="none" stroke="#5c704c" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M54 36C38 40 25 31 22 15c15-4 30 3 32 21Z" fill="#aab98c" stroke="#66754f" stroke-width="1.6"/>
    <path d="M54 36c1-14 15-25 31-24-1 14-13 25-31 24Z" fill="#c1ce97" stroke="#66754f" stroke-width="1.6"/>
    <path d="M55 45c22 0 41 16 41 35 0 18-17 28-41 28S12 98 12 81c0-18 19-36 43-36Z" fill="#fff0d7" stroke="#674768" stroke-width="2"/>
    <path d="M18 87c6 11 22 15 37 15 17 0 31-5 38-16-2.8 14-17.9 21-38 21S22 101 18 87Z" fill="#e5b9c6" opacity=".62"/>
    <path d="M28 65c4-5 10-8 16-9" fill="none" stroke="#fffaf4" stroke-width="2.7" stroke-linecap="round"/>
    <ellipse cx="32" cy="82" rx="7.8" ry="4.6" fill="#e6a1ae"/>
    <ellipse cx="77" cy="82" rx="7.8" ry="4.6" fill="#e6a1ae"/>
    <path d="M32 74q4.5 4.2 10 0m24 0q4.5 4.2 10 0m-27 7q5.5 6 11 0" fill="none" stroke="#61445e" stroke-width="2.05" stroke-linecap="round"/>
  `);
}

const stem = '<path d="M29 61c3-9 4-16 4-26h3c0 10-1 19-4 26Zm3-10c-9-1-14-6-15-13 8 1 13 6 15 13Zm2 3c2-8 8-12 15-13-3 7-8 12-15 13Z" fill="#909d74"/>';

function petals(fill, center) {
  return `<g fill="${fill}"><ellipse cx="34" cy="17" rx="6.5" ry="11"/>
    <ellipse cx="34" cy="37" rx="6.5" ry="11"/>
    <ellipse cx="25" cy="22" rx="11" ry="6.5" transform="rotate(30 25 22)"/>
    <ellipse cx="43" cy="22" rx="11" ry="6.5" transform="rotate(-30 43 22)"/>
    <ellipse cx="25" cy="32" rx="11" ry="6.5" transform="rotate(-30 25 32)"/>
    <ellipse cx="43" cy="32" rx="11" ry="6.5" transform="rotate(30 43 32)"/></g>
    <circle cx="34" cy="27" r="7" fill="${center}"/>`;
}

export function daisy() {
  return svg('10 3 48 61', 'daisy-art', `${stem}${petals('#ffecca', '#d5a063')}`);
}

export function checklistDaisy() {
  return svg('0 0 63 70', 'daisy-art', `
    <path d="M24 67c5-10 8-19 8-35m-5 28c-6-2-12-7-12-13 7 2 12 5 12 13Zm2-7c5-7 10-10 17-10-3 6-9 10-17 10Z" stroke="#788663" stroke-width="1.3" fill="#b5bb98" stroke-linecap="round"/>
    <path d="M29 24C19 18 21 7 26 6c5-1 8 5 7 13 5-10 13-11 16-6 3 4-2 9-9 13 12-3 18 1 17 6-1 6-10 7-19 3 7 7 7 15 1 17-5 2-9-6-9-15-4 10-12 12-16 8-3-4 3-11 11-14-11 2-19-3-17-8 2-5 12-5 21 1Z" fill="#fff0d8"/>
    <path d="M27 21l3 5m8-5-3 5m9 5-6-1m-3 10-1-5m-12 3 5-4m-4-6 4 1" stroke="#d8bbba" stroke-width="1" stroke-linecap="round"/>
    <path d="M38 29c0 4-3 7-7 7s-6-3-6-6c0-4 3-7 7-7 3 0 6 3 6 6Z" fill="#d9a95f"/>
    <path d="M29 28h.2m4-1h.2m-.1 5h.2m-4 .1h.2" stroke="#a3744d" stroke-width="1.3" stroke-linecap="round"/>
  `);
}

export function flowers() {
  return svg('0 0 142 90', 'header-art', `
    <g transform="translate(1 29) scale(.78) rotate(-15 34 55)">${stem}${petals('#f4d4dd', '#a66a94')}</g>
    <g transform="translate(40 8)">${stem}${petals('#fff0d6', '#ce9b5d')}</g>
    <g transform="translate(91 21) scale(.77) rotate(13 34 55)">${stem}${petals('#bd99d4', '#81509e')}</g>
  `);
}

export function lavenderSprig() {
  return svg('0 0 44 83', 'lavender-art', `
    <path d="M15 80C23 64 29 43 28 9" fill="none" stroke="#82936f" stroke-width="1.5" stroke-linecap="round"/>
    <path d="M23 60C13 59 7 52 4 44c10 4 16 10 19 16Zm2-9c4-10 10-15 17-16-3 8-9 14-17 16ZM19 70C9 69 5 65 2 58c8 2 14 5 17 12Z"
      fill="#aab890"/>
    <path d="M28 13c-6-4-7-9-4-12 5 2 7 7 4 12Zm0 8c0-6 4-10 9-11 0 6-3 10-9 11Zm0 7c-7 0-12-5-12-10 7 0 11 4 12 10Zm-1 5c2-7 8-9 13-8-2 6-7 9-13 8Z"
      fill="#b998cc"/>
    <path d="M26 38c-8 0-13-4-14-10 7 1 12 5 14 10Zm-2 9c2-7 7-10 13-11-1 6-6 10-13 11Zm0-2c-8 0-13-4-14-9 7 0 12 3 14 9Z"
      fill="#9f74b5"/>
  `);
}

export function milestoneVine() {
  return svg('0 0 37 213', 'milestone-vine', `
    <path d="M17 208c6-30-10-49-5-76s15-34 13-57S13 39 17 17"
      fill="none" stroke="#82936f" stroke-width="1.7" stroke-linecap="round"/>
    <path d="M20 183c3-10 9-15 15-16-1 7-7 14-15 16Zm-3-13c-9-4-12-12-12-21 8 5 12 12 12 21Zm-3-36c2-10 8-15 15-17-1 8-7 15-15 17Zm7-30c-9-2-14-8-16-16 8 2 14 7 16 16Zm4-22c7-6 9-13 8-20-6 5-9 12-8 20Zm-4-27c-8-2-13-8-14-15 7 2 13 7 14 15Z"
      fill="#aab890"/>
    <g transform="translate(-2 1) scale(.56)">${petals('#ffecca', '#d5a063')}</g>
  `);
}

const faces = [
  ['#d9bce8', 'M24 23l5 2m10 0 5-2M29 35q5-7 10 0', 'M23 30q-4 5 0 6 4-1 0-6', '#9275b4'],
  ['#e8bfd2', 'M25 24v2m18-2v2M29 35q5-5 10 0'],
  ['#cbd6ae', 'M25 24v2m18-2v2M30 33h8'],
  ['#efc5d1', 'M25 24v2m18-2v2M29 30q5 7 10 0', 'M22 31h2m20 0h2', '#cb7e9f'],
  ['#f2d990', 'M23 26q2-5 5 0m12 0q3-5 5 0M28 31h12q-1 7-6 7t-6-7Z', 'M21 31h2m22 0h2', '#cb7e9f'],
];

export function moodFlower(index) {
  const [fill, face, detail = '', color = 'none'] = faces[index];
  return svg('8 0 52 55', 'mood-art', `
    <path d="M34 9c8-8 18-1 16 8 12 1 12 15 2 19 2 11-11 16-18 8-7 8-20 3-18-8-10-4-10-18 2-19C16 8 26 1 34 9Z"
      fill="${fill}" stroke="#866698" stroke-width="1.5"/>
    <circle cx="34" cy="27.5" r="15" fill="#fff3d8"/>
    <path d="${face}" fill="none" stroke="#594060" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${detail}" fill="${color}" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>
  `);
}

export function illustratedScan() {
  return svg('0 0 304 86', 'scan-art', `
    <path d="M15 26V15h11m252 0h11v11m0 34v11h-11M26 71H15V60" fill="none" stroke="#cbb1df" stroke-width="1.4"/>
    <path d="M152 8 96 64q56 33 112 0Z" fill="#5f4074" stroke="#ae8bc5" stroke-width="1.3"/>
    <path d="M109 52q43 25 86 0m-74-13q31 20 62 0" fill="none" stroke="#b499c7" stroke-dasharray="3 3"/>
    <path d="M152 66c0-7 1-16 6-24m-5 12c-12 0-19-7-19-15 10-1 19 6 19 15Zm1-3c0-12 7-17 17-17-2 11-8 16-17 17Z"
      fill="#c7d2aa" stroke="#f4edcc" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M55 34v10m-5-5h10m188 3v10m-5-5h10" stroke="#cbb1df" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="61" cy="58" r="1.5" fill="#cbb1df"/><circle cx="244" cy="26" r="1.5" fill="#cbb1df"/>
  `);
}

export function progressRing(progress) {
  const ring = svg('0 0 110 110', 'ring-art', `
    <circle class="ring-track" cx="55" cy="55" r="50"/>
    <circle class="ring-progress" cx="55" cy="55" r="50" pathLength="100" transform="rotate(-90 55 55)"/>
  `);
  const arc = ring.querySelector('.ring-progress');
  arc.setAttribute('stroke-dasharray', `${progress * 100} 100`);
  if (!progress) arc.setAttribute('visibility', 'hidden');
  return ring;
}

function dimensionBracket(x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return `<path class="dimension-bracket" d="M0 0h${length}M0 -3v6M${length} -3v6"
    transform="translate(${x1} ${y1}) rotate(${angle})"
    fill="none" stroke="#573073" stroke-width="1.65" stroke-linecap="round"/>`;
}

function coin(fill, detail, center) {
  return `<circle cx="56" cy="57" r="39" fill="${fill}" stroke="#674768" stroke-width="2.5"/>
    <circle cx="56" cy="57" r="32" fill="none" stroke="${detail}" stroke-width="2"/>${center}
    ${dimensionBracket(17, 104, 95, 104)}`;
}

function battery(label, width, fill) {
  const left = (112 - width) / 2;
  return `<g stroke="#674768" stroke-width="2.4"><rect x="48" y="10" width="16" height="11" rx="3" fill="#f2e2f2"/>
    <rect x="${left}" y="17" width="${width}" height="83" rx="7" fill="${fill}"/>
    <path d="M${left + 1} 39h${width - 2}"/></g>
    <path d="M51 28h10m-5-5v10" stroke="#674768" stroke-width="2" stroke-linecap="round"/>
    <text x="56" y="73" text-anchor="middle" font-family="sans-serif" font-size="13" font-weight="700" fill="#553564">${label}</text>`;
}

function sodaCan(detail = '') {
  return `<g transform="rotate(-10 56 56)" stroke="#674768" stroke-width="2.4">
    <path d="M31 29c0-8 6-13 13-13h24c7 0 13 5 13 13v60c0 7-6 10-14 10H45c-8 0-14-3-14-10Z" fill="#d6bcdf"/>
    <path d="M32 43h48v37H32Z" fill="#ecc5d1" stroke="none"/>
    <ellipse cx="56" cy="24" rx="24" ry="8" fill="#e9deeb"/><ellipse cx="57" cy="24" rx="7" ry="2.5" fill="#bcabc5" stroke-width="1.5"/>
    <path d="M43 67c8-10 18-10 26-14" fill="none" stroke="#a273a6" stroke-linecap="round"/>
    ${detail}</g>`;
}

function stitchedBall(fill, seams) {
  return `<circle cx="56" cy="56" r="39" fill="${fill}" stroke="#674768" stroke-width="2.5"/>
    <path d="M33 36a30 30 0 0 1 25-11" fill="none" stroke="#fff4df" stroke-width="3" stroke-linecap="round"/>
    <g fill="none" stroke="${seams}" stroke-width="1.9" stroke-linecap="round">
      <path d="M31 30c18 13 18 39 0 52m50-52c-18 13-18 39 0 52"/>
      <path d="m34 40 7-4m-2 13 7-2m-7 11 7 1m-9 7 7 3m-11 4 6 5m32-42 7 4m-12 7 7 2m-7 10 7-1m-5 11 7-3m-2 12 6-5"/>
    </g>`;
}

function paperBag(label, fill, accent) {
  return `<g stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <path d="M32 21h47l1 17 9 53-8 11H29l-6-11 8-53Z" fill="${fill}"/>
    <path d="M32 21h47v11H32Z" fill="${accent}"/>
    <path d="M29 93h52m-49-5 4-38m43 38-4-38" fill="none" stroke="#674768" stroke-opacity=".38"/>
    <rect x="36" y="49" width="40" height="27" rx="5" fill="#fff4df" stroke-width="1.4"/>
    <text x="56" y="66" text-anchor="middle" font-family="sans-serif" font-size="10" font-weight="700"
      fill="#553564" stroke="none">${label}</text>
  </g>`;
}

const objects = {
  nickel: `<path d="M14 52h84v12c0 12-20 21-42 21s-42-9-42-21Z" fill="#bfb4ca" stroke="#674768" stroke-width="2.5"/>
    <ellipse cx="56" cy="51" rx="42" ry="19" fill="#e4dbea" stroke="#674768" stroke-width="2.5"/>
    <ellipse cx="56" cy="51" rx="32" ry="12" fill="none" stroke="#a18aae" stroke-width="2"/>
    ${dimensionBracket(105, 51, 105, 64)}`,
  eraser: `<g transform="rotate(33 56 56)" stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <path d="M43 24h26v58l-13 18-13-18Z" fill="#f4cf86"/><path d="M43 82h26l-13 18Z" fill="#f3e4cc"/>
    <path d="M51 93h10l-5 7Z" fill="#674768"/><rect x="43" y="10" width="26" height="25" rx="6" fill="#e6a3b7"/>
    <path d="M43 29h26v12H43Z" fill="#d7c9df"/>
    ${dimensionBracket(43, 4, 69, 4)}</g>`,
  brick: `<g stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <path d="m16 49 55-17 26 15v28L43 92 16 76Z" fill="#d9b9e5"/>
    <path d="m16 49 27 16 54-18m-54 18v27" fill="none"/>
    <g fill="#ebd6f1"><ellipse cx="45" cy="47" rx="12" ry="6"/><ellipse cx="66" cy="40" rx="12" ry="6"/>
    <ellipse cx="59" cy="56" rx="11" ry="6"/><ellipse cx="80" cy="49" rx="11" ry="6"/></g></g>
    ${dimensionBracket(11, 84, 38, 100)}`,
  aaa: `${battery('AAA', 36, '#dfc7ee')}${dimensionBracket(38, 107, 74, 107)}`,
  die: `<rect x="19" y="20" width="74" height="74" rx="14" fill="#d9c3ed" stroke="#674768" stroke-width="2.7"/>
    <path d="M28 35a8 8 0 0 1 8-7h39" fill="none" stroke="#f2e6f8" stroke-width="2.5" stroke-linecap="round"/>
    <g fill="#79578d"><circle cx="37" cy="40" r="5"/><circle cx="75" cy="40" r="5"/><circle cx="56" cy="57" r="5"/>
    <circle cx="37" cy="74" r="5"/><circle cx="75" cy="74" r="5"/></g>
    ${dimensionBracket(19, 102, 93, 102)}`,
  penny: coin('#e8ba9d', '#b77a6a', '<text x="56" y="64" text-anchor="middle" font-size="21" font-family="Georgia, serif" fill="#7f4846">1¢</text>'),
  quarter: coin('#e0d9e8', '#a791b3', '<text x="56" y="64" text-anchor="middle" font-size="21" font-family="Georgia, serif" fill="#644c76">25¢</text>'),
  clip: `<g transform="rotate(29 56 56)" fill="none" stroke-linecap="round">
    <path d="M61 37v37a9 9 0 0 1-18 0V32a15 15 0 0 1 30 0v43a21 21 0 0 1-42 0V38" stroke="#674768" stroke-width="8.5"/>
    <path d="M61 37v37a9 9 0 0 1-18 0V32a15 15 0 0 1 30 0v43a21 21 0 0 1-42 0V38" stroke="#c7a5df" stroke-width="4.7"/></g>`,
  golf: `<circle cx="56" cy="57" r="40" fill="#fff0de" stroke="#674768" stroke-width="2.5"/>
    <path d="M84 74a32 32 0 0 1-47 11" fill="none" stroke="#dfcbdc" stroke-width="4" stroke-linecap="round"/>
    <g fill="#d9c5da"><circle cx="56" cy="35" r="3"/><circle cx="71" cy="45" r="3"/><circle cx="41" cy="45" r="3"/>
    <circle cx="56" cy="55" r="3"/><circle cx="76" cy="62" r="3"/><circle cx="36" cy="62" r="3"/>
    <circle cx="48" cy="71" r="3"/><circle cx="64" cy="71" r="3"/></g>
    ${dimensionBracket(16, 105, 96, 105)}`,
  aa: battery('AA', 45, '#c3ceaa'),
  balm: `<g transform="rotate(-18 56 56)" stroke="#674768" stroke-width="2.4">
    <rect x="38" y="12" width="36" height="88" rx="9" fill="#edc4d0"/>
    <path d="M38 36h36m-36 50h36" fill="none"/><path d="M42 46h28v30H42Z" fill="#fff2de" stroke="none"/>
    <path d="M48 58h16m-12 7h8" stroke="#a66e8d" stroke-linecap="round"/></g>`,
  card: `<g transform="rotate(-13 56 56)" stroke="#674768" stroke-width="2.5">
    <rect x="11" y="27" width="90" height="58" rx="9" fill="#d9c3ed"/>
    <path d="M12 39h88v12H12Z" fill="#926ca7" stroke="none"/>
    <rect x="69" y="61" width="17" height="12" rx="3" fill="#f9e6b5" stroke="#a28779" stroke-width="1.5"/>
    <path d="M24 68h24" stroke-linecap="round"/></g>`,
  mouse: `<g transform="rotate(12 56 56)" stroke="#674768" stroke-width="2.4">
    <path d="M56 12c18 0 29 10 29 29v29c0 20-11 30-29 30S27 90 27 70V41c0-19 11-29 29-29Z" fill="#dcc4ed"/>
    <path d="M28 49c18 7 38 7 56 0M56 13v40" fill="none"/>
    <rect x="52" y="26" width="8" height="16" rx="4" fill="#a982bc"/>
    <path d="M66 90c6-2 10-7 12-12" fill="none" stroke="#f6eafa" stroke-linecap="round"/></g>`,
  can: sodaCan(dimensionBracket(90, 16, 90, 99)),
  baseball: stitchedBall('#fff0db', '#b96b79'),
  softball: stitchedBall('#efd58c', '#a5647c'),
  sodacan: sodaCan(),
  soccer: `<circle cx="56" cy="56" r="39" fill="#fff0df" stroke="#674768" stroke-width="2.5"/>
    <path d="m56 43 13 9-5 15H48l-5-15Z" fill="#9071a5" stroke="#674768" stroke-width="1.65"/>
    <path d="M56 43V30m13 22 13-5M64 67l7 11M48 67l-7 11m2-26-13-5"
      fill="none" stroke="#674768" stroke-width="1.7"/>
    <path d="M43 20q13-4 26 0l-5 8-8 4-8-4Zm50 25q3 10 1 19l-8-5-5-12 6-8ZM79 86q-9 7-19 8l2-9 9-8 9 1Zm-46 0q9 7 19 8l-2-9-9-8-9 1ZM19 45q-3 10-1 19l8-5 5-12-6-8Z"
      fill="#9071a5"/>`,
  basketball: `<circle cx="56" cy="56" r="39" fill="#ecb687" stroke="#674768" stroke-width="2.5"/>
    <g transform="rotate(-24 56 56)" fill="none" stroke="#7f5166" stroke-width="2.1">
      <path d="M17 56h78M56 17v78M29 28c15 12 15 44 0 56m54-56c-15 12-15 44 0 56"/>
    </g>
    <path d="M30 46c2-7 6-12 13-16" fill="none" stroke="#f8d4a8" stroke-width="2.3" stroke-linecap="round"/>`,
  waterbottle: `<g transform="rotate(9 56 56)" stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <rect x="45" y="9" width="22" height="12" rx="3" fill="#9e82bd"/>
    <path d="M46 21h20v8c0 5 12 9 12 19v44a9 9 0 0 1-9 9H43a9 9 0 0 1-9-9V48c0-10 12-14 12-19Z" fill="#c5dbe5"/>
    <path d="M35 54c14-4 28-4 42 0v18c-14-4-28-4-42 0Z" fill="#e6cdf0" stroke="none"/>
    <path d="M56 55c-3 4-5 6-5 9a5 5 0 0 0 10 0c0-3-2-5-5-9Z" fill="#80a7bf" stroke="none"/>
    <path d="M43 79q13-4 26 0m-26 9q13-4 26 0M43 44v5" fill="none" stroke="#f1f5f5" stroke-linecap="round"/>
  </g>`,
  apples: `<g stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <path d="M44 40V26a12 12 0 0 1 24 0v14" fill="none"/>
    <path d="M20 35h72l-2 61H22Z" fill="#e9d1aa"/>
    <rect x="33" y="47" width="46" height="37" rx="8" fill="#fff0d9" stroke="none"/>
    <path d="M48 60c-8-6-16 0-12 11 2 6 7 9 12 7 5 2 10-1 12-7 4-11-4-17-12-11Z" fill="#d990a3" stroke-width="1.6"/>
    <path d="M64 58c-6-6-14-1-12 8 1 6 6 10 11 9 5 2 9-1 12-7 4-9-4-15-11-10Z" fill="#e4a0a9" stroke-width="1.6"/>
    <path d="M48 60c0-6 3-8 8-8-1 5-4 7-8 8Zm16-2c-1-5 2-8 7-9 0 5-3 8-7 9Z" fill="#9fb483" stroke="none"/>
    <path d="M25 42h62m-61 48h60" fill="none" stroke="#b69483" stroke-width="1.5"/>
  </g>`,
  sugar: paperBag('SUGAR', '#ead2ea', '#c9a6dc'),
  flour: paperBag('FLOUR', '#f1d9b4', '#d1b890'),
  soda3l: `<g stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <rect x="44" y="8" width="24" height="13" rx="3" fill="#ba89b7"/>
    <path d="M46 21h20v10c0 7 22 12 22 31v29c0 8-5 12-13 12H37c-8 0-13-4-13-12V62c0-19 22-24 22-31Z" fill="#a27983"/>
    <path d="M26 61q30-10 60 0v22q-30-10-60 0Z" fill="#efc6d5" stroke="none"/>
    <path d="M44 73q8-9 19-9m-4 10 9-5" fill="none" stroke="#a05f90" stroke-linecap="round"/>
    <path d="M37 50c4-5 7-6 12-8" fill="none" stroke="#e7bfc0" stroke-linecap="round"/>
  </g>`,
  milk: `<g stroke="#674768" stroke-width="2.4" stroke-linejoin="round">
    <rect x="35" y="9" width="28" height="13" rx="3" fill="#9aafcc"/>
    <path d="M36 22h26l17 12c9 6 12 10 12 21v37a9 9 0 0 1-9 9H30a9 9 0 0 1-9-9V53c0-12 10-16 15-23Zm31 18v16h12V51c0-5-6-8-12-11Z"
      fill="#fff1dc" fill-rule="evenodd"/>
    <rect x="31" y="62" width="48" height="27" rx="6" fill="#c7d8e8" stroke="none"/>
    <path d="M45 79c7-9 15-9 21-2" fill="none" stroke="#7c92b4" stroke-linecap="round"/>
  </g>`,
};

export function comparisonArt(name) {
  return svg('0 0 112 112', 'comparison-object', objects[name]);
}
