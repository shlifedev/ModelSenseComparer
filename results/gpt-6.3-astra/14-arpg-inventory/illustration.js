// 월해의 밤. 하늘, 해무, 파도와 기사 원화를 한 좌표계에 겹친다.
const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
function randomStream(seed) {
  return () => ((seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function paintNight(){
const r=randomStream(814);
const grad=(name,colors,x=0,y=1)=>`<linearGradient id="${name}" x2="${x}" y2="${y}">${colors.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
const star=(x,y,s,c)=>`<path fill="${c}" transform="translate(${x} ${y}) scale(${s})" d="M0 -6L1 -1 4 0 1 1 0 6 -1 1 -4 0 -1 -1Z"/>`;
const rocks=(h,col)=>`<path fill="${col}" d="M0 655V${h}${repeat(40,i=>`L${i*14} ${h+r()*48+Math.sin(i/40*Math.PI)*120}`)}V655Z"/>`;
return `<svg viewBox="0 0 540 670" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs>
${grad('sky','06111f 0e3047 29627b 79d9d7 2d8190 0c3149 081628')}
${grad('sea','8eddda 22728c 15445d 0b223a 06121f')}
${grad('luna','dffff6 c3fff2 65dcd6')}
${grad('fur','daf5f9 7da1bd 25405c 162037',.2)}
${grad('hair','e5fffd fffff7 c0e2ea 82aaca 375478',.25)}
${grad('lock','ffffff b8dded 507ca2',.7,.45)}
${grad('skin','ffe6ca e9af96 da8271 823f53',1,.25)}
${grad('cape','04384c 077482 06435d 09263f 0d162d',.7,.5)}
${grad('teal','83f9ed 109ca8 035772 0a1f37',.25)}
${grad('steel','e1ffff 6eafbe 284262 111b34 365979 10182e',.92,.34)}
${grad('silver','f8ffff 719cb7 233d5b b7d9df 436987',.82,.5)}
${grad('trim','ffedba d29153 754035 f9c984',.9,.3)}
${grad('pants','294767 101c35 0d142b 20304a',.88,.2)}
<radialGradient id="haze"><stop stop-color="#99fff3"/><stop offset="1" stop-color="#30d8f2" stop-opacity="0"/></radialGradient>
<radialGradient id="vignette"><stop offset=".48" stop-color="#061226" stop-opacity="0"/><stop offset="1" stop-color="#071523" stop-opacity=".89"/></radialGradient>
<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3" stitchTiles="stitch"/></filter>
<g id="rivet"><circle r="6" fill="url(#trim)"/><path fill="#203753" d="M0 -5L4 0 0 5 -4 0Z"/><path fill="#3ef9ee" d="M0 -4L2 0 0 2 -2 0Z"/></g>
</defs>
<rect width="540" height="670" fill="url(#sky)"/>
<circle cx="262" cy="245" r="252" fill="url(#haze)"/>
${repeat(145,()=>`<circle cx="${r()*540}" cy="${r()*345}" r="${.25+r()}" opacity="${.25+r()*.65}" fill="#bbf5fe"/>`)}
<g transform="translate(260 244)" fill="none" stroke="#a7fff2">
<circle r="159" opacity=".5"/><circle r="151" opacity=".6" stroke-width=".6"/><circle r="184" opacity=".22"/>
${repeat(96,i=>`<path opacity=".68" transform="rotate(${i*3.75})" d="M0 -151V-${i%8===0?168:i%4===0?159:154}"/>`)}
${repeat(8,i=>`<path transform="rotate(${i*45})" fill="#92e4df" d="M0 -174L4 -160 0 -149 -4 -160Z"/>`)}
<circle r="133" fill="url(#luna)" stroke="#fff" stroke-width="2"/>
<path fill="#87d9d8" opacity=".36" stroke="none" d="M-130 22Q-87 14 -89 -32L-71 -52 -67 -95 -32 -82 -43 -63 -32 -56 -52 -40 -74 -42 -76 -4 -98 7 -90 50Z M39 -125Q117 -98 130 -17L87 -42 92 -56 62 -60 68 -77 53 -80Z"/>
</g>
${repeat(18,()=>star(r()*540,r()*290,.5+r()*.64,'#abfffa'))}
<g fill="#baf5ee" opacity=".35">
<path d="M0 197L108 220 179 226 124 231 244 244 97 240 0 252Z M540 141L402 170 453 169 369 189 456 186 540 175Z M540 267L344 295 499 289Z"/>
</g>
<path fill="#326980" d="M0 376V246L61 293 77 278 123 318 159 339 208 363 260 373 382 341 408 315 438 316 472 280 540 243V382Z"/>
<path fill="#184961" d="M0 357V247L48 270 81 259 117 331 143 348 153 341 193 369H0 M540 360V252L482 249 454 286 449 328 431 310 405 344 353 369H540"/>
<path fill="#163c53" d="M117 340L125 268 130 257 132 219 136 251 143 262 147 266 143 269 146 293 151 287 155 316 161 312 165 350Z"/>
<path fill="#9efef0" d="M130 271L132 263 134 271ZM138 272L139 264 141 272Z"/>
<path fill="#19405c" d="M136 187q10 -1 14 6q4 -10 18 -13q-14 9 -17 18q-7 -8 -15 -11 M89 157q17 0 25 11q0 -9 14 -13q-10 6 -12 19q-15 -14 -27 -17 M181 242q5 -6 12 0q1 -6 10 -9q-6 6 -8 13Z M380 135q12 -1 15 5q1 -7 11 -9q-9 5 -10 13Z"/>
<path fill="url(#sea)" d="M0 368H540V670H0Z"/>
${repeat(190,()=>{let x=r()*540,y=r()*215+369;return `<path opacity="${r()*.6}" fill="#a1ffff" d="M${x} ${y}l${5+r()*64} -1 -${r()*42} ${r()*3}Z"/>`})}
${rocks(360,'#13374c')}${rocks(414,'#0c2137')}
<rect width="540" height="670" fill="url(#vignette)"/>
<g fill="none" stroke="#8ddfdc" opacity=".68"><path d="M63 466Q84 432 130 430L119 426Q135 414 155 420Q181 424 177 445Q168 430 149 460L120 491 M351 490Q398 486 416 453Q442 416 470 452Q438 438 420 485"/>${repeat(80,()=>`<circle cx="${r()*540}" cy="${398+r()*134}" r="${r()*2}"/>`)}</g>
<!-- 바람에 뒤집힌 망토와 뒷머리 -->
<g stroke-linejoin="round" stroke-linecap="round" stroke="#0b223b" stroke-width="1.6">
<path fill="url(#cape)" d="M268 248Q323 246 369 307C414 359 441 333 500 378Q462 367 447 387Q491 410 510 438Q455 418 413 426L441 453Q441 480 486 497Q422 502 395 471L421 514Q366 486 345 445L383 547 276 520Z"/>
<path fill="#1096a0" d="M303 253C391 269 384 360 507 341Q475 365 453 359L468 370C361 365 359 285 303 275Z"/>
<path fill="#63e4d8" stroke="none" d="M307 254C395 264 381 350 503 342C394 357 377 273 307 254Z"/>
<path fill="#08253b" stroke="none" d="M337 294Q403 391 465 393Q425 396 396 387L422 419 383 396 406 465 347 398Z"/>
<path fill="none" stroke="#359fa8" stroke-width="2" d="M363 332Q386 404 454 413M358 365L391 462 416 492M360 327Q374 376 408 392"/>
<path fill="url(#hair)" d="M267 162C339 120 367 221 444 189C403 217 379 200 352 198Q374 220 412 224Q390 231 365 223C388 257 432 225 460 265C426 238 408 268 367 254Q400 278 418 270Q404 286 367 277L394 298Q362 294 323 272L328 290 283 244Z"/>
<path stroke="none" fill="#6491af" d="M310 182Q346 181 375 207L357 201Q385 240 418 235L396 240Q362 239 335 213Q370 273 410 274Q364 281 324 239L356 275 292 232Z"/>
<path fill="none" stroke="#e3ffff" stroke-width="2" d="M296 165C360 136 390 212 435 172M302 179C357 152 427 259 463 202M346 215C406 292 421 211 473 255"/>
<!-- 외투 자락과 다리 -->
<path fill="url(#cape)" d="M219 355Q205 399 174 456L186 439 124 537Q172 516 201 489L177 548 244 508 337 496 379 545 364 494Q396 537 429 546Q367 471 325 353Z"/>
<path fill="url(#pants)" d="M248 364L309 361Q344 394 340 444L329 503 354 592 298 603 267 468 236 521 214 608 157 611 191 501 209 414Z"/>
<path fill="url(#steel)" d="M181 523L235 525 216 577 204 646 128 657 164 586Z M289 502L340 488 356 567 392 662 317 641 306 581Z"/>
<path fill="none" stroke="#7095b2" stroke-width="3" d="M175 554L206 576 225 550 M169 569L201 591 219 568 M296 538L320 557 346 525 M301 554L324 572 348 544"/>
<path fill="#060e22" stroke="none" d="M248 403L315 417 277 420 275 449 261 464 226 530 207 537Z"/>
<path fill="url(#steel)" d="M198 475L215 461 251 480 249 504 235 514 227 539 201 533 179 570 183 530 171 527Z M280 475L326 453 341 468 333 497 343 536 311 558 293 525 284 512Z"/>
<path fill="url(#silver)" d="M190 478L221 472 250 491 227 510 209 502 190 511Z M278 477L308 462 341 478 326 505 308 498 295 510Z"/>
<path fill="#12233b" d="M216 480L242 492 226 503Z M305 470L335 479 318 491Z"/>
<path fill="url(#teal)" d="M227 373Q235 393 267 401L243 451 189 488 217 409Z M296 388L320 360 362 462 331 442Z"/>
<path fill="none" stroke="#b6cfbd" d="M235 389L201 471 240 442 259 404 M314 379L352 451 334 435"/>
<!-- 오른팔과 흉갑 -->
<path fill="url(#steel)" d="M239 242L216 257 194 277 187 323 167 373 189 393 212 350 227 309 245 295Z"/>
<path fill="url(#silver)" d="M226 242Q187 244 180 302L202 291 225 306 241 257Z"/>
<path fill="#15293e" d="M175 320L193 311 208 325 190 380 163 376Z"/>
<path fill="url(#steel)" d="M240 232L210 271 204 299 219 319 226 355 216 391 277 407 323 370 301 340 326 270 286 239Z"/>
<path fill="url(#silver)" d="M215 264L254 282 300 261 297 295 270 330 224 316 206 295Z"/>
<path fill="url(#steel)" d="M207 286L254 296 285 279 274 309 251 320 222 311Z"/>
<path fill="#132339" d="M226 321L252 333 298 303 291 339 273 355 226 344Z"/>
<path fill="none" stroke="url(#trim)" stroke-width="3" d="M212 273L253 293 297 267M220 322L252 335 288 315M224 336L253 348 287 330"/>
<path fill="#673a32" d="M292 253L302 262 225 350 219 336Z"/>
<path fill="#392834" d="M214 347L253 363 305 337 318 364 251 386 209 368Z"/>
<path fill="none" stroke="url(#trim)" stroke-width="3" d="M215 352L252 367 308 343 M210 367L254 382 315 360"/>
<path fill="url(#trim)" d="M236 370L254 352 274 367 251 391Z"/>
<path fill="#0c2337" d="M242 370L254 359 267 368 251 384Z"/>
<use href="#rivet" x="254" y="370"/>
<path fill="#553632" d="M276 381L322 362 333 395 293 409Z"/>
<path fill="#a15d3b" d="M276 381L322 362 326 377 307 393 280 392Z"/>
<use href="#rivet" x="304" y="385"/>
<!-- 얼굴 -->
<path fill="url(#skin)" d="M232 175L232 195 228 203 220 212 228 215 228 222 237 237 251 235 259 253 289 230 282 182Z"/>
<path fill="#ab5d58" stroke="none" d="M238 181L265 210 257 221 243 233 252 231 262 244 282 225 277 190Z"/>
<path fill="#fff9e6" stroke="none" d="M232 201L245 202 237 206 234 205Z"/>
<path fill="#0e5966" d="M235 201L239 202 237 206 235 205Z"/>
<path fill="#2a2438" stroke="none" d="M230 199L238 199 247 202 250 199 247 204 234 202Z M228 218L238 218 233 220Z"/>
<path fill="none" stroke="#63313d" d="M234 193L249 197"/>
<path fill="url(#hair)" d="M223 198Q211 170 249 145Q280 130 309 156L333 162 316 166Q342 193 332 222L347 243Q315 232 306 212Q319 233 303 251L286 237 280 207Q278 237 247 245Q263 224 256 200L250 178Q246 194 226 199L236 180Q220 196 216 211Z"/>
<path fill="#7facc3" stroke="none" d="M249 162L272 197 264 193 268 216 254 235Q268 214 249 162 M273 159L313 183 308 175 332 199 327 218 305 200 296 212 284 197 276 219 276 188Z"/>
<path fill="url(#lock)" stroke="#6286a0" stroke-width=".8" d="M283 148Q229 139 214 197Q231 164 265 161Q235 175 223 195Q244 185 250 176Q273 203 245 240Q277 218 258 173Q274 197 291 194L275 174 312 187 292 161 314 164Z"/>
<path fill="none" stroke="#faffff" stroke-width="2" d="M218 182Q237 141 277 149M253 168Q277 185 256 226M258 158Q289 153 301 171M266 163L286 187"/>
<path fill="url(#steel)" d="M279 195L284 160 291 178 317 143 310 173 338 157 313 189 332 185 296 206Z"/>
<path fill="none" stroke="url(#trim)" stroke-width="2" d="M284 193L317 143 293 193 332 162 302 193"/>
<path fill="url(#skin)" d="M269 204L302 189Q286 214 269 214Z"/>
<path fill="#ab5650" stroke="none" d="M275 204L295 195 275 210Z"/>
<use href="#rivet" x="284" y="195"/>
<path fill="#64fcf6" stroke="#d8aa62" d="M277 207L281 225 276 233 272 224Z"/>
<!-- 목도리와 어깨 -->
<path fill="url(#teal)" d="M209 231L239 239 257 234 306 213 321 234 290 260 249 281 220 253Z"/>
<path fill="#0d425c" stroke="none" d="M212 233Q255 252 276 233L256 255 301 235 254 273 235 259 257 259 228 250Z"/>
<path fill="none" stroke="#56c8ce" d="M209 229Q239 245 262 232L305 213M216 242L246 254 280 242"/>
<path fill="url(#fur)" d="M270 263L293 232 304 237 326 211 321 231 348 220 338 235 370 237 352 251 375 267 347 267 364 281 321 273 327 287Z"/>
<path fill="url(#steel)" d="M295 270Q334 222 365 272L376 300 348 294 327 311 295 302Z"/>
<path fill="url(#silver)" d="M295 271Q344 220 368 278L330 265 307 290Z"/>
<path fill="none" stroke="#c9fcff" stroke-width="2" d="M296 269Q336 225 364 273"/>
<path fill="none" stroke="url(#trim)" stroke-width="3" d="M296 294L326 304 346 286 369 291 M327 286L348 276 367 285"/>
<path fill="#124367" stroke="url(#trim)" stroke-width="3" d="M262 264L288 239 306 264 280 288Z"/>
<path fill="#43f4db" d="M271 263L287 247 295 264 281 279Z"/>
<path fill="#e1ffff" stroke="none" d="M271 263L287 247 281 265Z"/>
<path fill="url(#pants)" d="M316 300L353 292 348 334 307 390 285 362 313 328Z"/>
<path fill="url(#steel)" d="M267 367L303 313 317 322 345 314 338 346 298 386Z"/>
<path fill="url(#silver)" d="M283 351L304 321 314 333 336 325 309 351 303 376Z"/>
<path fill="none" stroke="url(#trim)" stroke-width="3" d="M274 352L303 375 321 365"/>
<path fill="#1c2537" d="M280 354L304 371 278 403 246 385 251 372Z"/>
<!-- 월검 -->
<g transform="translate(224 419) rotate(40)">
<path fill="#161b31" stroke="url(#trim)" stroke-width="3" d="M-6 0V-110H6V0Z"/>
${repeat(9,i=>`<path stroke="#bd7950" d="M-6 -${i*11}l12 -6"/>`)}
<path fill="url(#trim)" d="M0 -143L12 -119 0 -100 -12 -119Z"/>
<use href="#rivet" y="-120"/>
<path fill="url(#silver)" stroke="#9fffff" stroke-width="2" d="M-13 1L-18 74 0 260 17 68 12 1Z"/>
<path fill="#163856" d="M0 3L0 219 15 70 10 3Z"/>
<path fill="#67ffff" stroke="none" d="M-6 18L0 39 7 18 1 158Z"/>
<path fill="url(#trim)" d="M-68 -36L-31 -12 0 -25 32 -12 68 -36 46 -1 17 9 0 33 -18 9 -46 -1Z"/>
<path fill="url(#steel)" d="M-55 -21L-28 -8 0 -19 25 -9 55 -20 38 -3 11 5 0 24 -12 5 -37 -4Z"/>
<path fill="#03eddf" stroke="#defdff" d="M0 -16L10 -2 0 14 -10 -2Z"/>
</g>
<path fill="#152334" d="M263 357L280 367 267 384 257 380 250 389 231 377 235 370Z"/>
<path fill="none" stroke="#6686a2" stroke-width="3" d="M239 370L255 381M245 365L260 376M252 361L266 371"/>
<path fill="url(#silver)" d="M166 328L196 347 196 374 180 386 152 362Z"/>
<path fill="#16273c" d="M151 358L180 381 170 407 154 405 144 387Z"/>
<path fill="url(#steel)" d="M150 357L176 379 165 384 144 376Z M146 381L161 387 156 400 144 393Z M165 389L177 379 175 396 169 404 161 401Z"/>
<path fill="none" stroke="#6b91a6" d="M147 388L160 394M149 395L159 399M167 389L174 393M165 396L171 399"/>
<path fill="none" stroke="#c0eff1" stroke-width="2" d="M167 330L152 357 145 387M186 292L205 263 226 251"/>
</g>
<path fill="#082334" d="M0 471Q70 552 129 540L98 557Q183 534 235 605Q250 578 278 578L262 593Q340 529 377 562Q425 503 465 530L438 532 490 548 540 510V670H0Z"/>
<path fill="none" stroke="#268991" stroke-width="1.7" d="M0 471Q70 552 129 540L98 557Q183 534 235 605M540 502Q468 553 437 534L453 530Q405 510 381 568Q337 529 262 593L278 578M365 581Q415 524 468 560M131 570Q197 555 230 614"/>
<path fill="#195369" d="M0 515Q107 624 196 578L174 598Q206 590 256 628L304 608Q392 617 436 562L420 588 540 538V670H0Z"/>
<path fill="#071927" d="M0 520Q119 630 178 593L146 613Q198 587 256 632Q402 632 455 565L463 581 540 536V670H0Z"/>
<g class="flecks">${repeat(78,()=>star(40+r()*450,238+r()*344,.25+r()*.7,'#81fff9'))}</g>
<rect width="540" height="670" filter="url(#grain)" opacity=".115" style="mix-blend-mode:overlay"/>
</svg>`;
}
document.getElementById('scene').innerHTML=paintNight();
