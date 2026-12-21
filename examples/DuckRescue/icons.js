const icons = {
  book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M5 16H3V3h13v2"/>',
  play:'<path d="M8 4L21 12 8 20Z" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="5"/>',
  tv:'<rect x="2" y="4" width="20" height="14" rx="3"/><path d="M8 21h8"/>',
  audio:'<path d="M3 9h4l6-5v16l-6-5H3zm13-1q4 4 0 8m3-11q6 7 0 14"/>',
  silent:'<path d="M3 9h4l6-5v16l-6-5H3zm14 0 5 6m0-6-5 6"/>',
  scan:'<path d="M3 8V3h5m8 0h5v5m0 8v5h-5m-8 0H3v-5m4-6 5-3 5 3v5l-5 3-5-3Zm0 0 5 3 5-3m-5 3v5"/>',
  boat:'<path d="M3 13l9-4 9 4-3 6H6zM7 11V6h10v5M12 6V3m0 7v8M3 21q3-2 6 0t6 0 6 0"/>',
  crew:'<circle cx="9" cy="8" r="4"/><path d="M2 20a7 6 0 0 1 14 0m0-15a4 4 0 0 1 0 7m2 3q4 1 4 5"/>',
  close:'<path d="M6 6l12 12M18 6 6 18"/>',
  horn:'<path d="M3 10h6l9-6v16l-9-6H3zm3 5 2 5h3l-2-5M21 9q2 3 0 6"/>',
  home:'<path d="M2 11 12 3l10 8m-17-1v11h5v-7h4v7h5V10"/>',
  tilt:'<rect x="3" y="7" width="18" height="10" rx="2" transform="rotate(-30 12 12)"/><path d="M3 6l2-3h4m12 15-2 3h-4"/>',
  gold:'<path fill="#ffcf18" d="m12 2 3 6 7 1-5 5 1.4 7-6.4-3.4L5.6 21 7 14 2 9l7-1Z"/>',
  plus:'<path d="M4 12h16M12 4v16"/>',
  zoom:'<circle cx="10" cy="10" r="7"/><path d="m16 16 6 6M6 10h8"/>',
  expand:'<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>',
  shrink:'<path d="M9 3v6H3m12-6v6h6M9 21v-6H3m12 6v-6h6"/>',
  left:'<path d="m15 5-7 7 7 7"/>',
  right:'<path d="m9 5 7 7-7 7"/>',
  anchor:'<circle cx="12" cy="5" r="3"/><path d="M12 8v13m-5-10h10M3 15q2 6 9 6t9-6m-18 0 4 1m14-1-4 1"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  ok:'<path d="m4 12 5 5L20 6"/>'
};
export function icon(name) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">'+icons[name]+'</svg>';
}
