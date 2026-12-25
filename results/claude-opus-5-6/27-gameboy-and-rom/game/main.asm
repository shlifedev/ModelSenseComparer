; 물때 (TIDEKEEPER)
; 등대지기가 달을 당겨 물때를 바꾸며 등불 조각을 모으는 게임.
;
;   main.asm     시작, 인터럽트, 프레임 동기, 공용 루틴
;   raster.asm   줄마다 SCX와 BGP를 바꾸는 표
;   title.asm    제목, 스테이지 선택, 엔딩
;   play.asm     스테이지 진행과 HUD
;   player.asm   등대지기의 움직임과 충돌
;   actors.asm   게, 물고기, 해파리, 뗏목
;   level.asm    지도를 읽어 타일로 바꾸기      maps.asm  지도
;   sound.asm    음악/효과음 드라이버           music.asm 곡
;   save.asm     배터리 저장                    gfx.asm   그림
INCLUDE "hardware.inc"
INCLUDE "defs.inc"

HEADER "MULTTAE", $03, $02  ; MBC1+RAM+배터리, 8KB

SECTION "VBlankVec", ROM0[$40]
  jp VBlankInt
SECTION "StatVec", ROM0[$48]
  jp StatInt
SECTION "TimerVec", ROM0[$50]
  reti
SECTION "SerialVec", ROM0[$58]
  reti
SECTION "JoypadVec", ROM0[$60]
  reti

SECTION "Core", ROM0
Start:
  di
  ld sp, $E000
  call LcdOff
  xor a
  ldh [rNR52], a
  ld hl, $C000              ; RAM을 비운다(스택 꼭대기 256바이트는 남긴다)
  ld bc, $1F00
  call ClearBytes
  ld hl, $FF80
  ld b, $7E
  xor a
.hram
  ld [hl+], a
  dec b
  jr nz, .hram
  ld hl, OamDmaCode
  ld de, hOamDma
  ld bc, OamDmaCodeEnd - OamDmaCode
  call CopyBytes
  ld a, HIGH(wRasterA)
  ldh [hRasPage], a
  ld a, HIGH(wRasterB)
  ldh [hRasNext], a
  ld a, 144
  ldh [hSplit], a
  SETBANK 1
  call SaveLoad
  call SoundInit
  ld a, $E0                 ; 색 1 흰색, 2 진회색, 3 검정
  ldh [rOBP0], a
  ld a, $D0                 ; 색 1 흰색, 2 연회색, 3 검정
  ldh [rOBP1], a
  ld a, 7
  ldh [rWX], a
  ld a, 128
  ldh [rWY], a
  jp TitleScreen

; ---- 인터럽트
; VBlank: 준비된 화면 반영 → 래스터 다시 걸기 → 음악
VBlankInt:
  push af
  push bc
  push de
  push hl
  ldh a, [hReady]
  or a
  jr z, .lag                ; 계산이 늦었으면 지난 화면을 그대로 둔다
  xor a
  ldh [hReady], a
  call hOamDma
  call FlushQueue
  ldh a, [hScy]
  ldh [rSCY], a
  ldh a, [hRasNext]         ; 래스터 표 두 벌을 맞바꾼다
  ld b, a
  ldh a, [hRasPage]
  ldh [hRasNext], a
  ld a, b
  ldh [hRasPage], a
.lag
  ldh a, [hLcdc]
  ldh [rLCDC], a
  ldh a, [hRasPage]
  ld h, a
  ld l, 0
  ld a, [hl]                ; 0번 줄의 값은 여기서 직접 쓴다
  ldh [rSCX], a
  inc h
  ld a, [hl]
  ldh [rBGP], a
  ld a, STATF_MODE0
  ldh [rSTAT], a
  ldh a, [rIF]              ; DMG는 STAT에 쓰기만 해도 인터럽트가 걸릴 수 있어 지운다
  and ~IEF_STAT
  ldh [rIF], a
  ld hl, hFrame
  inc [hl]
  ld a, 1
  ldh [hVbl], a
  ei                        ; 음악을 계산하는 동안에도 래스터는 돌아야 한다
  ld a, BANK("Sound")
  ld [$2000], a
  call SoundUpdate
  ldh a, [hBank]
  ld [$2000], a
  pop hl
  pop de
  pop bc
  pop af
  reti

