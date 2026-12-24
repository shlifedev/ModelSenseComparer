; ============================================================================
; WAVE RUNNER — Original Game Boy (DMG) Arcade Game
; Built with our own RGBDS-like assembler (zero external code/ROMs/logo data).
;
; Features:
;   - Wavy HBlank per-scanline SCX raster Title Screen & ocean/mirage/3D road
;   - 3 distinct stages + Stage 3 Boss ("CORE GUARDIAN") + Victory Ending
;   - 4-channel DMG APU music & sweep SFX (CH1 SFX, CH2 Lead, CH3 Wave, CH4 Drums)
;   - MBC1 ROM bank switching across Banks 1 (tiles), 2 (data/music), 3 (ending)
;   - Battery-backed SRAM high score, best stage, and clear counter ($A000)
;   - Zero-jitter Window HUD at LY=128 (WY=128, WX=7)
; ============================================================================

INCLUDE "hw.inc"
INCLUDE "tiles.asm"
INCLUDE "data.asm"
INCLUDE "ending.asm"

; ---- WRAM Variables ----
SECTION "Vars", WRAM0[$C000]
wState:          DS 1
wStage:          DS 1   ; 0, 1, 2
wFrame:          DS 1   ; increments every VBlank
wStateTimer:     DS 1   ; countdown for intro / clear / blink
wVBlankFlag:     DS 1
wPad:            DS 1
wPadPrev:        DS 1
wPadNew:         DS 1
wCurBank:        DS 1

; Player state
wPlayerX:        DS 1   ; screen X (12..140)
wPlayerY:        DS 1   ; screen Y (20..116)
wPlayerHP:       DS 1   ; 0..3
wInvulnTimer:    DS 1
wFireCooldown:   DS 1
wDashTimer:      DS 1   ; >0 while dashing (invulnerable boost!)
wDashCooldown:   DS 1

; Score (3 bytes BCD: hi, mid, lo -> 6 digits 000000..999999)
wScore:          DS 3
wHiScore:        DS 3
wBestStage:      DS 1   ; 1..3
wClearCount:     DS 1   ; binary 0..99

; Scroll & Stage progression
wScrollX:        DS 1   ; background scroll base
wTickSub:        DS 1   ; 0..7 frame counter
wStageTick:      DS 1   ; increments every 8 frames
wSpawnIdx:       DS 1   ; index into stage spawn table (x4 bytes)
wClearPending:   DS 1   ; 1 after boss defeated / stage clear trigger

; Boss state (CORE GUARDIAN)
wBossActive:     DS 1
wBossX:          DS 1
wBossY:          DS 1
wBossDir:        DS 1   ; 0=down, 1=up
wBossHP:         DS 1   ; 0..24
wBossFireTimer:  DS 1
wBossFlash:      DS 1

; Music & SFX state
wSongId:         DS 1   ; 0=Title, 1=Stg1, 2=Stg2, 3=Stg3/Boss, 4=Victory
wMusicStep:      DS 1   ; 0..15
wMusicTimer:     DS 1   ; frames until next step
wSfxTimer:       DS 1   ; >0 while CH1 plays SFX
wHudDirty:       DS 1

; Shadow raster scroll table (144 bytes, written in main loop, read in HBlank!)
; Keeps HBlank STAT ISR ultra-fast and tear-free on real DMG timing.
SECTION "RasterBuf", WRAM0[$C100]
wRasterSCX:      DS 144

; Shadow OAM (160 bytes copied by HRAM DMA every VBlank)
SECTION "ShadowOAM", WRAM0[$C200]
wOAM:            DS 160

; Entity pools
; Player bullets (4 slots x 4 bytes: active, x, y, unused)
DEF MAX_PBULLETS EQU 4
SECTION "Entities", WRAM0[$C300]
wPBullets:       DS MAX_PBULLETS * 4

; Enemies (6 slots x 6 bytes: type, x, y, hp, timer, baseY/phase)
DEF MAX_ENEMIES  EQU 6
wEnemies:        DS MAX_ENEMIES * 6

; Enemy bullets (6 slots x 4 bytes: active, x, y, vy_signed)
DEF MAX_EBULLETS EQU 6
wEBullets:       DS MAX_EBULLETS * 4

; Explosions (4 slots x 4 bytes: timer, x, y, unused)
DEF MAX_EXPL     EQU 4
wExplosions:     DS MAX_EXPL * 4

; Temp vars
wTmpA:           DS 1
wTmpB:           DS 1
wTmpC:           DS 1
wOamIdx:         DS 1   ; byte offset in wOAM
wHudDigits:      DS 6

; ---- Interrupt Vectors ----
SECTION "VecVBlank", ROM0[$0040]
    JP VBlankISR

SECTION "VecSTAT", ROM0[$0048]
    JP StatISR

SECTION "VecTimer", ROM0[$0050]
    RETI

SECTION "VecSerial", ROM0[$0058]
    RETI

SECTION "VecJoypad", ROM0[$0060]
    RETI

SECTION "Entry", ROM0[$0100]
    NOP
    JP Boot

SECTION "HeaderPad", ROM0[$0104]
    DS $4C, 0

; ---- Main ROM0 Code ----
SECTION "MainCode", ROM0[$0150]

MACRO SWITCH_BANK
    LD A, \1
    LD [wCurBank], A
    LD [MBC1_ROM_BK], A
ENDM

Boot:
    DI
    LD SP, $DFFF

    ; Clear WRAM ($C000-$C4FF)
    LD HL, $C000
    LD BC, $0500
.clrW:
    XOR A
    LD [HL+], A
    DEC BC
    LD A, B
    OR C
    JR NZ, .clrW

    ; Initialize DMG Sound hardware (all 4 channels active!)
    LD A, $80
    LDH [rNR52], A
    LD A, $77
    LDH [rNR50], A
    LD A, $FF
    LDH [rNR51], A

    ; Copy OAM DMA routine into HRAM ($FF80)
    CALL CopyDmaRoutine

    ; Load CH3 Bass Wave table from Bank 2
    SWITCH_BANK 2
    CALL LoadWaveRam

    ; Wait for VBlank, turn LCD off, load graphics tiles from Bank 1
    CALL WaitVBlankOrOff
    XOR A
    LDH [rLCDC], A
    SWITCH_BANK 1
    CALL LoadTiles

    ; Load persistent Battery Save from SRAM ($A000)
    CALL LoadSaveSRAM

    ; Start at Title Screen
    CALL EnterTitle

MainLoop:
    CALL WaitVBlank
    CALL ReadInput

    ; Run current state update
    LD A, [wState]
    CP STATE_TITLE
    JR NZ, .s1
    CALL UpdateTitle
    JR .afterUpdate
.s1:
    CP STATE_STAGE_INTRO
    JR NZ, .s2
    CALL UpdateStageIntro
    JR .afterUpdate
.s2:
    CP STATE_PLAY
    JR NZ, .s3
    CALL UpdatePlay
    JR .afterUpdate
.s3:
    CP STATE_PAUSE
    JR NZ, .s4
    CALL UpdatePause
    JR .afterUpdate
.s4:
    CP STATE_GAMEOVER
    JR NZ, .s5
    CALL UpdateGameOver
    JR .afterUpdate
.s5:
    CALL UpdateVictory

.afterUpdate:
    CALL UpdateMusic
    CALL BuildRasterTable
    CALL BuildOAM
    CALL RefreshHudIfDirty
    JR MainLoop

; ============================================================================
; State Entry & Update Routines
; ============================================================================

EnterTitle:
    CALL DisableLCD
    XOR A
    LD [wState], A
    LD [wScrollX], A
    LD [wSongId], A
    LD [wMusicStep], A
    LD [wMusicTimer], A
    LD [wSfxTimer], A
    LD A, $E4
    LDH [rBGP], A
    LD A, $E4
    LDH [rOBP0], A
    LD A, $D2
    LDH [rOBP1], A

    SWITCH_BANK 1
    LD HL, TitleMap
    CALL LoadMap20

    ; Stamp saved HI SCORE & BEST STAGE onto Row 15 of TitleMap!
    CALL StampTitleSaveInfo

    ; No Window on Title screen; enable HBlank STAT IRQ for wavy emblem & ocean!
    CALL ClearRasterTable
    CALL ClearShadowOAM
    XOR A
    LDH [rSCX], A
    LDH [rSCY], A
    LDH [rIF], A
    LD A, $08       ; HBlank STAT IRQ
    LDH [rSTAT], A
    LD A, $03       ; IE: VBlank + STAT
    LDH [rIE], A
    LD A, %10010011 ; LCD ON, BG $8000, BG map $9800, OBJ ON, BG ON, Win OFF
    LDH [rLCDC], A
    EI
    RET

