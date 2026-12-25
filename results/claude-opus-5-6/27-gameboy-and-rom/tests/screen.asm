; 화면: 실제로 그려진 픽셀을 본다. LD B,B를 만나면 실행기가 HL의 (x,y) 목록에 해당하는
; 화면 밝기(0~3)를 DE에 써 준다. 기대값과 비교하는 것은 이 ROM이다.
INCLUDE "lib.inc"
HEADER "TEST SCREEN", 0, 0

SECTION "Suite", ROM0
SuiteName: db "SCREEN", 0

DEF BASE EQU LCDCF_ON | LCDCF_BG8000 | LCDCF_BGON | LCDCF_OBJON

; SHOOT x, y, x, y ... : 세 프레임 뒤 그 점들의 밝기를 기록
MACRO SHOOT
  call Wait3
  SHOOT_NOW \#
ENDM
MACRO SHOOT_NOW
  ld hl, .p\@
  call Shoot
  jr .e\@
.p\@
  db _NARG / 2, \#
.e\@
ENDM
; SPR 번호, Y, X, 타일, 속성
MACRO SPR
  ld hl, $FE00 + (\1) * 4
  ld a, \2
  ld [hl+], a
  ld a, \3
  ld [hl+], a
  ld a, \4
  ld [hl+], a
  ld [hl], \5
ENDM
MACRO LCD
  ld a, BASE | (\1)
  ldh [rLCDC], a
ENDM
; (열, 행)에서 가로 \3칸을 타일 \4로
MACRO TILES
  ld hl, SCRN0 + (\2) * 32 + (\1)
  ld b, \3
  ld a, \4
.t\@
  ld [hl+], a
  dec b
  jr nz, .t\@
ENDM

TEST_START
  ld hl, Tiles
  ld de, $8000
  ld b, TilesEnd - Tiles
