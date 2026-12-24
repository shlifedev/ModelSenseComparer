; LUNA LEAP    SM83 / MBC1 + RAM + battery
; Joypad mask  Start Select B A Down Up Left Right
DEF State EQU $c000
DEF Zone EQU $c001
DEF Hearts EQU $c002
DEF Keys EQU $c003
DEF Pressed EQU $c004
DEF Tick EQU $c005
DEF Delay EQU $c006
DEF Xpos EQU $c007
DEF Feet EQU $c008
DEF Speed EQU $c009
DEF Face EQU $c00a
DEF Floor EQU $c00b
DEF Star1 EQU $c00c
DEF Star2 EQU $c00d
DEF Star3 EQU $c00e
DEF Count EQU $c00f
DEF BotX EQU $c010
DEF Dir EQU $c011
DEF Shield EQU $c012
DEF Note EQU $c013
DEF Beat EQU $c014
DEF JumpBuf EQU $c015
DEF NextY EQU $c016
DEF Coyote EQU $c017
DEF Oam EQU $c100
DEF Data EQU $c200
DEF Gate EQU Data+6
DEF Bot EQU Data+8
DEF Platforms EQU Data+11
DEF Ready EQU $ff90
DEF Phase EQU $ff91
DEF Raster EQU 1

MACRO io
  ld a, \2
  ldh [\1],a
ENDM

SECTION "VBlank", ROM0[$40]
  jp Vertical
SECTION "STAT", ROM0[$48]
  jp HBlank
SECTION "Entry", ROM0[$100]
  nop
  jp Boot
SECTION "Title", ROM0[$134]
  db "LUNA LEAP"
SECTION "MBC1 RAM battery", ROM0[$147]
  db 3,0,2
SECTION "Game", ROM0[$150]
Boot:
  di
  ld sp,$dfff
  call Off
  xor a
  ld hl,$c000
  ld bc,$300
  call Fill
  ld a,10
  ld [$0000],a
  ld hl,Dma
  ld de,$ff80
  ld bc,DmaEnd-Dma
  call Copy
  io $47,$e4
  io $48,$e3
  io $49,$e3
  io $26,$80
  io $24,$77
  io $25,$ff
  io $12,0
  io $1a,0
  ld hl,Wave
  ld de,$ff30
  ld bc,16
  call Copy
  io $1a,$80
  io $1c,$40
  jp Title

Vertical:
  push af
  ld a,1
  ldh [Ready],a
  pop af
  reti

; HBlank n sets up line n+1. Switch from unsigned tiles 0..199
; to signed addressing for tiles 200..359 while the beam is offscreen.
HBlank:
  push af
  ldh a,[$44]
  cp 79
  jr nz,.top
  io $40,$81
  jr .zero
.top:
  cp 70
  jr nc,.zero
  cp 7
  jr c,.zero
IF Raster
  push hl
  ld l,a
  ldh a,[Phase]
  add a,l
  and 31
  ld l,a
  ld h,HIGH(Sine)
  ld a,[hl]
  pop hl
ELSE
  xor a
ENDC
  jr .write
.zero:
  xor a
.write:
  ldh [$43],a
  pop af
  reti

; This small routine runs in HRAM while OAM DMA owns the bus.
Dma:
  ld a,HIGH(Oam)
  ldh [$46],a
  ld a,40
.wait:
  dec a
  jr nz,.wait
  ret
DmaEnd:

Off:
  di
  ldh a,[$40]
  bit 7,a
  ret z
.wait:
  ldh a,[$44]
  cp 144
  jr c,.wait
  cp 153
  jr nc,.wait
  xor a
  ldh [$40],a
  ldh [$43],a
  ldh [$41],a
  ret

On:
  ; B = LCDC, C = IE
  xor a
  ldh [Ready],a
  ldh [$0f],a
  ld a,c
  ld [$ffff],a
  ld a,b
  ldh [$40],a
  ei
  nop
Wait:
  halt
  nop
  ldh a,[Ready]
  and a
  jr z,Wait
  xor a
  ldh [Ready],a
  ld hl,Tick
  inc [hl]
  ld a,[State]
  and a
  jr z,.poster
  cp 5
  jr z,.poster
  cp 1
  jr nz,.input
  call $ff80
  call Hud
  jr .input
.poster:
  io $40,$91
  ld a,[Tick]
  rrca
  and 31
  ldh [Phase],a
.input:
  call Input
  call Music
  ld a,[State]
  and a
  jp z,Menu
  cp 1
  jp z,Play
  cp 2
  jp z,Clear
  cp 3
  jp z,Retry
  cp 4
  jp z,Paused
  ld a,[Pressed]
  and $90
  jp z,Wait
