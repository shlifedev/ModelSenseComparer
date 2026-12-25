; 테스트 ROM 공용 뼈대.
;
;   TEST "이름", "기대값의 근거"      ; 테스트 시작
;     ...                            ; 측정
;     REPORT                         ; A를 측정값으로 기록(여러 번 가능)
;   EXPECT 1, 2, 3                   ; 기대값과 비교해 결과를 남긴다
;
; 결과는 wResults에 쌓이고, 브라우저의 실행기가 이 표를 읽는다.
;   $C000 "GBT1", 개수, 완료 표시($A5)
;   $C010 레코드(32바이트): 이름 주소, 기대값 주소, 통과 여부, 측정 개수, 측정값[26]
INCLUDE "../game/hardware.inc"

DEF REC_SIZE EQU 32

SECTION "TestWram", WRAM0[$C000]
wMagic:   ds 4
wCount:   ds 1
wDone:    ds 1
  ds 10
wResults: ds REC_SIZE * 60
wScratch: ds 256            ; 테스트가 마음대로 쓰는 공간
wCode:    ds 128            ; RAM에서 실행할 코드

SECTION "TestHram", HRAM[$FF80]
hRec:  ds 2                 ; 현재 레코드
hTmp:  ds 14
hCode: ds 48

SECTION "TestLib", ROM0

MACRO TEST
  call TestBegin
  db \1, 0, \2, 0
ENDM
MACRO REPORT
  call ReportA
ENDM
MACRO EXPECT
  call TestEnd
  db _NARG, \#
ENDM

; 기본 시작 코드: 인터럽트를 끄고 LCD를 끈 뒤 RAM을 비운다
MACRO TEST_START
SECTION "Main", ROM0
Start:
  di
  ld sp, $FFFE
  call InitTests
ENDM
MACRO TEST_FINISH
  jp FinishTests
ENDM

InitTests:
  xor a
  ldh [rIF], a
  ldh [rIE], a
  ldh [rTAC], a
  call LcdOff
  pop de
  ld hl, $C000
  ld bc, $1F00
.clear
  xor a
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .clear
  ld hl, $8000
  ld bc, $2000
.clearV
  xor a
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .clearV
  call ClearOam
  ld a, LOW(wResults)
  ldh [hRec], a
  ld a, HIGH(wResults)
  ldh [hRec + 1], a
  ld hl, wMagic
  ld a, "G"
  ld [hl+], a
  ld a, "B"
  ld [hl+], a
  ld a, "T"
  ld [hl+], a
  ld [hl], "1"
  push de
  ret

ClearOam:
  ld hl, $FE00
  ld b, 160
  xor a
.loop
  ld [hl+], a
  dec b
  jr nz, .loop
  ret

LcdOff:                     ; VBlank에서만 끈다
  ldh a, [rLCDC]
  add a
  ret nc
.wait
  ldh a, [rLY]
  cp 145
  jr nz, .wait
  xor a
  ldh [rLCDC], a
  ret

TestBegin:
  pop de                    ; 이름 문자열의 주소
  ldh a, [hRec]
  ld l, a
  ldh a, [hRec + 1]
  ld h, a
  ld a, e
  ld [hl+], a
  ld [hl], d
  inc hl
  inc hl
  inc hl
  inc hl
  ld [hl], 0
  ld b, 2                   ; 문자열 두 개를 건너뛴다
.skip
  ld a, [de]
  inc de
  or a
  jr nz, .skip
  dec b
  jr nz, .skip
  push de
  ret

ReportA:                    ; A만 읽는다. 레지스터는 모두 보존
  push hl
  push de
  push bc
  push af
  ld b, a
  ldh a, [hRec]
  add 5
  ld l, a
  ldh a, [hRec + 1]
  adc 0
  ld h, a
  ld a, [hl]
  inc [hl]
  inc hl
  ld e, a
  ld d, 0
  add hl, de
  ld [hl], b
  pop af
  pop bc
  pop de
  pop hl
  ret

