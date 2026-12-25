; 직접 쓴 곡. P 음, 길이, 음, 길이 ...
SECTION "Music", ROMX, BANK[2]

DEF NOTE_N = 1
FOR OCT, 2, 8               ; C2 = 1, Cs2 = 2 ... B7 = 72
  DEF C{d:OCT}  EQU NOTE_N
  DEF Cs{d:OCT} EQU NOTE_N + 1
  DEF D{d:OCT}  EQU NOTE_N + 2
  DEF Ds{d:OCT} EQU NOTE_N + 3
  DEF E{d:OCT}  EQU NOTE_N + 4
  DEF F{d:OCT}  EQU NOTE_N + 5
  DEF Fs{d:OCT} EQU NOTE_N + 6
  DEF G{d:OCT}  EQU NOTE_N + 7
  DEF Gs{d:OCT} EQU NOTE_N + 8
  DEF A{d:OCT}  EQU NOTE_N + 9
  DEF As{d:OCT} EQU NOTE_N + 10
  DEF B{d:OCT}  EQU NOTE_N + 11
  DEF NOTE_N += 12
ENDR
DEF __ EQU 0
DEF KICK  EQU 1
DEF SNARE EQU 2
DEF HAT   EQU 3
DEF WAVE  EQU 4

MACRO P
  REPT _NARG / 2
    db $80 | (\2), \1
    SHIFT 2
  ENDR
ENDM
MACRO VOICE                 ; 음량 곡선, 음색
  db $C0, \1, \2
ENDM
MACRO TIMES
  db $D0, \1
ENDM
MACRO AGAIN
  db $D1
ENDM
MACRO GOTO
  db $F0
  dw \1
ENDM
; 펼친 화음: ARP 길이, 음 여러 개
MACRO ARP
  db $80 | (\1)
  SHIFT
  REPT _NARG
    db \1
    SHIFT
  ENDR
ENDM

SongTable:
DEF SONG_N = 0
MACRO SONGDEF
  DEF SONG_N += 1
  DEF SONG_\1 EQU SONG_N
  dw Song\1
ENDM
  SONGDEF Title
  SONGDEF Low
  SONGDEF High
  SONGDEF Clear
  SONGDEF Lost
  SONGDEF Ending
  SONGDEF Quiet
MACRO SONG                  ; 스텝당 프레임, 채널 1, 2, 3, 4
  db \1
  dw \2, \3, \4, \5
ENDM

SongQuiet: SONG 1, QuietCh, QuietCh, QuietCh, QuietCh
QuietCh: P __, 1
  db $FF

; ---- 제목: D단조 6/8 뱃노래. 한 스텝 = 8분음표
SongTitle: SONG 11, TitleHarm, TitleLead, TitleBass, TitleSea
TitleLead:
  VOICE $A5, $80
.a
  P D5,2, E5,1, F5,3,   A5,3, G5,1, F5,2,   F5,2, G5,1, D5,3,   C5,3, A4,3
  P As4,2, C5,1, D5,2, G5,1,   F5,3, E5,1, D5,2,   Cs5,2, D5,1, E5,3,   A4,6
  P D5,2, E5,1, F5,3,   A5,3, C6,1, A5,2,   As5,2, A5,1, G5,1, F5,2,   A5,3, F5,3
  P G5,2, F5,1, E5,1, D5,2,   E5,2, F5,1, E5,1, Cs5,2,   D5,6,   __,6
  GOTO .a
TitleHarm:
  VOICE $53, $40
.a
  ARP 1, D4, A4, F4, A4, F4, A4,   D4, A4, F4, A4, F4, A4,   D4, As4, F4, As4, F4, As4,   C4, A4, F4, A4, F4, A4
  ARP 1, D4, As4, G4, As4, G4, As4,   D4, A4, F4, A4, F4, A4,   E4, A4, Cs4, A4, Cs4, A4,   E4, A4, Cs4, A4, Cs4, A4
  ARP 1, D4, A4, F4, A4, F4, A4,   D4, A4, F4, A4, F4, A4,   D4, As4, F4, As4, F4, As4,   C4, A4, F4, A4, F4, A4
  ARP 1, D4, As4, G4, As4, G4, As4,   E4, A4, Cs4, A4, Cs4, A4,   D4, F4, A4, D5, A4, F4,   D4, F4, A4, D5, A4, F4
  GOTO .a
