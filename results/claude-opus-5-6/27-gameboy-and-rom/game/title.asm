; 제목, 스테이지 선택, 안내 카드, 엔딩. 모두 줄 단위 래스터를 쓴다
SECTION "Title", ROM0

DEF PAL_NIGHT  EQU %11010010 ; 밤하늘: 바탕 진회색, 그림은 밝게
DEF PAL_NTEXT  EQU %00010010 ; 밤하늘 위의 흰 글자
DEF LINE_SUB   EQU 64        ; 부제가 놓인 줄

LoadNightGfx:               ; 제목과 엔딩이 함께 쓰는 그림
  call LoadGfx
  ld hl, LogoTiles
  ld de, $8800
  ld bc, LogoTilesEnd - LogoTiles
  call CopyBytes
  ld hl, SeaTiles           ; 바다 7장, 별 2장, 불빛 1장
  ld de, $8800 + 72 * 16
  ld bc, BgGfxEnd - SeaTiles
  call CopyBytes
  ; 바다: 수평선(10행)부터 한 행에 타일 하나씩
  ld hl, SCRN0 + (SEA_TOP / 8) * 32
  ld a, TILE_SEA
.row
  ld bc, 32
  push af
  call FillBytes
  pop af
  inc a
  cp TILE_SEA + 7
  jr c, .row
  ld bc, 32
  dec a
  call FillBytes
  ld hl, StarList           ; 별
.star
  ld a, [hl+]
  or a
  ret z
  ld d, a
  ld a, [hl+]
  ld e, a
  ld a, [hl+]
  ld [de], a
  jr .star
DEF TILE_LOGO EQU 128
DEF TILE_SEA  EQU 128 + 72
DEF TILE_STAR EQU TILE_SEA + 7
DEF TILE_BEAM EQU TILE_SEA + 9
MACRO STAR                  ; 행, 열, 그림
  db HIGH(SCRN0 + (\1) * 32 + (\2)), LOW(SCRN0 + (\1) * 32 + (\2)), TILE_STAR + \3
ENDM
StarList:
  STAR 0, 1, 1
  STAR 0, 9, 0
  STAR 0, 14, 1
  STAR 3, 1, 0
  STAR 5, 9, 1
  STAR 7, 2, 1
  STAR 7, 11, 0
  STAR 8, 17, 1
  STAR 9, 4, 0
  STAR 9, 13, 1
  STAR 6, 18, 1
  STAR 2, 22, 0
  STAR 5, 26, 1
  STAR 7, 29, 0
  db 0

TitleScreen:
  call LcdOff
  call ClearScreens
  call LoadNightGfx
  ld a, TILE_LOGO           ; 글자 두 개를 6×6타일로
  ld hl, SCRN0 + 1 * 32 + 3
  call .glyph
  ld hl, SCRN0 + 1 * 32 + 10
  call .glyph
  ld hl, TextSubtitle
  ld de, SCRN0 + 8 * 32 + 5
  call PrintString
  ld hl, TextTitleBand
  ld de, SCRN1
  ld bc, 20
  call CopyBytes
  ld de, SCRN1 + 32
  ld bc, 20
  call CopyBytes
  ld a, HUD_LINE
  ldh [hSplit], a
  RENDERER RenderTitle
  ld a, LCDC_PLAY
  call LcdOn
  MUSIC SONG_Title
  call WipeIn
.loop
  call Render
  call NextFrame
  ldh a, [hFrame]           ; PRESS START를 깜빡인다
  and 31
  jr nz, .noBlink
  ldh a, [hFrame]
  bit 5, a
  ld hl, TextTitleBand
  jr nz, .show
  ld hl, TextTitleBlank
.show
  call ShowBand
.noBlink
  ldh a, [hNew]
  and KEY_START | KEY_A
  jr z, .loop
  SFX SFX_Select
  call WipeOut
  jp SelectScreen
.glyph                      ; A = 첫 타일, HL = 자리
  ld b, 6
.glyphRow
  ld c, 6
.glyphCell
  ld [hl+], a
  inc a
  dec c
  jr nz, .glyphCell
  ld de, 26
  add hl, de
  dec b
  jr nz, .glyphRow
  ret