StampTitleSaveInfo:
    ; Row 15 col 4: HI 6 digits (wHiScore)
    LD HL, $9800 + 15 * 32 + 4
    LD DE, wHiScore
    CALL WriteBcd6ToVram
    ; Row 15 col 16: best stage digit
    LD A, [wBestStage]
    OR A
    JR NZ, .okBest
    LD A, 1
.okBest:
    ADD A, T_DIGITS
    LD [$9800 + 15 * 32 + 16], A
    RET

UpdateTitle:
    LD A, [wPadNew]
    AND BTN_START | BTN_A
    RET Z
    ; Start New Game!
    CALL SfxStart
    XOR A
    LD [wStage], A
    LD [wScore+0], A
    LD [wScore+1], A
    LD [wScore+2], A
    LD A, 3
    LD [wPlayerHP], A
    CALL EnterStageIntro
    RET

EnterStageIntro:
    CALL DisableLCD
    LD A, STATE_STAGE_INTRO
    LD [wState], A
    LD A, 75        ; 1.25 seconds banner
    LD [wStateTimer], A

    ; Update Best Stage in SRAM if reached a higher stage!
    LD A, [wStage]
    INC A
    LD B, A
    LD A, [wBestStage]
    CP B
    JR NC, .noNewBest
    LD A, B
    LD [wBestStage], A
    CALL SaveSRAM
.noNewBest:

    LD A, $E4
    LDH [rBGP], A
    CALL ClearVramMap9800

    ; Draw "STAGE X" on row 6
    LD HL, $9800 + 6 * 32 + 6
    LD A, T_ALPHA+18
    LD [HL+], A ; S
    LD A, T_ALPHA+19
    LD [HL+], A ; T
    LD A, T_ALPHA+0
    LD [HL+], A ; A
    LD A, T_ALPHA+6
    LD [HL+], A ; G
    LD A, T_ALPHA+4
    LD [HL+], A ; E
    XOR A
    LD [HL+], A
    LD A, [wStage]
    INC A
    ADD A, T_DIGITS
    LD [HL+], A

    ; Draw stage subtitle from Bank 3 on row 9
    SWITCH_BANK 3
    LD A, [wStage]
    CP 0
    JR NZ, .st2
    LD HL, Stage1Name
    JR .cpName
.st2:
    CP 1
    JR NZ, .st3
    LD HL, Stage2Name
    JR .cpName
.st3:
    LD HL, Stage3Name
.cpName:
    LD DE, $9800 + 9 * 32 + 3
    LD B, 15
.cpL:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .cpL

    ; Switch music to matching stage theme
    LD A, [wStage]
    INC A
    LD [wSongId], A
    XOR A
    LD [wMusicStep], A
    LD [wMusicTimer], A
    LD [wScrollX], A

    CALL ClearShadowOAM
    CALL ClearRasterTable
    XOR A
    LDH [rSCX], A
    LDH [rSCY], A
    LDH [rIF], A
    LD A, $08
    LDH [rSTAT], A
    LD A, $03
    LDH [rIE], A
    LD A, %10010011 ; BG + OBJ, Win OFF
    LDH [rLCDC], A
    EI
    RET

UpdateStageIntro:
    LD A, [wStateTimer]
    DEC A
    LD [wStateTimer], A
    RET NZ
    CALL EnterPlay
    RET

EnterPlay:
    CALL DisableLCD
    LD A, STATE_PLAY
    LD [wState], A
    XOR A
    LD [wScrollX], A
    LD [wTickSub], A
    LD [wStageTick], A
    LD [wSpawnIdx], A
    LD [wClearPending], A
    LD [wBossActive], A
    LD [wBossHP], A
    LD [wBossFlash], A
    LD [wDashTimer], A
    LD [wDashCooldown], A
    LD [wFireCooldown], A
    LD A, 0         ; ship visible immediately on stage start!
    LD [wInvulnTimer], A

    ; Starting player position
    LD A, 28
    LD [wPlayerX], A
    LD A, 64
    LD [wPlayerY], A

    ; Clear entity pools
    LD HL, wPBullets
    LD B, (wHudDigits - wPBullets)
    XOR A
.clrEnt:
    LD [HL+], A
    DEC B
    JR NZ, .clrEnt

    ; Load stage tilemap (32x16 scrolling!) from Bank 1
    SWITCH_BANK 1
    LD A, [wStage]
    CP 0
    JR NZ, .m2
    LD HL, Stage1Map
    LD A, $E4
    JR .ldM
.m2:
    CP 1
    JR NZ, .m3
    LD HL, Stage2Map
    LD A, $E4
    JR .ldM
.m3:
    LD HL, Stage3Map
    LD A, $E4
.ldM:
    LDH [rBGP], A
    CALL LoadMap32

    ; Prepare Window HUD at bottom (WY=128, WX=7 -> rows 0..1 of $9C00!)
    CALL InitWindowHUD
    LD A, 1
    LD [wHudDirty], A
    CALL RefreshHudIfDirty

    LD A, 128
    LDH [rWY], A
    LD A, 7
    LDH [rWX], A

    ; Enable HBlank STAT IRQ (drives per-scanline raster water/mirage/3D road!)
    CALL ClearRasterTable
    XOR A
    LDH [rSCX], A
    LDH [rSCY], A
    LDH [rIF], A
    LD A, $08
    LDH [rSTAT], A
    LD A, $03
    LDH [rIE], A
    ; LCD ON, WinMap $9C00, Win ON, $8000 unsigned, BGMap $9800, 8x8 OBJ, OBJ ON, BG ON
    LD A, %11110011
    LDH [rLCDC], A
    EI
    RET

UpdatePlay:
    ; Pause toggle
    LD A, [wPadNew]
    AND BTN_START
    JR Z, .noPause
    LD A, STATE_PAUSE
    LD [wState], A
    CALL SilenceAudio
    RET
.noPause:
    ; Scroll BG smoothly (faster in Stage 3!)
    LD A, [wStage]
    INC A
    LD B, A
    LD A, [wScrollX]
    ADD A, B
    LD [wScrollX], A

    ; Invulnerability & Dash timers
    LD A, [wInvulnTimer]
    OR A
    JR Z, .noInv
    DEC A
    LD [wInvulnTimer], A
.noInv:
    LD A, [wDashCooldown]
    OR A
    JR Z, .noDC
    DEC A
    LD [wDashCooldown], A
    JR NZ, .noDC
    LD A, 1
    LD [wHudDirty], A
.noDC:
    LD A, [wDashTimer]
    OR A
    JR Z, .noDash
    DEC A
    LD [wDashTimer], A
.noDash:
    ; Player movement (2 px/frame normally, 3 px/frame during Dash!)
    LD B, 2
    LD A, [wDashTimer]
    OR A
    JR Z, .spdOk
    LD B, 3
.spdOk:
    LD A, [wPad]
    LD C, A
    BIT 0, C        ; RIGHT
    JR Z, .nR
    LD A, [wPlayerX]
    ADD A, B
    CP 140
    JR C, .sR
    LD A, 140
.sR:
    LD [wPlayerX], A
.nR:
    BIT 1, C        ; LEFT
    JR Z, .nL
    LD A, [wPlayerX]
    SUB B
    CP 12
    JR NC, .sL
    LD A, 12
.sL:
    LD [wPlayerX], A
.nL:
    BIT 2, C        ; UP
    JR Z, .nU
    LD A, [wPlayerY]
    SUB B
    CP 14
    JR NC, .sU
    LD A, 14
.sU:
    LD [wPlayerY], A
.nU:
    BIT 3, C        ; DOWN
    JR Z, .nD
    LD A, [wPlayerY]
    ADD A, B
    CP 116
    JR C, .sD
    LD A, 116
.sD:
    LD [wPlayerY], A
.nD:
    ; B button: Wave Dash (16-frame invulnerable surge, 60-frame cooldown)
    LD A, [wPadNew]
    AND BTN_B
    JR Z, .noTryDash
    LD A, [wDashCooldown]
    OR A
    JR NZ, .noTryDash
    LD A, 16
    LD [wDashTimer], A
    LD A, 64
    LD [wDashCooldown], A
    LD A, 1
    LD [wHudDirty], A
    CALL SfxDash
.noTryDash:

    ; A button: rapid-fire laser (cooldown 9 frames)
    LD A, [wFireCooldown]
    OR A
    JR Z, .canFire
    DEC A
    LD [wFireCooldown], A
    JR .afterFire
.canFire:
    LD A, [wPad]
    AND BTN_A
    JR Z, .afterFire
    CALL SpawnPlayerBullet
    LD A, 9
    LD [wFireCooldown], A