TitleBass:
  VOICE $20, 0
.a
  P D3,3, A3,3,  D3,3, A3,3,  As2,3, F3,3,  F2,3, C3,3
  P G2,3, D3,3,  D3,3, A3,3,  A2,3, E3,3,  A2,3, G2,3
  P D3,3, A3,3,  D3,3, A3,3,  As2,3, F3,3,  F2,3, C3,3
  P G2,3, As2,3,  A2,3, Cs3,3,  D3,6,  D2,6
  GOTO .a
TitleSea:
  P WAVE,6, __,6, WAVE,6, __,6
  GOTO TitleSea

; ---- 스테이지 1, 2, 4: G장조. 한 스텝 = 16분음표
SongLow: SONG 6, LowHarm, LowLead, LowBass, LowDrum
LowLead:
  VOICE $93, $80
.a
  P G4,2, B4,2, D5,4, E5,2, D5,2, B4,4,        C5,2, E5,2, G5,4, Fs5,2, E5,2, D5,4
  P E5,2, D5,2, B4,4, A4,2, B4,2, G4,4,        A4,4, B4,2, C5,2, A4,6, __,2
  P G4,2, B4,2, D5,4, E5,2, D5,2, B4,4,        C5,2, E5,2, G5,4, A5,2, G5,2, E5,4
  P D5,3, E5,1, D5,2, B4,2, C5,2, A4,2, Fs4,4, G4,8, __,4, D5,2, D5,2
  P E5,4, G5,2, E5,2, D5,4, B4,4,              C5,4, E5,2, C5,2, B4,8
  P A4,2, B4,2, C5,2, D5,2, E5,4, C5,4,        D5,12, __,4
  P E5,4, G5,2, E5,2, D5,4, B4,4,              C5,2, D5,2, E5,2, Fs5,2, G5,4, A5,4
  P B5,2, A5,2, G5,2, E5,2, Fs5,4, D5,4,       G5,8, __,8
  GOTO .a
LowHarm:
  VOICE $42, $40
.a
  ARP 2, __, B3, D4, B3, __, B3, D4, B3,   __, C4, E4, C4, __, C4, E4, C4
  ARP 2, __, B3, E4, B3, __, B3, E4, B3,   __, A3, D4, A3, __, A3, Fs4, A3
  ARP 2, __, B3, D4, B3, __, B3, D4, B3,   __, C4, E4, C4, __, C4, E4, C4
  ARP 2, __, A3, D4, A3, __, A3, Fs4, A3,  __, B3, D4, B3, G4, D4, B3, D4
  ARP 2, __, C4, E4, C4, __, B3, E4, B3,   __, C4, E4, C4, __, B3, E4, B3
  ARP 2, __, C4, E4, C4, __, C4, E4, C4,   __, A3, D4, A3, Fs4, D4, A3, Fs3
  ARP 2, __, C4, E4, C4, __, B3, E4, B3,   __, C4, E4, C4, __, C4, E4, G4
  ARP 2, __, A3, D4, A3, __, A3, Fs4, A3,  __, B3, D4, G4, B4, G4, D4, B3
  GOTO .a
LowBass:
  VOICE $20, 0
.a
  P G2,4, D3,4, G2,4, D3,4,   C3,4, G3,4, C3,4, G3,4,   E2,4, B2,4, E2,4, B2,4,   D3,4, A2,4, D3,4, Fs2,4
  P G2,4, D3,4, G2,4, D3,4,   C3,4, G3,4, C3,4, E3,4,   D3,4, A2,4, D3,4, D2,4,   G2,4, D3,4, G2,4, B2,4
  P C3,4, G2,4, E2,4, B2,4,   A2,4, E3,4, E2,4, B2,4,   A2,4, E3,4, A2,4, C3,4,   D3,4, A2,4, D2,4, Fs2,4
  P C3,4, G2,4, E2,4, B2,4,   C3,4, G2,4, C3,4, Cs3,4,  D3,4, A2,4, D3,4, D2,4,   G2,4, D3,4, G2,8
  GOTO .a
