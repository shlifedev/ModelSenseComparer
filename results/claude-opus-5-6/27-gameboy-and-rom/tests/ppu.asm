; PPU 타이밍: 모드 길이, LY, STAT 인터럽트, VRAM/OAM 잠금, OAM DMA
INCLUDE "lib.inc"
HEADER "TEST PPU", 0, 0

SECTION "Suite", ROM0
SuiteName: db "PPU TIMING", 0

SECTION "VecVBlank", ROM0[$40]
  ld b, $40
  jp hl
SECTION "VecStat", ROM0[$48]
  ld b, $48
  jp hl

DEF BASE EQU LCDCF_ON | LCDCF_BG8000 | LCDCF_BGON | LCDCF_OBJON

; 화면을 끄고 \1(SCX), \2(LCDC에 더할 비트)로 다시 켠다
MACRO SCREEN
  call LcdOff
  ld a, \1
  ldh [rSCX], a
  ld a, BASE | (\2)
  ldh [rLCDC], a
ENDM
; OAM에 스프라이트를 놓는다: SPR 번호, X (51번 줄에 걸치는 Y)
MACRO SPR
  ld hl, $FE00 + (\1) * 4
  ld a, 64
  ld [hl+], a
  ld a, \2
  ld [hl+], a
  xor a
  ld [hl+], a
  ld [hl], a
ENDM
; LYC=50에서 깨어나 36+n M-cycle 뒤에 읽는다. (레지스터 & 마스크)==값이 처음 되는 n을 A로
; FLIP 레지스터, 마스크, 값, 시작 n
MACRO FLIP
  ld c, LOW(\1)
  ld de, ((\2) << 8) | (\3)
  ld a, \4
  call FindFlip
ENDM
; 51번 줄의 모드 3 길이(M-cycle)를 기록
MACRO MODE3
  call Mode3Length
  REPORT
ENDM

TEST_START
  xor a
  ldh [rWX], a
  ldh [rWY], a
  ld a, 50
  ldh [hTmp + 1], a

  TEST "한 줄은 114 M-cycle", "Pan Docs, Rendering: 한 줄 456도트. LY=51과 LY=52가 처음 읽히는 시각의 차"
  SCREEN 0, 0
  FLIP rLY, $FF, 51, 0
  ld b, a
  FLIP rLY, $FF, 52, 0
  sub b
  REPORT
  EXPECT 114
  TEST "모드 2 / 모드 3 / 모드 0의 길이", "Pan Docs, PPU modes: 80 / 172 / 204도트 = 20 / 43 / 51 M-cycle(SCX=0, 스프라이트 없음)"
  FLIP rSTAT, 3, 2, 60
  ld b, a
  push bc
  FLIP rSTAT, 3, 3, 60
  pop bc
  ld c, a
  sub b
  REPORT
  push bc
  FLIP rSTAT, 3, 0, 100
  pop bc
  ld b, a
  sub c
  REPORT
  push bc
  FLIP rSTAT, 3, 2, 150
  pop bc
  sub b
  REPORT
  EXPECT 20, 43, 51
  TEST "SCX%8 = 4면 모드 3이 4도트 길어진다", "Pan Docs, Mode 3 length: SCX%8도트. 4의 배수라 M-cycle로도 정확히 1"
  SCREEN 4, 0
  MODE3
  SCREEN 8, 0
  MODE3
  EXPECT 44, 43
  TEST "윈도 6 + SCX%8 2 = 8도트", "Pan Docs, Mode 3 length: 윈도 6도트. 합이 4의 배수가 되도록 SCX=2와 같이 잰다"
  ld a, 87
  ldh [rWX], a
  SCREEN 2, LCDCF_WINON
  MODE3
  EXPECT 45
  xor a
  ldh [rWX], a

  TEST "스프라이트 지연: 서로 다른 타일 4개 / 타일 뒤쪽 2개 / 같은 자리 2개+1개", "Pan Docs, OBJ penalty: 11×4=44 / 6×2=12 / (11+6)+11=28도트"
  call LcdOff
  SPR 0, 8
  SPR 1, 24
  SPR 2, 40
  SPR 3, 56
  SCREEN 0, 0
  MODE3
  call LcdOff
  call ClearOam
  SPR 0, 13
  SPR 1, 29
  SCREEN 0, 0
  MODE3
  call LcdOff
  call ClearOam
  SPR 0, 8
  SPR 1, 8
  SPR 2, 40
  SCREEN 0, 0
  MODE3
  EXPECT 54, 46, 50
  TEST "스프라이트 12개 중 10개만 시간을 쓴다", "Pan Docs, Selection priority: 줄마다 처음 10개. 6도트 × 10 = 15 M-cycle"
  call LcdOff
  call ClearOam
  FOR I, 12
    SPR I, 13 + 8 * I
  ENDR
  SCREEN 0, 0
  MODE3
  EXPECT 58
  TEST "LCDC.1=0이면 스프라이트가 시간을 쓰지 않는다", "Pan Docs, pixel FIFO: DMG는 OBJ가 꺼져 있으면 가져오지 않는다"
  call LcdOff
  xor a
  ldh [rSCX], a
  ld a, BASE & ~LCDCF_OBJON
  ldh [rLCDC], a
  MODE3
  EXPECT 43
  call LcdOff
  call ClearOam

  TEST "153번 줄에서 LY=153으로 읽히는 시간", "Pan Docs, Line 153: 몇 도트 만에 0이 된다. DMG에서 4도트(1 M-cycle)라는 값은 문서에 없어 기억에 따랐어요"
  SCREEN 0, 0
  ld a, 152
  ldh [hTmp + 1], a
  FLIP rLY, $FF, 153, 0
  ld b, a
  push bc
  FLIP rLY, $FF, 0, 0
  pop bc
  sub b
  REPORT
  EXPECT 1
  TEST "한 프레임은 17556 M-cycle(직전 / 그 순간)", "Pan Docs, Rendering: 154줄 × 456도트 = 70224도트. HALT로 VBlank에 맞춘 뒤 다음 VBlank를 기다린다"
  FOR N, 2
    ld a, IEF_VBLANK
    ldh [rIE], a
    xor a
    ldh [rIF], a
    halt
    nop
    xor a
    ldh [rIF], a
    DELAY 17547 + N
    ldh a, [rIF]
    and 1
    REPORT
  ENDR
  EXPECT 0, 1

