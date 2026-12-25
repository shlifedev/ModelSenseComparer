; 게, 물고기, 해파리, 뗏목. 배우 하나는 16바이트이고 wActors는 256바이트 경계에 있다
SECTION "Actor", ROM0

DEF A_TYPE  EQU 0
DEF A_X     EQU 1
DEF A_Y     EQU 2
DEF A_DIR   EQU 4
DEF A_START EQU 5
DEF A_MIN   EQU 6
DEF A_MAX   EQU 7
DEF A_CALM  EQU 8           ; 1이면 닿아도 다치지 않는다

MACRO FIELD                 ; HL = 지금 배우의 \1 칸
  ldh a, [hA]
  or \1
  ld l, a
  ld h, HIGH(wActors)
ENDM

UpdateActors:
  xor a
  ldh [hA], a
  ld a, [wActorCount]
  or a
  ret z
.next
  push af
  FIELD A_TYPE
  ld a, [hl]
  cp T_RAFT
  jr z, .raft
  cp T_CRAB
  jr z, .crab
  cp T_FISH
  jr z, .fish
  call UpdateJelly
  jr .done
.raft
  call UpdateRaft
  jr .done
.crab
  call UpdateCrab
  jr .done
.fish
  call UpdateFish
.done
  ldh a, [hA]
  add 16
  ldh [hA], a
  pop af
  dec a
  jr nz, .next
  ret

UpdateRaft:                 ; 수면 위 5픽셀. 천장과 바닥에서 멈춘다
  FIELD A_MIN
  ld a, [hl+]
  ld b, a                   ; B = 가장 높은 y
  ld c, [hl]                ; C = 가장 낮은 y
  ldh a, [hWater + 1]
  sub 5
  call Clamp
  ld b, a
  FIELD A_Y
  ld [hl], b
  ret
Clamp:                      ; A를 B~C로
  cp b
  jr nc, .low
  ld a, b
  ret
.low
  cp c
  ret c
  ld a, c
  ret

UpdateCrab:                 ; 물에 잠기면 웅크리고, 마르면 걸어 다닌다
  FIELD A_Y
  ld a, [hl]
  sub 4
  ld b, a
  ldh a, [hWater + 1]
  cp b
  ld a, 1
  jr c, .set
  xor a
.set
  ld b, a
  FIELD A_CALM
  ld [hl], b
  ld a, b
  or a
  jr nz, .skip
  ldh a, [hFrame]
  and 1
  jr nz, .skip
  FIELD A_X
  ld a, [hl+]
  ld c, a
  ld a, [hl]
  add 4
  ld b, a                   ; 앞쪽 끝이 벽이거나 낭떠러지면 돌아선다
  call Ahead
  jp z, TurnActor
  ld a, b
  add 8
  ld b, a
  call CellAt
  cp T_SOLID
  jp z, StepActor
  cp T_PLANK
  jp z, StepActor
  jp TurnActor
.skip
  ret

UpdateFish:                 ; 물이 있으면 수면 아래에서 헤엄치고, 빠지면 바닥에서 파닥인다
  FIELD A_MAX
  ld c, [hl]
  ldh a, [hWater + 1]
  add 2
  cp c
  jr nc, .beached
  ldh a, [hWater + 1]
  add 8
  cp c
  jr c, .inRange
  ld a, c
.inRange
  ld b, a
  FIELD A_START
  ld a, [hl]
  cp b
  jr nc, .deepEnough
  ld a, b
.deepEnough
  ld b, a
  FIELD A_CALM
  ld [hl], 0
  FIELD A_Y
  call Seek
  ldh a, [hFrame]
  and 3
  ret z
  FIELD A_X
  ld a, [hl+]
  ld c, a
  ld a, [hl]
  add 4
  ld b, a
  call Ahead
  jr z, TurnActor
  jr StepActor
.beached
  FIELD A_CALM
  ld [hl], 1
  FIELD A_MAX
  ld b, [hl]
  FIELD A_Y
  jp Seek