.afterFire:

    ; Stage spawn timer (every 8 frames)
    LD A, [wTickSub]
    INC A
    AND 7
    LD [wTickSub], A
    JR NZ, .noSpawnTick
    LD A, [wStageTick]
    INC A
    LD [wStageTick], A
    CALL ProcessStageSpawns
.noSpawnTick:

    CALL UpdatePlayerBullets
    CALL UpdateEnemies
    CALL UpdateEnemyBullets
    CALL UpdateBoss
    CALL UpdateExplosions

    ; Check stage clear transition!
    LD A, [wClearPending]
    OR A
    RET Z
    DEC A
    LD [wClearPending], A
    RET NZ
    ; Advance to next stage or Victory!
    LD A, [wStage]
    CP 2
    JR Z, .win
    INC A
    LD [wStage], A
    CALL AddScore500
    CALL EnterStageIntro
    RET
.win:
    CALL AddScore1000
    CALL EnterVictory
    RET

UpdatePause:
    LD A, [wPadNew]
    AND BTN_START
    RET Z
    LD A, STATE_PLAY
    LD [wState], A
    RET

EnterGameOver:
    CALL DisableLCD
    LD A, STATE_GAMEOVER
    LD [wState], A
    LD A, 25
    LD [wStateTimer], A
    CALL SaveHighScoreIfBeaten
    CALL SilenceAudio
    LD A, $E4
    LDH [rBGP], A
    CALL ClearVramMap9800

    ; "GAME OVER" row 6
    SWITCH_BANK 3
    LD HL, GameOverText
    LD DE, $9800 + 6 * 32 + 5
    LD B, 9
.goCp:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .goCp

    ; Row 9: "SCORE 000000"
    LD HL, $9800 + 9 * 32 + 4
    LD A, T_ALPHA+18
    LD [HL+], A
    LD A, T_ALPHA+2
    LD [HL+], A
    LD A, T_ALPHA+14
    LD [HL+], A
    LD A, T_ALPHA+17
    LD [HL+], A
    LD A, T_ALPHA+4
    LD [HL+], A
    XOR A
    LD [HL+], A
    LD DE, wScore
    CALL WriteBcd6ToVram

    ; Row 12: "PRESS START"
    LD HL, $9800 + 12 * 32 + 4
    CALL WritePressStart

    CALL ClearShadowOAM
    CALL ClearRasterTable
    XOR A
    LDH [rSCX], A
    LDH [rSCY], A
    LDH [rIF], A
    LD A, $08
    LDH [rSTAT], A
    LD A, $03
    LDH [rIE], A
    LD A, %10010011 ; Win OFF
    LDH [rLCDC], A
    EI
    RET

UpdateGameOver:
    LD A, [wStateTimer]
    OR A
    JR Z, .ready
    DEC A
    LD [wStateTimer], A
    RET
.ready:
    LD A, [wPadNew]
    AND BTN_START | BTN_A
    RET Z
    CALL EnterTitle
    RET

EnterVictory:
    CALL DisableLCD
    LD A, STATE_VICTORY
    LD [wState], A
    LD A, 30
    LD [wStateTimer], A

    ; Increment Clear Count & persist High Score to SRAM!
    LD A, [wClearCount]
    CP 99
    JR NC, .maxClr
    INC A
    LD [wClearCount], A
.maxClr:
    CALL SaveHighScoreIfBeaten
    CALL SaveSRAM

    ; Load Ending screen tilemap from Bank 3!
    SWITCH_BANK 3
    LD HL, EndingMap
    CALL LoadMap20

    ; Stamp final SCORE onto row 7 col 10
    LD HL, $9800 + 7 * 32 + 10
    LD DE, wScore
    CALL WriteBcd6ToVram

    ; Stamp CLEAR COUNT onto row 8 col 10 (2 decimal digits)
    LD A, [wClearCount]
    CALL WriteDec2ToRow8

    ; Victory melody (Song 4)
    LD A, 4
    LD [wSongId], A
    XOR A
    LD [wMusicStep], A
    LD [wMusicTimer], A
    LD [wScrollX], A

    ; Start top band inverted ($1B = white glowing text on dark sky),
    ; StatISR switches BGP back to $E4 at LY=72 for shimmering ocean waves!
    LD A, $1B
    LDH [rBGP], A
    CALL ClearShadowOAM
    CALL ClearRasterTable
    XOR A
    LDH [rSCX], A
    LDH [rSCY], A
    LDH [rIF], A
    LD A, $08
    LDH [rSTAT], A
    LD A, $03
    LDH [rIE], A
    LD A, %10010011 ; Win OFF
    LDH [rLCDC], A
    EI
    RET

UpdateVictory:
    LD A, [wStateTimer]
    OR A
    JR Z, .ready
    DEC A
    LD [wStateTimer], A
    RET
.ready:
    LD A, [wPadNew]
    AND BTN_START | BTN_A
    RET Z
    CALL EnterTitle
    RET

; ============================================================================
; Spawning, Projectiles, Enemies, Boss & Collisions
; ============================================================================

ProcessStageSpawns:
    LD A, [wClearPending]
    OR A
    RET NZ
    SWITCH_BANK 2
    LD A, [wStage]
    CP 0
    JR NZ, .sp2
    LD HL, Stage1Spawns
    JR .spLoop
.sp2:
    CP 1
    JR NZ, .sp3
    LD HL, Stage2Spawns
    JR .spLoop
.sp3:
    LD HL, Stage3Spawns
.spLoop:
    ; Offset by wSpawnIdx * 4
    LD A, [wSpawnIdx]
    LD E, A
    LD D, 0
    SLA E
    RL D
    SLA E
    RL D
    ADD HL, DE
.checkNext:
    LD A, [HL]      ; tick
    CP $FF
    RET Z           ; end of script
    LD B, A
    LD A, [wStageTick]
    CP B
    RET C           ; not yet time
    ; Spawn entry!
    INC HL
    LD A, [HL+]     ; type
    LD C, A
    LD A, [HL+]     ; startY
    LD D, A
    LD A, [HL+]     ; param
    LD E, A
    LD A, [wSpawnIdx]
    INC A
    LD [wSpawnIdx], A

    ; Special script markers: $FE = stage clear, $FD = spawn boss
    LD A, C
    CP $FE
    JR Z, .triggerClear
    CP $FD
    JR Z, .triggerBoss
    PUSH HL
    CALL SpawnEnemy
    POP HL
    JR .checkNext

.triggerClear:
    LD A, 45
    LD [wClearPending], A
    CALL SfxClear
    RET

.triggerBoss:
    LD A, 1
    LD [wBossActive], A
    LD A, 168
    LD [wBossX], A
    LD A, 52
    LD [wBossY], A
    XOR A
    LD [wBossDir], A
    LD [wBossFlash], A
    LD A, 20
    LD [wBossHP], A
    LD A, 35
    LD [wBossFireTimer], A
    LD A, 1
    LD [wHudDirty], A
    RET

; SpawnEnemy: C=type, D=startY, E=param
SpawnEnemy:
    LD HL, wEnemies
    LD B, MAX_ENEMIES
.find:
    LD A, [HL]
    OR A
    JR Z, .slot
    PUSH DE
    LD DE, 6
    ADD HL, DE
    POP DE
    DEC B
    JR NZ, .find
    RET
.slot:
    LD [HL], C      ; +0 type
    INC HL
    LD A, 164
    LD [HL+], A     ; +1 x
    LD A, D
    LD [HL+], A     ; +2 y
    ; HP = 1 (or 2 for turret)
    LD A, 1
    LD [HL], A
    LD A, C
    CP EN_TURRET
    JR NZ, .hpOk
    LD [HL], 2
.hpOk:
    INC HL          ; +3 hp
    LD A, 40
    LD [HL+], A     ; +4 timer (turret shoot countdown)
    LD A, D
    LD [HL], A      ; +5 baseY (for sine bob)
    RET

SpawnPlayerBullet:
    LD HL, wPBullets
    LD B, MAX_PBULLETS
.find:
    LD A, [HL]
    OR A
    JR Z, .slot
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .find
    RET
.slot:
    LD A, 1
    LD [HL+], A     ; active
    LD A, [wPlayerX]
    ADD A, 12
    LD [HL+], A     ; x
    LD A, [wPlayerY]
    LD [HL+], A     ; y
    XOR A
    LD [HL], A
    CALL SfxLaser
    RET

; SpawnEnemyBullet: B=x, C=y, D=vy (signed -1, 0, +1)
SpawnEnemyBullet:
    LD HL, wEBullets
    LD E, MAX_EBULLETS
.find:
    LD A, [HL]
    OR A
    JR Z, .slot
    INC HL
    INC HL
    INC HL
    INC HL
    DEC E
    JR NZ, .find
    RET