LowDrum:
  P KICK,2, HAT,2, SNARE,2, HAT,2, KICK,2, KICK,2, SNARE,2, HAT,2
  GOTO LowDrum

; ---- 스테이지 3, 5: E단조
SongHigh: SONG 6, HighHarm, HighLead, HighBass, HighDrum
HighLead:
  VOICE $A3, $40
.a
  P E5,6, D5,2, E5,4, G5,4,    Fs5,6, E5,2, D5,4, B4,4
  P C5,6, B4,2, C5,4, E5,4,    Ds5,8, B4,8
  P E5,6, D5,2, E5,4, G5,4,    A5,6, G5,2, Fs5,4, D5,4
  P G5,4, Fs5,2, E5,2, Ds5,4, Fs5,4,   E5,12, __,4
  P B5,4, A5,2, G5,2, A5,4, Fs5,4,     G5,4, Fs5,2, E5,2, Fs5,4, D5,4
  P E5,2, G5,2, C6,4, B5,4, A5,4,      B5,12, __,4
  P B5,4, A5,2, G5,2, A5,4, Fs5,4,     G5,2, Fs5,2, E5,2, D5,2, C5,4, E5,4
  P Ds5,4, E5,2, Fs5,2, G5,2, Fs5,2, Ds5,4,   E5,12, __,4
  GOTO .a
HighHarm:
  VOICE $51, $80
.a
  REPT 2
    ARP 1, E4, B3, G4, B3, E4, B3, G4, B3, E4, B3, G4, B3, E4, B3, G4, B3
    ARP 1, D4, A3, Fs4, A3, D4, A3, Fs4, A3, D4, A3, Fs4, A3, D4, A3, Fs4, A3
    ARP 1, C4, A3, E4, A3, C4, A3, E4, A3, C4, A3, E4, A3, C4, A3, E4, A3
    ARP 1, B3, Fs3, Ds4, Fs3, B3, Fs3, Ds4, Fs3, B3, Fs3, Ds4, Fs3, B3, A3, Ds4, A3
  ENDR
  REPT 2
    ARP 1, G4, B3, D4, B3, G4, B3, D4, B3, Fs4, A3, D4, A3, Fs4, A3, D4, A3
    ARP 1, E4, B3, G4, B3, E4, B3, G4, B3, D4, A3, Fs4, A3, D4, A3, Fs4, A3
    ARP 1, C4, G3, E4, G3, C4, G3, E4, G3, A3, E3, C4, E3, A3, E3, C4, E3
    ARP 1, B3, Fs3, Ds4, Fs3, B3, Fs3, Ds4, Fs3, B3, Fs3, Ds4, Fs3, B3, A3, Ds4, A3
  ENDR
  GOTO .a
HighBass:
  VOICE $20, 0
.a
  MACRO BASS8               ; 한 음을 8분음표로 여덟 번(가운데는 옥타브 위)
    ARP 2, \1, \1, (\1) + 12, \1, \1, \1, (\1) + 12, \1
  ENDM
  BASS8 E2
  BASS8 D2
  BASS8 C2
  BASS8 B2 - 12 + 12
  BASS8 E2
  BASS8 D2
  BASS8 C2
  BASS8 E2
  ARP 2, G2, G2, D3, G2, D2, D2, A2, D2,   E2, E2, B2, E2, D2, D2, A2, D2
  ARP 2, C2, C2, G2, C2, A2, A2, E3, A2,   B2, B2, Fs3, B2, B2, A2, G2, Fs2
  ARP 2, G2, G2, D3, G2, D2, D2, A2, D2,   E2, E2, B2, E2, C2, C2, G2, C2
  ARP 2, B2, B2, Fs3, B2, B2, B2, Ds3, B2,  E2, E2, B2, E2, E2, G2, B2, E3
  GOTO .a