.tiles
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .tiles
  ld a, $E4                 ; 색 번호 = 밝기
  ldh [rBGP], a
  ldh [rOBP0], a
  ld a, $1B                 ; 뒤집은 팔레트
  ldh [rOBP1], a

  TEST "한 줄에 스프라이트 10개까지, OAM 순서로 고른다", "Pan Docs, Selection priority: X와 상관없이 OAM 앞쪽 10개. 오른쪽부터 놓은 12개 중 11, 12번째(맨 왼쪽)가 빠진다"
  FOR I, 12
    SPR I, 32, 8 + (11 - I) * 12, 3, 0
  ENDR
  LCD 0
  SHOOT 136,20, 124,20, 112,20, 100,20, 88,20, 76,20, 64,20, 52,20, 40,20, 28,20, 16,20, 4,20
  EXPECT 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0
  TEST "화면 밖 X=0 스프라이트도 10개에 들어간다", "Pan Docs, Selection priority: 화면 밖이어도 한 줄 제한에 포함"
  call Clear
  FOR I, 10
    SPR I, 32, 0, 3, 0
  ENDR
  SPR 10, 32, 80, 3, 0
  SPR 11, 48, 80, 3, 0      ; 다른 줄에 있으면 보인다
  LCD 0
  SHOOT 74,20, 74,36
  EXPECT 0, 3
  TEST "겹치면 X가 작은 쪽, 같으면 OAM 앞쪽이 위", "Pan Docs, Drawing priority(Non-CGB). 투명한 픽셀에는 뒤쪽 스프라이트가 비친다"
  call Clear
  SPR 0, 32, 44, 1, 0       ; 화면 x 36~43
  SPR 1, 32, 40, 3, 0       ; 화면 x 32~39, X가 작아 위에 온다
  SPR 2, 32, 80, 1, 0
  SPR 3, 32, 80, 3, 0       ; 같은 X, OAM 뒤쪽이라 가려진다
  SPR 4, 32, 108, 4, 0      ; 왼쪽 절반만 색 3
  SPR 5, 32, 109, 1, 0
  LCD 0
  SHOOT 37,20, 41,20, 75,20, 101,20, 105,20
  EXPECT 3, 1, 1, 3, 1
  TEST "BG 우선 속성: 색 0 위에만 보이고, 뒤에 가려진 스프라이트가 대신 나오지 않는다", "Pan Docs, OAM의 BG over OBJ 설명: 먼저 스프라이트끼리 정하고 그다음 BG와 비교한다"
  call Clear
  TILES 4, 2, 6, 2          ; x 32~79, y 16~23
  SPR 0, 32, 40, 3, OAMF_PRI    ; BG 색 2 위
  SPR 1, 32, 100, 3, OAMF_PRI   ; BG 색 0 위
  SPR 2, 32, 60, 3, OAMF_PRI    ; 앞쪽(X가 작음)인데 BG 뒤
  SPR 3, 32, 61, 1, 0           ; 보통이라면 BG 위
  SPR 4, 32, 72, 1, 0
  LCD 0
  SHOOT 35,20, 95,20, 55,20, 60,20, 66,20
  EXPECT 2, 3, 2, 1, 1
  TEST "8x16, 상하 좌우 뒤집기, OBP1", "Pan Docs, OAM Byte 2-3: 타일 번호의 비트 0은 무시. 뒤집기는 16픽셀 전체 기준. OBP1=$1B는 색 1→2, 3→0"
  call Clear
  SPR 0, 32, 20, 7, 0            ; 7이지만 6, 7을 쓴다: 위 색 1, 아래 색 3
  SPR 1, 32, 40, 6, OAMF_YFLIP
  SPR 2, 32, 60, 4, 0            ; 위 타일 4: 왼쪽 색 3, 오른쪽 투명
  SPR 3, 32, 80, 4, OAMF_XFLIP
  SPR 4, 32, 100, 6, OAMF_PAL1
  LCD LCDCF_OBJ16
  SHOOT 15,18, 15,28, 35,18, 35,28, 53,18, 57,18, 73,18, 77,18, 95,18
  EXPECT 1, 3, 3, 1, 3, 0, 0, 3, 2

  TEST "BG 스크롤: SCX, SCY와 256픽셀 되감기", "Pan Docs, Viewport: BG 좌표 = (화면 + 스크롤) mod 256"
  call Clear
  TILES 0, 0, 1, 3          ; BG (0,0)~(7,7)
  ld a, 250
  ldh [rSCX], a
  ld a, 246
  ldh [rSCY], a
  LCD 0
  SHOOT 5,10, 6,10, 13,10, 14,10, 6,9, 6,17, 6,18
  EXPECT 0, 3, 3, 0, 0, 3, 0
  TEST "$8800 방식 타일 번호와 LCDC.0", "Pan Docs, VRAM Tile Data: LCDC.4=0이면 $9000 기준 부호 있는 번호. LCDC.0=0이면 BG가 흰색, 스프라이트는 보인다"
  call Clear
  TILES 0, 0, 2, 0          ; 번호 0 → $9000(색 3)
  TILES 4, 0, 2, $80        ; 번호 $80 → $8800(색 2)
  SPR 0, 16, 80, 1, 0
  ld a, LCDCF_ON | LCDCF_BGON | LCDCF_OBJON
  ldh [rLCDC], a
  SHOOT 4,4, 36,4
  ld a, LCDCF_ON | LCDCF_OBJON
  ldh [rLCDC], a
  SHOOT 4,4, 36,4, 74,4
  EXPECT 3, 2, 0, 0, 1

  TEST "윈도의 위치와 내부 줄 카운터", "Pan Docs, Window: 윈도가 그려진 줄에서만 카운터가 오른다. 16~31번 줄 동안 WX로 숨기면 32번 줄은 윈도의 16번째 줄부터 이어진다"
  call Clear
  ld hl, SCRN1              ; 윈도 지도: 행 0~4가 색 1, 2, 3, 1, 2
  ld de, WindowRows
  ld c, 5
.winRow
  ld b, 32
  ld a, [de]
  inc de