.slot:
    LD A, 1
    LD [HL+], A
    LD A, B
    LD [HL+], A
    LD A, C
    LD [HL+], A
    LD A, D
    LD [HL], A
    RET

; SpawnExplosion: B=x, C=y
SpawnExplosion:
    LD HL, wExplosions
    LD E, MAX_EXPL
.find:
    LD A, [HL]
    OR A
    JR Z, .slot
    INC HL
    INC HL
    INC HL
    INC HL
    DEC E
    JR NZ, .find
    RET
.slot:
    LD A, 14
    LD [HL+], A
    LD A, B
    LD [HL+], A
    LD A, C
    LD [HL+], A
    XOR A
    LD [HL], A
    RET

UpdatePlayerBullets:
    LD HL, wPBullets
    LD B, MAX_PBULLETS
.loop:
    LD A, [HL]
    OR A
    JR Z, .next
    PUSH BC
    PUSH HL
    INC HL
    LD A, [HL]      ; x
    ADD A, 4
    CP 168
    JR C, .moveOk
    POP HL
    XOR A
    LD [HL], A      ; deactivate
    JR .doneSlot
.moveOk:
    LD [HL+], A     ; store new x
    LD D, A         ; bullet X in D
    LD E, [HL]      ; bullet Y in E

    ; Check collision against Enemies
    CALL CheckBulletVsEnemies
    OR A
    JR Z, .chkBoss
    POP HL
    XOR A
    LD [HL], A
    JR .doneSlot
.chkBoss:
    CALL CheckBulletVsBoss
    OR A
    JR Z, .noHit
    POP HL
    XOR A
    LD [HL], A
    JR .doneSlot
.noHit:
    POP HL
.doneSlot:
    POP BC
.next:
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .loop
    RET

; D=bx, E=by -> returns A=1 if hit enemy (and damages/destroys it)
CheckBulletVsEnemies:
    PUSH HL
    LD HL, wEnemies
    LD B, MAX_ENEMIES
.eLoop:
    LD A, [HL]
    OR A
    JR Z, .eNext
    CP EN_PEARL     ; cannot shoot pearls!
    JR Z, .eNext
    PUSH HL
    INC HL
    LD A, [HL+]     ; ex
    SUB D
    CALL AbsA
    CP 9
    JR NC, .missPop
    LD A, [HL]      ; ey
    SUB E
    CALL AbsA
    CP 9
    JR NC, .missPop
    ; HIT!
    INC HL          ; hp
    DEC [HL]
    JR NZ, .hitAlive
    ; Destroy enemy
    POP HL
    PUSH HL
    XOR A
    LD [HL+], A     ; clear type
    LD B, [HL]      ; ex
    INC HL
    LD C, [HL]      ; ey
    CALL SpawnExplosion
    CALL AddScore100
    CALL SfxExplode
    POP HL
    POP HL
    LD A, 1
    RET
.hitAlive:
    CALL SfxHit
    POP HL
    POP HL
    LD A, 1
    RET
.missPop:
    POP HL
.eNext:
    PUSH DE
    LD DE, 6
    ADD HL, DE
    POP DE
    DEC B
    JR NZ, .eLoop
    POP HL
    XOR A
    RET

; D=bx, E=by -> returns A=1 if hit boss
CheckBulletVsBoss:
    LD A, [wBossActive]
    OR A
    RET Z
    LD A, [wBossX]
    ADD A, 12
    SUB D
    CALL AbsA
    CP 16
    JR NC, .no
    LD A, [wBossY]
    ADD A, 12
    SUB E
    CALL AbsA
    CP 16
    JR NC, .no
    ; HIT BOSS!
    LD A, 5
    LD [wBossFlash], A
    LD A, [wBossHP]
    OR A
    JR Z, .yes
    DEC A
    LD [wBossHP], A
    LD A, 1
    LD [wHudDirty], A
    LD A, [wBossHP]
    OR A
    JR NZ, .alive
    ; Boss defeated!
    XOR A
    LD [wBossActive], A
    LD A, [wBossX]
    LD B, A
    LD A, [wBossY]
    LD C, A
    CALL SpawnExplosion
    LD A, B
    ADD A, 16
    LD B, A
    LD A, C
    ADD A, 12
    LD C, A
    CALL SpawnExplosion
    CALL AddScore1000
    CALL SfxClear
    LD A, 75
    LD [wClearPending], A
    JR .yes
.alive:
    CALL SfxHit
.yes:
    LD A, 1
    RET
.no:
    XOR A
    RET

UpdateEnemies:
    LD HL, wEnemies
    LD B, MAX_ENEMIES
.loop:
    LD A, [HL]
    OR A
    JP Z, .next
    PUSH BC
    PUSH HL

    LD C, A         ; C = type
    INC HL
    LD A, [HL]      ; x
    ; Speed depends on enemy type
    LD D, 2
    LD A, C
    CP EN_WASP
    JR NZ, .notWasp
    LD D, 3
.notWasp:
    CP EN_TURRET
    JR NZ, .notTur
    LD D, 1
.notTur:
    LD A, [HL]
    SUB D
    JP C, .kill
    CP 2
    JP C, .kill
    LD [HL+], A     ; save new x
    LD B, A         ; B = ex

    ; Update Y (Jelly sine wave!)
    LD A, C
    CP EN_JELLY
    JR NZ, .yDone
    PUSH HL
    SWITCH_BANK 2
    LD A, [wFrame]
    ADD A, [HL]     ; offset by y slightly for variety
    RRA
    RRA
    AND 63
    LD E, A
    LD D, 0
    LD HL, SineTable
    ADD HL, DE
    LD D, [HL]      ; signed -10..+10
    POP HL
    ; baseY is at +3 from HL (slot+5)
    PUSH HL
    INC HL
    INC HL
    INC HL
    LD A, [HL]      ; baseY
    ADD A, D
    CP 16
    JR NC, .ymin
    LD A, 16
.ymin:
    CP 112
    JR C, .ymax
    LD A, 112
.ymax:
    POP HL
    LD [HL], A
.yDone:
    LD A, [HL]      ; C' = ey
    LD [wTmpA], A

    ; Turret firing timer
    LD A, C
    CP EN_TURRET
    JR NZ, .noShoot
    PUSH HL
    INC HL
    INC HL          ; slot+4 timer
    DEC [HL]
    JR NZ, .noShootPop
    LD [HL], 48
    PUSH BC
    LD A, [wTmpA]
    LD C, A
    LD D, 0
    CALL SpawnEnemyBullet
    POP BC
.noShootPop:
    POP HL
.noShoot:

    ; Check collision with Player
    LD A, [wPlayerX]
    SUB B
    CALL AbsA
    CP 10
    JR NC, .noPlHit
    LD A, [wTmpA]
    LD D, A
    LD A, [wPlayerY]
    SUB D
    CALL AbsA
    CP 9
    JR NC, .noPlHit

    ; Player touched pickup or enemy!
    LD A, C
    CP EN_PEARL
    JR NZ, .enemyHit
    ; Bonus Pearl!
    POP HL
    XOR A
    LD [HL], A
    CALL AddScore500
    CALL SfxPearl
    JR .doneSlot
.enemyHit:
    CALL DamagePlayer
    POP HL
    PUSH HL
    XOR A
    LD [HL], A
    LD A, [wTmpA]
    LD C, A
    CALL SpawnExplosion
    POP HL
    JR .doneSlot

.noPlHit:
    POP HL
    JR .doneSlot
.kill:
    POP HL
    XOR A
    LD [HL], A
.doneSlot:
    POP BC
.next:
    PUSH DE
    LD DE, 6
    ADD HL, DE
    POP DE
    DEC B
    JP NZ, .loop
    RET

UpdateEnemyBullets:
    LD HL, wEBullets
    LD B, MAX_EBULLETS
.loop:
    LD A, [HL]
    OR A
    JR Z, .next
    PUSH BC
    PUSH HL
    INC HL
    LD A, [HL]      ; x
    SUB 3
    JR C, .kill
    CP 2
    JR C, .kill
    LD [HL+], A
    LD D, A         ; ex
    LD A, [HL+]     ; y
    LD C, [HL]      ; vy
    ADD A, C
    CP 12
    JR C, .kill
    CP 122
    JR NC, .kill
    DEC HL
    LD [HL], A
    LD E, A         ; ey

    ; Player collision
    LD A, [wPlayerX]
    SUB D
    CALL AbsA
    CP 7
    JR NC, .doneSlot
    LD A, [wPlayerY]
    SUB E
    CALL AbsA
    CP 7
    JR NC, .doneSlot
    POP HL
    XOR A
    LD [HL], A
    CALL DamagePlayer
    JR .popB
