; WAVE RUNNER — Sine/Raster Tables, Stage Spawn Scripts & 4-Channel Music Data (Bank 2)

SECTION "GameDataBank2", ROMX[$4000], BANK[2]

; 64-entry smooth sine wave (-10..+10) for Title wave, Ocean raster, and Jelly-Drone motion
SineTable:
    DB   0,  1,  2,  3,  4,  5,  6,  7,  7,  8,  9,  9, 10, 10, 10, 10
    DB  10, 10, 10, 10,  9,  9,  8,  7,  7,  6,  5,  4,  3,  2,  1,  0
    DB  -1, -2, -3, -4, -5, -6, -7, -7, -8, -9, -9,-10,-10,-10,-10,-10
    DB -10,-10,-10,-10, -9, -9, -8, -7, -7, -6, -5, -4, -3, -2, -1,  0

; Subtle heat-mirage jitter table (32 entries, -4..+4) for Stage 2 Canyon Mirage
HeatTable:
    DB  0,  1,  2,  3,  4,  3,  2,  1,  0, -1, -2, -3, -4, -3, -2, -1
    DB  0,  1,  3,  4,  3,  1,  0, -1, -3, -4, -3, -1,  0,  2,  0, -2

; Perspective horizontal multiplier shifts for Stage 3 Star Corridor floor (48 scanlines, LY=80..127)
; Stored as integer scroll scale 1..4 (used to bend road horizon smoothly with sin curve!)
PerspCurve:
    DB  0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2
    DB  3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 6, 6, 6, 7, 7
    DB  8, 8, 9, 9,10,10,11,11,12,12,13,14,15,16,17,18

; Wave Table for CH3 Bass (32 4-bit samples = 16 bytes: punchy warm triangle/saw hybrid)
BassWaveData:
    DB $03, $69, $BE, $FF, $ED, $BA, $86, $31
    DB $02, $47, $9B, $DF, $EC, $A8, $64, $20

; ===== Stage Enemy Spawn Scripts =====
; Format: DB tick (in 8-frame units), type (EN_*), startY (16..112), param
; End marker: DB $FF, 0, 0, 0

Stage1Spawns:
    ; Stage 1: EMERALD TIDE — welcoming waves + pearls, ~12 seconds (96 units = 768 frames)
    DB  6, EN_JELLY,  44, 0
    DB 10, EN_PEARL,  64, 0
    DB 14, EN_JELLY,  84, 16
    DB 20, EN_MINE,   56, 0
    DB 24, EN_JELLY,  36, 0
    DB 28, EN_JELLY,  92, 32
    DB 34, EN_PEARL,  48, 0
    DB 38, EN_MINE,   76, 0
    DB 44, EN_JELLY,  60, 0
    DB 48, EN_JELLY,  40, 24
    DB 54, EN_PEARL,  88, 0
    DB 58, EN_MINE,   44, 0
    DB 62, EN_JELLY,  72, 0
    DB 68, EN_JELLY,  50, 12
    DB 72, EN_PEARL,  64, 0
    DB 76, EN_MINE,   92, 0
    DB 82, EN_JELLY,  38, 0
    DB 86, EN_JELLY,  82, 20
    DB 96, $FE,        0, 0  ; Stage clear trigger!
    DB $FF, 0, 0, 0

Stage2Spawns:
    ; Stage 2: CANYON MIRAGE — faster Dart-Wasps + shooting Turrets!
    DB  6, EN_WASP,   40, 0
    DB 10, EN_PEARL,  72, 0
    DB 14, EN_TURRET, 60, 0
    DB 20, EN_WASP,   88, 0
    DB 26, EN_MINE,   48, 0
    DB 30, EN_WASP,   34, 0
    DB 34, EN_PEARL,  96, 0
    DB 38, EN_TURRET, 76, 0
    DB 44, EN_WASP,   54, 0
    DB 50, EN_MINE,   84, 0
    DB 54, EN_WASP,   42, 0
    DB 60, EN_TURRET, 46, 0
    DB 66, EN_PEARL,  68, 0
    DB 70, EN_WASP,   92, 0
    DB 76, EN_WASP,   36, 0
    DB 82, EN_TURRET, 80, 0
    DB 88, EN_PEARL,  56, 0
    DB 96, $FE,        0, 0  ; Stage clear trigger!
    DB $FF, 0, 0, 0

Stage3Spawns:
    ; Stage 3: STAR CORRIDOR — intense approach then CORE GUARDIAN Boss!
    DB  6, EN_WASP,   48, 0
    DB 10, EN_PEARL,  76, 0
    DB 14, EN_TURRET, 38, 0
    DB 18, EN_WASP,   88, 0
    DB 24, EN_MINE,   62, 0
    DB 28, EN_WASP,   40, 0
    DB 34, EN_TURRET, 86, 0
    DB 40, EN_PEARL,  56, 0
    DB 44, EN_WASP,   72, 0
    DB 52, $FD,        0, 0  ; Boss spawn trigger!
    DB $FF, 0, 0, 0

