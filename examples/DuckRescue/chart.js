// Draw only the normalized play map. No names or strings from the scan
// are inserted into markup.
const symbols = {
  sofa: '<rect x="-14" y="-8" width="28" height="16" rx="4" fill="#dd2859"/><path fill="#ff9fab" d="M-9 -4h18v9H-9z"/><path d="M0 -4v9"/>',
  table: '<rect x="-13" y="-9" width="26" height="18" rx="3" fill="#ee9d30"/><path d="M-4 -9h8V9h-8z" fill="#fffad5"/><circle r="3" fill="#de3653"/>',
  bed: '<rect x="-9" y="-13" width="18" height="26" rx="3" fill="#538bff"/><path d="M-9 -4H9" stroke="#fff"/><rect x="-6" y="-11" width="12" height="5" rx="1" fill="white"/>',
  chair: '<rect x="-9" y="-10" width="18" height="20" rx="3" fill="#804ee5"/><path d="M-8 -3H8V8H-8z" fill="#c4b3ff"/>',
  door: '<path d="M-9 11V-12H9V11Z" fill="#0ab69d"/><path d="M-12 11H12M-12 -12H12" stroke="#865237" stroke-width="4"/><circle cx="4" cy="2" r="2" fill="gold"/>',
  rock: '<path d="M-12 7l9 -16 6 10 4 -6 7 12Z" fill="#8a85cc"/>'
};
const names = {sofa:"Sofa", table:"Table", bed:"Bed", chair:"Chair", door:"Doorway", rock:"Rocks"};
const glyph = kind => '<g stroke="#073b60" stroke-width="1.7" stroke-linejoin="round">'+symbols[kind]+'</g>';

export function chart(map) {
  const kinds = [...new Set(map.islands.map(i=>i.kind))];
  const contour = map.shore.map(([x,z])=>x*10+','+z*10).join(' ');
  const islands = map.islands.map(i=>
    '<g transform="translate('+i.x*10+' '+i.z*10+')">' +
      '<circle r="'+Math.max(16,i.r*10)+'" fill="#ffe594" stroke="#fff9df" stroke-width="2"/>'+
      '<g transform="rotate('+(-i.angle*180/Math.PI)+')">'+glyph(i.kind)+'</g></g>'
  ).join('');

  return '<figure class="chart"><svg viewBox="-240 -175 480 350" role="img" aria-label="Your room, with a striped ring marking home">' +
    '<defs><linearGradient id="lake" x2="0" y2="1"><stop stop-color="#17dfdf"/><stop stop-color="#008acd" offset="1"/></linearGradient>' +
    '<pattern id="ripple" width="68" height="44" patternUnits="userSpaceOnUse">'+
    '<path d="M9 18q6 4 12 0t12 0M43 35h12" fill="none" stroke="white" stroke-linecap="round" stroke-width="3" opacity=".3"/></pattern></defs>' +
    '<g stroke-linejoin="round"><polygon points="'+contour+'" stroke="#6bc747" stroke-width="32"/>'+
    '<polygon points="'+contour+'" fill="url(#lake)" stroke="#ffdf80" stroke-width="18"/>'+
    '<polygon points="'+contour+'" fill="url(#ripple)" stroke="#fffadb" stroke-width="4"/></g>'+
    islands+'<g transform="translate('+map.home.x*10+' '+map.home.z*10+')">'+
    '<circle r="21" fill="#007597" stroke="#fff" stroke-width="7"/>'+
    '<circle r="21" fill="none" stroke="#ff4048" stroke-width="7" stroke-dasharray="11 11"/>'+
    '<path d="M0 -8V9M-6 -2H6M-10 2Q0 15 10 2" fill="none" stroke="white" stroke-linecap="round" stroke-width="3"/>'+
    '</g></svg><figcaption>'+kinds.map(k=>'<span><svg viewBox="-16 -16 32 32" aria-hidden="true">'+glyph(k)+'</svg>'+names[k]+'</span>').join('')+
    '</figcaption></figure>';
}