TestEnd:
  di
  pop de                    ; 기대값(개수, 바이트...)
  ldh a, [hRec]
  ld l, a
  ldh a, [hRec + 1]
  ld h, a
  inc hl
  inc hl
  ld a, e
  ld [hl+], a
  ld a, d
  ld [hl+], a
  push hl                   ; 통과 여부 자리
  inc hl
  ld a, [de]
  inc de
  ld b, a
  ld c, 1
  cp [hl]
  jr z, .count
  ld c, 0
.count
  inc hl
.cmp
  ld a, [de]
  inc de
  cp [hl]
  jr z, .same
  ld c, 0
.same
  inc hl
  dec b
  jr nz, .cmp
  pop hl
  ld [hl], c
  ld a, l
  sub 4
  add REC_SIZE
  ldh [hRec], a
  ld a, h
  jr nc, .noCarry
  inc a
.noCarry
  ldh [hRec + 1], a
  ld hl, wCount
  inc [hl]
  push de
  ret

; ---- 정확한 지연
; DELAY n: n M-cycle. A, F, BC를 바꾼다
MACRO DELAY
  DEF DLY_N = \1
  IF DLY_N >= 9
    DEF DLY_K = (DLY_N - 2) / 7
    ld bc, DLY_K            ; 3 + 7k - 1
.dly\@
    dec bc
    ld a, b
    or c
    jr nz, .dly\@
    DEF DLY_N -= 7 * DLY_K + 2
  ENDC
  ds DLY_N, 0
ENDM

; A + 30 M-cycle(call과 ret 포함) 동안 기다린다. HL, F, A를 바꾼다
VarDelay:                   ; call 6
  cpl                       ; 1
  add LOW(.end)             ; 2   .end - 1 - A
  ld l, a                   ; 1
  ld a, HIGH(.end)          ; 2
  adc 255                   ; 2
  ld h, a                   ; 1
  inc hl                    ; 2
  ds 8, 0                   ; 8
  jp hl                     ; 1
  ds 256, 0                 ; A
.end
  ret                       ; 4

WaitVBlank:
  ldh a, [rLY]
  cp 144
  jr nz, WaitVBlank
  ret

; ---- 결과 화면
FinishTests:
  di
  ld sp, $FFFE
  xor a
  ldh [rIE], a
  ldh [rTAC], a
  ldh [rSTAT], a
  call LcdOff
  ld hl, Font
  ld de, $8000 + 32 * 16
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
  ld hl, SCRN0
  ld bc, $400
.map
  ld a, " "
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .map
  call ClearOam
  xor a
  ldh [rSCX], a
  ldh [rSCY], a
  ld hl, SuiteName
  ld de, SCRN0 + 33
.name
  ld a, [hl+]
  ld [de], a
  inc de
  or a
  jr nz, .name
  ; 테스트마다 . 또는 X
  ld a, [wCount]
  ld b, a
  ld c, 0                   ; 실패 수
  ld de, SCRN0 + 32 * 4 + 1
  ld hl, wResults + 4
.each
  ld a, [hl]
  or a
  ld a, "."
  jr nz, .pass
  inc c
  ld a, "X"
.pass
  ld [de], a
  inc de
  ld a, e
  and 31
  cp 19
  jr nz, .sameRow
  ld a, e
  add 14
  ld e, a
  jr nc, .sameRow
  inc d
.sameRow
  push bc
  ld bc, REC_SIZE
  add hl, bc
  pop bc
  dec b
  jr nz, .each
  ld hl, .ok
  ld a, c
  or a
  jr z, .verdict
  ld hl, .ng
.verdict
  ld de, SCRN0 + 32 * 2 + 1
.copy
  ld a, [hl+]
  ld [de], a
  inc de
  or a
  jr nz, .copy
  ld a, $E4
  ldh [rBGP], a
  ld a, LCDCF_ON | LCDCF_BG8000 | LCDCF_BGON
  ldh [rLCDC], a
  ld a, $A5
  ld [wDone], a
.stop
  halt
  nop
  jr .stop
.ok
  db "ALL PASSED", 0
.ng
  db "FAILED", 0

INCLUDE "../game/font.inc"