; ===== Music Step Data (16-step loops, 1 step = 10 frames = ~6 Hz eighth-notes) =====
; Period formula: 2048 - 131072 / freq_Hz (0 = rest)
;   C4=1046, D4=1155, E4=1253, F4=1297, G4=1379, A4=1452, B4=1517
;   C5=1546, D5=1602, E5=1650, F5=1673, G5=1714, A5=1750, B5=1783, C6=1798
;   C3=44,   D3=262,  E3=458,  F3=547,  G3=710,  A3=855,  B3=986

DEF N_RST EQU 0
DEF N_C3  EQU 44
DEF N_D3  EQU 262
DEF N_E3  EQU 458
DEF N_F3  EQU 547
DEF N_G3  EQU 710
DEF N_A3  EQU 855
DEF N_B3  EQU 986
DEF N_C4  EQU 1046
DEF N_D4  EQU 1155
DEF N_E4  EQU 1253
DEF N_F4  EQU 1297
DEF N_G4  EQU 1379
DEF N_A4  EQU 1452
DEF N_B4  EQU 1517
DEF N_C5  EQU 1546
DEF N_D5  EQU 1602
DEF N_E5  EQU 1650
DEF N_F5  EQU 1673
DEF N_G5  EQU 1714
DEF N_A5  EQU 1750
DEF N_C6  EQU 1798

; Song 0: Title Theme (bright retro wave arpeggio)
SongTitleLead:
    DW N_C5, N_E5, N_G5, N_E5, N_A4, N_C5, N_E5, N_C5
    DW N_F4, N_A4, N_C5, N_A4, N_G4, N_B4, N_D5, N_G5
SongTitleBass:
    DW N_C3, N_RST, N_C3, N_RST, N_A3, N_RST, N_A3, N_RST
    DW N_F3, N_RST, N_F3, N_RST, N_G3, N_RST, N_G3, N_RST
SongTitleDrum:
    DB 1, 0, 3, 0, 2, 0, 3, 0, 1, 0, 3, 0, 2, 3, 3, 0

; Song 1: Stage 1 Emerald Tide (upbeat heroic ocean theme!)
SongStage1Lead:
    DW N_E5, N_G5, N_A5, N_G5, N_E5, N_C5, N_D5, N_E5
    DW N_F5, N_E5, N_D5, N_C5, N_D5, N_G5, N_RST, N_G4
SongStage1Bass:
    DW N_C3, N_G3, N_C3, N_G3, N_A3, N_E3, N_A3, N_E3
    DW N_F3, N_C4, N_F3, N_C4, N_G3, N_D4, N_G3, N_B3
SongStage1Drum:
    DB 1, 3, 2, 3, 1, 3, 2, 3, 1, 3, 2, 3, 1, 2, 2, 3

; Song 2: Stage 2 Canyon Mirage (driving minor desert groove)
SongStage2Lead:
    DW N_A4, N_RST, N_C5, N_B4, N_A4, N_G4, N_E4, N_RST
    DW N_F4, N_A4, N_C5, N_D5, N_E5, N_D5, N_B4, N_G4
SongStage2Bass:
    DW N_A3, N_A3, N_E3, N_A3, N_G3, N_G3, N_D3, N_G3
    DW N_F3, N_F3, N_C4, N_F3, N_E3, N_E3, N_B3, N_E3
SongStage2Drum:
    DB 1, 1, 2, 3, 1, 3, 2, 1, 1, 3, 2, 3, 1, 2, 1, 2

; Song 3: Stage 3 / Boss Star Corridor (urgent synth pulse!)
SongStage3Lead:
    DW N_E5, N_E5, N_D5, N_E5, N_G5, N_E5, N_A5, N_G5
    DW N_F5, N_F5, N_E5, N_D5, N_C5, N_D5, N_E5, N_C6
SongStage3Bass:
    DW N_E3, N_E3, N_E3, N_G3, N_A3, N_A3, N_A3, N_G3
    DW N_F3, N_F3, N_F3, N_E3, N_D3, N_E3, N_G3, N_B3
SongStage3Drum:
    DB 1, 3, 2, 1, 1, 3, 2, 3, 1, 1, 2, 3, 1, 2, 2, 2

; Song 4: Victory Fanfare Loop
SongVictoryLead:
    DW N_C5, N_E5, N_G5, N_C6, N_RST, N_A5, N_C6, N_G5
    DW N_F5, N_A5, N_G5, N_E5, N_D5, N_G5, N_C5, N_RST
SongVictoryBass:
    DW N_C3, N_G3, N_C4, N_RST, N_F3, N_C4, N_F3, N_RST
    DW N_D3, N_A3, N_G3, N_D4, N_G3, N_B3, N_C3, N_RST
SongVictoryDrum:
    DB 1, 3, 1, 2, 3, 3, 2, 3, 1, 3, 2, 3, 1, 2, 1, 0