TextSubtitle:   db "TIDEKEEPER", 0
TextTitleBand:  db "                    "
                db "    PRESS START     "
TextTitleBlank: db "                    "
                db "                    "

RenderTitle:
  call HideSprites
  ld b, 134                 ; 달은 천천히 오르내린다
  ldh a, [hFrame]
  ld l, a
  ld h, HIGH(LogoWave)
  ld a, [hl]
  sra a
  add 14
  ld c, a
  call DrawMoon
  ld b, 137
  ld c, SEA_TOP - 45
  call DrawTower
  ldh a, [hRasNext]
  ld h, a
  ld l, 0
  ldh a, [hFrame]
  add a
  ld e, a
  ld d, HIGH(LogoWave)
  ld b, LINE_SUB - 6
.wave                       ; 제목이 물결친다
  ld a, [de]
  ld [hl+], a
  ld a, e
  add 2
  ld e, a
  dec b
  jr nz, .wave
  ld b, SEA_TOP - LINE_SUB + 6
  xor a
  call FillLines
  call NightSky
  call RasterSea
  ldh a, [hRasNext]
  inc a
  ld h, a
  ld l, HUD_LINE
  ld [hl], PAL_HUD
  ret
NightSky:                   ; 하늘 BGP. 부제 줄만 글자를 희게
  ldh a, [hRasNext]
  inc a
  ld h, a
  ld l, 0
  ld b, LINE_SUB
  ld a, PAL_NIGHT
  call FillLines
  ld b, 8
  ld a, PAL_NTEXT
  call FillLines
  ld b, SEA_TOP - LINE_SUB - 8
  ld a, PAL_NIGHT
  jp FillLines
DrawMoon:
  ld d, SPR_MOON
  ld e, 0
  jp Draw16
DrawTower:                  ; 16×48
  ld d, SPR_TOWER
  ld e, 0
  call Draw16
  ld a, c
  add 16
  ld c, a
  ld d, SPR_TOWER + 4
  call Draw16
  ld a, c
  add 16
  ld c, a
  ld d, SPR_TOWER + 8
  jp Draw16

; ---- 스테이지 선택: 아직 못 여는 곳은 물에 잠겨 있다
DEF SELECT_ROW EQU 4
SelectScreen:
  call LcdOff
  call ClearScreens
  call LoadGfx
  ld hl, TextChoose
  ld de, SCRN0 + 1 * 32 + 3
  call PrintString
  ld hl, TextSelectHelp
  ld de, SCRN0 + 16 * 32 + 2
  call PrintString
  ld c, 0
.stage
  ld a, c                   ; 두 행마다 한 스테이지
  add SELECT_ROW / 2
  swap a
  rlca
  rlca                      ; × 64
  ld b, a
  and $C0
  ld e, a
  ld a, b
  and $3F
  add HIGH(SCRN0)
  ld d, a
  inc de
  inc de
  ld a, c
  add "1"
  ld [de], a
  inc de
  inc de
  push bc
  ld a, [wUnlocked]
  dec a
  cp c
  jr c, .locked
  ld a, c
  call StageName
  push bc
  call PrintString
  pop bc
  ld h, d
  ld l, e
  inc hl
  push hl
  ld a, c
  add a
  ld e, a
  ld d, 0
  ld hl, wBest
  add hl, de
  ld a, [hl+]
  ld b, [hl]
  ld c, a
  pop hl
  cp $99
  call nz, PutBcdTime
  jr .next
.locked
  ld hl, TextLocked
  call PrintString
.next
  pop bc
  inc c
  ld a, c
  cp STAGES
  jr nz, .stage
  ld a, 144
  ldh [hSplit], a
  ld a, [wUnlocked]         ; 처음엔 마지막으로 열린 곳을 가리킨다
  dec a
  ld [wCursor], a
  RENDERER RenderSelect
  ld a, LCDC_TEXT
  call LcdOn
  call WipeIn
.loop
  call Render
  call NextFrame
  ldh a, [hNew]
  ld b, a
  ld hl, wCursor
  bit KEYB_UP, b
  jr z, .noUp
  ld a, [hl]
  or a
  jr z, .noUp
  dec [hl]
  SFX SFX_Select
