; 등대지기. 위치와 속도는 8.8 고정소수점, 몸통은 x+3~x+12, y+2~y+15
SECTION "Player", ROM0

DEF WALK_MAX   EQU $0140    ; 1.25픽셀/프레임
DEF WALK_ACC   EQU $0020
DEF SWIM_MAX   EQU $00F0
DEF SWIM_ACC   EQU $0018
DEF GRAVITY    EQU $0030
DEF FALL_MAX   EQU $0380
DEF JUMP_V     EQU -$0340
DEF LEAP_V     EQU -$02F0   ; 수면에서 뛰어오르기
DEF STROKE_V   EQU -$0180   ; 물속에서 물 차기

MACRO CELL                  ; CELL dx, dy → A = 그 자리의 칸 종류
  ldh a, [hPx + 1]
  add \1
  ld c, a
  ldh a, [hPy + 1]
  add \2
  ld b, a
  call CellAt
ENDM

InitPlayer:
  xor a
  ldh [hPx], a
  ldh [hPy], a
  ldh [hVx], a
  ldh [hVx + 1], a
  ldh [hVy], a
  ldh [hVy + 1], a
  ldh [hFace], a
  ldh [hGround], a
  ldh [hCoyote], a
  ldh [hJumpBuf], a
  ldh [hInWater], a
  ldh [hInvul], a
  ldh [hAnim], a
  ldh [hRide], a
  ldh [hStroke], a
  ldh [hSwimT], a
  ldh [hDead], a
  ld [wEnter], a
  ld [wAirTick], a
  ld a, [wSpawnX]
  ldh [hPx + 1], a
  ld a, [wSpawnY]
  ldh [hPy + 1], a
  ld a, MAX_HEARTS
  ld [wHearts], a
  ld a, AIR_FULL
  ld [wAir], a
  ret

UpdatePlayer:
  ld hl, hInvul
  ld a, [hl]
  or a
  jr z, .noInvul
  dec [hl]
.noInvul
  ld hl, hInvul
  ldh a, [hStroke]
  or a
  jr z, .noStroke
  dec a
  ldh [hStroke], a
.noStroke
  call FollowRaft
  call CheckWater
  ; ---- 좌우
  ld bc, 0
  ldh a, [hKeys]
  ld d, a
  bit KEYB_RIGHT, d
  jr z, .notRight
  xor a
  ldh [hFace], a
  ld bc, WALK_MAX
  ldh a, [hInWater]
  or a
  jr z, .notLeft
  ld bc, SWIM_MAX
  jr .notLeft
.notRight
  bit KEYB_LEFT, d
  jr z, .notLeft
  ld a, 1
  ldh [hFace], a
  ld bc, -WALK_MAX
  ldh a, [hInWater]
  or a
  jr z, .notLeft
  ld bc, -SWIM_MAX
.notLeft
  ld de, WALK_ACC
  ldh a, [hInWater]
  or a
  jr z, .accel
  ld de, SWIM_ACC
.accel
  ld hl, hVx
  call Approach
  ; ---- 위아래
  ldh a, [hNew]
  bit KEYB_A, a
  jr z, .noPress
  ld a, 6                   ; 착지 직전에 눌러도 받아 준다
  ldh [hJumpBuf], a
.noPress
  ldh a, [hGround]
  cp 2                      ; 널빤지 위에서 아래를 누른 채 점프(물속이면 그냥 아래)하면 내려간다
  jr nz, .noDrop
  ldh a, [hKeys]
  bit KEYB_DOWN, a
  jr z, .noDrop
  ldh a, [hInWater]
  ld b, a
  ldh a, [hJumpBuf]
  or b
  jr z, .noDrop
  ld hl, hPy + 1
  inc [hl]
  xor a
  ldh [hGround], a
  ldh [hCoyote], a
  ldh [hJumpBuf], a
.noDrop
  ldh a, [hInWater]
  or a
  jp nz, SwimVertical
  ; 땅과 공중
  ldh a, [hGround]
  or a
  ld a, 6
  jr nz, .grounded
  ldh a, [hCoyote]
  or a
  jr z, .grounded
  dec a