.kill:
    POP HL
    XOR A
    LD [HL], A
    JR .popB
.doneSlot:
    POP HL
.popB:
    POP BC
.next:
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .loop
    RET

UpdateBoss:
    LD A, [wBossActive]
    OR A
    RET Z

    LD A, [wBossFlash]
    OR A
    JR Z, .noFl
    DEC A
    LD [wBossFlash], A
.noFl:
    ; Slide into battle position x=118
    LD A, [wBossX]
    CP 119
    JR C, .posOk
    DEC A
    LD [wBossX], A
    RET
.posOk:
    ; Bob vertically between Y=24 and Y=88
    LD A, [wBossDir]
    OR A
    JR NZ, .moveUp
    LD A, [wBossY]
    INC A
    LD [wBossY], A
    CP 88
    JR C, .fireChk
    LD A, 1
    LD [wBossDir], A
    JR .fireChk
.moveUp:
    LD A, [wBossY]
    DEC A
    LD [wBossY], A
    CP 24
    JR NC, .fireChk
    XOR A
    LD [wBossDir], A

.fireChk:
    LD A, [wBossFireTimer]
    DEC A
    LD [wBossFireTimer], A
    RET NZ
    LD A, 44
    LD [wBossFireTimer], A
    ; Fire twin spread orbs from boss cannons!
    LD A, [wBossX]
    LD B, A
    LD A, [wBossY]
    ADD A, 4
    LD C, A
    LD D, 0
    CALL SpawnEnemyBullet
    LD A, [wBossY]
    ADD A, 20
    LD C, A
    LD D, 0
    CALL SpawnEnemyBullet
    RET

UpdateExplosions:
    LD HL, wExplosions
    LD B, MAX_EXPL
.loop:
    LD A, [HL]
    OR A
    JR Z, .next
    DEC A
    LD [HL], A
.next:
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .loop
    RET

DamagePlayer:
    LD A, [wInvulnTimer]
    OR A
    RET NZ
    LD A, [wDashTimer]
    OR A
    RET NZ          ; Wave Dash grants full invulnerability!
    LD A, [wPlayerHP]
    OR A
    RET Z
    DEC A
    LD [wPlayerHP], A
    LD A, 60
    LD [wInvulnTimer], A
    LD A, 1
    LD [wHudDirty], A
    CALL SfxHurt
    LD A, [wPlayerHP]
    OR A
    RET NZ
    CALL EnterGameOver
    RET

; ============================================================================
; BCD Score Helpers
; ============================================================================

AddScore100:
    LD A, $01
    JR AddScoreMid
AddScore500:
    LD A, $05
    JR AddScoreMid
AddScore1000:
    LD A, $10
AddScoreMid:
    LD B, A
    LD A, [wScore+1]
    ADD A, B
    DAA
    LD [wScore+1], A
    JR NC, .done
    LD A, [wScore+0]
    ADD A, 1
    DAA
    LD [wScore+0], A
.done:
    LD A, 1
    LD [wHudDirty], A
    RET

SaveHighScoreIfBeaten:
    LD A, [wScore+0]
    LD B, A
    LD A, [wHiScore+0]
    CP B
    JR C, .beat
    RET NZ
    LD A, [wScore+1]
    LD B, A
    LD A, [wHiScore+1]
    CP B
    JR C, .beat
    RET NZ
    LD A, [wScore+2]
    LD B, A
    LD A, [wHiScore+2]
    CP B
    RET NC
.beat:
    LD A, [wScore+0]
    LD [wHiScore+0], A
    LD A, [wScore+1]
    LD [wHiScore+1], A
    LD A, [wScore+2]
    LD [wHiScore+2], A
    CALL SaveSRAM
    RET

; ============================================================================
; Line-by-Line HBlank Raster Effect Table Builder (wRasterSCX[0..143])
; ============================================================================

BuildRasterTable:
    SWITCH_BANK 2
    LD A, [wState]
    CP STATE_TITLE
    JP Z, .titleWave
    CP STATE_VICTORY
    JP Z, .victoryWave
    CP STATE_PLAY
    JP Z, .playRaster
    CALL ClearRasterTable
    RET

.titleWave:
    ; Lines 20..50: wavy "WAVE RUNNER" title logo distortion!
    ; Lines 78..102 and 112..119 and 128..143: rippling ocean waves!
    ; Keep PRESS START (104..111) and HI/STG (120..127) crisp & readable!
    LD HL, wRasterSCX
    LD B, 0
.tLoop:
    LD A, B
    CP 20
    JR C, .tZero
    CP 52
    JR C, .tLogo
    CP 78
    JR C, .tZero
    CP 104
    JR C, .tWater
    CP 112
    JR C, .tZero
    CP 120
    JR C, .tWater
    CP 128
    JR C, .tZero
.tWater:
    ; Rippling water waves
    PUSH HL
    PUSH BC
    LD A, [wFrame]
    ADD A, B
    ADD A, B
    RRA
    AND 63
    LD E, A
    LD D, 0
    LD HL, SineTable
    ADD HL, DE
    LD A, [HL]
    POP BC
    POP HL
    JR .tStore
.tLogo:
    PUSH HL
    PUSH BC
    LD A, [wFrame]
    ADD A, B
    AND 63
    LD E, A
    LD D, 0
    LD HL, SineTable
    ADD HL, DE
    LD A, [HL]
    SRA A           ; gentle -5..+5 wavy title ripple!
    POP BC
    POP HL
    JR .tStore
.tZero:
    XOR A
.tStore:
    LD [HL+], A
    INC B
    LD A, B
    CP 144
    JR NZ, .tLoop
    RET

.victoryWave:
    ; Shimmering ocean waves below horizon (LY=78..103 and 114..143; keep PRESS START sharp!)
    LD HL, wRasterSCX
    LD B, 0
.vLoop:
    LD A, B
    CP 78
    JR C, .vZero
    CP 103
    JR C, .vWater
    CP 113
    JR C, .vZero
.vWater:
    PUSH HL
    PUSH BC
    LD A, [wFrame]
    ADD A, B
    AND 63
    LD E, A
    LD D, 0
    LD HL, SineTable
    ADD HL, DE
    LD A, [HL]
    POP BC
    POP HL
    JR .vStore
.vZero:
    XOR A
.vStore:
    LD [HL+], A
    INC B
    LD A, B
    CP 144
    JR NZ, .vLoop
    RET

.playRaster:
    LD A, [wStage]
    CP 0
    JR Z, .stg1Ocean
    CP 1
    JR Z, .stg2Mirage
    JR .stg3Persp

.stg1Ocean:
    ; Stage 1: Parallax sky (slow) + horizon + shimmering wavy ocean (LY=80..127)!
    LD HL, wRasterSCX
    LD A, [wScrollX]
    SRL A
    LD C, A         ; C = half-speed sky scroll
    LD B, 0
.o1Loop:
    LD A, B
    CP 64
    JR C, .o1Sky
    CP 80
    JR C, .o1Mid
    ; Ocean raster wave: base scroll + sine(line*2 + frame)
    PUSH HL
    PUSH BC
    LD A, [wFrame]
    ADD A, B
    ADD A, B
    AND 63
    LD E, A
    LD D, 0
    LD HL, SineTable
    ADD HL, DE
    LD D, [HL]
    POP BC
    POP HL
    LD A, [wScrollX]
    ADD A, D
    JR .o1Store
.o1Sky:
    LD A, C
    JR .o1Store
.o1Mid:
    LD A, [wScrollX]
    SRL A
    ADD A, C
    SRL A
.o1Store:
    LD [HL+], A
    INC B
    LD A, B
    CP 144
    JR NZ, .o1Loop
    RET

.stg2Mirage:
    ; Stage 2: Desert heat-mirage shimmer across mesas & sand (LY=56..127)
    LD HL, wRasterSCX
    LD A, [wScrollX]
    SRL A
    LD C, A
    LD B, 0
.m2Loop:
    LD A, B
    CP 56
    JR C, .m2Sky
    PUSH HL
    PUSH BC
    LD A, [wFrame]
    ADD A, B
    AND 31
    LD E, A
    LD D, 0
    LD HL, HeatTable
    ADD HL, DE
    LD D, [HL]
    POP BC
    POP HL
    LD A, [wScrollX]
    ADD A, D
    JR .m2Store
.m2Sky:
    LD A, C
.m2Store:
    LD [HL+], A
    INC B
    LD A, B
    CP 144
    JR NZ, .m2Loop
    RET

.stg3Persp:
    ; Stage 3: Deep space parallax + pseudo-3D curved perspective highway floor (LY=80..127)!
    LD HL, wRasterSCX
    LD A, [wScrollX]
    SRL A
    LD C, A
    LD B, 0
