; 음악/효과음 드라이버. VBlank마다 SoundUpdate가 한 번 불린다.
; 음악은 네 채널을 모두 쓰고, 효과음이 나는 동안에는 채널 1(또는 4)을 빼앗는다.
;
; 음표 데이터
;   $00      쉼표          $01-$48  음(C2부터 반음씩). 노이즈 채널에서는 북 번호
;   $80|n    길이 n스텝     $C0 a b  음색(NRx2, NRx1 / 파형은 NR32)
;   $D0 n    n번 반복 시작   $D1      반복 끝
;   $F0 주소  그곳으로        $FF      채널 끝
DEF CH_PTR   EQU 0
DEF CH_LEN   EQU 2
DEF CH_CNT   EQU 3
DEF CH_ENV   EQU 4
DEF CH_DUTY  EQU 5
DEF CH_LOOPN EQU 6
DEF CH_LOOPP EQU 7
DEF CH_FREQ  EQU 9
DEF CH_AGE   EQU 11
DEF CH_SIZE  EQU 12

SECTION "SoundWram", WRAM0
wSongAsk:  ds 1             ; 0이 아니면 다음 프레임에 그 곡을 시작
wSfxAsk:   ds 1
wChannels: ds CH_SIZE * 4
wTempo:    ds 1             ; 한 스텝의 프레임 수
wTempoCnt: ds 1
wSfxPtr:   ds 2             ; 채널 1 효과음
wSfxT:     ds 1
wNoisePtr: ds 2             ; 채널 4 효과음
wNoiseT:   ds 1

SECTION "SoundInit", ROM0
SoundInit:
  ld a, $80
  ldh [rNR52], a
  ld a, $FF
  ldh [rNR51], a
  ld a, $66
  ldh [rNR50], a
  ld a, 1
  ld [wTempo], a
  ld [wTempoCnt], a
  ret

SECTION "Sound", ROMX, BANK[2]
SoundUpdate:
  ld a, [wSongAsk]
  or a
  call nz, StartSong
  ld a, [wSfxAsk]
  or a
  call nz, StartSfx
  ld hl, wTempoCnt
  dec [hl]
  jr nz, .sfx
  ld a, [wTempo]
  ld [hl], a
  ld c, 0
.channel
  call StepChannel
  inc c
  ld a, c
  cp 4
  jr nz, .channel
.sfx
  call Vibrato
  call SfxStep
  jp NoiseStep

StartSong:
  dec a
  add a
  ld l, a
  ld h, 0
  ld de, SongTable
  add hl, de
  ld a, [hl+]
  ld h, [hl]
  ld l, a
  xor a
  ld [wSongAsk], a
  ld a, [hl+]
  ld [wTempo], a
  ld a, 1
  ld [wTempoCnt], a
  ld de, wChannels
  ld b, 4
.channel
  ld a, [hl+]
  ld [de], a
  inc de
  ld a, [hl+]
  ld [de], a
  inc de
  push hl
  ld h, d
  ld l, e
  ld a, 1
  ld [hl+], a               ; 길이
  ld [hl+], a               ; 남은 스텝
  ld a, $08
  ld [hl+], a
  xor a
  REPT CH_SIZE - 5
    ld [hl+], a
  ENDR
  ld d, h
  ld e, l
  pop hl
  dec b
  jr nz, .channel
  ; 파형 RAM: 둥근 톱니
  xor a
  ldh [rNR30], a
  ld hl, WaveShape
  ld c, LOW(rWAVE)
  ld b, 16
.wave
  ld a, [hl+]
  ldh [c], a
  inc c
  dec b
  jr nz, .wave
  ld a, $80
  ldh [rNR30], a
  ld a, $08                 ; 앞 곡의 소리를 끊는다(DAC는 켜 둔다)
  ldh [rNR22], a
  ld a, $80
  ldh [rNR24], a
  xor a
  ldh [rNR32], a
  ret
WaveShape:
  ; 채널 3은 같은 주파수 값에서 한 옥타브 낮게 울리므로 32칸에 두 주기를 담는다
  REPT 2
    db $02, $58, $AC, $CC, $CB, $97, $53, $10
  ENDR

; C번 채널을 한 스텝 진행. C 보존
StepChannel:
  ld a, c
  ld hl, wChannels
  ld de, CH_SIZE
  or a
  jr z, .found
.find
  add hl, de
  dec a
  jr nz, .find
.found
  ld d, h
  ld e, l                   ; DE = 채널 구조체
  inc hl
  ld a, [hl]
  or a
  ret z                     ; 주소 상위가 0이면 꺼진 채널
  inc hl
  inc hl
  dec [hl]
  ret nz
  ld h, d
  ld l, e
  ld a, [hl+]
  ld h, [hl]
  ld l, a                   ; HL = 읽을 자리