; 모드 0(HBlank)마다: 다음 줄의 SCX와 BGP를 표에서 꺼내 쓴다
StatInt:
  push af
  push hl
  ldh a, [rLY]
  inc a
  ld l, a
  ldh a, [hSplit]
  cp l
  jr z, .split
  ldh a, [hRasPage]
  ld h, a
  ld a, [hl]
  ldh [rSCX], a
  inc h
  ld a, [hl]
  ldh [rBGP], a
  pop hl
  pop af
  reti
.split                      ; 여기부터 HUD: 스프라이트를 끄고 이번 프레임의 래스터를 멈춘다
  ldh a, [hRasPage]
  inc a
  ld h, a
  ld a, [hl]
  ldh [rBGP], a
  ldh a, [hLcdc]
  and ~LCDCF_OBJON
  ldh [rLCDC], a
  xor a
  ldh [rSTAT], a
  ldh a, [rIF]              ; 이 쓰기 때문에 걸린 가짜 STAT 인터럽트를 지운다(DMG)
  and ~IEF_STAT
  ldh [rIF], a
  pop hl
  pop af
  reti

OamDmaCode:
LOAD "OamDma", HRAM
hOamDma:
  ld a, HIGH(wOam)
  ldh [rDMA], a
  ld a, 40
.wait
  dec a
  jr nz, .wait
  ret
ENDL
OamDmaCodeEnd:

; ---- 프레임
; 화면 준비가 끝났음을 알리고 VBlank를 기다린 뒤 키를 읽는다
NextFrame:
  ld a, 1
  ldh [hReady], a
  xor a
  ldh [hVbl], a
.wait
  halt
  nop
  ldh a, [hVbl]
  or a
  jr z, .wait
  ; fall through
ReadKeys:
  ld a, $20                 ; 십자키
  ldh [rP1], a
  ldh a, [rP1]
  ldh a, [rP1]
  cpl
  and $0F
  ld b, a
  ld a, $10                 ; 버튼
  ldh [rP1], a
  REPT 6
    ldh a, [rP1]
  ENDR
  cpl
  and $0F
  swap a
  or b
  ld b, a
  ld a, $30
  ldh [rP1], a
  ldh a, [hKeys]
  xor b
  and b
  ldh [hNew], a
  ld a, b
  ldh [hKeys], a
  ret

LcdOff:                     ; VBlank에서 끈다. 인터럽트는 꺼 둔 채로 돌아간다
  di
  ldh a, [rLCDC]
  add a
  ret nc
.wait
  ldh a, [rLY]
  cp 145
  jr nz, .wait
  xor a
  ldh [rLCDC], a
  ldh [rSTAT], a
  ret

LcdOn:                      ; A = LCDC. 새 화면은 안개에 덮인 상태(hWipe = 0)에서 시작한다
  ldh [hLcdc], a
  xor a
  ldh [hWipe], a
  call Render
  call Render               ; 두 벌 모두 채운다
  ld hl, wOam
  ld de, $FE00
  ld bc, 160
  call CopyBytes
  xor a
  ldh [rIF], a
  ld a, IEF_VBLANK | IEF_STAT
  ldh [rIE], a
  ldh a, [hScy]
  ldh [rSCY], a
  xor a
  ldh [rBGP], a
  ldh a, [hLcdc]
  ldh [rLCDC], a
  ei
  ret

; ---- 화면 전환: 바다 안개가 차오르고, 다음 화면에서 걷힌다
WipeOut:
.loop
  ldh a, [hWipe]
  sub 8
  ldh [hWipe], a
  push af
  call Render
  call NextFrame
  pop af
  jr nz, .loop
  ret
