// Hand drawn silhouettes and seeded procedural engraving.
(() => {
let z=4711
const rand=n=>(z=z*16807%2147483647)/2147483647*n
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const g=(x,y,s,body)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`
const p=(d,fill,stroke='none',w=1)=>`<path fill="${fill}" stroke="${stroke}" stroke-width="${w}" d="${d}"/>`
const line=(d,col,w=1)=>p(d,'none',col,w)
const dot=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const ring=(x,y,r,c,w=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`
const sparkle=(x,y,k,c)=>g(x,y,k,p('M0 -9L1 -1 6 0 1 1 0 9 -1 1 -6 0 -1 -1Z',c))
const grad=(id,colors,radial=false)=>{
 const tag=radial?'radialGradient':'linearGradient'
 return `<${tag} id="${id}" ${radial?'':'x2="0" y2="1"'}>${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</${tag}>`
}
const ink='#060f1d',gold='#f0bb63',light='#ffedab',foam='#81ebee'
function sky(){
 const defs=grad('sky',['#081020','#10213f','#194564','#588c99','#e5b078'])+
  grad('aura',['#fffeca','#fdf3b983','#78e3f33b','#679abb00'],true)+
  grad('moon',['#fffbd1','#f3db9e'])+grad('sea',['#2c7284','#103c55','#0a2439','#071423','#060f1d'])+
  grad('shade',['#09182800','#06101ce0','#050c17'])+grad('golden',['#ffc262','#ffaf3b88','#fea83200'],true)+
  grad('blueglow',['#caffff','#0ffbf975','#00faf900'],true)+grad('fish',['#46818e','#255068','#0b2238','#071626'])+
  grad('fin',['#53c8c6','#276579','#14233b'])+grad('coat',['#ee6435','#9a302e','#3b1b2a'])+
  grad('wood',['#865039','#321e25','#091123'])+grad('cliff',['#163852','#0c2134'])
 let scene=`<defs>${defs}</defs><rect width="1600" height="420" fill="url(#sky)"/>`
 scene+=many(330,i=>{
  let x=rand(1600),y=rand(340)
  return i%16?dot(x,y,rand(1.25)+.2,['#f2dd9f','#ffffff88','#bce8ff66'][i%3]):sparkle(x,y,rand(.75)+.2,light)
 })
 scene+=g(800,221,1,dot(0,0,315,'url(#aura)')+
  ring(0,0,110,'#ffeeb656')+ring(0,0,115,'#fff6cf36')+ring(0,0,163,'#fff6cf26')+
  many(72,i=>`<g transform="rotate(${5*i})">${line('M0 -115v'+(i%3?-3:-8),'#ffedb775')}</g>`)+
  dot(0,0,89,'url(#moon)')+ring(0,0,93,'#f9eead9a')+
  many(63,()=>{let a=rand(6.28),d=rand(73);return dot(Math.sin(a)*d,Math.cos(a)*d,rand(14)+1,'#f1ce882d')})+
  sparkle(0,-131,1.2,light)+sparkle(-131,0,1.2,light)+sparkle(131,0,1.2,light))
 scene+=many(29,i=>{
  let x=rand(1950)-300,y=rand(207)+119
  if(Math.abs(x+150-800)<220&&y<258)return ''
  return g(x,y,rand(.85)+.4,p('M0 5Q22 -3 54 0L71 -8 92 -10Q108 -30 137 -21Q170 -17 185 0L245 5 174 7 205 10 34 8Z',i%4?'#24435e8a':'#1b3c578a')+line('M3 6L240 6M71 14L167 14','#acd9d746',1.4))
 })
 for(let i=0;i<3;i++){
  let y=335+17*i
  scene+=p('M-5 400'+many(110,j=>'L'+j*15+' '+(y-Math.abs(Math.cos(j*.13+i*2)*rand(42))))+'V405Z',['#3870848a','#24556caa','#183e56cc'][i])
 }
 function rocks(x,y,s,c){
  return g(x,y,s,p('M-180 20L-121 4 -91 -2 -78 -26 -66 -22 -54 -38 -37 -42 -23 -63 13 -67 48 -39 61 -41 79 -15 102 -10 133 6 183 17Z',c)+
  many(26,()=>{let a=rand(176)-88;return p('M'+a+' 12l'+rand(6)+' -'+(rand(45)+53-Math.abs(a)*.61)+' 13 41 6 32Z',c)}))
 }
 function tower(x,y,s){
  return g(x,y,s,p('M-16 0L-10 -84H10L17 0M-15 -84L-16 -90H16L15 -84M-12 -102L0 -118 12 -102M-2 -116V-128H1V-116','#112c43')+
   p('M-8 -91V-102H8V-91Z',gold)+line('M-9 -91V-102M0 -91V-102M9 -91V-102','#061629',2)+
   line('M4 -71v6M-4 -43v7M6 -20v6',gold,3)+dot(0,-96,32,'url(#golden)'))
 }
 scene+=rocks(638,375,.82,'#15344c')+rocks(962,387,.66,'#193952')+
  tower(948,346,.56)+p('M945 293L721 317 747 337Z','#ffedb32f')+
  tower(638,329,.88)+p('M645 244L854 292 776 301Z','#ffedb323')+
  rocks(46,359,2.7,'url(#cliff)')+rocks(1550,360,2.2,'url(#cliff)')
 for(const [x,y,s] of [[50,257,2.15],[142,278,1.35],[1516,254,1.4],[1581,219,1.6]]){
  scene+=g(x,y,s,p('M-15 23L-15 -46 -18 -48 -18 -58 -11 -57 -6 -84 -3 -64 3 -118 8 -64 14 -52 18 -54 13 -40 19 29Z','#0b2135')+line('M-8 -38v7M4 -54v7M4 -21v6',gold,1.6))
 }
 scene+=many(10,i=>g(646+rand(249),249+rand(67),.4+rand(.75),p('M-13 -4Q-4 -4 0 1Q5 -3 12 -2Q4 0 0 6Q-4 0 -13 -4',ink)))
 return scene
}
function water(){
 return `<rect y="380" width="1600" height="320" fill="url(#sea)"/>`+
  many(520,i=>{let x=rand(1750)-100,y=rand(180),w=rand(83)+9
   return p(`M${x} ${380+y}l${w*.4} ${-rand(6)} ${w*.6} 3 -${w*.72} ${rand(4)}Z`,['#4d95a84a','#9cdbdc42','#061a3055'][i%3])
  })+`<g class="shimmer">${many(110,()=>{let a=rand(174);return p(`M${800+rand(170+a)-130-a*.54} ${380+a}l${rand(90)+10} 0 -23 ${rand(3)+1}Z`,'#fff0aa77')})}</g>`
}
function surf(x,y,s){
 return g(x,y,s,many(15,i=>{let a=rand(452)-223,d=i%2?'M-82 -3Q-9 -3 -47 -43Q-21 -33 -16 -18Q-4 -10 -5 -20Q7 -13 41 -8L90 -5':'M-93 3Q-21 1 1 -14L9 -10Q16 -20 20 -31Q18 -5 67 0';return g(a,rand(19),rand(.68)+.35,p(d+'L20 6Z',i%2?'#21627a':'#143c57')+line(d,'#89cfda',2.4))})+
  many(58,()=>dot(rand(476)-238,-rand(61),rand(2.2),'#c4fafa'))+
  many(34,()=>line('M'+(rand(436)-260)+' '+rand(34)+'l'+rand(115)+' -1','#7ddde58c',rand(2)+.5)))
}
function ship(){
 return g(370,427,1,`<g class="bob">`+
 // rigging and pennant
 p('M-143 4L-132 -225 -125 -232 -130 3Z','#1a1926',ink,4)+
 line('M-131 -226Q-98 -109 81 -19M-131 -210Q-158 -116 -204 -3M-126 -188Q-83 -84 -49 -33','#120f1d',2.2)+
 p('M-132 -215Q-198 -240 -251 -186L-212 -197 -221 -185Q-179 -211 -132 -193Z','#ae4030',ink,3)+
 line('M-142 -211Q-181 -223 -228 -193','#f28849',2)+
 p('M-124 -188Q-117 -107 -26 -61Q-104 -75 -148 -45Q-121 -98 -124 -188Z','#2b3b4c',ink,4)+
 line('M-120 -148Q-109 -85 -61 -70M-132 -58L-77 -71M-114 -127L-121 -74','#6a787b',2)+
 // boots
 p('M-26 -103L55 -90 77 -12 97 -5 94 7H46L31 -46 -15 -49 -40 2 -86 -1Z',ink,ink,6)+
 line('M42 -68L59 -58 67 -18M-34 -52L-60 -12','#5c5350',6)+
 // long scarf and cloak
 p('M-7 -148Q-74 -144 -92 -99T-213 -53L-179 -45 -216 -33Q-146 -22 -87 -52Q-106 -24 -149 -18L-106 -15 -146 3Q-33 -7 -1 -32L42 -82Z','url(#coat)',ink,5)+
 p('M-12 -138Q-87 -128 -102 -89T-183 -51Q-126 -47 -94 -74T-11 -126M-88 -49Q-48 -74 -34 -97L-60 -44 -112 -22Z','#f36a34')+
 line('M-176 -39Q-94 -41 -71 -97M-105 -13Q-51 -26 -29 -59','#fc9952',2)+
 p('M-71 -31L-29 -136 7 -154 40 -127 47 -89 67 -55 34 -58 13 -44 -10 -59Z','#22283a',ink,5)+
 p('M-47 -40L-22 -122 1 -117 -4 -67 -19 -53Z','#44475a')+
 line('M-11 -130L17 -63 48 -73M-19 -117L4 -61 -40 -45',gold,3)+
 p('M-31 -83L48 -96 50 -84 -34 -71Z','#81402e',ink,3)+p('M4 -89L19 -92 21 -80 6 -77Z',gold)+
 // hood
 p('M-35 -146L-27 -180Q-12 -209 14 -199L42 -182 49 -159 39 -131 13 -116Z','#ac3528',ink,5)+
 p('M-28 -169Q-14 -217 20 -194L41 -175 5 -183 -6 -173Z','#f46c37')+
 p('M-2 -159Q16 -192 45 -168L39 -136 12 -130Z',ink,'#f88d45',3)+
 p('M12 -160L24 -156 20 -152 15 -153ZM32 -155L40 -161 36 -153Z',light)+
 p('M-40 -150Q-9 -129 44 -144L39 -122 -6 -111 -42 -126Z','#e2502b',ink,4)+
 line('M-33 -143Q-8 -128 39 -140M-23 -125L7 -121 32 -130','#ffaf57',3)+
 // spear
 p('M-87 -37L190 -164 194 -157 -81 -30Z','#925536',ink,3)+line('M-79 -37L188 -161',gold,2)+
 p('M156 -146L167 -171 173 -160 231 -178 184 -139 184 -153Z','#92ccce',ink,4)+
 p('M163 -150L221 -173 172 -146Z',light)+line('M127 -143l6 13M134 -146l6 13M141 -149l6 13',gold,3)+
 p('M150 -141Q152 -113 119 -105L138 -118 117 -114 145 -141Z','#eb5133')+
 // hands
 p('M-22 -130L-51 -109 -41 -66 -15 -65 12 -78 7 -95 -20 -92 -11 -111Z','#3d4350',ink,5)+
 p('M-42 -114L-20 -127 -14 -113 -41 -99Z',gold,ink,3)+
 p('M-10 -85L5 -91 17 -83 14 -69 -4 -64 -12 -73ZM46 -119L65 -110 82 -122 93 -112 87 -97 65 -85 39 -94Z','#743a29',ink,4)+
 line('M2 -89L10 -71M-4 -85L3 -68M69 -111L82 -98M76 -114L89 -103',gold,3)+
 // hull
 p('M-215 -29Q-52 18 185 -23L238 -52 181 29 119 55 -136 48 -190 21Z','url(#wood)',ink,6)+
 line('M-213 -24Q3 34 221 -39M-190 0Q-17 42 186 -9',gold,4)+
 line('M-175 13Q10 54 183 1M-140 30Q43 61 156 19','#a5623c',3)+
 many(7,i=>g(i*48-152,13-((i-3)**2)*1.5,1,p('M-6 0L3 0 18 39 10 40Z','#2e2025',ink,2)+dot(0,5,2,light)))+
 p('M139 4L162 -35 181 -1 155 27Z','#153549',gold,4)+sparkle(159,-4,1.7,light)+
 g(-155,-48,1,dot(0,0,64,'url(#golden)')+p('M-12 -15H12L9 12H-9Z',light,ink,3)+line('M-18 -15H18L1 -27 -18 -15M-11 12H11',ink,5)+line('M0 -12V10','#bf742e',2))+
 '</g>')
}

function eye(x,y,s=1){
 return g(x,y,s,dot(0,0,48,'url(#blueglow)')+dot(0,0,24,ink)+ring(0,0,19,'#398397',2)+dot(0,0,14,'#47fff8')+dot(-3,-3,9,'#ecffee')+p('M-4 -12Q4 -3 -5 12Q-13 1 -4 -12',ink)+dot(3,-7,3,'white'))
}
function fin(x,y,s,rotate){
 return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${s})">`+
  p('M0 0Q73 -78 150 -87Q109 -54 146 -29Q104 -16 113 21Q76 9 66 47L0 37Z','url(#fin)',ink,5)+
  line('M8 3Q61 -56 149 -87M17 10L144 -29M19 18L113 21M15 28L66 47','#122c41',5)+
  line('M14 0L93 -52M41 0L122 -29M37 14L101 17','#79bec6',2)+'</g>'
}
function angler(){
 const jaw='M-185 -11Q-136 -9 -92 15L-60 30 -84 45 -155 75Q-172 89 -137 107Q-39 140 54 87L127 37Q142 -40 67 -86Q4 -141 -85 -98Q-156 -84 -185 -11Z'
 return fin(107,15,1.07,-21)+fin(114,7,.89,39)+fin(5,-71,.85,-4)+fin(-45,-68,.67,-46)+
 p(jaw,'url(#fish)',ink,7)+
 p('M-181 -13Q-142 -76 -81 -96Q22 -147 96 -41Q-10 -109 -107 -63L-102 -72Z','#508899')+
 // gill plates
 many(4,i=>g(4+i*31,-81+i*13,1-i*.12,p('M-7 0Q60 46 0 127Q84 86 48 37L63 42Q34 9 -7 0','#19374e',ink,4)+line('M-3 1Q65 49 2 123','#61adbc',4)))+
 p('M-184 -9Q-136 -11 -88 12L-32 32 -93 72 -153 78 -125 52Z','#230f21',ink,5)+
 p('M-111 66Q-88 32 -47 37Q-83 42 -92 57Z','#993243')+
 many(11,i=>{let y= -9+Math.pow(i/10,1.6)*34;return g(-178+11.6*i,y,1,p('M0 0L'+(i%2?12:18)+' '+(i%3?22:36)+' 11 1Z',i%2?'#aadad3':'#fff7cf',ink,1.6))})+
 many(10,i=>g(-149+10*i,76-i*3.3,1,p('M0 0L-4 -'+(i%3?21:32)+' 11 -3Z',light,ink,1.5)))+
 p('M-173 68Q-91 79 -31 28Q-34 66 -84 90L-60 89Q-150 122 -173 68Z','#396780',ink,4)+
 line('M-167 73Q-107 85 -39 40M-177 -10Q-145 -10 -96 9','#87cbc9',4)+
 fin(22,44,.93,41)+
 many(24,i=>dot(rand(76)+21,rand(52)-52,i%3+1,'#6ce4dc'))+
 eye(-65,-45,1.18)+
 p('M-130 -53Q-77 -63 -37 -99L-36 -82 -7 -96Q-59 -48 -130 -53Z','#23465d',ink,4)+
 line('M-114 -56Q-51 -70 -39 -91','#93e5dc',3)+
 dot(-146,-27,4,ink)+
 line('M-51 -97Q-145 -234 -216 -96',ink,11)+line('M-51 -100Q-145 -234 -216 -96','#60aea9',4)+
 `<g class="light">${dot(-217,-92,67,'url(#blueglow)')+dot(-217,-92,15,foam)+dot(-221,-93,10,'#ffffd4')+ring(-217,-92,20,'#89ffff9f')}</g>`
}
function tendrils(n){
 return many(n,i=>{
  const d=`M${i*23-86} 0q${i%2?-75:68} 50 ${i*7-27} 110t${i%2?-90:91} -25`
  return line(d,ink,19)+line(d,'#245672',13)+line(d,foam,2)
 })
}
function monster(skin){
 if(skin==='angler')return angler()
 if(skin==='ray')return fin(-28,-26,1.45,-29)+fin(0,40,1.33,33)+line('M44 -16Q188 41 206 -45T268 -86',ink,10)+
  p('M-205 43Q-77 -127 42 -53L108 -3 10 54Q-124 81 -205 43Z','url(#fish)',ink,6)+eye(-90,-11)+line('M-190 44Q-120 49 -68 35',foam,4)
 if(skin==='crab')return many(8,i=>line(`M${i*28-87} 6q${i*25-83} -27 ${i*34-117} 117`,ink,16))+
 p('M-123 0L-142 -37 -113 -21Q-15 -104 94 -35L116 -55 120 22Q107 98 -74 83Z','url(#fish)',ink,6)+
 eye(-83,-22)+eye(2,-36)+many(2,i=>g(i?149:-153,i?9:-22,i?1:1.27,p('M-13 44Q-111 24 -47 -78L-29 -22 -1 -42 9 -78Q62 -3 -13 44Z','url(#fin)',ink,6)+line('M-8 36Q-47 8 -47 -50',foam,3)))
 if(skin==='jelly')return tendrils(9)+p('M-148 12C-130 -176 122 -165 144 12Q112 49 83 13Q35 59 8 17Q-38 57 -56 17Q-113 45 -148 12Z','url(#fin)',ink,5)+eye(-39,-36,1.5)+many(7,i=>dot(-116+i*37,10-i%3*4,5,foam))
 if(skin==='kraken')return tendrils(10)+fin(80,-68,.74,-36)+
  p('M-97 42Q-200 -46 -34 -150Q99 -127 127 19L64 73Z','url(#fish)',ink,6)+
  p('M-136 -39Q-124 -91 -35 -145Q-110 -77 -112 -28L-102 -35 -101 -11Z','#509097')+
  line('M-116 -53Q-68 -81 -30 -74Q36 -104 91 -61M-116 -65Q-75 -88 -31 -84Q33 -109 80 -71','#132839',4)+
  p('M-86 -95L-93 -159 -56 -129 -33 -181 -11 -129 33 -162 27 -113 -35 -94Z','#865331',ink,5)+
  line('M-86 -95L-93 -159 -56 -129 -33 -181 -11 -129 33 -162 27 -113 -35 -94Z',gold,3)+
  sparkle(-33,-136,2,light)+eye(-77,0,1.3)+eye(18,-10,1.4)+
  p('M-121 -45Q-68 -37 -31 -7L-6 -29 76 -62 47 -33 -34 -3Z','#16405a',ink,4)+
  p('M-55 28L-28 50 -4 18 -32 24Z',gold,ink,4)+
  many(7,i=>dot(54+6*i,-55+i*13,2+i%3,foam))
 return tendrils(9)+fin(0,-55,1.6,-5)+angler()
}
function scene(){
 return `<svg viewBox="0 0 1600 900" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
 ${sky()}${water()}${ship()}<g transform="translate(1230 343)"><g class="float" id="creature"></g></g>
 ${surf(1220,452,1.06)}${surf(362,469,.93)}
 <rect y="474" width="1600" height="220" fill="url(#shade)"/><rect y="690" width="1600" height="210" fill="#050c17"/>
 ${many(46,i=>`<circle class="mote" style="animation-delay:-${rand(9)}s" cx="${rand(1600)}" cy="${260+rand(340)}" fill="${i%2?light:foam}" r="${1+rand(2)}"/>`)}
 </svg>`
}
globalThis.Art={scene,monster}
})()