.read
  ld a, [hl+]
  cp $80
  jr c, .note
  cp $C0
  jr c, .length
  jr z, .voice
  cp $D0
  jr z, .loopStart
  cp $D1
  jr z, .loopEnd
  cp $F0
  jr z, .jump
  xor a                     ; $FF: 채널을 끈다
  inc de
  ld [de], a
  jp Silence
.length
  and $3F
  push hl
  ld hl, CH_LEN
  add hl, de
  ld [hl], a
  pop hl
  jr .read
.voice
  ld b, [hl]
  inc hl
  ld a, [hl+]
  push hl
  ld hl, CH_DUTY
  add hl, de
  ld [hl-], a
  ld [hl], b
  pop hl
  jr .read
.loopStart
  ld a, [hl+]
  push hl
  ld b, h
  push bc
  ld b, l
  ld hl, CH_LOOPN
  add hl, de
  ld [hl+], a
  ld a, b
  ld [hl+], a
  pop bc
  ld [hl], b
  pop hl
  jr .read
.loopEnd
  push hl
  ld hl, CH_LOOPN
  add hl, de
  dec [hl]
  jr z, .loopDone
  inc hl
  ld a, [hl+]
  ld b, [hl]
  pop hl
  ld l, a
  ld h, b
  jr .read
.loopDone
  pop hl
  jr .read
.jump
  ld a, [hl+]
  ld h, [hl]
  ld l, a
  jr .read

.note
  ld b, a
  ld a, l                   ; 다음에 읽을 자리를 저장
  ld [de], a
  inc de
  ld a, h
  ld [de], a
  inc de
  ld h, d
  ld l, e
  ld a, [hl+]
  ld [hl+], a               ; 남은 스텝 = 길이
  ld a, b
  or a
  jp z, Silence
  ld a, c
  cp 3
  jp z, PlayDrum
  push hl                   ; HL = CH_ENV
  ld a, b
  dec a
  cp 72
  jr c, .inRange
  ld a, 71
.inRange
  add a
  ld e, a
  ld d, 0
  ld hl, NoteTable
  add hl, de
  ld a, [hl+]
  ld e, a
  ld d, [hl]                ; DE = 주파수 값
  pop hl
  push hl
  push bc
  ld bc, CH_FREQ - CH_ENV
  add hl, bc
  ld a, e
  ld [hl+], a
  ld a, d
  ld [hl+], a
  ld [hl], 0                ; 음을 낸 뒤 지난 시간
  pop bc
  pop hl
  ld a, c
  or a
  jr z, .ch1
  dec a
  jr z, .ch2
  ld a, [hl]                ; 채널 3
  ldh [rNR32], a
  ld a, e
  ldh [rNR33], a
  ld a, d
  or $80
  ldh [rNR34], a
  ret
.ch1
  ld a, [wSfxPtr + 1]       ; 효과음이 쓰는 중이면 쉰다
  or a
  ret nz
  xor a
  ldh [rNR10], a
  ld a, [hl+]
  ldh [rNR12], a
  ld a, [hl]
  ldh [rNR11], a
  ld a, e
  ldh [rNR13], a
  ld a, d
  or $80
  ldh [rNR14], a
  ret
.ch2
  ld a, [hl+]
  ldh [rNR22], a
  ld a, [hl]
  ldh [rNR21], a
  ld a, e
  ldh [rNR23], a
  ld a, d
  or $80
  ldh [rNR24], a
  ret

Silence:                    ; C번 채널을 조용히. DAC를 끄지 않아 '딱' 소리가 없다
  ld a, c
  or a
  jr z, .ch1
  dec a
  jr z, .ch2
  dec a
  ret nz
  xor a
  ldh [rNR32], a
  ret
.ch1
  ld a, [wSfxPtr + 1]
  or a
  ret nz
  ld a, $08
  ldh [rNR12], a
  ld a, $80
  ldh [rNR14], a
  ret
.ch2
  ld a, $08
  ldh [rNR22], a
  ld a, $80
  ldh [rNR24], a
  ret

PlayDrum:                   ; B = 북 번호
  ld a, [wNoisePtr + 1]
  or a
  ret nz
  ld a, b
  dec a
  add a
  ld e, a
  ld d, 0
  ld hl, DrumTable
  add hl, de
  ld a, [hl+]
  ldh [rNR42], a
  ld a, [hl]
  ldh [rNR43], a
  ld a, $80
  ldh [rNR44], a
  ret
DrumTable:
  db $A1, $61               ; 1 큰북
  db $81, $41               ; 2 작은북
  db $41, $11               ; 3 하이햇
  db $32, $73               ; 4 파도

; 길게 끄는 음(채널 2)에 가벼운 떨림을 준다
Vibrato:
  ld hl, wChannels + CH_SIZE + CH_AGE
  inc [hl]
  ld a, [hl]
  cp 16
  ret c
  cp 250
  jr c, .ok
  ld [hl], 16