.p3Loop:
    LD A, B
    CP 80
    JR C, .p3Space
    ; Compute horizontal perspective shift + gentle sinusoidal road curve
    PUSH HL
    PUSH BC
    LD A, B
    SUB 80
    LD E, A
    LD D, 0
    LD HL, PerspCurve
    ADD HL, DE
    LD D, [HL]      ; perspective multiplier offset (0..18)
    ; Curve wave amplitude scaled by depth row
    LD A, [wFrame]
    RRA
    AND 63
    LD E, A
    LD HL, SineTable
    ADD HL, DE
    LD A, [HL]      ; -10..+10
    SRA A           ; -5..+5 curve direction
    ADD A, D        ; skew increases toward bottom of screen!
    LD D, A
    POP BC
    POP HL
    LD A, [wScrollX]
    ADD A, D
    JR .p3Store
.p3Space:
    LD A, C
.p3Store:
    LD [HL+], A
    INC B
    LD A, B
    CP 144
    JR NZ, .p3Loop
    RET

ClearRasterTable:
    LD HL, wRasterSCX
    LD B, 144
    XOR A
.c:
    LD [HL+], A
    DEC B
    JR NZ, .c
    RET

; ============================================================================
; OAM Sprite Builder
; ============================================================================

BuildOAM:
    CALL ClearShadowOAM
    XOR A
    LD [wOamIdx], A

    LD A, [wState]
    CP STATE_TITLE
    JR Z, .titleSprites
    CP STATE_PLAY
    JR Z, .playSprites
    CP STATE_PAUSE
    JR Z, .playSprites
    RET

.titleSprites:
    ; Cute hovering player ship gliding across title screen ocean!
    LD A, [wFrame]
    RRA
    AND 63
    LD E, A
    LD D, 0
    SWITCH_BANK 2
    LD HL, SineTable
    ADD HL, DE
    LD A, [HL]
    SRA A
    ADD A, 60
    LD C, A         ; y
    LD B, 76        ; x
    CALL DrawPlayerShipAt
    RET

.playSprites:
    ; Flicker player slightly during post-hit invulnerability
    LD A, [wInvulnTimer]
    BIT 2, A
    JR NZ, .skipPlayer
    LD A, [wPlayerX]
    LD B, A
    LD A, [wPlayerY]
    LD C, A
    CALL DrawPlayerShipAt
.skipPlayer:

    ; Player bullets
    LD HL, wPBullets
    LD B, MAX_PBULLETS
.pbLoop:
    LD A, [HL]
    OR A
    JR Z, .pbNext
    PUSH BC
    PUSH HL
    INC HL
    LD B, [HL]
    INC HL
    LD C, [HL]
    LD D, S_BULLET
    LD E, 0
    CALL AddSprite
    POP HL
    POP BC
.pbNext:
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .pbLoop

    ; Enemies
    LD HL, wEnemies
    LD B, MAX_ENEMIES
.enLoop:
    LD A, [HL]
    OR A
    JR Z, .enNext
    PUSH BC
    PUSH HL
    LD D, A         ; type
    INC HL
    LD B, [HL]      ; x
    INC HL
    LD C, [HL]      ; y
    LD E, 0         ; palette OBP0
    LD A, D
    CP EN_JELLY
    JR NZ, .e2
    LD D, S_JELLY
    JR .eDraw
.e2:
    CP EN_MINE
    JR NZ, .e3
    LD D, S_MINE
    LD E, $10       ; OBP1 for high contrast
    JR .eDraw
.e3:
    CP EN_WASP
    JR NZ, .e4
    LD D, S_WASP
    JR .eDraw
.e4:
    CP EN_TURRET
    JR NZ, .e5
    LD D, S_TURRET
    LD E, $10
    JR .eDraw
.e5:
    LD D, S_PEARL
    LD E, 0
.eDraw:
    CALL AddSprite
    POP HL
    POP BC
.enNext:
    PUSH DE
    LD DE, 6
    ADD HL, DE
    POP DE
    DEC B
    JR NZ, .enLoop

    ; Enemy bullets
    LD HL, wEBullets
    LD B, MAX_EBULLETS
.ebLoop:
    LD A, [HL]
    OR A
    JR Z, .ebNext
    PUSH BC
    PUSH HL
    INC HL
    LD B, [HL]
    INC HL
    LD C, [HL]
    LD D, S_EBULLET
    LD E, $10
    CALL AddSprite
    POP HL
    POP BC
.ebNext:
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .ebLoop

    ; Boss (CORE GUARDIAN — 3x3 sprites!)
    LD A, [wBossActive]
    OR A
    JR Z, .noBoss
    CALL DrawBoss
.noBoss:

    ; Explosions
    LD HL, wExplosions
    LD B, MAX_EXPL
.exLoop:
    LD A, [HL]
    OR A
    JR Z, .exNext
    PUSH BC
    PUSH HL
    LD D, S_EXPL_1
    CP 7
    JR NC, .ex1
    LD D, S_EXPL_2
.ex1:
    INC HL
    LD B, [HL]
    INC HL
    LD C, [HL]
    LD E, $10
    CALL AddSprite
    POP HL
    POP BC
.exNext:
    INC HL
    INC HL
    INC HL
    INC HL
    DEC B
    JR NZ, .exLoop
    RET

; B=x, C=y
DrawPlayerShipAt:
    PUSH BC
    ; Exhaust flame
    LD A, B
    SUB 7
    LD B, A
    LD D, S_THRUST_1
    LD A, [wFrame]
    BIT 2, A
    JR Z, .fl1
    LD D, S_THRUST_2
.fl1:
    LD E, 0
    CALL AddSprite
    POP BC

    ; Ship body (2 tiles side by side: 16x8)
    PUSH BC
    LD D, S_SHIP_L
    LD E, 0
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 8
    LD B, A
    LD D, S_SHIP_R
    LD E, 0
    CALL AddSprite
    POP BC

    ; Wave Dash crescent shield
    LD A, [wDashTimer]
    OR A
    RET Z
    LD A, B
    ADD A, 13
    LD B, A
    LD D, S_SHIELD
    LD E, $10
    CALL AddSprite
    RET

DrawBoss:
    LD A, [wBossFlash]
    AND 1
    LD E, 0
    JR Z, .palOk
    LD E, $10       ; flash OBP1 on hit!
.palOk:
    LD A, [wBossX]
    LD B, A
    LD A, [wBossY]
    LD C, A

    ; Row 0: TL, TM, TR
    PUSH BC
    LD D, S_BOSS_TL
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 8
    LD B, A
    LD D, S_BOSS_TM
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 16
    LD B, A
    LD D, S_BOSS_TR
    CALL AddSprite
    POP BC

    ; Row 1: ML, CORE, MR
    LD A, C
    ADD A, 8
    LD C, A
    PUSH BC
    LD D, S_BOSS_ML
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 8
    LD B, A
    LD D, S_BOSS_CORE
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 16
    LD B, A
    LD D, S_BOSS_MR
    CALL AddSprite
    POP BC

    ; Row 2: BL, BM, BR
    LD A, C
    ADD A, 8
    LD C, A
    PUSH BC
    LD D, S_BOSS_BL
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 8
    LD B, A
    LD D, S_BOSS_BM
    CALL AddSprite
    POP BC
    PUSH BC
    LD A, B
    ADD A, 16
    LD B, A
    LD D, S_BOSS_BR
    CALL AddSprite
    POP BC
    RET

; AddSprite: B=screenX, C=screenY, D=tile, E=attr
AddSprite:
    LD A, [wOamIdx]
    CP 160
    RET NC
    PUSH HL
    LD L, A
    LD H, HIGH(wOAM)
    LD A, C
    ADD A, 16
    LD [HL+], A     ; OAM Y
    LD A, B
    ADD A, 8
    LD [HL+], A     ; OAM X
    LD A, D
    LD [HL+], A     ; tile
    LD A, E
    LD [HL+], A     ; attr
    LD A, L
    LD [wOamIdx], A
    POP HL
    RET

ClearShadowOAM:
    LD HL, wOAM
    LD B, 160
    XOR A
.c:
    LD [HL+], A
    DEC B
    JR NZ, .c
    RET

; ============================================================================
; Window HUD ($9C00, rows 0..1 -> displayed at screen LY=128..143)
; ============================================================================

InitWindowHUD:
    LD HL, $9C00
    LD B, 20
    LD A, T_HUD_BAR
.top:
    LD [HL+], A
    DEC B
    JR NZ, .top
    LD HL, $9C20
    LD B, 20
    XOR A
.bot:
    LD [HL+], A
    DEC B
    JR NZ, .bot
    ; Row 1 static labels: "000000 S1 HHH D"
    RET

