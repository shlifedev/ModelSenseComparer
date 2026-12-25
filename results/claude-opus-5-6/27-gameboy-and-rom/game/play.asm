; 스테이지 진행: 불러오기 → 한 프레임씩 갱신 → 문에 들어가거나 쓰러지면 끝
SECTION "Play", ROM0

DEF LCDC_PLAY EQU LCDCF_ON | LCDCF_WIN9C | LCDCF_WINON | LCDCF_OBJ16 | LCDCF_OBJON | LCDCF_BGON
DEF LCDC_TEXT EQU LCDCF_ON | LCDCF_OBJ16 | LCDCF_OBJON | LCDCF_BGON
DEF TIDE_SPEED EQU $00C0    ; 수위는 프레임마다 0.75픽셀

LoadGfx:                    ; 글꼴, 스프라이트, 배경 그림
  call LoadFont
  ld hl, ObjGfx
  ld de, $8000
  ld bc, ObjGfxEnd - ObjGfx
  call CopyBytes
  ld hl, BgArt
  ld de, $8900
  ld bc, BgArtEnd - BgArt
  jp CopyBytes

ClearScreens:               ; 두 타일맵을 빈칸으로, 카메라와 스프라이트도 처음으로
  ld hl, SCRN0
  ld bc, $800
  ld a, " "
  call FillBytes
  xor a
  ldh [hCamX], a
  ldh [hCamY], a
  ldh [hScy], a
  ldh [hQueue], a
  ld [wQueue], a
  jp HideSprites

PlayStage:                  ; wStage 번 스테이지를 한다. 깨면 A = 1, 그만두면 0
  call LcdOff
  call ClearScreens
  call LoadGfx
  call LoadStage
  call InitPlayer
  xor a
  ld [wTimeSub], a
  ld [wTimeSec], a
  ld [wTimeMin], a
  ld [wSparkT], a
  ld [wBubbleT], a
  ld [wPaused], a
  ld a, HUD_LINE
  ldh [hSplit], a
  ld hl, HudText
  ld de, SCRN1
  ld bc, 20
  call CopyBytes
  ld de, SCRN1 + 32
  ld bc, 20
  call CopyBytes
  ld a, [wStage]
  add "1"
  ld [SCRN1 + 32 + 18], a
  call CenterCamera
  call DrawHud
  call FlushQueue
  RENDERER RenderPlay
  ld a, LCDC_PLAY
  call LcdOn
  ld a, [wSong]
  ld [wSongAsk], a
  call WipeIn
.loop
  ldh a, [hNew]
  bit KEYB_START, a
  jr z, .run
  call Pause
  cp 1
  jp z, .quit
  cp 2
  jp z, .retry
.run
  call Tick
  call UpdateTide
  call UpdateActors
  call UpdatePlayer
  call TouchCells
  call TouchActors
  call UpdateAir
  call UpdateSparks
  call UpdateCamera
  call UpdateHud
  call Render
  call NextFrame
  ldh a, [hDead]
  or a
  jr nz, .dead
  ld a, [wEnter]
  or a
  jr z, .loop
  ; ---- 문에 들어갔다
  MUSIC SONG_Clear
  call SaveBest
  call ShowClear
  ld b, 150
  call WaitFrames
  call WipeOut
  ld a, 1
  ret
.dead                       ; 그 자리에서 튀어 오른 뒤 화면 아래로 떨어진다
  MUSIC SONG_Lost
  ld hl, TextLost
  call ShowBand
  ld bc, -$0300
  call StartJump
  ld a, 255
  ldh [hInvul], a
  ld b, 100
.fall
  push bc
  ld bc, $0020
  call AddVy
  ldh a, [hPy + 1]
  ld b, a
  ld hl, hPy
  ldh a, [hVy]
  add [hl]
  ld [hl+], a
  ldh a, [hVy + 1]
  adc [hl]
  ld c, a
  ldh a, [hVy + 1]          ; 세계의 아래 끝을 넘으면 멈춘다
  bit 7, a
  jr nz, .store
  ld a, c
  cp b
  jr c, .noStore
