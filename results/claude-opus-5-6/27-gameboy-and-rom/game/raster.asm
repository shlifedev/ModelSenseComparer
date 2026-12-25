; 래스터 표 만들기. 표는 줄마다 SCX 한 바이트, BGP 한 바이트이고 StatInt가 HBlank에 옮긴다.
SECTION "Raster", ROM0

; HL부터 B바이트를 A로 채운다(B = 0이면 아무것도 안 함)
FillLines:
  inc b
  jr .test
.loop
  ld [hl+], a
.test
  dec b
  jr nz, .loop
  ret

; 수면이 있는 화면. C = 물 위로 보이는 줄 수(0~hSplit)
; 물 위는 그대로, 수면 한 줄은 진하게, 물속은 한 단계 어둡게 하고 좌우로 일렁이게 한다
RasterWater:
  ldh a, [hRasNext]
  ld h, a
  ld l, 0
  ld b, c
  ldh a, [hCamX]
  call FillLines            ; SCX: 물 위
  ldh a, [hSplit]
  sub c
  jr z, .sky
  ld b, a                   ; B = 물속 줄 수
  push hl
  push bc
  ldh a, [hCamY]            ; 물결이 카메라가 아니라 물에 붙어 있도록 세계 좌표로 위상을 잡는다
  add l
  ld e, a
  ldh a, [hFrame]
  srl a
  add e
  ld e, a
  ld d, HIGH(WaveTable)
  ldh a, [hCamX]
  ld c, a
.wave
  ld a, [de]
  inc e
  add c
  ld [hl+], a
  dec b
  jr nz, .wave
  pop bc
  pop hl
  inc h
  push hl
  ld a, PAL_WATER
  call FillLines            ; BGP: 물속
  pop hl
  ld a, l
  or a
  jr z, .sky                ; 화면이 통째로 잠겼으면 수면은 화면 밖이다
  ld [hl], PAL_SURFACE
.sky
  ldh a, [hRasNext]
  inc a
  ld h, a
  ld l, 0
  ld b, c
  ld a, PAL_AIR
  call FillLines
  ldh a, [hSplit]
  ld l, a
  ld [hl], PAL_HUD
  ret

; 바다 안개: hWipe번 줄부터 아래를 희게, 그 아래 스프라이트는 숨긴다.
; LCD를 끈 화면도 흰색이라 불러오는 동안 번쩍이지 않는다
ApplyWipe:
  ldh a, [hWipe]
  cp 144
  ret nc
  ld l, a
  ldh a, [hRasNext]
  inc a
  ld h, a
  ld a, 144
  sub l
  ld b, a
  xor a
  call FillLines
  ld hl, wOam
  ld de, 4
  ld b, 40
  ldh a, [hWipe]
  ld c, a
.sprite
  ld a, c
  cp [hl]
  jr nc, .keep
  ld [hl], 0
.keep
  add hl, de
  dec b
  jr nz, .sprite
  ret

; 원근감 있는 바다: SEA_TOP번 줄부터 143번 줄까지.
; 줄마다 속도를 다르게 흘려(가까울수록 빠르게) 바닥이 눕고, 어두운 띠가 앞으로 밀려온다
DEF SEA_TOP EQU 80
DEF PAL_SEA1 EQU %11010010
DEF PAL_SEA2 EQU %11010111
RasterSea:
  ldh a, [hRasNext]
  ld h, a
  ld l, SEA_TOP
  ld de, wSeaRows
  ld bc, (144 - SEA_TOP) << 8 | 6
.line
  ld a, [de]                ; 줄의 위치(8.8) += 속도
  add c
  ld [de], a
  inc de
  ld a, [de]
  adc 0
  ld [de], a
  inc de
  ld [hl+], a
  ld a, c                   ; 한 줄 내려올 때마다 조금씩 빨라진다
  add 3
  ld c, a
  dec b
  jr nz, .line
  ; 띠: 화면 깊이(가까울수록 천천히 변하는 z)에 시간을 더해 명암을 가른다
  inc h
  ld l, SEA_TOP
  ld de, SeaDepth
  ldh a, [hFrame]
  srl a
  ld c, a
.band
  ld a, [de]
  inc de
  add c
  bit 4, a
  ld a, PAL_SEA1
  jr z, .light
  ld a, PAL_SEA2
.light
  ld [hl+], a
  ld a, l
  cp 144
  jr nz, .band
  ret

SeaDepth:                   ; z = 900 / (수평선에서의 거리 + 3)
  FOR I, 144 - SEA_TOP
    db (900 / (I + 3)) & 255
  ENDR

SECTION "Waves", ROM0, ALIGN[8]
WaveTable:                  ; 물속 일렁임(±2픽셀, 두 주기를 섞음)
  FOR I, 256
    db (MUL(SIN(I * 2048), 1.4) + MUL(SIN(I * 1536), 0.9) + 0.5) >> 16
  ENDR
LogoWave:                   ; 제목 물결(±3픽셀)
  FOR I, 256
    db (MUL(SIN(I * 1024), 3.0) + 0.5) >> 16
  ENDR
SineTable:                  ; 엔딩 등대 불빛(±127)
  FOR I, 256
    db (MUL(SIN(I * 256), 127.0) + 0.5) >> 16
  ENDR

SECTION "SeaVars", WRAM0
wSeaRows: ds (144 - SEA_TOP) * 2