RefreshHudIfDirty:
    LD A, [wState]
    CP STATE_PLAY
    RET NZ
    LD A, [wHudDirty]
    OR A
    RET Z
    XOR A
    LD [wHudDirty], A

    ; 6-digit BCD Score at $9C20 (cols 0..5)
    LD HL, $9C20
    LD DE, wScore
    CALL WriteBcd6ToVram

    ; Stage "S1".."S3" at cols 7..8
    LD HL, $9C27
    LD A, T_ALPHA+18 ; S
    LD [HL+], A
    LD A, [wStage]
    INC A
    ADD A, T_DIGITS
    LD [HL+], A

    ; 3 HP hearts at cols 10..12
    LD HL, $9C2A
    LD B, 1
.hpLoop:
    LD A, [wPlayerHP]
    CP B
    JR C, .emptyH
    LD A, T_HEART_FULL
    JR .stH
.emptyH:
    LD A, T_HEART_EMPTY
.stH:
    LD [HL+], A
    INC B
    LD A, B
    CP 4
    JR NZ, .hpLoop

    ; Cols 14..19: Boss HP bar when boss active, else Dash meter!
    LD HL, $9C2E
    LD A, [wBossActive]
    OR A
    JR Z, .dashHud
    ; Boss label "B" + 5 pips (4 HP each)
    LD A, T_ALPHA+1
    LD [HL+], A
    LD A, [wBossHP]
    LD C, A
    LD B, 5
.bBar:
    LD A, C
    OR A
    JR Z, .bEmpty
    CP 4
    JR C, .bPartial
    SUB 4
    LD C, A
    LD A, T_SOLID
    JR .bSt
.bPartial:
    XOR A
    LD C, A
    LD A, T_DASH_FULL
    JR .bSt
.bEmpty:
    LD A, T_DASH_EMPTY
.bSt:
    LD [HL+], A
    DEC B
    JR NZ, .bBar
    RET

.dashHud:
    ; "DSH " + icon
    LD A, T_ALPHA+3
    LD [HL+], A ; D
    LD A, T_ALPHA+18
    LD [HL+], A ; S
    LD A, T_ALPHA+7
    LD [HL+], A ; H
    XOR A
    LD [HL+], A
    LD A, [wDashCooldown]
    OR A
    JR NZ, .dWait
    LD A, T_DASH_FULL
    JR .dSt
.dWait:
    LD A, T_DASH_EMPTY
.dSt:
    LD [HL+], A
    XOR A
    LD [HL], A
    RET

; ============================================================================
; 4-Channel APU Music Driver & Sweep SFX
; ============================================================================

SilenceAudio:
    XOR A
    LDH [rNR12], A
    LDH [rNR22], A
    LDH [rNR32], A
    LDH [rNR42], A
    RET

UpdateMusic:
    LD A, [wState]
    CP STATE_PAUSE
    RET Z
    CP STATE_GAMEOVER
    RET Z

    LD A, [wSfxTimer]
    OR A
    JR Z, .noSfx
    DEC A
    LD [wSfxTimer], A
.noSfx:
    LD A, [wMusicTimer]
    OR A
    JR Z, .nextStep
    DEC A
    LD [wMusicTimer], A
    RET

.nextStep:
    LD A, 9         ; 10 frames per step
    LD [wMusicTimer], A

    SWITCH_BANK 2
    LD A, [wSongId]
    CP 0
    JR NZ, .sg1
    LD HL, SongTitleLead
    LD DE, SongTitleBass
    LD BC, SongTitleDrum
    JR .playStep
.sg1:
    CP 1
    JR NZ, .sg2
    LD HL, SongStage1Lead
    LD DE, SongStage1Bass
    LD BC, SongStage1Drum
    JR .playStep
.sg2:
    CP 2
    JR NZ, .sg3
    LD HL, SongStage2Lead
    LD DE, SongStage2Bass
    LD BC, SongStage2Drum
    JR .playStep
.sg3:
    CP 3
    JR NZ, .sg4
    LD HL, SongStage3Lead
    LD DE, SongStage3Bass
    LD BC, SongStage3Drum
    JR .playStep
.sg4:
    LD HL, SongVictoryLead
    LD DE, SongVictoryBass
    LD BC, SongVictoryDrum

.playStep:
    ; CH2 Lead melody
    PUSH BC
    PUSH DE
    LD A, [wMusicStep]
    ADD A, A        ; * 2 bytes per DW
    LD E, A
    LD D, 0
    ADD HL, DE
    LD A, [HL+]
    LD C, A
    LD B, [HL]
    LD A, B
    OR C
    JR Z, .noLead
    LD A, %10000000 ; 50% duty
    LDH [rNR21], A
    LD A, $73       ; moderate vol + decay
    LDH [rNR22], A
    LD A, C
    LDH [rNR23], A
    LD A, B
    OR $80
    LDH [rNR24], A
.noLead:
    POP HL          ; bass ptr (was DE)
    LD A, [wMusicStep]
    ADD A, A
    LD E, A
    LD D, 0
    ADD HL, DE
    LD A, [HL+]
    LD C, A
    LD B, [HL]
    LD A, B
    OR C
    JR Z, .noBass
    LD A, $80       ; DAC on
    LDH [rNR30], A
    LD A, $40       ; 50% volume
    LDH [rNR32], A
    LD A, C
    LDH [rNR33], A
    LD A, B
    OR $80
    LDH [rNR34], A
.noBass:
    POP HL          ; drum ptr (was BC)
    LD A, [wMusicStep]
    LD E, A
    LD D, 0
    ADD HL, DE
    LD A, [HL]
    OR A
    JR Z, .advStep
    CP 1            ; kick
    JR NZ, .chkSnare
    LD A, $A1
    LDH [rNR42], A
    LD A, $55
    LDH [rNR43], A
    LD A, $80
    LDH [rNR44], A
    JR .advStep
.chkSnare:
    CP 2            ; snare
    JR NZ, .hihat
    LD A, $71
    LDH [rNR42], A
    LD A, $34
    LDH [rNR43], A
    LD A, $80
    LDH [rNR44], A
    JR .advStep
.hihat:
    LD A, $31
    LDH [rNR42], A
    LD A, $13
    LDH [rNR43], A
    LD A, $80
    LDH [rNR44], A
.advStep:
    LD A, [wMusicStep]
    INC A
    AND 15
    LD [wMusicStep], A
    RET

; CH1 Sweep SFX routines
SfxLaser:
    LD A, 8
    LD [wSfxTimer], A
    LD A, $1D       ; downward sweep
    LDH [rNR10], A
    LD A, $80
    LDH [rNR11], A
    LD A, $B2
    LDH [rNR12], A
    LD A, $20
    LDH [rNR13], A
    LD A, $86
    LDH [rNR14], A
    RET

SfxDash:
    LD A, 12
    LD [wSfxTimer], A
    LD A, $25       ; upward sweep surge
    LDH [rNR10], A
    LD A, $40
    LDH [rNR11], A
    LD A, $C3
    LDH [rNR12], A
    LD A, $00
    LDH [rNR13], A
    LD A, $85
    LDH [rNR14], A
    RET

SfxPearl:
    LD A, 12
    LD [wSfxTimer], A
    LD A, $14       ; cheerful upward chime
    LDH [rNR10], A
    LD A, $80
    LDH [rNR11], A
    LD A, $D2
    LDH [rNR12], A
    LD A, $80
    LDH [rNR13], A
    LD A, $86
    LDH [rNR14], A
    RET

SfxHit:
    LD A, 6
    LD [wSfxTimer], A
    LD A, $1C
    LDH [rNR10], A
    LD A, $80
    LDH [rNR11], A
    LD A, $A1
    LDH [rNR12], A
    LD A, $40
    LDH [rNR13], A
    LD A, $85
    LDH [rNR14], A
    RET

SfxExplode:
    LD A, $E2
    LDH [rNR42], A
    LD A, $65
    LDH [rNR43], A
    LD A, $80
    LDH [rNR44], A
    RET

SfxHurt:
    LD A, 16
    LD [wSfxTimer], A
    LD A, $2F
    LDH [rNR10], A
    LD A, $C0
    LDH [rNR11], A
    LD A, $F3
    LDH [rNR12], A
    LD A, $C0
    LDH [rNR13], A
    LD A, $84
    LDH [rNR14], A
    CALL SfxExplode
    RET

SfxStart:
    CALL SfxPearl
    RET

SfxClear:
    LD A, 20
    LD [wSfxTimer], A
    LD A, $33
    LDH [rNR10], A
    LD A, $80
    LDH [rNR11], A
    LD A, $F3
    LDH [rNR12], A
    LD A, $40
    LDH [rNR13], A
    LD A, $86
    LDH [rNR14], A
    RET