.store
  ld [hl], c
.noStore
  call Render
  call NextFrame
  pop bc
  dec b
  jr nz, .fall
.retry
  call WipeOut
  jp PlayStage
.quit
  call WipeOut
  xor a
  ret

WaitFrames:                 ; B프레임. A나 START를 누르면 30프레임 뒤부터 넘어간다
  ld c, 30
.loop
  push bc
  call Render
  call NextFrame
  pop bc
  ld a, c
  or a
  jr z, .skippable
  dec c
  jr .next
.skippable
  ldh a, [hNew]
  and KEY_A | KEY_START
  ret nz
.next
  dec b
  jr nz, .loop
  ret

Pause:                      ; A = 0 계속, 1 그만두기, 2 처음부터
  SFX SFX_Select
  ld a, $22                 ; 음악을 줄인다
  ldh [rNR50], a
  ld hl, TextPause
  call ShowBand
.loop
  call Render
  call NextFrame
  ldh a, [hNew]
  ld c, 0
  bit KEYB_START, a
  jr nz, .done
  inc c
  bit KEYB_SELECT, a
  jr nz, .done
  inc c
  bit KEYB_B, a
  jr z, .loop
.done
  push bc
  ld a, $66
  ldh [rNR50], a
  ld hl, HudText
  call ShowBand
  ld a, 1
  ld [wHudDirty], a
  ld a, [wStage]            ; HudText에는 스테이지 번호가 비어 있다
  add "1"
  push af
  ld de, SCRN1 + 32 + 18
  ld b, 1
  call QueueOpen
  pop af
  ld [hl+], a
  call QueueClose
  pop bc
  ld a, c
  ret

ShowBand:                   ; HL = 40글자를 HUD 두 줄에
  push hl
  ld de, SCRN1
  call .row
  pop hl
  ld de, 20
  add hl, de
  ld de, SCRN1 + 32
.row
  push hl
  ld b, 20
  call QueueOpen
  pop bc
  ld d, 20
.copy
  ld a, [bc]
  inc bc
  ld [hl+], a
  dec d
  jr nz, .copy
  jp QueueClose

ShowClear:
  ld hl, TextClear
  ld a, [wNewBest]
  or a
  jr z, .show
  ld hl, TextBest
.show
  call ShowBand
  ld de, SCRN1 + 14
  ld b, 5
  call QueueOpen
  call PutTime
  jp QueueClose
PutTime:                    ; 지금 시간을 MM:SS로 HL에
  ld a, [wTimeMin]
  ld c, a
  ld a, [wTimeSec]
  ld b, a
PutBcdTime:                 ; C = 분, B = 초
  ld a, c
  call PutBcd
  ld a, ":"
  ld [hl+], a
  ld a, b
PutBcd:
  push af
  swap a
  and $0F
  add "0"
  ld [hl+], a
  pop af
  and $0F
  add "0"
  ld [hl+], a
  ret

HudText:   db "       :  /         "
           db "        TIDE STAGE  "
TextPause: db "  PAUSE    START:GO "
           db " B:RETRY SELECT:END "
TextClear: db "  LAMPS LIT!        "
           db "   THE DOOR OPENS   "
TextBest:  db "  LAMPS LIT!        "
           db "   NEW BEST TIME!   "
TextLost:  db "                    "
           db "  LOST TO THE SEA.. "

; ---- 시간과 기록
Tick:
  ld hl, wTimeSub
  inc [hl]
  ld a, [hl]
  cp 60
  ret c
  ld [hl], 0
  ld a, 1
  ld [wHudDirty], a
  ld hl, wTimeSec
  ld a, [hl]
  add 1
  daa
  ld [hl], a
  cp $60
  ret c
  ld [hl], 0
  ld hl, wTimeMin
  ld a, [hl]
  cp $98
  ret nc
  add 1
  daa
  ld [hl], a
  ret