.grounded
  ldh [hCoyote], a
  or a
  jr z, .noJump
  ldh a, [hJumpBuf]
  or a
  jr z, .noJump
  ld bc, JUMP_V
  call StartJump
  SFX SFX_Jump
.noJump
  ld hl, hJumpBuf
  ld a, [hl]
  or a
  jr z, .bufEmpty
  dec [hl]
.bufEmpty
  ld bc, GRAVITY
  ldh a, [hVy + 1]          ; 올라가는 중에 버튼을 놓으면 빨리 떨어진다
  bit 7, a
  jr z, .fall
  ldh a, [hKeys]
  bit KEYB_A, a
  jr nz, .fall
  ld bc, GRAVITY * 3
.fall
  call AddVy
  ldh a, [hVy + 1]
  bit 7, a
  jr nz, MovePlayer
  cp HIGH(FALL_MAX)
  jr c, MovePlayer
  jr nz, .cap
  ldh a, [hVy]
  cp LOW(FALL_MAX)
  jr c, MovePlayer
.cap
  ld a, LOW(FALL_MAX)
  ldh [hVy], a
  ld a, HIGH(FALL_MAX)
  ldh [hVy + 1], a
  jr MovePlayer

SwimVertical:
  xor a
  ldh [hCoyote], a
  ldh a, [hJumpBuf]
  or a
  jr z, .noStroke
  xor a
  ldh [hJumpBuf], a
  ldh a, [hWater + 1]       ; 머리가 물 밖이면 뛰어오르고, 아니면 물을 찬다
  ld b, a
  ldh a, [hPy + 1]
  add 2
  cp b
  jr nc, .deep
  ld bc, LEAP_V
  call StartJump
  SFX SFX_Leap
  jr MovePlayer
.deep
  ld bc, STROKE_V
  call StartJump
  ld a, 14
  ldh [hStroke], a
  call EmitBubble
  SFX SFX_Swim
  jr MovePlayer
.noStroke
  ld bc, $0060              ; 가만히 있으면 천천히 가라앉는다
  ldh a, [hKeys]
  bit KEYB_UP, a
  jr z, .notUp
  ld bc, -$00C0
.notUp
  bit KEYB_DOWN, a
  jr z, .notDown
  ld bc, $0140
.notDown
  ld de, $0012
  ld hl, hVy
  call Approach
  ; fall through

; ---- 이동과 충돌. 가로를 먼저, 세로를 나중에
MovePlayer:
  ld hl, hPx
  ldh a, [hVx]
  add [hl]
  ld [hl+], a
  ldh a, [hVx + 1]
  ld b, a
  adc [hl]
  ld [hl], a
  ld a, b
  or a
  jr nz, .moving
  ldh a, [hVx]
  or a
  jr z, .xDone
.moving
  bit 7, b
  jr nz, .left
  ld d, 12
  call SolidColumn
  jr nz, .xDone
  ldh a, [hPx + 1]
  add 12
  and $F8
  sub 13
  jr .xHit
.left
  ld d, 3
  call SolidColumn
  jr nz, .xDone
  ldh a, [hPx + 1]
  add 3
  and $F8
  add 5
.xHit
  ldh [hPx + 1], a
  xor a
  ldh [hPx], a
  ldh [hVx], a
  ldh [hVx + 1], a
.xDone
  ldh a, [hPy + 1]
  ldh [hOldY], a
  ld hl, hPy
  ldh a, [hVy]
  add [hl]
  ld [hl+], a
  ldh a, [hVy + 1]
  ld b, a
  adc [hl]
  ld [hl], a
  xor a
  ldh [hGround], a
  bit 7, b
  jr z, .down
  ld d, 2                   ; 올라가는 중: 머리
  call SolidRow
  cp T_SOLID
  ret nz
  ldh a, [hPy + 1]
  add 2
  and $F8
  add 6
  ldh [hPy + 1], a
  jp StopVy
.down
  ld d, 15
  call SolidRow
  or a
  jr z, .probe
  cp T_SOLID
  jr z, .land
  ldh a, [hPy + 1]          ; 널빤지: 이번 프레임에 윗면을 지나쳤을 때만 막힌다
  add 15
  and $F8
  ld b, a
  ldh a, [hOldY]
  add 15
  cp b
  jr nc, .probe