.winCol
  ld [hl+], a
  dec b
  jr nz, .winCol
  dec c
  jr nz, .winRow
  xor a
  ldh [rWY], a
  ld a, 47                  ; 화면 x = 40부터
  ldh [rWX], a
  LCD LCDCF_WINON | LCDCF_WIN9C
  ld c, 4
.winFrame
  ld a, 47
  ldh [rWX], a
  ld a, 15
  call AfterLine
  ld a, 200
  ldh [rWX], a
  ld a, 31
  call AfterLine
  ld a, 47
  ldh [rWX], a
  ld a, 143
  call AfterLine
  call WaitVBlank
  dec c
  jr nz, .winFrame
  SHOOT_NOW 39,4, 40,4, 80,12, 80,20, 80,36, 80,44
  EXPECT 0, 1, 2, 0, 3, 1

  TEST "줄마다 바꾼 SCX(래스터 효과)", "식으로 계산: 세로 줄무늬(열 번호 mod 4)를 y×3만큼 민다. 색 = floor((x + 3y) / 8) mod 4"
  call Clear
  ld hl, SCRN0
  ld bc, $400
.stripes
  ld a, l
  and 3
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .stripes
  LCD 0
  ld e, 4
.rasterFrame
  xor a
  ldh [rSCX], a
  ld d, 0
  call WaitLine0
.rasterLine
  ld a, d
  call AfterLine            ; D번 줄이 그려진 직후(HBlank)
  inc d
  ld a, d
  add a
  add d
  ldh [rSCX], a
  ld a, d
  cp 143
  jr nz, .rasterLine
  call WaitVBlank
  dec e
  jr nz, .rasterFrame
  SHOOT_NOW 0,0, 0,1, 5,1, 0,10, 2,10, 100,50, 159,77, 0,100, 3,143, 10,142
  EXPECT 0, 0, 1, 3, 0, 3, 0, 1, 2, 2

; 모드 3 도중에 BGP를 바꾸면, 앞에서 생긴 지연만큼 경계가 왼쪽으로 옮겨진다.
; EDGE: 지금 설정으로 경계의 x를 재서 기준값(wEdge)과의 차를 기록
MACRO EDGE
  call MeasureEdge
  ld b, a
  ld a, [wEdge]
  sub b
  REPORT
  call Clear
ENDM
  TEST "모드 3 지연을 도트 단위로: SCX 1, 3, 7", "Pan Docs, Mode 3 length: 모드 3 중의 BGP 쓰기로 지연을 정확히 볼 수 있다. 지연 = SCX%8"
  call Clear
  LCD 0
  call MeasureEdge
  ld [wEdge], a
  call Clear
  FOR V, 1, 8, 2
    IF V != 5
      ld a, V
      ldh [rSCX], a
      LCD 0
      EDGE
    ENDC
  ENDR
  EXPECT 1, 3, 7
  TEST "스프라이트 지연을 도트 단위로: X=8, 10, 13, 15, 0, 1", "Pan Docs, OBJ penalty algorithm: 11 - min(5, X%8), X=0은 항상 11"
  FOR V, 6
    DEF SX = 8 * (V == 0) + 10 * (V == 1) + 13 * (V == 2) + 15 * (V == 3) + (V == 5)
    SPR 0, 72, SX, 0, 0
    LCD 0
    EDGE
  ENDR
  EXPECT 11, 9, 6, 6, 11, 10
  TEST "겹친 지연: 같은 X 2개 / SCX=3과 X=8 / 윈도 / 윈도와 SCX=5", "Pan Docs: 같은 타일은 처음만 기다린다 11+6. SCX 3 + (11-3). 윈도 6. 6+5"
  SPR 0, 72, 8, 0, 0
  SPR 1, 72, 8, 0, 0
  LCD 0
  EDGE
  SPR 0, 72, 8, 0, 0
  ld a, 3
  ldh [rSCX], a
  LCD 0
  EDGE
  ld a, 27
  ldh [rWX], a
  LCD LCDCF_WINON | LCDCF_WIN9C
  EDGE
  ld a, 27
  ldh [rWX], a
  ld a, 5
  ldh [rSCX], a
  LCD LCDCF_WINON | LCDCF_WIN9C
  EDGE
  EXPECT 17, 11, 6, 11
  TEST_FINISH