.noUp
  bit KEYB_DOWN, b
  jr z, .noDown
  ld a, [wUnlocked]
  dec a
  cp [hl]
  jr z, .noDown
  inc [hl]
  SFX SFX_Select
.noDown
  bit KEYB_B, b
  jr nz, .back
  ld a, b
  and KEY_A | KEY_START
  jr z, .loop
  SFX SFX_Select
  ld a, [wCursor]
  ld [wStage], a
  call WipeOut
  jr PlayFrom
.back
  call WipeOut
  jp TitleScreen

PlayFrom:                   ; 이 스테이지부터 이어서. 마지막을 깨면 엔딩
  call StageCard
  call PlayStage
  or a
  jr z, .quit
  ld a, [wStage]
  inc a
  ld [wStage], a
  cp STAGES
  jr nz, PlayFrom
  jp EndingScreen
.quit
  MUSIC SONG_Title
  jp SelectScreen

StageName:                  ; A = 번호 → HL = 이름(12글자 + 0). BC, DE 보존
  push de
  ld l, a
  ld h, 0
  ld d, h
  ld e, l
  add hl, hl
  add hl, de
  add hl, hl
  add hl, hl
  add hl, de                ; × 13
  ld de, StageNames
  add hl, de
  pop de
  ret
StageNames: db "TIDE POOL  ", 0, 0
            db "OLD PIER   ", 0, 0
            db "SUNKEN HALL", 0, 0
            db "GLASS CAVE ", 0, 0
            db "LIGHTHOUSE ", 0, 0
TextChoose:     db "CHOOSE A TIDE", 0
TextSelectHelp: db "A:START  B:BACK", 0
TextLocked:     db "UNDER WATER", 0

RenderSelect:
  call HideSprites
  ld a, [wCursor]           ; 커서
  add SELECT_ROW / 2
  swap a
  ld c, a
  ldh a, [hFrame]
  bit 4, a
  jr z, .still
  inc c
.still
  ld b, 5
  ld d, SPR_CURSOR
  ld e, 0
  call Draw8
  ld a, [wUnlocked]         ; 수면은 열린 곳 바로 아래
  add SELECT_ROW / 2
  swap a
  sub 4
  ld c, a
  jp RasterWater

; ---- 스테이지 안내
StageCard:
  call LcdOff
  call ClearScreens
  call LoadGfx
  ld hl, TextStage
  ld de, SCRN0 + 4 * 32 + 6
  call PrintString
  ld a, [wStage]
  add "1"
  ld [de], a
  ld a, [wStage]
  call StageName
  ld de, SCRN0 + 6 * 32 + 5
  call PrintString
  ld a, [wStage]            ; 도움말 두 줄(18글자 + 0)
  ld hl, Hints
  ld de, 38
  or a
.find
  jr z, .found
  add hl, de
  dec a
  jr .find
.found
  ld de, SCRN0 + 11 * 32 + 1
  push hl
  call PrintString
  pop hl
  ld de, 19
  add hl, de
  ld de, SCRN0 + 13 * 32 + 1
  call PrintString
  ld a, 144
  ldh [hSplit], a
  RENDERER RenderCard
  ld a, LCDC_TEXT
  call LcdOn
  call WipeIn
  ld b, 140
  call WaitFrames
  jp WipeOut
TextStage: db "STAGE ", 0
Hints:
  db " B TURNS THE TIDE ", 0, "  A JUMPS, SWIMS  ", 0
  db "CRABS HIDE IN DEEP", 0, "WATER. RIDE RAFTS ", 0
  db "WATCH YOUR BREATH ", 0, "OR DRAIN THE HALL ", 0
  db " JELLYFISH HANG   ", 0, " BELOW THE SURFACE", 0
  db "CLIMB TO THE LAMP ", 0, " BEFORE DAWN      ", 0
  ASSERT @ - Hints == 38 * STAGES
RenderCard:
  call HideSprites
  ld b, 72
  ld c, 60
  ld d, SPR_SWIM1
  ldh a, [hFrame]
  bit 4, a
  jr z, .draw
  ld d, SPR_SWIM2