.land
  ldh a, [hPy + 1]
  add 15
  and $F8
  sub 16
  ldh [hPy + 1], a
.probe                      ; 발바닥 바로 아래가 바닥인지
  ldh a, [hPy + 1]
  and 7
  jr nz, .raft
  ld d, 16
  call SolidRow
  or a
  jr z, .raft
  ldh [hGround], a          ; 1 땅, 2 널빤지
  jp StopVy
.raft
  jp LandOnRaft

; D = 몸통에서 볼 열(dx). 벽이 있으면 Z
SolidColumn:
  CELL d, 2
  cp T_SOLID
  ret z
  CELL d, 8
  cp T_SOLID
  ret z
  CELL d, 15
  cp T_SOLID
  ret
; D = 몸통에서 볼 행(dy). A = T_SOLID, T_PLANK, 0 중 가장 단단한 것
SolidRow:
  ld e, 0
  ldh a, [hPy + 1]
  add d
  ld b, a
  ldh a, [hPx + 1]
  add 3
  ld c, a
  call .one
  ldh a, [hPx + 1]
  add 8
  ld c, a
  call .one
  ldh a, [hPx + 1]
  add 12
  ld c, a
  call .one
  ld a, e
  ret
.one
  call CellAt
  cp T_SOLID
  jr z, .set
  cp T_PLANK
  ret nz
  ld a, e
  or a
  ret nz
  ld a, T_PLANK
.set
  ld e, a
  ret

StopVy:
  xor a
  ldh [hVy], a
  ldh [hVy + 1], a
  ldh [hPy], a
  ret
StartJump:                  ; BC = 새 세로 속도
  ld a, c
  ldh [hVy], a
  ld a, b
  ldh [hVy + 1], a
  xor a
  ldh [hCoyote], a
  ldh [hJumpBuf], a
  ldh [hGround], a
  ldh [hRide], a
  ret
AddVy:
  ld hl, hVy
  ld a, [hl]
  add c
  ld [hl+], a
  ld a, [hl]
  adc b
  ld [hl], a
  ret

; HL이 가리키는 16비트 속도를 BC 쪽으로 DE만큼 당긴다
Approach:
  push hl
  ld a, [hl+]
  ld h, [hl]
  ld l, a                   ; HL = 속도
  ld a, l                   ; 속도 - 목표의 부호
  sub c
  ld a, h
  sbc b
  bit 7, a
  jr z, .above
  add hl, de                ; 목표보다 작다 → 더한다
  ld a, l
  sub c
  ld a, h
  sbc b
  bit 7, a
  jr nz, .store
  jr .snap
.above
  ld a, l
  sub e
  ld l, a
  ld a, h
  sbc d
  ld h, a
  ld a, l
  sub c
  ld a, h
  sbc b
  bit 7, a
  jr z, .store
.snap
  ld h, b
  ld l, c
.store
  ld b, h
  ld c, l
  pop hl
  ld a, c
  ld [hl+], a
  ld [hl], b
  ret

; 물에 들어가고 나올 때
CheckWater:
  ldh a, [hWater + 1]
  ld b, a
  ldh a, [hPy + 1]
  add 9
  cp b
  ld a, 0
  jr c, .set
  inc a
.set
  ld hl, hInWater
  cp [hl]
  ret z
  ld [hl], a
  push af
  ld a, b                   ; 물보라는 수면에
  sub 13
  ld [wSparkY], a
  ldh a, [hPx + 1]
  add 4
  ld [wSparkX], a
  ld a, SPR_SPLASH
  ld [wSparkTile], a
  ld a, 12
  ld [wSparkT], a
  pop af
  or a
  ret z
  SFX SFX_Splash
  ldh a, [hVy + 1]          ; 떨어지던 속도는 물이 받아 준다
  bit 7, a
  ret nz
  srl a
  ldh [hVy + 1], a
  ldh a, [hVy]
  rra
  ldh [hVy], a
  ret

; 숨: 머리가 잠기면 줄고, 나오면 금방 찬다
UpdateAir:
  ldh a, [hWater + 1]
  ld b, a
  ldh a, [hPy + 1]
  add 4
  cp b
  jr nc, .under
  ld a, [wAir]
  cp AIR_FULL
  ret z
  ld hl, wAirTick
  inc [hl]
  ld a, [hl]
  cp 8
  ret c
  ld [hl], 0
  ld hl, wAir
  inc [hl]
  jr .dirty