; \1 = STAT에 쓸 값. VBlank에서 다음 VBlank까지 걸린 STAT 인터럽트 수
MACRO COUNT_STAT
  ld a, \1
  call CountStat
  REPORT
ENDM
  TEST "프레임당 STAT 인터럽트: 모드 0 / 모드 1 / LYC", "Pan Docs, STAT: 모드 0은 보이는 줄마다 한 번(144), 나머지는 한 번씩"
  ld a, 70
  ldh [rLYC], a
  COUNT_STAT STATF_MODE0
  COUNT_STAT STATF_MODE1
  COUNT_STAT STATF_LYC
  EXPECT 144, 1, 1
  TEST "STAT blocking: 모드 0과 모드 1을 함께 켜도 144번", "Pan Docs, STAT blocking의 예: 모드 0에 이어 모드 1이 오면 선이 내려가지 않아 인터럽트가 없다"
  COUNT_STAT STATF_MODE0 | STATF_MODE1
  EXPECT 144
  TEST "LYC=0 인터럽트는 아직 VBlank일 때 온다", "Pan Docs, INT $48: 0번 줄이 아니라 153번 줄이 시작된 직후. STAT 모드가 1"
  xor a
  ldh [rLYC], a
  ld a, STATF_LYC
  ldh [rSTAT], a
  ld a, IEF_STAT
  ldh [rIE], a
  xor a
  ldh [rIF], a
  halt
  nop
  ldh a, [rSTAT]
  and 7
  REPORT
  EXPECT 5
  TEST "LCD를 끄면 LY=0, 모드 0", "Pan Docs, STAT: 꺼져 있으면 모드는 0으로 읽힌다"
  call LcdOff
  ldh a, [rLY]
  REPORT
  ldh a, [rSTAT]
  and 3
  REPORT
  EXPECT 0, 0

; \1 주소를 LYC=50 뒤 \2만큼 기다려 읽는다
MACRO PEEK_AT
  ld de, \1
  ld a, \2
  call SyncRead
  REPORT
ENDM
  TEST "VRAM 읽기: 모드 2 / 모드 3 / 모드 0", "Pan Docs, PPU modes 표: 모드 3에서만 막히고 보통 $FF가 읽힌다"
  ld a, 50
  ldh [hTmp + 1], a
  ld a, $5A
  ld [$8FF0], a
  ld [$FE9E], a             ; 40번째 스프라이트의 타일 번호(Y=0이라 보이지 않는다)
  SCREEN 0, 0
  PEEK_AT $8FF0, 87
  PEEK_AT $8FF0, 117
  PEEK_AT $8FF0, 177
  EXPECT $5A, $FF, $5A
  TEST "OAM 읽기: 모드 2 / 모드 3 / 모드 0", "Pan Docs, PPU modes 표: 모드 2와 3에서 막힌다"
  PEEK_AT $FE9E, 87
  PEEK_AT $FE9E, 117
  PEEK_AT $FE9E, 177
  EXPECT $FF, $FF, $5A
  TEST "모드 3에 쓴 VRAM은 무시된다", "Pan Docs, PPU modes: 접근할 수 없는 동안의 쓰기는 무시"
  ld de, $8FF0
  ld a, 117
  call SyncRead             ; 읽은 시점은 모드 3 한가운데
  ld a, $11
  ld [de], a
  call LcdOff
  ld a, [$8FF0]
  REPORT
  EXPECT $5A

  TEST "OAM DMA는 160바이트를 옮긴다(복사 뒤 다른 바이트 수, 마지막 값)", "Pan Docs, OAM DMA: $XX00-$XX9F → $FE00-$FE9F"
  ld hl, $C900
  ld b, 160
