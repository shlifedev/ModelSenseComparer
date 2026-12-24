const uiPaths={
bag:'M6 9V7a6 6 0 0112 0v2M4 11a5 5 0 015-5h6a5 5 0 015 5v8a3 3 0 01-3 3H7a3 3 0 01-3-3z M4 13H2v6h2m16-6h2v6h-2 M8 22v-7h8v7M9 10h6 M14 15v2',
vault:'M2 12V8a4 4 0 014-4h12a4 4 0 014 4v12H2z M2 11h8m4 0h8M6 5v15M18 5v15M10 10h4v5h-4Z',
hero:'M4 6l5-3q3 6 6 0l5 3-3 6 1 7-6 3-6-3 1-7zM7 11l5 3 5-3M12 14v7',
grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
pad:'M7 6h10q4 0 5 11q0 5-5 0l-2-2H9l-2 2q-5 5-5 0Q3 6 7 6ZM6 11h4m-2-2v4m7-1h.2m2.7-2h.2',
sound:'M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14',
mute:'M3 9h4l5-5v16l-5-5H3ZM16 9l6 6m0-6-6 6',
settings:'M9 4l1-2h4l1 2 3 2 2-.3 2 3.4-1.8 2v2l1.8 2-2 3.4-2-.3-3 2-1 2h-4l-1-2-3-2-2 .3-2-3.4 1.8-2v-2L2 9l2-3.4 2 .3ZM15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 117 0',
search:'M17 10a7 7 0 11-14 0 7 7 0 1114 0ZM15 15l6 6',
filter:'M3 6h10m4 0h4M3 12h4m4 0h10M3 18h10m4 0h4M13 4h4v4h-4zM7 10h4v4H7zM13 16h4v4h-4z',
sort:'M4 5h9M4 10h7M4 15h5M4 20h3M17 4v16m-4-4 4 4 4-4',
multi:'M4 7v13h13M8 3h13v13H8ZM11 9l2 2 5-5',
trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
hammer:'M3 18L14 7l3 3L6 21zM10 6l4-4 8 8-4 4z',
undo:'M4 5v6h6M4 11a9 9 0 111 7',
zoom:'M17 10a7 7 0 11-14 0 7 7 0 1114 0ZM15 15l6 6M7 10h6m-3-3v6',
help:'M22 12a10 10 0 11-20 0 10 10 0 1120 0ZM9 9a3 3 0 116 0c0 3-3 2-3 5m0 3v.1',
atk:'M3 3l4 1 12 13-2 2L4 7zM14 20l6-6m-2 4 4 4M14 8l4-4 4-1-1 4-4 4M9 14l-4 5M4 14l6 6M2 22l3-3',
def:'M12 2q4 3 9 4 0 12-9 16Q3 18 3 6q5-1 9-4ZM12 6v12q5-3 5-10Z',
hp:'M12 21L3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z M6 9q0-2 2-2',
right:'M9 5l7 7-7 7',close:'M5 5l14 14M19 5L5 19',
mouse:'M5 10a7 7 0 1114 0v4a7 7 0 11-14 0zM5 10h14M12 3v7',
rotate:'M3 5v6h6M3 11a9 9 0 111 7',
swap:'M2 8h18l-4-4m6 12H4l4 4',check:'M4 12l5 5L20 6',
gem:'M3 9l5-6h8l5 6-9 12zM3 9h18M12 3L9 9l3 12 3-12z',
down:'M5 9l7 7 7-7',up:'M5 15l7-7 7 7'
};
function icon(name){return `<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${uiPaths[name]}"/></svg>`}
const crest=`<svg viewBox="0 0 64 64" aria-hidden="true" fill="currentColor"><path d="M32 0l4 13-4 13-4-13zM4 10l17 8 11 16 11-16 17-8-11 14 8-2-12 12-8 1-5 8-5-8-8-1L7 22l8 2Z"/><path fill="none" stroke="currentColor" stroke-width="2" d="M12 16a25 25 0 1040 0M17 37q-6 9 7 8l8 11 8-11q13 1 7-8M9 40l12 9 11 2 11-2 12-9"/><path d="M32 39l5 7-5 17-5-17z"/></svg>`;
const pigments=[
 ['e9ffff','91c7e4','38527b','182039'],['fffddd','ffc477','aa5733','482735'],
 ['e8ffff','63e9df','137c94','0d314f'],['fffce1','ff8161','ba293f','4c1330'],
 ['ffeafe','ce96ff','7441b5','27165d'],['fffef4','83baff','255fc7','182054'],
 ['ffffd8','a7f693','269978','0b3432'],['ffe1c3','bd7850','763c31','301d2b']
];
function createPigments(){
document.body.insertAdjacentHTML('beforeend',`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${pigments.map(([a,b,c,d],i)=>`<linearGradient id="p${i}" x1="0" y1="0" x2="1" y2=".68">${[d,b,a,b,c,d,b].map((col,j)=>`<stop offset="${[0,.18,.29,.38,.59,.79,1][j]}" stop-color="#${col}"/>`).join('')}</linearGradient><radialGradient id="g${i}" cx=".35" cy=".24" r=".78"><stop stop-color="#${a}"/><stop offset=".26" stop-color="#${b}"/><stop offset=".74" stop-color="#${c}"/><stop offset="1" stop-color="#${d}"/></radialGradient>`).join('')}</defs></svg>`);
}
createPigments();
const currency=`<svg viewBox="0 0 40 40"><circle cx="20" cy="21" r="16" fill="#a25920" stroke="#753a28"/><circle cx="20" cy="18" r="15" stroke="#ffdc78" stroke-width="2" fill="url(#g1)"/><circle cx="20" cy="18" r="11" fill="none" stroke="#ad6221"/><path fill="#ffe69a" stroke="#a85e25" d="M20 6L27 18 20 30 13 18Z"/><path fill="#b16524" d="M20 10L24 18 20 25 17 18Z"/></svg>`;
function drawItem(it,slot=false){
 const t=it.type,k=it.tint, m=it.rank>=3?1:0;
 const [light,bright,mid,dark]=pigments[k].map(c=>'#'+c);
 const paint=c=>typeof c==='number'?'url(#p'+c+')':c;
 const path=(c,d,s='#0b1124',w=1.6)=>`<path fill="${paint(c)}" d="${d}" stroke="${paint(s)}" stroke-width="${w}"/>`;
 const line=(c,d,w=2)=>path('none',d,c,w);
 const hit=d=>path(light,d,'none');
 const base=(d)=>path(k,d);
 const iron=d=>path(m,d);
 const circle=(x,y,r,c,s='#11152b',w=1.5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${paint(c)}" stroke="${paint(s)}" stroke-width="${w}"/>`;
 const jewel=(x,y,z=1,p=k)=>`<g transform="translate(${x} ${y}) scale(${z})">${path('url(#g'+p+')','M0-14 10-3 7 7 0 14-7 7-10-3Z',1,2)}${path('#ffffffba','M-8-3 0-12-3-2 0 10Z','none')}${line('#ffffff8a','M0-11 4-3 0 9M-8-3 5-3',1)}</g>`;
 const mirror=(d)=>d+'<g transform="translate(100) scale(-1 1)">'+d+'</g>';
 const grips=(y,end)=>path(7,`M45 ${y}H55V${end}H45Z`)+repeat(Math.floor((end-y)/8),i=>line(m,`M45 ${y+5+i*8}l10 -4`,2.5))+iron(`M40 ${end}l10 17 10-17-10-6Z`)+jewel(50,end+4,.48);
 let art='',box='0 0 100 100',ang=0;
 if(['sword','great','knife','axe','spear','wand','bow','mace'].includes(t)){
 const big=t==='great',knife=t==='knife';
 ang=slot?39:it.w===1&&it.h>1?11:big?24:knife?27:20;
 box=slot?'-41 0 182 200':it.w===1&&!knife?'10 -5 80 212':'-6 -5 112 212';
 const guard=iron('M-1 112L32 126 50 115 68 126 101 112 87 135 65 137 50 156 35 137 13 135Z')+base('M10 120L38 130 50 121 62 130 90 120 73 132 56 134 50 148 44 134 26 132Z')+jewel(50,133,1.08);
 if(['sword','great','knife'].includes(t)){
 art=grips(130,182)+(big?base('M50 0L66 29 61 38 70 36 76 79 69 75 77 101 66 126 50 142 34 126 23 101 31 80 24 84 32 35 38 40 33 29Z')+path(dark,'M50 7L53 105 69 88 61 120 50 139Z','none')+mirror(iron('M50 19L46 92 30 73 36 86 29 99 45 121 50 131 50 117 36 98 46 105Z'))+hit('M50 0L40 36 34 30Z M25 86L32 38 39 49Z M50 52L54 90 50 109 46 90Z')+mirror(base('M10 73L33 96 34 119 24 114Z'))+jewel(50,90,.7):knife?base('M66 4Q12 42 24 98L34 129 58 137 73 112 67 115Q39 67 66 4Z')+hit('M59 12Q16 43 28 98L36 115Q23 63 59 12Z')+iron('M41 76L55 115 65 110 56 128 45 123Z'):base('M50 1L66 35 62 110 71 100 60 134H40L29 100 38 110 34 35Z')+hit('M50 2L37 36 40 107 49 39Z')+line(m,'M50 30V113M41 91L50 106 59 91',3))+guard;
 }else if(t==='axe'){
 art=grips(56,183)+base('M40 4Q59 36 103 28Q107 80 72 104L73 80 57 67 44 70Q18 69 3 86Q-12 37 11 8L14 29 43 28Z')+iron('M11 8Q-4 59 23 72L3 88Q-14 44 11 8ZM103 28L89 29Q96 58 73 85L72 104Q107 80 103 28Z')+line(light,'M11 28L17 52 38 57 M61 35L83 48 80 66')+iron('M50 2L64 43 57 78 43 78 35 39Z')+jewel(50,45,1.4);
 }else if(t==='spear'){
 art=grips(66,184)+base('M50 0L69 50 50 82 31 50Z')+hit('M50 0V76L35 48Z')+iron('M12 30L37 63 50 74 63 63 88 30 73 74 50 92 27 74Z')+base('M48 80Q3 87 31 134L28 106 43 115Q31 96 57 85Z')+jewel(50,77);
 }else if(t==='wand'||t==='mace'){
 art=grips(66,182)+(t==='wand'?iron('M53 2Q-20 53 51 65Q94 53 74 16Q115 57 59 83L52 112 40 82Q-21 42 53 2Z')+base('M9 33L25 61 46 71 46 91 32 76ZM91 39L76 76 55 95 57 76Z')+jewel(50,38,2.2):base('M8 32L24 17 39 19 50 4 62 18 74 16 94 36 82 74 60 84 41 84 14 74Z')+mirror(iron('M8 24L25 31 30 78 11 68Z'))+iron('M34 17L50 24 66 17 62 79H38Z')+jewel(50,47,1.48));
 }else{
 art=line('#dbf2eb','M80 5L81 194',2)+base('M83 1Q37 11 35 44Q4 60 22 98Q7 136 39 156Q39 185 84 199L57 170 65 173 51 129 33 110 33 90 54 64 61 31 54 39Z')+iron('M85 0L49 25 28 65 54 46ZM84 200L50 176 28 135 57 156Z')+path(7,'M14 77L34 83V116L15 123Z')+jewel(24,100,.94)+line(m,'M-4 100H93',3)+iron('M-6 100L13 91 9 100 13 109Z');
 }
 art=`<g transform="rotate(${ang} 50 100)">${art}</g>`;
 }else if(t==='helm'){
 art=base('M14 79L9 41Q15 14 50 11Q85 14 91 41L86 79 63 96 50 87 37 96Z')+path('#091226','M13 42L50 56 87 42 75 62 67 65 63 86 37 86 33 65 25 62Z')+mirror(iron('M5 16L36 44 48 50 44 62 20 51 30 77 37 69 35 95 13 81 11 54Z')+hit('M22 54L43 61 38 65Z'))+iron('M50 1L65 21 54 72 50 82 46 72 35 21Z')+jewel(50,29);
 }else if(t==='armor'){
 box='-10 -4 120 139';
 art=base('M23 12L42 22 60 22 77 12 96 44 75 68 82 117 52 107 18 117 25 68 4 44Z')+iron('M23 7L49 23 77 7 87 31 50 53 13 31Z')+path(dark,'M32 12L50 18 68 12 61 28 50 35 39 28Z')+mirror(base('M31 14L4 22-6 54 17 47 23 61 41 41Z')+iron('M27 9L2 14-7 40 13 30 28 36 39 32Z')+line(light,'M-2 42L13 36 31 46'))+repeat(3,i=>`<g transform="translate(0 ${i*17})">${base('M16 39L50 58 84 39 74 61 50 80 26 61Z')}${line(m,'M20 47L50 66 80 47',3)}</g>`)+iron('M45 43L50 51 55 43 58 94 50 121 42 94Z')+path(7,'M21 86L54 96 78 85 80 100 49 112 19 100Z')+jewel(50,54,1.13)+jewel(50,102,.8);
 }else if(t==='shield'){
 art=circle(50,50,46,m)+circle(50,50,40,k)+circle(50,50,32,'url(#g'+k+')',m,2)+repeat(8,i=>`<g transform="rotate(${i*45} 50 50)">${iron('M50 4L56 29 50 43 44 29Z')}${circle(50,11,2.3,1)}</g>`)+circle(50,50,18,m)+jewel(50,50,1.16);
 }else if(t==='shoulder'){
 art=mirror(base('M1 78L8 41 26 26 47 39 50 65 34 94 27 81Z')+iron('M0 67L3 38 23 19 48 35 43 56 24 43Z')+base('M1 42L9 15 38 12 48 23 38 32 18 26Z')+line(light,'M2 73L23 52 41 64')+jewel(25,51,.91));
 }else if(t==='belt'){
 art=path(7,'M4 32Q50 0 96 32V69Q50 99 4 69Z')+base('M4 28Q50 57 96 28V70Q50 99 4 70Z')+mirror(iron('M8 32L19 36V76L8 71Z')+circle(25,56,4,1))+iron('M24 45L50 31 76 45 68 76 50 90 32 76Z')+jewel(50,60,1.42);
 }else if(t==='legs'){
 box='0 0 100 121';art=mirror(base('M13 8L50 14V50L39 75 35 115 8 108 9 74 4 52Z')+path(7,'M10 7L50 12V28L7 21Z')+iron('M7 63L24 54 42 68 37 91 16 87Z')+line(m,'M12 99L35 105',4)+jewel(24,74,.7))+jewel(50,21,.8);
 }else if(t==='gloves'||t==='boots'){
 const boot=t==='boots';
 const one=boot?base('M26 12L72 6 65 61 71 78 45 86 4 84Q-2 72 26 62L32 46Z')+iron('M24 9L74 4 69 21 28 29Z M27 42L68 30 61 45 29 53Z M2 79L44 79 70 71 73 86 46 92 2 89Z')+jewel(47,57,.93):base('M15 4L69 13 59 48 79 66 66 74 57 61 46 89 36 88 34 95 23 90 14 89 7 79 18 43Z')+iron('M13 5L74 10 64 27 18 20Z M16 35L63 39 60 49 17 46Z M13 58L53 63 49 76 10 70Z')+jewel(42,31,.82);
 art=`<g transform="translate(0 -1) scale(.83)">${one}</g><g transform="translate(31 16) scale(.88)">${one}</g>`;
 }else if(t==='ring'){
 art=`<g transform="rotate(32 50 50)">${circle(50,57,32,'none','#111124',18)}${circle(50,57,32,'none',m,13)}${circle(50,57,37,'none','#fff4d7',2)}${iron('M15 51L18 21 50 8 82 21 85 51 65 39 50 46 35 39Z')}${jewel(50,25,1.53)}${mirror(circle(24,35,5,k))}</g>`;
 }else if(t==='neck'){
 art=line('#1a1621','M13 9Q18 43 50 57Q82 43 87 9',8)+line(m,'M13 9Q18 43 50 57Q82 43 87 9',5)+mirror(repeat(5,i=>circle(14+i*i*1.1,12+i*8,3,1)))+iron('M50 35L82 56 64 81 50 97 36 81 18 56Z')+jewel(50,65,1.75);
 }else{
 art=`<g transform="rotate(16 50 50)">${base('M50 5L82 28 88 59 52 95 15 64 18 27Z')}${path(mid,'M15 64L40 67 52 95 88 59 64 65 70 34 31 35Z','none')}${path(bright,'M32 35L68 34 61 64 40 67Z','none')}${line(light,'M18 27L32 35 50 5 68 34 82 28M15 64L40 67 32 35 68 34 61 64 88 59M52 95L40 67 61 64Z',2.4)}${hit('M32 35L59 34 38 49Z M18 28L29 36 19 56Z')}</g>`;
 }
 return `<svg class="relic" viewBox="${box}" aria-hidden="true" style="overflow:visible" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`;
}