.under
  ld hl, wAirTick
  inc [hl]
  ld a, [hl]
  cp AIR_FRAMES
  ret c
  ld [hl], 0
  call EmitBubble
  ld hl, wAir
  ld a, [hl]
  or a
  jr z, .drown
  dec [hl]
  ld a, [hl]
  cp 2
  jr nc, .dirty
  SFX SFX_Low
.dirty
  ld a, 1
  ld [wHudDirty], a
  ret
.drown
  ld a, AIR_FRAMES / 2
  ld [wAirTick], a
  xor a                     ; 숨이 막히는 건 무적 시간과 상관없다
  ldh [hInvul], a
  ; fall through
HurtPlayer:
  ldh a, [hInvul]
  or a
  ret nz
  ldh a, [hDead]
  or a
  ret nz
  ld a, 1
  ld [wHudDirty], a
  ld a, 90
  ldh [hInvul], a
  ld bc, -$0220
  call StartJump
  SFX SFX_Hurt
  ld hl, wHearts
  dec [hl]
  ret nz
  ld a, 1
  ldh [hDead], a
  ret

; 몸이 닿은 칸: 등불 조각, 성게, 문
TouchCells:
  CELL 4, 4
  call .touch
  CELL 11, 4
  call .touch
  CELL 4, 13
  call .touch
  CELL 11, 13
  call .touch
  CELL 8, 10
  cp T_DOOR
  ret nz
  ld a, [wDoorOpen]
  or a
  ret z
  ld a, 1
  ld [wEnter], a
  ret
.touch
  cp T_URCHIN
  jp z, HurtPlayer
  cp T_PEARL
  ret nz
  ld [hl], T_EMPTY
  call CellToPixels
  ld a, c
  ld [wSparkX], a
  ld a, b
  ld [wSparkY], a
  sub 6
  ld b, a
  ld hl, wLamps             ; 같은 자리의 등불을 지운다
.find
  ld a, [hl+]
  cp c
  ld a, [hl+]
  jr nz, .find
  cp b
  jr nz, .find
  dec hl
  ld [hl], 0
  ld a, SPR_SPARK1
  ld [wSparkTile], a
  ld a, 20
  ld [wSparkT], a
  ld a, 1
  ld [wHudDirty], a
  SFX SFX_Pearl
  ld hl, wPearls
  inc [hl]
  ld a, [wPearlGoal]
  cp [hl]
  ret nz
  jp OpenDoor

EmitBubble:
  ldh a, [hPx + 1]
  add 4
  ld [wBubbleX], a
  ldh a, [hPy + 1]
  sub 4
  ld [wBubbleY], a
  ld a, 40
  ld [wBubbleT], a
  ret

DrawPlayer:
  ld hl, hAnim
  inc [hl]
  ldh a, [hInvul]
  cp 60
  ld d, SPR_HURT
  jr nc, .draw
  bit 1, a
  ret nz                    ; 무적 동안 깜빡인다
  ldh a, [hInWater]
  ld b, a
  ldh a, [hGround]
  or a
  jr nz, .ground
  ld a, b
  or a
  ld d, SPR_JUMP
  jr z, .draw
  ld d, SPR_SWIM2
  ldh a, [hStroke]
  or a
  jr nz, .draw
  ldh a, [hAnim]
  bit 4, a
  jr nz, .draw
  ld d, SPR_SWIM1
  jr .draw
.ground
  ld d, SPR_IDLE
  ldh a, [hVx]
  ld b, a
  ldh a, [hVx + 1]
  or b
  jr z, .draw
  ldh a, [hAnim]
  bit 2, a
  jr z, .draw
  ld d, SPR_WALK1
  bit 3, a
  jr z, .draw
  ld d, SPR_WALK2
.draw
  ldh a, [hPx + 1]
  ld b, a
  ldh a, [hPy + 1]
  ld c, a
  ldh a, [hFace]
  or a
  ld e, 0
  jp z, Draw16
  ld e, OAMF_XFLIP
  jp Draw16