; ============================================================================
; Battery-Backed SRAM Save / Load ($A000)
; ============================================================================

ComputeSaveChecksum:
    LD HL, SRAM_MAGIC
    LD B, 9         ; magic(4) + hisc(3) + best(1) + clears(1)
    LD A, $5A
.sum:
    ADD A, [HL]
    INC HL
    DEC B
    JR NZ, .sum
    RET

LoadSaveSRAM:
    LD A, $0A
    LD [MBC1_RAM_EN], A
    ; Verify magic "WVRN"
    LD A, [SRAM_MAGIC+0]
    CP 'W'
    JR NZ, .init
    LD A, [SRAM_MAGIC+1]
    CP 'V'
    JR NZ, .init
    LD A, [SRAM_MAGIC+2]
    CP 'R'
    JR NZ, .init
    LD A, [SRAM_MAGIC+3]
    CP 'N'
    JR NZ, .init
    CALL ComputeSaveChecksum
    LD B, A
    LD A, [SRAM_CHKSUM]
    CP B
    JR NZ, .init
    ; Valid save found! Load fields
    LD A, [SRAM_HISC+0]
    LD [wHiScore+0], A
    LD A, [SRAM_HISC+1]
    LD [wHiScore+1], A
    LD A, [SRAM_HISC+2]
    LD [wHiScore+2], A
    LD A, [SRAM_BEST]
    LD [wBestStage], A
    LD A, [SRAM_CLEARS]
    LD [wClearCount], A
    JR .close
.init:
    XOR A
    LD [wHiScore+0], A
    LD [wHiScore+1], A
    LD [wHiScore+2], A
    LD [wClearCount], A
    LD A, 1
    LD [wBestStage], A
.close:
    XOR A
    LD [MBC1_RAM_EN], A
    RET

SaveSRAM:
    LD A, $0A
    LD [MBC1_RAM_EN], A
    LD A, 'W'
    LD [SRAM_MAGIC+0], A
    LD A, 'V'
    LD [SRAM_MAGIC+1], A
    LD A, 'R'
    LD [SRAM_MAGIC+2], A
    LD A, 'N'
    LD [SRAM_MAGIC+3], A
    LD A, [wHiScore+0]
    LD [SRAM_HISC+0], A
    LD A, [wHiScore+1]
    LD [SRAM_HISC+1], A
    LD A, [wHiScore+2]
    LD [SRAM_HISC+2], A
    LD A, [wBestStage]
    LD [SRAM_BEST], A
    LD A, [wClearCount]
    LD [SRAM_CLEARS], A
    CALL ComputeSaveChecksum
    LD [SRAM_CHKSUM], A
    XOR A
    LD [MBC1_RAM_EN], A
    RET

; ============================================================================
; Video, Input & Utility Helpers
; ============================================================================

LoadTiles:
    LD HL, TileSetStart
    LD DE, $8000
    LD BC, TileSetEnd - TileSetStart
.cp:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC BC
    LD A, B
    OR C
    JR NZ, .cp
    RET

LoadWaveRam:
    XOR A
    LDH [rNR30], A
    LD HL, BassWaveData
    LD DE, rWAVE
    LD B, 16
.cp:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .cp
    LD A, $80
    LDH [rNR30], A
    RET

; Copy 20x18 map from HL into $9800 (stride 32), repeating edge tile in cols 20..31 so SCX wave wrap is seamless!
LoadMap20:
    LD DE, $9800
    LD C, 18
.row:
    LD B, 20
.col:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .col
    ; Repeat last tile (in A) across cols 20..31 for seamless SCX sine wave wrapping
    LD B, 12
.pad:
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .pad
    DEC C
    JR NZ, .row
    RET

; Copy 32x16 map from HL into $9800
LoadMap32:
    LD DE, $9800
    LD BC, 32 * 16
.cp:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC BC
    LD A, B
    OR C
    JR NZ, .cp
    RET

ClearVramMap9800:
    LD HL, $9800
    LD BC, 32 * 18
    XOR A
.c:
    LD [HL+], A
    DEC BC
    LD A, B
    OR C
    JR NZ, .c
    RET

WriteBcd6ToVram:
    ; DE = pointer to 3-byte BCD, HL = VRAM destination
    LD B, 3
.lp:
    LD A, [DE]
    INC DE
    PUSH AF
    SWAP A
    AND $0F
    ADD A, T_DIGITS
    LD [HL+], A
    POP AF
    AND $0F
    ADD A, T_DIGITS
    LD [HL+], A
    DEC B
    JR NZ, .lp
    RET

WriteDec2ToRow8:
    LD HL, $9800 + 8 * 32 + 10
    LD B, 0
.tens:
    CP 10
    JR C, .out
    SUB 10
    INC B
    JR .tens
.out:
    LD C, A
    LD A, B
    ADD A, T_DIGITS
    LD [HL+], A
    LD A, C
    ADD A, T_DIGITS
    LD [HL], A
    RET

WritePressStart:
    LD A, T_ALPHA+15 ; P
    LD [HL+], A
    LD A, T_ALPHA+17 ; R
    LD [HL+], A
    LD A, T_ALPHA+4  ; E
    LD [HL+], A
    LD A, T_ALPHA+18 ; S
    LD [HL+], A
    LD A, T_ALPHA+18 ; S
    LD [HL+], A
    XOR A
    LD [HL+], A
    LD A, T_ALPHA+18 ; S
    LD [HL+], A
    LD A, T_ALPHA+19 ; T
    LD [HL+], A
    LD A, T_ALPHA+0  ; A
    LD [HL+], A
    LD A, T_ALPHA+17 ; R
    LD [HL+], A
    LD A, T_ALPHA+19 ; T
    LD [HL+], A
    RET

ReadInput:
    LD A, [wPad]
    LD [wPadPrev], A
    ; Read D-pad
    LD A, $20
    LDH [rJOYP], A
    LDH A, [rJOYP]
    LDH A, [rJOYP]
    CPL
    AND $0F
    LD B, A
    ; Read Buttons
    LD A, $10
    LDH [rJOYP], A
    LDH A, [rJOYP]
    LDH A, [rJOYP]
    CPL
    AND $0F
    SWAP A
    OR B
    LD [wPad], A
    LD B, A
    LD A, [wPadPrev]
    CPL
    AND B
    LD [wPadNew], A
    LD A, $30
    LDH [rJOYP], A
    RET

AbsA:
    BIT 7, A
    RET Z
    CPL
    INC A
    RET

DisableLCD:
    CALL WaitVBlankOrOff
    XOR A
    LDH [rLCDC], A
    LDH [rIE], A
    RET

WaitVBlankOrOff:
    LDH A, [rLCDC]
    AND $80
    RET Z
.w:
    LDH A, [rLY]
    CP 144
    JR C, .w
    RET

WaitVBlank:
    XOR A
    LD [wVBlankFlag], A
.loop:
    HALT
    LD A, [wVBlankFlag]
    OR A
    JR Z, .loop
    RET

CopyDmaRoutine:
    LD HL, DmaSrc
    LD DE, $FF80
    LD B, DmaEnd - DmaSrc
.cp:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .cp
    RET

DmaSrc:
    LDH [rDMA], A
    LD A, 40
.w:
    DEC A
    JR NZ, .w
    RET
DmaEnd:
DEF RunOamDma EQU $FF80

; ============================================================================
; Interrupt Handlers
; ============================================================================

VBlankISR:
    PUSH AF
    PUSH HL
    ; Copy shadow OAM via DMA
    LD A, HIGH(wOAM)
    CALL RunOamDma
    ; Set line-0 SCX cleanly from raster table
    LD A, [wRasterSCX]
    LDH [rSCX], A
    ; Restore Victory top palette ($1B) on frame start
    LD A, [wState]
    CP STATE_VICTORY
    JR NZ, .notVic
    LD A, $1B
    LDH [rBGP], A
.notVic:
    LD A, [wFrame]
    INC A
    LD [wFrame], A
    LD A, 1
    LD [wVBlankFlag], A
    POP HL
    POP AF
    RETI

StatISR:
    ; HBlank Mode 0 interrupt — updates SCX for the VERY NEXT scanline (LY+1)!
    PUSH AF
    PUSH HL
    LDH A, [rLY]
    INC A
    CP 144
    JR NC, .done
    ; Victory palette split at horizon LY=72!
    LD L, A
    LD A, [wState]
    CP STATE_VICTORY
    JR NZ, .doScx
    LD A, L
    CP 72
    JR C, .doScx
    LD A, $E4
    LDH [rBGP], A
.doScx:
    LD H, HIGH(wRasterSCX)
    LD A, [HL]
    LDH [rSCX], A
.done:
    POP HL
    POP AF
    RETI
