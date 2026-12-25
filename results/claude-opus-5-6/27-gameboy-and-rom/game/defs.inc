; 상수와 변수
DEF KEY_RIGHT  EQU $01
DEF KEY_LEFT   EQU $02
DEF KEY_UP     EQU $04
DEF KEY_DOWN   EQU $08
DEF KEY_A      EQU $10
DEF KEY_B      EQU $20
DEF KEY_SELECT EQU $40
DEF KEY_START  EQU $80
DEF KEYB_RIGHT EQU 0
DEF KEYB_LEFT  EQU 1
DEF KEYB_UP    EQU 2
DEF KEYB_DOWN  EQU 3
DEF KEYB_A     EQU 4
DEF KEYB_B     EQU 5
DEF KEYB_SELECT EQU 6
DEF KEYB_START EQU 7

DEF HUD_LINE   EQU 128
DEF STAGES     EQU 5
DEF MAX_ACTORS EQU 10
DEF MAX_HEARTS EQU 3
DEF AIR_FULL   EQU 5        ; HUD의 숨 칸 수
DEF AIR_FRAMES EQU 120      ; 한 칸이 버티는 프레임 수

; 지도 칸(maps.asm의 문자표와 같은 순서)
DEF T_EMPTY  EQU 0
DEF T_SOLID  EQU 1
DEF T_PLANK  EQU 2          ; 아래에서 뚫고 올라갈 수 있는 널빤지
DEF T_URCHIN EQU 3
DEF T_PEARL  EQU 4
DEF T_DOOR   EQU 5
DEF T_PLAYER EQU 6
DEF T_RAFT   EQU 7
DEF T_CRAB   EQU 8
DEF T_FISH   EQU 9
DEF T_JELLY  EQU 10

; 배경 타일 번호($8800 방식)
DEF BG_ROCK    EQU 128      ; +0~15: 드러난 면(위 1, 아래 2, 왼쪽 4, 오른쪽 8)
DEF BG_ART     EQU 144

; 화면 밖 색: 색 0은 물 위에서 흰색, 물속에서 연회색
DEF PAL_AIR     EQU %11100100
DEF PAL_WATER   EQU %11111001
DEF PAL_DEEP    EQU %11111110
DEF PAL_SURFACE EQU %11100111
DEF PAL_HUD     EQU %00011011 ; 뒤집어서 검은 띠로

MACRO SETBANK
  ld a, \1
  ldh [hBank], a
  ld [$2000], a
ENDM
MACRO RENDERER              ; 이 화면의 그리기 루틴을 정한다
  ld a, LOW(\1)
  ld [wRenderFn], a
  ld a, HIGH(\1)
  ld [wRenderFn + 1], a
ENDM
MACRO SFX
  ld a, \1
  ld [wSfxAsk], a
ENDM
MACRO MUSIC
  ld a, \1
  ld [wSongAsk], a
ENDM

SECTION "Buffers", WRAM0[$C000]
; 래스터 표 두 벌. 앞 256바이트는 줄마다의 SCX, 뒤 256바이트는 BGP
wRasterA: ds 512
wRasterB: ds 512
wMap:     ds 1024           ; 32×32칸의 종류
wOam:     ds 160
  ds 96
wQueue:   ds 256            ; VBlank에 VRAM으로 옮길 것

SECTION "Actors", WRAM0, ALIGN[8]
wActors:    ds MAX_ACTORS * 16   ; 하위 바이트만으로 칸을 고르도록 256바이트 경계에 둔다

SECTION "Vars", WRAM0
wRenderFn:  ds 2

wActorCount: ds 1
wStage:     ds 1
wCursor:    ds 1
wPearls:    ds 1            ; 모은 수
wPearlGoal: ds 1
wLamps:     ds 16           ; 등불 조각의 (x, y). y가 0이면 주운 것
wHearts:    ds 1
wAir:       ds 1
wAirTick:   ds 1
wTimeSub:   ds 1            ; 프레임(0~59)
wTimeSec:   ds 1            ; BCD
wTimeMin:   ds 1            ; BCD
wHudDirty:  ds 1
wDoorOpen:  ds 1
wSpawnX:    ds 1
wSpawnY:    ds 1
wWaterHi:   ds 1            ; 만조 수위(작은 y)
wWaterLo:   ds 1            ; 간조 수위(큰 y)
wTheme:     ds 1
wSong:      ds 1
wEnter:     ds 1            ; 문에 들어갔는지
wPaused:    ds 1
wSparkX:    ds 1            ; 짧은 효과 스프라이트
wSparkY:    ds 1
wSparkT:    ds 1
wSparkTile: ds 1
wBubbleX:   ds 1
wBubbleY:   ds 1
wBubbleT:   ds 1
wNewBest:   ds 1
wScroll:    ds 2            ; 제목 바다의 흐름
wTiles:     ds 256          ; 바위 타일을 만드는 곳

SECTION "Hram", HRAM
hFrame:   ds 1
hVbl:     ds 1
hReady:   ds 1
hKeys:    ds 1
hNew:     ds 1
hBank:    ds 1
hLcdc:    ds 1
hScy:     ds 1
hRasPage: ds 1              ; 화면에 나가는 표
hRasNext: ds 1              ; 다음 프레임에 쓸 표
hSplit:   ds 1              ; HUD가 시작되는 줄(144면 없음)
hWipe:    ds 1              ; 이 줄부터 아래는 흰 안개(144면 없음)
hQueue:   ds 1
hOamAt:   ds 1
hRand:    ds 1
hCamX:    ds 1
hCamY:    ds 1
hWater:   ds 2              ; 수위(소수, 정수)
hTide:    ds 1              ; 0 썰물, 1 밀물
hPx:      ds 2              ; 위치와 속도는 8.8 고정소수점(소수, 정수)
hPy:      ds 2
hVx:      ds 2
hVy:      ds 2
hOldY:    ds 1
hFace:    ds 1              ; 0 오른쪽, 1 왼쪽
hGround:  ds 1
hCoyote:  ds 1
hJumpBuf: ds 1
hInWater: ds 1
hInvul:   ds 1
hAnim:    ds 1
hRide:    ds 1              ; 타고 있는 뗏목 번호 + 1
hStroke:  ds 1
hDead:    ds 1
hSwimT:   ds 1
hA:       ds 1              ; UpdateActors가 보는 배우의 하위 주소
hSx:      ds 1
hSy:      ds 1
hTile:    ds 1
hAttr:    ds 1
hT0:      ds 1
hT1:      ds 1
hT2:      ds 1
hT3:      ds 1