.ok
  rrca
  rrca
  and 3
  ld e, a
  ld d, 0
  ld hl, .shape
  add hl, de
  ld b, [hl]
  ld a, [wChannels + CH_SIZE + CH_FREQ]
  or a
  ret z
  add b
  ldh [rNR23], a
  ret
.shape
  db 0, 1, 0, -1

; ---- 효과음. 목록의 첫 바이트가 1이면 채널 1, 4면 노이즈
StartSfx:
  dec a
  add a
  ld l, a
  ld h, 0
  ld de, SfxTable
  add hl, de
  ld a, [hl+]
  ld h, [hl]
  ld l, a
  xor a
  ld [wSfxAsk], a
  ld a, [hl+]
  cp 4
  ld a, l
  jr z, .noise
  ld [wSfxPtr], a
  ld a, h
  ld [wSfxPtr + 1], a
  ld a, 1
  ld [wSfxT], a
  ret
.noise
  ld [wNoisePtr], a
  ld a, h
  ld [wNoisePtr + 1], a
  ld a, 1
  ld [wNoiseT], a
  ret
SfxStep:
  ld hl, wSfxPtr + 1
  ld a, [hl-]
  or a
  ret z
  ld d, a
  ld e, [hl]
  ld hl, wSfxT
  dec [hl]
  ret nz
  ld a, [de]
  inc de
  ld [hl], a
  or a
  jr z, .end
  ld c, LOW(rNR10)
  ld b, 5
.reg
  ld a, [de]
  inc de
  ldh [c], a
  inc c
  dec b
  jr nz, .reg
  ld a, e
  ld [wSfxPtr], a
  ld a, d
  ld [wSfxPtr + 1], a
  ret
.end
  xor a
  ld [wSfxPtr + 1], a
  ldh [rNR10], a
  ld a, $08
  ldh [rNR12], a
  ld a, $80
  ldh [rNR14], a
  ret
NoiseStep:
  ld hl, wNoisePtr + 1
  ld a, [hl-]
  or a
  ret z
  ld d, a
  ld e, [hl]
  ld hl, wNoiseT
  dec [hl]
  ret nz
  ld a, [de]
  inc de
  ld [hl], a
  or a
  jr z, .end
  ld a, [de]
  inc de
  ldh [rNR42], a
  ld a, [de]
  inc de
  ldh [rNR43], a
  ld a, $80
  ldh [rNR44], a
  ld a, e
  ld [wNoisePtr], a
  ld a, d
  ld [wNoisePtr + 1], a
  ret
.end
  ld [wNoisePtr + 1], a
  ret

; 주파수 값 = 2048 - 131072 / f, f = 65.406Hz × 2^(n/12)
NoteTable:
  FOR I, 72
    dw 2048 - ((MUL(2003.97, POW(2.0, -(I * 65536 / 12))) + 0.5) >> 16)
  ENDR

MACRO SQ                    ; SQ 프레임, NR10, NR11, NR12, 주파수 값
  db \1, \2, \3, \4, LOW(\5), HIGH(\5) | $80
ENDM
SfxTable:
DEF SFX_N = 0
MACRO SFXDEF
  DEF SFX_N += 1
  DEF SFX_\1 EQU SFX_N
  dw Sfx\1
ENDM
  SFXDEF Jump
  SFXDEF Swim
  SFXDEF Pearl
  SFXDEF Tide
  SFXDEF Hurt
  SFXDEF Door
  SFXDEF Select
  SFXDEF Splash
  SFXDEF Leap
  SFXDEF Low
SfxJump:   db 1
  SQ 9, $15, $80, $A2, $5A0
  db 0
SfxSwim:   db 4
  db 5, $62, $35, 4, $41, $45, 0
SfxLeap:   db 1
  SQ 10, $15, $40, $B2, $620
  db 0
SfxPearl:  db 1
  SQ 4, 0, $80, $B1, $783
  SQ 4, 0, $80, $B1, $79D
  SQ 12, 0, $80, $C2, $7AC
  db 0
SfxTide:   db 1
  SQ 6, 0, $C0, $87, $4E0
  SQ 6, 0, $C0, $97, $540
  SQ 6, 0, $C0, $A7, $5A0
  SQ 14, 0, $C0, $A2, $620
  db 0
SfxHurt:   db 1
  SQ 6, $1B, $80, $F1, $600
  SQ 14, $1B, $80, $F2, $480
  db 0
SfxDoor:   db 1
  SQ 6, 0, $80, $A1, $706
  SQ 6, 0, $80, $A1, $739
  SQ 6, 0, $80, $A1, $759
  SQ 18, 0, $80, $B3, $783
  db 0
SfxSelect: db 1
  SQ 3, 0, $80, $91, $759
  SQ 8, 0, $80, $91, $783
  db 0
SfxSplash: db 4
  db 3, $A1, $24, 4, $81, $35, 8, $62, $46, 0
SfxLow:    db 1
  SQ 5, 0, $80, $71, $6D6
  SQ 5, 0, $80, $71, $6B2
  db 0