SECTION "Helpers", ROM0
WindowRows: db 1, 2, 3, 1, 2
Tiles:
  REPT 8
    dw `00000000
  ENDR
  REPT 8
    dw `11111111
  ENDR
  REPT 8
    dw `22222222
  ENDR
  REPT 8
    dw `33333333
  ENDR
  REPT 8                    ; 4: 왼쪽 절반
    dw `33330000
  ENDR
  REPT 8                    ; 5: 비움
    dw `00000000
  ENDR
  REPT 8                    ; 6, 7: 8x16용
    dw `11111111
  ENDR
  REPT 8
    dw `33333333
  ENDR
TilesEnd:

; 화면을 끄고 지도, OAM, 스크롤을 처음으로
Clear:
  call LcdOff
  xor a
  ldh [rSCX], a
  ldh [rSCY], a
  ldh [rWY], a
  ld a, 200
  ldh [rWX], a
  ld hl, SCRN0
  ld bc, $800
.map
  xor a
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .map
  ld hl, $9000              ; $8800 방식용: 0번 = 색 3, $80번 = 색 2
  ld b, 16
  ld a, $FF
.t0
  ld [hl+], a
  dec b
  jr nz, .t0
  ld hl, $8800
  ld b, 8
.t80
  xor a
  ld [hl+], a
  dec a
  ld [hl+], a
  dec b
  jr nz, .t80
  jp ClearOam

WaitLine0:
  ldh a, [rLY]
  or a
  jr nz, WaitLine0
  ret
Wait3:
  ld b, 3
.next
  ldh a, [rLY]
  cp 143
  jr nz, .next
  call WaitVBlank
  dec b
  jr nz, .next
  ret
AfterLine:                  ; A번 줄의 모드 0이 될 때까지
  ld b, a
.line
  ldh a, [rLY]
  cp b
  jr nz, .line
.mode3
  ldh a, [rSTAT]
  and 3
  cp 3
  jr nz, .mode3
.mode0
  ldh a, [rSTAT]
  and 3
  jr nz, .mode0
  ret

Shoot:                      ; HL = 개수, (x, y)...
  ld de, wShot
  ld b, b                   ; 카메라
  ld b, [hl]
  ld hl, wShot
.report
  ld a, [hl+]
  REPORT
  dec b
  jr nz, .report
  ret

; 60번 줄에 맞춘 뒤 정해진 시각에 61번 줄 도중에서 BGP를 검게 바꾼다.
; 그 줄에서 흰 픽셀의 개수가 경계의 x다
MeasureEdge:
  call Wait3
  ld a, 60
  ldh [rLYC], a
  ld a, STATF_LYC
  ldh [rSTAT], a
  ld a, IEF_STAT
  ldh [rIE], a
  xor a
  ldh [rIF], a
  halt
  nop
  ld a, 118
  call VarDelay
  ld a, $FF
  ldh [rBGP], a
  call WaitVBlank
  ld a, $E4
  ldh [rBGP], a
  ld hl, wLine              ; (0,61) ~ (159,61) 목록을 만든다
  ld a, 160
  ld [hl+], a
  ld b, 0
.list
  ld a, b
  ld [hl+], a
  ld a, 61
  ld [hl+], a
  inc b
  ld a, b
  cp 160
  jr nz, .list
  ld hl, wLine
  ld de, wShot
  ld b, b
  ld hl, wShot
  ld bc, $A000
.count
  ld a, [hl+]
  or a
  jr nz, .black
  inc c
.black
  dec b
  jr nz, .count
  ld a, c
  ret

SECTION "ScreenWram", WRAM0[$CD00]
wShot: ds 160
wEdge: ds 1
SECTION "ScreenLine", WRAM0[$CE00]
wLine: ds 321
