; WAVE RUNNER — Victory Ending Screen Tilemap & Credits (Bank 3)

SECTION "EndingData", ROMX[$4000], BANK[3]

; 20 x 18 Victory / Ending screen tilemap (uses BGP=$1B on rows 0..8 so 0=dark sky, 3=bright glowing letters!)
EndingMap:
    ; Row 0: stars (using T_STAR_DOT on 0 so BGP=$1B renders bright star on dark sky)
    DB 0, T_STAR_DOT, 0, 0, 0, 0, 0, 0, T_STAR_DOT, 0
    DB 0, T_STAR_DOT, 0, 0, 0, 0, 0, 0, T_STAR_DOT, 0
    ; Row 1: blank
    DS 20, 0
    ; Row 2: "   MISSION CLEAR!   "
    DB 0, 0, 0, T_ALPHA+12, T_ALPHA+8, T_ALPHA+18, T_ALPHA+18, T_ALPHA+8, T_ALPHA+14, T_ALPHA+13
    DB 0, T_ALPHA+2, T_ALPHA+11, T_ALPHA+4, T_ALPHA+0, T_ALPHA+17, T_EXCL, 0, 0, 0
    ; Row 3: blank
    DS 20, 0
    ; Row 4: "   YOU SAVED THE    "
    DB 0, 0, 0, T_ALPHA+24, T_ALPHA+14, T_ALPHA+20, 0, T_ALPHA+18, T_ALPHA+0, T_ALPHA+21
    DB T_ALPHA+4, T_ALPHA+3, 0, T_ALPHA+19, T_ALPHA+7, T_ALPHA+4, 0, 0, 0, 0
    ; Row 5: "    WAVE HORIZON    "
    DB 0, 0, 0, 0, T_ALPHA+22, T_ALPHA+0, T_ALPHA+21, T_ALPHA+4, 0, T_ALPHA+7
    DB T_ALPHA+14, T_ALPHA+17, T_ALPHA+8, T_ALPHA+25, T_ALPHA+14, T_ALPHA+13, 0, 0, 0, 0
    ; Row 6: stars
    DB 0, T_STAR_DOT, 0, 0, 0, 0, T_STAR_DOT, 0, 0, 0
    DB 0, 0, T_STAR_DOT, 0, 0, 0, 0, T_STAR_DOT, 0, 0
    ; Row 7: "   SCORE  000000    " (digits written dynamically!)
    DB 0, 0, 0, T_ALPHA+18, T_ALPHA+2, T_ALPHA+14, T_ALPHA+17, T_ALPHA+4, 0, 0
    DB T_DIGITS, T_DIGITS, T_DIGITS, T_DIGITS, T_DIGITS, T_DIGITS, 0, 0, 0, 0
    ; Row 8: "   CLEARS 00        " (count written dynamically!)
    DB 0, 0, 0, T_ALPHA+2, T_ALPHA+11, T_ALPHA+4, T_ALPHA+0, T_ALPHA+17, T_ALPHA+18, 0
    DB T_DIGITS, T_DIGITS, 0, 0, 0, 0, 0, 0, 0, 0
    ; Row 9: horizon (BGP restores to $E4 at LY=72!)
    DS 20, T_HORIZON
    ; Row 10-12: celebratory wavy ocean raster zone!
    DS 20, T_WATER_TOP
    DS 20, T_WAVE_SPARK
    DS 20, T_WATER_MID
    ; Row 13: "    PRESS  START    "
    DB 0, 0, 0, 0, T_ALPHA+15, T_ALPHA+17, T_ALPHA+4, T_ALPHA+18, T_ALPHA+18, 0, 0, T_ALPHA+18, T_ALPHA+19, T_ALPHA+0, T_ALPHA+17, T_ALPHA+19, 0, 0, 0, 0
    ; Row 14-17: deep water
    DS 20, T_WATER_DEEP
    DS 20, T_WATER_DEEP
    DS 20, T_WATER_DEEP
    DS 20, T_WATER_DEEP

; Stage Intro Text Strings (20 tiles max, zero-terminated? Use fixed 16-char rows!)
Stage1Name:
    DB T_ALPHA+4, T_ALPHA+12, T_ALPHA+4, T_ALPHA+17, T_ALPHA+0, T_ALPHA+11, T_ALPHA+3, 0
    DB T_ALPHA+19, T_ALPHA+8, T_ALPHA+3, T_ALPHA+4, 0, 0, 0, 0
Stage2Name:
    DB T_ALPHA+2, T_ALPHA+0, T_ALPHA+13, T_ALPHA+24, T_ALPHA+14, T_ALPHA+13, 0
    DB T_ALPHA+12, T_ALPHA+8, T_ALPHA+17, T_ALPHA+0, T_ALPHA+6, T_ALPHA+4, 0, 0, 0
Stage3Name:
    DB T_ALPHA+18, T_ALPHA+19, T_ALPHA+0, T_ALPHA+17, 0
    DB T_ALPHA+2, T_ALPHA+14, T_ALPHA+17, T_ALPHA+17, T_ALPHA+8, T_ALPHA+3, T_ALPHA+14, T_ALPHA+17, 0, 0, 0
GameOverText:
    DB T_ALPHA+6, T_ALPHA+0, T_ALPHA+12, T_ALPHA+4, 0, T_ALPHA+14, T_ALPHA+21, T_ALPHA+4, T_ALPHA+17