SaveBest:                   ; 기록을 고치고 다음 스테이지를 열어 저장한다
  xor a
  ld [wNewBest], a
  ld a, [wStage]
  add a
  ld e, a
  ld d, 0
  ld hl, wBest
  add hl, de
  ld a, [wTimeMin]
  cp [hl]
  jr c, .better
  jr nz, .unlock
  inc hl
  ld a, [wTimeSec]
  cp [hl]
  dec hl
  jr nc, .unlock
.better
  ld a, [wTimeMin]
  ld [hl+], a
  ld a, [wTimeSec]
  ld [hl], a
  ld a, 1
  ld [wNewBest], a
.unlock
  ld a, [wStage]
  add 2
  cp STAGES + 1
  jr nc, .last
  ld hl, wUnlocked
  cp [hl]
  jr c, .store
  ld [hl], a
  jr .store
.last
  ld a, 1
  ld [wCleared], a
.store
  jp SaveStore

; ---- 물때: B를 누르면 뒤집힌다
UpdateTide:
  ldh a, [hNew]
  bit KEYB_B, a
  jr z, .move
  ldh a, [hTide]
  xor 1
  ldh [hTide], a
  ld a, 1
  ld [wHudDirty], a
  SFX SFX_Tide
.move
  ld hl, hWater
  ldh a, [hTide]
  or a
  jr nz, .rise
  ld a, [hl]
  add LOW(TIDE_SPEED)
  ld [hl+], a
  ld a, [hl]
  adc HIGH(TIDE_SPEED)
  ld [hl], a
  ld b, a
  ld a, [wWaterLo]
  cp b
  ret nc
  ld [hl-], a
  ld [hl], 0
  ret
.rise
  ld a, [hl]
  sub LOW(TIDE_SPEED)
  ld [hl+], a
  ld a, [hl]
  sbc HIGH(TIDE_SPEED)
  ld [hl], a
  ld b, a
  ld a, [wWaterHi]
  cp b
  ret c
  ld [hl-], a
  ld [hl], 0
  ret

; ---- 카메라: 등대지기가 가운데 상자를 벗어날 때만 따라간다
UpdateCamera:
  ldh a, [hPx + 1]
  ld b, a
  ldh a, [hCamX]
  ld c, a
  ld a, b
  sub c
  jr c, .goLeft             ; 화면 왼쪽 바깥
  cp 64
  jr c, .goLeft
  cp 81
  jr c, .xDone
  ld a, b
  sub 80
  cp 96
  jr c, .setX
  ld a, 96
  jr .setX
.goLeft
  ld a, b
  sub 64
  jr nc, .setX
  xor a
.setX
  ldh [hCamX], a
.xDone
  ldh a, [hPy + 1]
  ld b, a
  ldh a, [hCamY]
  ld c, a
  ld a, b
  sub c
  jr c, .goUp
  cp 40
  jr c, .goUp
  cp 73
  jr c, .yDone
  ld a, b
  sub 72
  cp 128
  jr c, .setY
  ld a, 128
  jr .setY
.goUp
  ld a, b
  sub 40
  jr nc, .setY
  xor a
.setY
  ldh [hCamY], a
.yDone
  ldh a, [hCamY]
  ldh [hScy], a
  ret
CenterCamera:
  xor a
  ldh [hCamX], a
  ldh [hCamY], a
  jr UpdateCamera

; ---- HUD
UpdateHud:
  ld a, [wHudDirty]
  or a
  ret z