.fill
  ld a, l
  xor $A5
  ld [hl+], a
  dec b
  jr nz, .fill
  ld hl, DmaCode
  ld de, hDma
  ld b, DmaCodeEnd - DmaCode
.copyCode
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .copyCode
  ld a, 3
  call RunDma
  ld hl, $FE00
  ld de, $C900
  ld bc, $A000              ; B = 160, C = 0
.compare
  ld a, [de]
  inc de
  cp [hl]
  jr z, .same
  inc c
.same
  inc hl
  dec b
  jr nz, .compare
  ld a, c
  REPORT
  ld a, [$FE9F]
  REPORT
  EXPECT 0, $9F ^ $A5
  TEST "DMA 중에는 OAM이 읽히지 않는다(쓰기 뒤 M159~M162)", "Pan Docs: 160 M-cycle 걸린다. gbctr: 시작이 늦다(한 사이클이라는 값은 기억에 따름). 그래서 M161까지 $FF"
  FOR N, 4
    ld a, N
    call RunDma
    REPORT
  ENDR
  EXPECT $FF, $FF, $FF, $9F ^ $A5
  TEST_FINISH

SECTION "Helpers", ROM0
FindFlip:                   ; A = 시작 n, C = 레지스터, D = 마스크, E = 값
  ldh [hTmp], a
  ldh a, [hTmp + 1]
  ldh [rLYC], a
  ld a, STATF_LYC
  ldh [rSTAT], a
  ld a, IEF_STAT
  ldh [rIE], a
.next
  xor a
  ldh [rIF], a
  halt
  nop
  ldh a, [hTmp]
  call VarDelay
  ldh a, [c]
  and d
  cp e
  ldh a, [hTmp]
  ret z
  inc a
  ldh [hTmp], a
  jr nz, .next
  dec a
  ret

Mode3Length:
  FLIP rSTAT, 3, 3, 60
  ld b, a
  push bc
  FLIP rSTAT, 3, 0, 100
  pop bc
  sub b
  ret

SyncRead:                   ; DE = 주소, A = n
  ldh [hTmp], a
  ldh a, [hTmp + 1]
  ldh [rLYC], a
  ld a, STATF_LYC
  ldh [rSTAT], a
  ld a, IEF_STAT
  ldh [rIE], a
  xor a
  ldh [rIF], a
  halt
  nop
  ldh a, [hTmp]
  call VarDelay
  ld a, [de]
  ret

CountStat:
  ldh [rSTAT], a
  di
  ld a, IEF_VBLANK
  ldh [rIE], a
  xor a
  ldh [rIF], a
  halt
  nop
  xor a
  ldh [rIF], a
  ld a, IEF_VBLANK | IEF_STAT
  ldh [rIE], a
  ld c, 0
  ld hl, .isr
  ei
.wait
  halt
  nop
  jr .wait
.isr
  bit 3, b                  ; $48이면 STAT
  jr z, .vblank
  inc c
  reti
.vblank
  add sp, 2
  ldh a, [rIF]              ; 같은 순간에 걸린 STAT도 센다
  and IEF_STAT
  rrca
  add c
  ret

; HRAM에서 실행한다. A = nop 개수. DMA를 쓰고 159+A번째 사이클에 [HL]을 읽어 A로 돌려준다
DmaCode:
LOAD "DmaRoutine", HRAM[$FFC0]
hDma:
  ld a, $C9
  ldh [rDMA], a             ; M0
  ld b, 38                  ; M2
.wait
  dec b
  jr nz, .wait              ; 38 × 4 - 1 → M153
.slide
  jr .slide                 ; 실행 전에 거리를 고쳐 쓴다. 3사이클 → M156, nop N개, nop
  nop
  nop
  nop
  nop
  ld a, [hl]
  ret
hDmaEnd:
ENDL
DmaCodeEnd:

RunDma:
  cpl
  add 4                     ; 3 - A
  ld [hDma.slide + 1], a
  ld hl, $FE9F
  jp hDma
