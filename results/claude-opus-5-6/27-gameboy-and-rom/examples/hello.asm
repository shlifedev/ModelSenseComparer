; 어셈블러 맛보기: 화면에 글자를 찍고, 줄마다 SCX를 바꿔 물결치게 한다.
; 고친 뒤 "빌드하고 실행"을 누르면 바로 돌아간다.
INCLUDE "game/hardware.inc"

HEADER "HELLO", $00, $00

SECTION "Main", ROM0[$150]
Start:
  di
  ld sp, $FFFE
.vblank                     ; LCD는 VBlank에서만 끈다
  ldh a, [rLY]
  cp 144
  jr nz, .vblank
  xor a
  ldh [rLCDC], a

  ld hl, $8000              ; VRAM을 비우고
  ld bc, $2000
.clear
  xor a
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .clear

  ld hl, Font               ; 글꼴을 $9200(타일 32번)부터 푼다
  ld de, $9200
  ld bc, FontEnd - Font
.font
  ld a, [hl+]
  ld [de], a
  inc de
  ld [de], a
  inc de
  dec bc
  ld a, b
  or c
  jr nz, .font

  ld hl, Text
  ld de, $9800 + 8 * 32 + 4
.text
  ld a, [hl+]
  or a
  jr z, .textDone
  ld [de], a
  inc de
  jr .text
.textDone
  ld a, %11100100
  ldh [rBGP], a
  ld a, LCDCF_ON | LCDCF_BGON
  ldh [rLCDC], a

Loop:                       ; 줄이 바뀔 때마다 SCX = Wave[LY + 시간]
  ldh a, [rLY]
.wait
  ld b, a
  ldh a, [rLY]
  cp b
  jr z, .wait
  cp 144
  jr nz, .line
  ld hl, wTime
  inc [hl]
.line
  ld hl, wTime
  add [hl]
  ld l, a
  ld h, HIGH(Wave)
  ld a, [hl]
  ldh [rSCX], a
  jr Loop

Text: db "HELLO, DMG!", 0

SECTION "Wave", ROM0, ALIGN[8]
Wave:
  FOR I, 256
    db (MUL(SIN(I * 1024), 6.0) + 0.5) >> 16
  ENDR

SECTION "Vars", WRAM0
wTime: ds 1

SECTION "Font", ROM0
INCLUDE "game/font.inc"