DrawHud:
  xor a
  ld [wHudDirty], a
  ld de, SCRN1 + 1
  ld b, 18
  call QueueOpen
  ld a, [wHearts]           ; 하트
  ld b, a
  ld c, MAX_HEARTS
  ld d, BG_HEART
  call Gauge
  ld a, " "
  ld [hl+], a
  ld [hl+], a
  ld a, BG_PEARL            ; 등불 조각
  ld [hl+], a
  ld a, [wPearls]
  add "0"
  ld [hl+], a
  ld a, "/"
  ld [hl+], a
  ld a, [wPearlGoal]
  add "0"
  ld [hl+], a
  ld a, " "
  REPT 4
    ld [hl+], a
  ENDR
  call PutTime
  call QueueClose
  ld de, SCRN1 + 33
  ld b, 7
  call QueueOpen
  ld a, [wAir]              ; 숨
  ld b, a
  ld c, AIR_FULL
  ld d, BG_AIR
  call Gauge
  ld a, " "
  ld [hl+], a
  ldh a, [hTide]
  or a
  ld a, BG_DOWN
  jr z, .arrow
  ld a, BG_UP
.arrow
  ld [hl+], a
  jp QueueClose
Gauge:                      ; C칸 중 B칸은 타일 D, 나머지는 D + 1
  ld a, b
  or a
  ld a, d
  jr nz, .full
  inc a
  inc b
.full
  ld [hl+], a
  dec b
  dec c
  jr nz, Gauge
  ret

DrawLamps:                  ; 등불 조각은 물속에서도 밝게 보이도록 스프라이트로 그린다
  ld a, [wPearlGoal]
  or a
  ret z
  ld hl, wLamps
.next
  push af
  ld a, [hl+]
  ld b, a
  ld a, [hl+]
  ld c, a
  or a
  jr z, .skip               ; 이미 주웠다
  ld d, SPR_LAMP1
  ldh a, [hFrame]
  add b                     ; 저마다 다른 박자로 깜빡인다
  and 48
  jr nz, .draw
  ld d, SPR_LAMP2
.draw
  ld e, 0
  call Draw8
.skip
  pop af
  dec a
  jr nz, .next
  ret

OpenDoor:                   ; 다 모았다: 문 네 칸을 열린 그림으로
  ld a, 1
  ld [wDoorOpen], a
  SFX SFX_Door
  ld hl, wMap
.find
  ld a, [hl+]
  cp T_DOOR
  jr nz, .find
  dec hl
  ld a, h
  sub HIGH(wMap) - HIGH(SCRN0)
  ld d, a
  ld e, l
  ld c, BG_OPEN
  call .row
  ld a, e
  add 32
  ld e, a
  jr nc, .row
  inc d
.row
  push de
  ld b, 2
  call QueueOpen
  ld a, c
  ld [hl+], a
  inc a
  ld [hl+], a
  inc a
  ld c, a
  call QueueClose
  pop de
  ret

; ---- 짧은 효과
UpdateSparks:
  ld hl, wSparkT
  ld a, [hl]
  or a
  jr z, .bubble
  dec [hl]
.bubble
  ld hl, wBubbleT
  ld a, [hl]
  or a
  ret z
  dec [hl]
  ld hl, wBubbleY
  dec [hl]
  ldh a, [hWater + 1]       ; 거품은 수면에서 터진다
  cp [hl]
  ret c
  xor a
  ld [wBubbleT], a
  ret
DrawSparks:
  ld a, [wSparkT]
  or a
  jr z, .bubble
  ld c, a
  ld a, [wSparkTile]
  ld d, a
  cp SPR_SPARK1
  jr nz, .draw
  bit 2, c
  jr z, .draw
  ld d, SPR_SPARK2
.draw
  ld a, [wSparkX]
  ld b, a
  ld a, [wSparkY]
  ld c, a
  ld e, 0
  call Draw8
.bubble
  ld a, [wBubbleT]
  or a
  ret z
  ld a, [wBubbleX]
  ld b, a
  ld a, [wBubbleY]
  ld c, a
  ld d, SPR_BUBBLE
  ld e, 0
  jp Draw8

RenderPlay:
  call HideSprites
  call DrawSparks
  call DrawPlayer
  call DrawActors
  call DrawLamps
  ldh a, [hCamY]
  ld b, a
  ldh a, [hWater + 1]
  sub b
  jr nc, .below
  xor a
.below
  cp HUD_LINE
  jr c, .ok
  ld a, HUD_LINE
.ok
  ld c, a
  jp RasterWater