.draw
  ld e, 0
  call Draw16
  ld c, 74
  jp RasterWater

; ---- 엔딩: 등대에 불이 들어온다. 곧은 빛기둥을 줄마다 다르게 밀어 기울인다
DEF LAMP_Y EQU 41
EndingScreen:
  call LcdOff
  call ClearScreens
  call LoadNightGfx
  ld hl, SCRN0 + 12         ; 등불 위쪽 5행에 세로로 선 빛기둥
  ld de, 28
  ld c, 5
.beam
  ld a, TILE_BEAM
  REPT 4
    ld [hl+], a
  ENDR
  add hl, de
  dec c
  jr nz, .beam
  ld hl, EndBand1
  ld de, SCRN1
  ld bc, 20
  call CopyBytes
  ld de, SCRN1 + 32
  ld bc, 20
  call CopyBytes
  call TotalTime
  ld a, HUD_LINE
  ldh [hSplit], a
  RENDERER RenderEnding
  ld a, LCDC_PLAY
  call LcdOn
  MUSIC SONG_Ending
  call WipeIn
  ld b, 240
  call WaitFrames
  ld hl, EndBand2
  call ShowBand
  ld de, SCRN1 + 13
  ld b, 5
  call QueueOpen
  ld a, [wTotalMin]
  ld c, a
  ld a, [wTotalSec]
  ld b, a
  call PutBcdTime
  call QueueClose
.loop
  call Render
  call NextFrame
  ldh a, [hNew]
  and KEY_START | KEY_A
  jr z, .loop
  call WipeOut
  jp TitleScreen
EndBand1: db " THE LAMP IS LIT.   "
          db " SHIPS COME HOME.   "
EndBand2: db " TOTAL TIME         "
          db " THANKS FOR PLAYING "

TotalTime:                  ; 스테이지별 최고 기록의 합(BCD)
  ld hl, wBest
  ld d, STAGES
  ld bc, 0                  ; B = 분, C = 초
.add
  ld a, [hl+]
  add b
  daa
  ld b, a
  ld a, [hl+]
  add c
  daa
  jr c, .minute
  cp $60
  jr c, .store
.minute
  sub $60
  daa
  ld c, a
  ld a, b
  add 1
  daa
  ld b, a
  jr .next
.store
  ld c, a
.next
  dec d
  jr nz, .add
  ld a, b
  ld [wTotalMin], a
  ld a, c
  ld [wTotalSec], a
  ret
SECTION "TitleVars", WRAM0
wTotalMin: ds 1
wTotalSec: ds 1
SECTION "Title2", ROM0

RenderEnding:
  call HideSprites
  ld b, 104
  ld c, 32
  call DrawTower
  ld b, 24
  ld c, 14
  call DrawMoon
  ldh a, [hRasNext]
  ld d, a
  ld e, 0
  ldh a, [hFrame]           ; 기울기: 두 등불이 도는 것처럼 사인을 따라 오간다
  ld l, a
  ld h, HIGH(SineTable)
  ld a, [hl]
  ld c, a                   ; BC = 한 줄마다 밀리는 양(8.8, 최대 ±1.5픽셀)
  add a
  sbc a
  ld b, a
  ld h, b
  ld l, c
  add hl, hl
  add hl, bc
  ld b, h
  ld c, l
  ld hl, 0                  ; 등불에서 위로 올라가며 쌓는다
  ld e, LAMP_Y
.beam
  add hl, bc
  ld a, h
  ld [de], a
  dec e
  jr nz, .beam
  ld a, h
  ld [de], a
  ld h, d
  ld l, LAMP_Y + 1
  ld b, SEA_TOP - LAMP_Y - 1
  xor a
  call FillLines
  ldh a, [hRasNext]
  inc a
  ld h, a
  ld l, 0
  ld b, SEA_TOP
  ld a, PAL_NIGHT
  call FillLines
  call RasterSea
  ldh a, [hRasNext]
  inc a
  ld h, a
  ld l, HUD_LINE
  ld [hl], PAL_HUD
  ret