Title:
  call Off
  xor a
  ld [State],a
  ld hl,TitleArt
Poster:
  ld de,$8000
  ld bc,360*16
  call Copy
  ld de,$9800
  ld bc,18*32
  call Copy
  io $41,8
  ld bc,$9103
  jp On
Menu:
  ld a,[Pressed]
  and $d0
  jp z,Wait
  bit 6,a
  jr z,.fresh
  ld a,[$a000]
  cp $ac
  jr nz,.fresh
  ld a,[$a001]
  cp 3
  jr c,.start
.fresh:
  xor a
.start:
  ld [Zone],a
RetryStart:
  ld a,3
  ld [Hearts],a
NewZone:
  call Off
  ld a,1
  ld [State],a
  ld hl,World
  ld de,$8000
  ld bc,WorldEnd-World
  call Copy
  ld a,[Zone]
  add a,a
  add a,a
  ld e,a
  ld d,0
  ld hl,Levels
  add hl,de
  ld a,[hl+]
  ld c,a
  ld a,[hl+]
  ld b,a
  ld a,[hl+]
  ld h,[hl]
  ld l,a
  push bc
  ld de,$9800
  ld bc,18*32
  call Copy
  pop hl
  ld de,Data
  ld bc,39
  call Copy
  xor a
  ld [Star1],a
  ld [Star2],a
  ld [Star3],a
  ld [Count],a
  ld hl,Oam
  ld bc,160
  call Fill
  ld a,[Bot]
  ld [BotX],a
  ld a,1
  ld [Dir],a
  call Spawn
  call Draw
  call Hud
  call $ff80
  ld bc,$9301
  jp On
Spawn:
  ld a,16
  ld [Xpos],a
  ld a,136
  ld [Feet],a
  ld a,1
  ld [Floor],a
  xor a
  ld [Speed],a
  ld [Face],a
  ld [JumpBuf],a
  ld [Shield],a
  ret

Input:
  io 0,$20
  ldh a,[0]
  ldh a,[0]
  cpl
  and 15
  ld b,a
  io 0,$10
  ldh a,[0]
  ldh a,[0]
  ldh a,[0]
  cpl
  and 15
  swap a
  or b
  ld b,a
  ld a,[Keys]
  cpl
  and b
  ld [Pressed],a
  ld a,b
  ld [Keys],a
  io 0,$30
  ret

Play:
  ld a,[Pressed]
  bit 7,a
  jp nz,Pause
  and $14
  jr z,.move
  ld a,6
  ld [JumpBuf],a
.move:
  ld a,[Keys]
  ld b,1
  bit 5,a
  jr z,.walk
  inc b
.walk:
  bit 0,a
  jr z,.left
  xor a
  ld [Face],a
  ld a,[Xpos]
  add a,b
  cp 154
  jr nc,.gravity
  ld [Xpos],a
  jr .gravity
.left:
  bit 1,a
  jr z,.gravity
  ld a,32
  ld [Face],a
  ld a,[Xpos]
  sub b
  cp 7
  jr c,.gravity
  ld [Xpos],a
.gravity:
  ld a,[Floor]
  and a
  jr z,.air
  ld a,5
  ld [Coyote],a
.air:
  ld hl,Coyote
  ld a,[hl]
  and a
  jr z,.buffer
  dec [hl]
  ld a,[JumpBuf]
  and a
  jr z,.buffer
  xor a
  ld [JumpBuf],a
  ld [Coyote],a
  ld a,-18
  ld [Speed],a
  call JumpSound
.buffer:
  ld hl,JumpBuf
  ld a,[hl]
  and a
  jr z,.fall
  dec [hl]
.fall:
  xor a
  ld [Floor],a
  ld a,[Speed]
  ld b,a
  cp 16
  jr z,.integrate
  inc a
  ld [Speed],a
.integrate:
  ld a,b
  sra a
  sra a
  ld hl,Feet
  add a,[hl]
  ld [NextY],a
  bit 7,b
  jr z,.test
  cp 27
  jr nc,.commit
  ld a,27
  jr .commit
.test:
  ld hl,Platforms
  ld a,[hl+]
  ld b,a
  ld a,[Xpos]
  ld c,a
.platform:
  ld a,[hl+]
  ld d,a
  ld a,[hl+]
  ld e,a
  ld a,[hl+]
  push hl
  ld l,a
  ld a,c
  cp d
  jr c,.skip
  cp e
  jr nc,.skip
  ld a,[Feet]
  cp l
  jr c,.below
  jr nz,.skip