HighDrum:
  P KICK,2, HAT,1, HAT,1, SNARE,2, HAT,2, HAT,1, KICK,1, KICK,2, SNARE,2, HAT,2
  GOTO HighDrum

; ---- 짧은 곡
SongClear: SONG 6, ClearHarm, ClearLead, ClearBass, QuietCh
ClearLead:
  VOICE $B3, $80
  P G4,2, B4,2, D5,2, G5,4, E5,2, G5,2, A5,2, B5,12
  db $FF
ClearHarm:
  VOICE $73, $80
  P D4,2, G4,2, B4,2, D5,4, C5,2, C5,2, Fs5,2, G5,12
  db $FF
ClearBass:
  VOICE $20, 0
  P G2,6, G2,4, C3,4, D3,2, G2,10
  db $FF
SongLost: SONG 7, LostHarm, LostLead, LostBass, QuietCh
LostLead:
  VOICE $A3, $80
  P D5,2, Cs5,2, C5,2, B4,4, As4,4, A4,10
  db $FF
LostHarm:
  VOICE $73, $80
  P F4,2, E4,2, Ds4,2, D4,4, Cs4,4, Cs4,10
  db $FF
LostBass:
  VOICE $20, 0
  P D3,6, G2,4, E2,4, A2,8
  db $FF

; ---- 엔딩: 제목 곡의 선율을 D장조로
SongEnding: SONG 12, EndHarm, EndLead, EndBass, TitleSea
EndLead:
  VOICE $A6, $80
.a
  P D5,2, E5,1, Fs5,3,   A5,3, G5,1, Fs5,2,   Fs5,2, G5,1, D5,3,   Cs5,3, A4,3
  P B4,2, Cs5,1, D5,2, G5,1,   Fs5,3, E5,1, D5,2,   E5,2, Fs5,1, G5,2, E5,1,   A5,6
  P D5,2, E5,1, Fs5,3,   A5,3, D6,1, A5,2,   B5,2, A5,1, G5,1, Fs5,2,   A5,3, Fs5,3
  P G5,2, Fs5,1, E5,1, D5,2,   E5,2, Fs5,1, E5,1, Cs5,2,   D5,6,   __,6
  GOTO .a
EndHarm:
  VOICE $53, $40
.a
  ARP 1, D4, A4, Fs4, A4, Fs4, A4,   D4, A4, Fs4, A4, Fs4, A4,   D4, B4, Fs4, B4, Fs4, B4,   Cs4, A4, Fs4, A4, Fs4, A4
  ARP 1, D4, B4, G4, B4, G4, B4,   D4, A4, Fs4, A4, Fs4, A4,   E4, B4, G4, B4, G4, B4,   E4, A4, Cs4, A4, Cs4, A4
  ARP 1, D4, A4, Fs4, A4, Fs4, A4,   D4, A4, Fs4, A4, Fs4, A4,   D4, B4, G4, B4, G4, B4,   D4, A4, Fs4, A4, Fs4, A4
  ARP 1, D4, B4, G4, B4, G4, B4,   E4, A4, Cs4, A4, Cs4, A4,   D4, Fs4, A4, D5, A4, Fs4,   D4, Fs4, A4, D5, A4, Fs4
  GOTO .a
EndBass:
  VOICE $20, 0
.a
  P D3,3, A3,3,  D3,3, A3,3,  B2,3, Fs3,3,  Fs2,3, Cs3,3
  P G2,3, D3,3,  D3,3, A3,3,  E3,3, B2,3,  A2,3, G2,3
  P D3,3, A3,3,  D3,3, A3,3,  G2,3, D3,3,  D3,3, A2,3
  P G2,3, B2,3,  A2,3, Cs3,3,  D3,6,  D2,6
  GOTO .a
