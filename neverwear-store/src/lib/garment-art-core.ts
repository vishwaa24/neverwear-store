// @ts-nocheck
// Illustrated garment placeholders, ported verbatim from the v3 design. Used when a product has no photo.
const FONT="Inter,'Arial Narrow',Impact,sans-serif";
const TAMIL="'Noto Sans Tamil','Latha','Nirmala UI',sans-serif";
export function shape(p,col){
  var c=col.c,ink=col.ink,E='stroke="rgba(128,128,128,.5)" stroke-width="1.5"';
  if(p.type==='tote')return '<path d="M108 122Q108 34 150 34Q192 34 192 122" fill="none" stroke="'+c+'" stroke-width="9" stroke-linecap="round"/><rect x="62" y="108" width="176" height="196" rx="6" fill="'+c+'" '+E+'/><path d="M62 126H238" stroke="rgba(0,0,0,.2)" stroke-width="2"/><rect x="62" y="108" width="40" height="196" fill="rgba(255,255,255,.05)"/>';
  var body='M95 30L58 42L8 96L46 132L76 108L76 296Q150 310 224 296L224 108L254 132L292 96L242 42L205 30Q150 66 95 30Z',s='';
  if(p.type==='hoodie')s+='<path d="M92 38Q150 -16 208 38Q150 96 92 38Z" fill="'+c+'" '+E+'/><path d="M104 40Q150 -2 196 40" fill="none" stroke="rgba(0,0,0,.28)" stroke-width="3"/>';
  s+='<path d="'+body+'" fill="'+c+'" '+E+' stroke-linejoin="round"/>';
  s+='<path d="M58 42L8 96L46 132L76 108Z" fill="rgba(0,0,0,.16)"/><path d="M242 42L292 96L254 132L224 108Z" fill="rgba(0,0,0,.16)"/>';
  s+='<path d="M76 108V296Q104 302 118 301V112Z" fill="rgba(255,255,255,.06)"/><path d="M112 200Q122 250 110 302M192 190Q184 250 196 300" fill="none" stroke="rgba(0,0,0,.13)" stroke-width="3"/>';
  s+='<path d="M76 290Q150 304 224 290L224 301Q150 315 76 301Z" fill="rgba(0,0,0,.2)"/>';
  if(p.type==='hoodie')s+='<path d="M106 34Q150 78 194 34" fill="none" stroke="rgba(0,0,0,.4)" stroke-width="6"/><path d="M104 240H196L208 288Q150 296 92 288Z" fill="rgba(0,0,0,.1)" stroke="rgba(0,0,0,.28)" stroke-width="2"/><path d="M136 66L134 118M164 66L166 118" stroke="'+ink+'" stroke-opacity=".8" stroke-width="3" stroke-linecap="round"/>';
  else s+='<path d="M95 30Q150 68 205 30" fill="none" stroke="rgba(0,0,0,.38)" stroke-width="7"/><path d="M95 27Q150 65 205 27" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="1.5"/>';
  return s;
}
export function gfx(p,col,view){
  var ink=col.ink,bg=col.c;
  var T=function(x,y,sz,t,a){return '<text x="'+x+'" y="'+y+'" font-size="'+sz+'" fill="'+ink+'" text-anchor="middle" font-family="'+FONT+'" font-weight="900" '+(a||'')+'>'+t+'</text>'};
  var hy=p.type==='hoodie'?12:0;
  if(p.type==='tote')return view==='back'?T(150,206,13,'CARRY IT LOUD','letter-spacing="3"'):T(150,196,34,'NEVER','letter-spacing="-2"')+T(150,230,34,'WEAR','letter-spacing="-2" opacity=".92"');
  if(view==='back'){
    var L=p.back||[],o=T(150,68+hy,8,'NEVER WEAR','letter-spacing="3" opacity=".8"');
    var sz=L.length>2?30:40,gap=L.length>2?36:44,y0=150-(L.length-1)*gap/2+hy;
    return o+L.map(function(t,i){return T(150,y0+i*gap,sz,t,'letter-spacing="-2"')}).join('');
  }
  switch(p.g){
    case 'noise':return T(153,152+hy,40,'STATIC','letter-spacing="-2" opacity=".3"')+T(150,150+hy,40,'STATIC','letter-spacing="-2"')+T(150,188+hy,40,'NOISE','letter-spacing="-2"')+T(150,212+hy,10,'DROP 07','letter-spacing="4"');
    case 'signal':{var b='';[18,32,46,32,18].forEach(function(h,i){b+='<rect x="'+(105+i*18)+'" y="'+(172+hy-h)+'" width="10" height="'+h+'" fill="'+ink+'"/>'});return b+'<path d="M98 '+(118+hy)+'L202 '+(178+hy)+'" stroke="'+ink+'" stroke-width="3.5"/>'+T(150,204+hy,12,'NO SIGNAL','letter-spacing="4"')}
    case 'grid':{var q='';for(var r=0;r<3;r++)for(var k=0;k<3;k++){var f=(r===1&&k===2);q+='<rect x="'+(111+k*28)+'" y="'+(112+hy+r*28)+'" width="22" height="22" fill="'+(f?ink:'none')+'" stroke="'+ink+'" stroke-width="2.5"/>'}return q+T(150,222+hy,11,'OFF GRID','letter-spacing="4"')}
    case 'void':return '<circle cx="150" cy="'+(150+hy)+'" r="38" fill="none" stroke="'+ink+'" stroke-width="3"/><circle cx="164" cy="'+(138+hy)+'" r="13" fill="'+ink+'"/>'+T(150,214+hy,11,'VOID CULTURE','letter-spacing="3"');
    case 'tamil':return '<text x="150" y="'+(166+hy)+'" font-size="58" fill="'+ink+'" text-anchor="middle" font-family="'+TAMIL+'" font-weight="800">\u0BA8\u0BBE\u0BA9\u0BCD</text>'+T(150,200+hy,10,'NEVER WEAR','letter-spacing="4"');
    case 'eye':return '<path d="M104 150Q150 106 196 150Q150 194 104 150Z" fill="none" stroke="'+ink+'" stroke-width="4" transform="translate(0,'+hy+')"/><circle cx="150" cy="'+(150+hy)+'" r="22" fill="none" stroke="'+ink+'" stroke-width="4"/><circle cx="150" cy="'+(150+hy)+'" r="9" fill="'+ink+'"/>'+T(150,216+hy,12,'AFTERDARK','letter-spacing="4"');
    case 'burst':{var pts=[];for(var i=0;i<24;i++){var rr=i%2?24:44,a=i*Math.PI/12;pts.push((150+rr*Math.cos(a)).toFixed(1)+','+(152+hy+rr*Math.sin(a)).toFixed(1))}return '<polygon points="'+pts.join(' ')+'" fill="'+ink+'"/><text x="150" y="'+(164+hy)+'" font-size="34" fill="'+bg+'" text-anchor="middle" font-family="'+FONT+'" font-weight="900">GO</text>'+T(150,222+hy,10,'CHAPTER 07','letter-spacing="4"')}
    case 'wave':{var w='';for(var m=0;m<3;m++)w+='<path d="M96 '+(128+m*20+hy)+' q13 -18 26 0 t26 0 t26 0 t26 0" fill="none" stroke="'+ink+'" stroke-width="4" stroke-linecap="round"/>';return w+T(150,214+hy,11,'KEEP MOVING','letter-spacing="3"')}
    case 'acad':return '<circle cx="150" cy="'+(152+hy)+'" r="40" fill="none" stroke="'+ink+'" stroke-width="2"/><text x="150" y="'+(150+hy)+'" font-size="22" fill="'+ink+'" text-anchor="middle" font-family="Georgia,serif" font-style="italic">After</text><text x="150" y="'+(174+hy)+'" font-size="22" fill="'+ink+'" text-anchor="middle" font-family="Georgia,serif" font-style="italic">Hours</text>'+T(150,214+hy,9,'LIBRARY CLUB','letter-spacing="3"');
    default:return T(116,126+hy,14,'NW','letter-spacing="1"')+'<path d="M104 134h24" stroke="'+ink+'" stroke-width="2"/>';
  }
}