.below:
  ld a,[NextY]
  cp l
  jr c,.skip
  xor a
  ld [Speed],a
  inc a
  ld [Floor],a
  ld a,l
  pop hl
  jr .commit
.skip:
  pop hl
  dec b
  jr nz,.platform
  ld a,[NextY]
.commit:
  ld [Feet],a
  cp 154
  jp nc,Hurt
  call Collect
  call MoveBot
  ld hl,Shield
  ld a,[hl]
  and a
  jr z,.danger
  dec [hl]
  jr .gate
.danger:
  ld a,[BotX]
  ld b,a
  ld a,[Bot+2]
  ld c,a
  call Touch
  jr nc,.gate
  ld a,[Speed]
  cp 128
  jp nc,Hurt
  ld a,[Feet]
  cp c
  jp nc,Hurt
  ld a,-14
  ld [Speed],a
  ld a,60
  ld [Shield],a
  call JumpSound
.gate:
  ld a,[Count]
  cp 3
  jr nz,.draw
  ld a,[Gate]
  ld b,a
  ld a,[Gate+1]
  sub 8
  ld c,a
  call Touch
  jp c,Finish
.draw:
  call Draw
  jp Wait

Touch:
  ; Carry if (B,C) intersects the player's core.
  ld a,[Xpos]
  sub b
  add a,9
  cp 19
  ret nc
  ld a,[Feet]
  sub 7
  sub c
  add a,10
  cp 21
  ret
Collect:
  ld hl,Data
  ld de,Star1
.loop:
  ld a,[hl+]
  ld b,a
  ld a,[hl+]
  ld c,a
  ld a,[de]
  and a
  jr nz,.skip
  call Touch
  jr nc,.skip
  ld a,1
  ld [de],a
  push hl
  ld hl,Count
  inc [hl]
  call Chime
  pop hl
.skip:
  inc de
  ld a,e
  cp LOW(Star3+1)
  jr nz,.loop
  ret
MoveBot:
  ld a,[Zone]
  cp 2
  jr z,.go
  ld a,[Tick]
  and 1
  ret z
.go:
  ld a,[Dir]
  ld hl,BotX
  add a,[hl]
  ld [hl],a
  ld hl,Bot
  cp [hl]
  jr z,.right
  inc hl
  cp [hl]
  ret c
  ld a,-1
  ld [Dir],a
  ret
.right:
  ld a,1
  ld [Dir],a
  ret

Hurt:
  io $21,$f2
  io $22,$63
  io $23,$80
  ld hl,Hearts
  dec [hl]
  jr z,.dead
  call Spawn
  ld a,90
  ld [Shield],a
  call Draw
  jp Wait
.dead:
  ld a,3
  ld hl,LostMap
  jr Overlay
Retry:
  ld a,[Pressed]
  and $90
  jp nz,RetryStart
  jp Wait
Finish:
  call Chime
  ld a,[Zone]
  cp 2
  jr z,.win
  inc a
  ld [Zone],a
  ld b,a
  ld a,[$a000]
  cp $ac
  jr nz,.save
  ld a,[$a001]
  cp b
  jr nc,.saved
.save:
  ld a,$ac
  ld [$a000],a
  ld a,b
  ld [$a001],a
.saved:
  ld a,68
  ld [Delay],a
  ld a,2
  ld hl,ClearMap
  jr Overlay
.win:
  call Off
  ld a,5
  ld [State],a
  ld [$a002],a
  ld hl,EndArt
  jp Poster
Clear:
  ld hl,Delay
  dec [hl]
  jp z,NewZone
  jp Wait
Pause:
  ld a,4
  ld hl,PauseMap
Overlay:
  ld [State],a
  call Off
  ld de,$9c00
  ld bc,352
  call Copy
  io $4a,56
  io $4b,7
  ld bc,$f101
  jp On
Paused:
  ld a,[Pressed]
  bit 7,a
  jp z,Wait
  ld a,1
  ld [State],a
  io $40,$93
  jp Wait

Hud:
  ld hl,$9810
  ld a,[Hearts]
  ld c,a
  ld b,3
.life:
  ld a,c
  and a
  jr z,.empty
  dec c
  ld a,HEART
  jr .put
.empty:
  ld a,SPACE
.put:
  ld [hl+],a
  dec b
  jr nz,.life
  ld hl,$9809
  ld de,Star1
  ld b,3
.stars:
  ld a,[de]
  and a
  ld a,SLOT
  jr z,.slot
  ld a,STAR
.slot:
  ld [hl+],a
  inc de
  dec b
  jr nz,.stars
  ret

