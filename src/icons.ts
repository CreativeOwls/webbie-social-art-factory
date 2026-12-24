const iconPaths: Record<string,string> = {
  lobby:'<path d="M3 21h18M5 18V9l7-5 7 5v9M9 18v-6a3 3 0 0 1 6 0v6"/>',
  frames:'<rect x="6" y="6" width="14" height="15" rx="2"/><path d="M16 3H5a2 2 0 0 0-2 2v12m6-1 3-3 2 2 2-2 2 3"/><circle cx="11" cy="10" r="1"/>',
  user:'<circle cx="12" cy="7.5" r="3.5"/><path d="M4 21v-2c0-3.6 3.6-5.5 8-5.5s8 1.9 8 5.5v2"/>',
  soundOff:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  soundOn:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  play:'<path fill="currentColor" stroke="none" d="M5 2.8a1 1 0 0 1 1.5-.9l15 9.2a1 1 0 0 1 0 1.8l-15 9.2a1 1 0 0 1-1.5-.9z"/>',
  controls:'<path d="M6 7h12c2 0 3 3 3.5 6l.5 3c.4 3-1.7 4.2-3.9 2.5L15 16H9l-3.1 2.5C3.7 20.2 1.6 19 2 16l.5-3C3 10 4 7 6 7Z"/><path d="M7 10v5m-2.5-2.5h5m5.5-.8h.01m2.6 1.9h.01"/>',
  location:'<path d="M19 10c0 5-7 11-7 11s-7-6-7-11a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.3"/>',
  steps:'<ellipse cx="8" cy="7.5" rx="2.9" ry="4.6" transform="rotate(-17 8 7.5)"/><path d="m8 14 .3 1.4a1.8 1.8 0 0 0 3.5-.7l-.3-1.4"/><ellipse cx="16.6" cy="11" rx="2.7" ry="4.2" transform="rotate(17 16.6 11)"/><path d="m14.2 17-.3 1.3a1.8 1.8 0 0 0 3.5.9l.4-1.4"/>',
  hang:'<rect x="3" y="8" width="18" height="13" rx="1.4"/><path d="m7 8 5-5 5 5M6 18l4.2-4.2 3.2 3.1 2.5-2.3 2.4 3.4"/><circle cx="16.1" cy="12.2" r=".8"/>',
  route:'<circle cx="5" cy="18" r="2"/><circle cx="19" cy="6" r="2"/><path d="M8 18h6a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  flag:'<path d="M5 21V3m0 1c5-4 8 3 15 0v10c-7 3-10-4-15 0"/>',
  arrow:'<path d="M4 12h15m-5-5 5 5-5 5"/>',left:'<path d="M20 12H5m5-5-5 5 5 5"/>',diagonal:'<path d="M6 18 18 6M7 6h11v11"/>',
  search:'<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',check:'<path d="m5 12 4 4L19 6"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',
  rotateL:'<path d="M5 8a8 8 0 1 1-1 7m1-12v5h5"/>',rotateR:'<path d="M19 8a8 8 0 1 0 1 7m-1-12v5h-5"/>',
  camera:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="m7 7 2-3h6l2 3"/><circle cx="12" cy="13.5" r="3.2"/>',
  pause:'<path d="M7 5h3v14H7zM14 5h3v14h-3z" fill="currentColor" stroke="none"/>',
  question:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.2c.2-1.3 1.1-2.1 2.7-2.1 1.8 0 2.8 1.1 2.8 2.4 0 2.3-3 2.2-3 4.5m0 2.7h.01"/>',
  bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>'
};
function icon(name:string):string{
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+(iconPaths[name]||'')+'</svg>';
}