UpdateJelly:                ; 수면에서 28픽셀 아래를 지킨다
  FIELD A_MIN
  ld a, [hl+]
  ld b, a
  ld a, [hl]
  sub 8
  ld c, a
  ldh a, [hWater + 1]
  add 28
  jr nc, .ok
  ld a, 255
.ok
  call Clamp
  ld b, a
  FIELD A_Y
  jp Seek

; C = x, B = 볼 y → 나아가는 쪽 끝이 벽이면 Z. B 보존, C = 끝의 x
Ahead:
  FIELD A_DIR
  ld a, [hl]
  or a
  ld a, 16
  jr z, .right
  ld a, -1
.right
  add c
  ld c, a
  call CellAt
  cp T_SOLID
  ret
TurnActor:
  FIELD A_DIR
  ld a, [hl]
  xor 1
  ld [hl], a
  ret
StepActor:
  FIELD A_DIR
  ld b, [hl]
  FIELD A_X
  bit 0, b
  jr nz, .left
  inc [hl]
  ret
.left
  dec [hl]
  ret
Seek:                       ; [HL]을 B 쪽으로 1픽셀
  ld a, [hl]
  cp b
  ret z
  jr c, .up
  dec [hl]
  ret
.up
  inc [hl]
  ret

; ---- 뗏목 타기
FollowRaft:                 ; 타고 있던 뗏목을 따라 오르내린다
  ldh a, [hRide]
  or a
  ret z
  dec a
  swap a
  or A_Y
  ld l, a
  ld h, HIGH(wActors)
  ld a, [hl]
  sub 16
  ld b, a
  ldh a, [hPy + 1]
  ld c, a
  ld a, b
  ldh [hPy + 1], a
  push bc
  ld d, 2
  call SolidRow             ; 천장에 끼면 뗏목을 놓친다
  pop bc
  cp T_SOLID
  ret nz
  ld a, c
  ldh [hPy + 1], a
  xor a
  ldh [hRide], a
  ret
LandOnRaft:                 ; 내려오는 중에 뗏목 윗면과 만나면 올라탄다
  xor a
  ldh [hRide], a
  ld a, [wActorCount]
  or a
  ret z
  ld b, a
  ld c, 1
  ld hl, wActors
.next
  push hl
  ld a, [hl+]
  cp T_RAFT
  jr nz, .no
  ldh a, [hPx + 1]          ; 가로로 겹치는지: 뗏목 x-12 < px < 뗏목 x+21
  add 12
  sub [hl]
  jr c, .no
  cp 33
  jr nc, .no
  inc hl
  ldh a, [hPy + 1]          ; 발이 윗면에서 0~5픽셀 안
  add 16
  sub [hl]
  jr c, .no
  cp 6
  jr nc, .no
  ld a, [hl]
  sub 16
  ldh [hPy + 1], a
  ld a, c
  ldh [hRide], a
  ld a, 1
  ldh [hGround], a
  pop hl
  jp StopVy
.no
  pop hl
  ld de, 16
  add hl, de
  inc c
  dec b
  jr nz, .next
  ret

; ---- 닿으면 다친다
TouchActors:
  ld a, [wActorCount]
  or a
  ret z
  ld b, a
  ld hl, wActors
.next
  push hl
  ld a, [hl+]
  cp T_RAFT
  jr z, .no
  ld c, 0                   ; C = 그림의 위쪽 끝까지
  cp T_CRAB
  jr nz, .notCrab
  ld c, 8
.notCrab
  cp T_FISH
  jr nz, .notFish
  ld c, 4
.notFish
  ldh a, [hPx + 1]
  add 10
  sub [hl]
  jr c, .no
  cp 21
  jr nc, .no
  inc hl
  ldh a, [hPy + 1]
  add 10
  add c
  sub [hl]
  jr c, .no
  cp 21
  jr nc, .no
  ld de, A_CALM - A_Y
  add hl, de
  ld a, [hl]
  or a
  jr nz, .no
  pop hl
  jp HurtPlayer