Draw:
  ld hl,Oam
  ld a,[Feet]
  ld b,a
  ld a,[Shield]
  and 4
  jr z,.solid
  ld b,176
.solid:
  ld a,[Xpos]
  ld c,a
  ld a,[Face]
  ld e,a
  ld d,8
  ld a,[Floor]
  and a
  jr z,.frame
  ld d,0
  ld a,[Keys]
  and 3
  jr z,.frame
  ld a,[Tick]
  and 4
  ld d,a
.frame:
  bit 5,e
  jr z,.straight
  inc d
.straight:
  call Sprite
  ld a,c
  add a,8
  ld c,a
  ld a,d
  xor 1
  ld d,a
  call Sprite
  ld a,b
  add a,8
  ld b,a
  inc d
  inc d
  call Sprite
  ld a,c
  sub 8
  ld c,a
  ld a,d
  xor 1
  ld d,a
  call Sprite

MACRO drawStar
  ld a,[Data+\1]
  add a,4
  ld c,a
  ld a,[Data+\1+1]
  add a,12
  ld b,a
  ld a,[Star1+\2]
  and a
  jr z,.show\@
  ld b,0
.show\@:
  ld d,12
  ld e,0
  call Sprite
ENDM
  drawStar 0,0
  drawStar 2,1
  drawStar 4,2
  ld a,[BotX]
  add a,4
  ld c,a
  ld a,[Bot+2]
  add a,12
  ld b,a
  ld de,$0d00

Sprite:
  ld a,b
  ld [hl+],a
  ld a,c
  ld [hl+],a
  ld a,d
  ld [hl+],a
  ld a,e
  ld [hl+],a
  ret

Copy:
  ld a,[hl+]
  ld [de],a
  inc de
  dec bc
  ld a,b
  or c
  jr nz,Copy
  ret
Fill:
  ld d,a
.loop:
  ld a,d
  ld [hl+],a
  dec bc
  ld a,b
  or c
  jr nz,.loop
  ret
JumpSound:
  io $10,$15
  io $11,$80
  io $12,$83
  io $13,$47
  io $14,$86
  ret
Chime:
  io $10,0
  io $11,$40
  io $12,$a3
  io $13,$ce
  io $14,$87
  ret
Music:
  ld a,[State]
  cp 4
  ret z
  ld hl,Beat
  ld a,[hl]
  and a
  jr z,.next
  dec [hl]
  ret
.next:
  ld [hl],10
  ld a,[Note]
  inc a
  and 31
  ld [Note],a
  ld b,a
  ld c,a
  ld a,[Zone]
  and 1
  swap a
  xor c
  ld e,a
  ld d,0
  ld hl,Melody
  add hl,de
  ld a,[hl]
  and a
  jr z,.bass
  ldh [$18],a
  io $16,$80
  io $17,$62
  io $19,$87
.bass:
  ld a,b
  and 3
  jr nz,.hat
  ld a,b
  rrca
  rrca
  and 7
  ld e,a
  ld hl,Bass
  add hl,de
  ld a,[hl]
  ldh [$1d],a
  io $1e,$86
.hat:
  bit 0,b
  ret z
  io $21,$31
  io $22,$23
  io $23,$80
  ret
Wave:
  db $01,$23,$45,$67,$89,$ab,$cd,$ef,$fe,$dc,$ba,$98,$76,$54,$32,$10
Melody:
  db 6,57,89,0,131,107,89,57,32,69,89,0,144,131,107,0
  db 89,107,131,0,157,131,107,89,69,0,57,32,6,0,57,0
Bass:
  db 11,11,114,114,43,43,140,140
Levels:
  dw Zone0,Map0,Zone1,Map1,Zone2,Map2
INCLUDE "zones.inc"
SECTION "Raster", ROM0[$1000]
Sine:
  db 0,0,0,1,1,1,1,2,2,2,1,1,1,1,0,0
  db 0,0,0,-1,-1,-1,-1,-2,-2,-2,-1,-1,-1,-1,0,0
SECTION "Scenery", ROM0[$1100]
World:
  INCBIN "world.bin"
WorldEnd:
Map0:
  INCBIN "zone0.map"
Map1:
  INCBIN "zone1.map"
Map2:
  INCBIN "zone2.map"
ClearMap:
  INCBIN "clear.map"
LostMap:
  INCBIN "over.map"
PauseMap:
  INCBIN "pause.map"
SECTION "Posters", ROMX[$4000], BANK[1]
TitleArt:
  INCBIN "title.bin"
EndArt:
  INCBIN "end.bin"