WipeIn:
.loop
  call Render
  call NextFrame
  ldh a, [hWipe]
  add 8
  ldh [hWipe], a
  cp 144
  jr nz, .loop
  ret

; 지금 화면의 그리기 루틴(wRenderFn)을 부르고, 래스터 표에 전환 효과를 덧씌운다
Render:
  ld hl, wRenderFn
  ld a, [hl+]
  ld h, [hl]
  ld l, a
  call CallHL
  call ApplyWipe
  ldh a, [hRasNext]         ; LCD가 꺼진 동안에는 여기서 표를 바꿔 준다
  ld b, a
  ldh a, [rLCDC]
  add a
  ret c
  ldh a, [hRasPage]
  ldh [hRasNext], a
  ld a, b
  ldh [hRasPage], a
  ret
CallHL:
  jp hl

; ---- VRAM 쓰기 대기열. 항목: 주소 상위, 하위, 길이, 데이터... 상위가 0이면 끝
; 넣기: call QueueOpen(DE = VRAM 주소, B = 길이) → HL에 데이터를 쓰고 → call QueueClose
QueueOpen:
  ldh a, [hQueue]
  ld l, a
  ld h, HIGH(wQueue)
  ld a, d
  ld [hl+], a
  ld a, e
  ld [hl+], a
  ld a, b
  ld [hl+], a
  ret
QueueClose:
  ld [hl], 0
  ld a, l
  ldh [hQueue], a
  ret
FlushQueue:
  ld hl, wQueue
.entry
  ld a, [hl+]
  or a
  jr z, .done
  ld d, a
  ld a, [hl+]
  ld e, a
  ld a, [hl+]
  ld b, a
.byte
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .byte
  jr .entry
.done
  xor a
  ld [wQueue], a
  ldh [hQueue], a
  ret

; ---- 공용 루틴
CopyBytes:                  ; HL → DE, BC바이트
  ld a, [hl+]
  ld [de], a
  inc de
  dec bc
  ld a, b
  or c
  jr nz, CopyBytes
  ret
ClearBytes:                 ; HL부터 BC바이트를 0으로
  xor a
FillBytes:                  ; A로
  ld d, a
.loop
  ld a, d
  ld [hl+], a
  dec bc
  ld a, b
  or c
  jr nz, .loop
  ret
PrintString:                ; HL = 0으로 끝나는 문자열, DE = VRAM(LCD가 꺼져 있을 때)
  ld a, [hl+]
  or a
  ret z
  ld [de], a
  inc de
  jr PrintString
HideSprites:
  ld hl, wOam
  ld b, 160
  xor a
  ldh [hOamAt], a
.loop
  ld [hl+], a
  dec b
  jr nz, .loop
  ret
Random:                     ; 8비트 LFSR. A = 난수
  ldh a, [hRand]
  add a
  jr nc, .noXor
  xor $1D
.noXor
  or a
  jr nz, .ok
  ld a, $A7
.ok
  ldh [hRand], a
  ret

; 글꼴(1bpp)을 색 3으로 $9000 + 32×16에 푼다
LoadFont:
  ld hl, Font
  ld de, $9200
  ld bc, FontEnd - Font
.loop
  ld a, [hl+]
  ld [de], a
  inc de
  ld [de], a
  inc de
  dec bc
  ld a, b
  or c
  jr nz, .loop
  ret
INCLUDE "font.inc"

INCLUDE "raster.asm"
INCLUDE "save.asm"
INCLUDE "title.asm"
INCLUDE "play.asm"
INCLUDE "player.asm"
INCLUDE "actors.asm"
INCLUDE "level.asm"
INCLUDE "sound.asm"
INCLUDE "music.asm"
INCLUDE "gfx.asm"
INCLUDE "maps.asm"