.no
  pop hl
  ld de, 16
  add hl, de
  dec b
  jr nz, .next
  ret

DrawActors:
  xor a
  ldh [hA], a
  ld a, [wActorCount]
  or a
  ret z
.next
  push af
  call .one
  ldh a, [hA]
  add 16
  ldh [hA], a
  pop af
  dec a
  jr nz, .next
  ret
.one
  FIELD A_X
  ld a, [hl+]
  ld b, a
  ld c, [hl]
  FIELD A_TYPE
  ld a, [hl]
  cp T_RAFT
  jr z, .raft
  cp T_CRAB
  jr z, .crab
  cp T_FISH
  jr z, .fish
  ld d, SPR_JELLY1          ; 해파리
  ld e, OAMF_PAL1
  ldh a, [hFrame]
  bit 4, a
  jp z, Draw16
  ld d, SPR_JELLY2
  jp Draw16
.raft
  ld d, SPR_RAFT
  ld e, 0
  call Draw8
  ld a, b
  add 8
  ld b, a
  ld d, SPR_RAFT + 2
  call Draw8
  ld a, b
  add 8
  ld b, a
  ld d, SPR_RAFT + 4
  jp Draw8
.crab
  ld a, c
  sub 8
  ld c, a
  FIELD A_CALM
  ld a, [hl]
  or a
  ld d, SPR_SHELL
  ld e, 0
  jp nz, Draw16
  ld d, SPR_CRAB1
  ldh a, [hFrame]
  bit 3, a
  jp z, Draw16
  ld d, SPR_CRAB2
  jp Draw16
.fish
  ld a, c
  sub 4
  ld c, a
  FIELD A_DIR
  ld a, [hl]
  or a
  ld e, OAMF_PAL1
  jr z, .fishRight
  ld e, OAMF_PAL1 | OAMF_XFLIP
.fishRight
  FIELD A_CALM
  ld a, [hl]
  or a
  jr z, .fishAlive
  set 6, e                  ; 뭍에 나오면 배를 뒤집는다(Y 뒤집기는 위아래 타일도 바꿔 준다)
.fishAlive
  ld d, SPR_FISH1
  ldh a, [hFrame]
  bit 3, a
  jp z, Draw16
  ld d, SPR_FISH2
  jp Draw16

; ---- 스프라이트. B = 세계 x, C = 세계 y, D = 타일, E = 속성. BC와 DE 보존
Draw16:
  push bc
  push de
  bit 5, e
  jr z, .plain
  inc d                     ; 좌우를 뒤집으면 반쪽의 순서도 바뀐다
  inc d
  call Draw8
  dec d
  dec d
  jr .second
.plain
  call Draw8
  inc d
  inc d
.second
  ld a, b
  add 8
  ld b, a
  call nc, Draw8
  pop de
  pop bc
  ret
Draw8:
  push hl
  ldh a, [hCamX]
  ld h, a
  ld a, b
  sub h
  jr c, .leftEdge
  cp 160
  jr nc, .out
  jr .xOk
.leftEdge
  cp 249
  jr c, .out
.xOk
  add 8
  ldh [hSx], a
  ldh a, [hCamY]
  ld h, a
  ld a, c
  sub h
  jr c, .topEdge
  cp 144
  jr nc, .out
  jr .yOk
.topEdge
  cp 241
  jr c, .out
.yOk
  add 16
  ld h, a
  ldh a, [hOamAt]
  cp 160
  jr nc, .out
  ld l, a
  ld a, h
  ld h, HIGH(wOam)
  ld [hl+], a
  ldh a, [hSx]
  ld [hl+], a
  ld a, d
  ld [hl+], a
  ld a, e
  ld [hl+], a
  ld a, l
  ldh [hOamAt], a
.out
  pop hl
  ret
