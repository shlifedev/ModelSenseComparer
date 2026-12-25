; 스테이지 불러오기: 지도 글자 → 칸 종류(wMap) + 배우 목록 → 배경 타일
SECTION "Level", ROM0

LoadStage:                  ; wStage 번 스테이지. LCD가 꺼진 상태에서 부른다
  xor a
  ld [wActorCount], a
  ld [wPearls], a
  ld [wPearlGoal], a
  ld [wDoorOpen], a
  ld hl, wActors
  ld bc, MAX_ACTORS * 16
  call ClearBytes
  ld a, [wStage]            ; 표 한 줄은 8바이트
  ld l, a
  ld h, 0
  add hl, hl
  add hl, hl
  add hl, hl
  ld de, StageTable
  add hl, de
  ld a, [hl+]
  ld e, a
  ld a, [hl+]
  ld d, a                   ; DE = 지도
  ld a, [hl+]
  ld [wWaterHi], a
  ld a, [hl+]
  ld [wWaterLo], a
  ld a, [hl+]
  ldh [hWater + 1], a
  xor a
  ldh [hWater], a
  ldh [hTide], a
  ld a, [hl+]
  ld [wTheme], a
  ld a, [hl+]
  ld [wSong], a
  ; 지도를 옮기면서 배우를 꺼낸다
  ld hl, wMap
.cell
  ld a, [de]
  inc de
  cp T_PEARL
  jr c, .store              ; 빈칸, 벽, 널빤지, 성게
  jr z, .pearl
  cp T_DOOR
  jr z, .door
  cp T_PLAYER
  jr z, .player
  call AddActor
  xor a
  jr .store
.pearl
  push de
  push hl
  call CellToPixels
  ld a, [wPearlGoal]
  ld e, a
  inc a
  ld [wPearlGoal], a
  ld d, 0
  ld hl, wLamps
  add hl, de
  add hl, de
  ld a, c
  ld [hl+], a
  ld a, b
  sub 6
  ld [hl], a
  pop hl
  pop de
  ld a, T_PEARL
  jr .store
.door
  ld a, T_DOOR
  jr .store
.player
  push hl
  call CellToPixels
  ld a, c
  sub 4
  ld [wSpawnX], a
  ld a, b
  sub 8
  ld [wSpawnY], a
  pop hl
  xor a
.store
  ld [hl+], a
  ld a, h
  cp HIGH(wMap) + 4
  jr nz, .cell
  call FindLimits
  call BuildRock
  jp DrawMap

; HL = wMap 안의 칸 → C = x픽셀, B = y픽셀(칸의 왼쪽 위)
CellToPixels:
  ld a, l
  and 31
  add a
  add a
  add a
  ld c, a
  ld a, h
  sub HIGH(wMap)
  ld b, a
  ld a, l
  REPT 2                    ; (주소 >> 5) << 3 = (주소 >> 2) & $F8
    srl b
    rra
  ENDR
  and $F8
  ld b, a
  ret

AddActor:                   ; A = 칸 종류, HL = 칸. HL과 DE는 보존
  push de
  push hl
  ld d, a
  ld a, [wActorCount]
  cp MAX_ACTORS
  jr nc, .full
  inc a
  ld [wActorCount], a
  dec a
  push af
  call CellToPixels
  pop af
  swap a
  ld l, a
  ld h, 0
  push de
  ld de, wActors
  add hl, de
  pop de
  ld a, d
  ld [hl+], a               ; +0 종류
  ld a, c
  ld [hl+], a               ; +1 x
  ld a, b
  ld [hl+], a               ; +2 y
  xor a
  ld [hl+], a               ; +3 x 소수
  ld [hl+], a               ; +4 방향
  ld [hl], b                ; +5 처음 y
.full
  pop hl
  pop de
  ret

; 배우마다 위아래로 막힌 곳까지의 범위를 찾아 둔다(+6 가장 높은 y, +7 가장 낮은 y)
FindLimits:
  ld a, [wActorCount]
  or a
  ret z
  ld b, a
  ld hl, wActors
.actor
  push bc
  push hl
  inc hl
  ld a, [hl+]
  add 4
  ld c, a                   ; 가운데 x
  ld b, [hl]                ; y
  ld d, b
.up
  ld a, d
  sub 8
  ld d, a
  ld b, a
  call CellAt
  cp T_SOLID
  jr nz, .up
  ld a, d
  add 8
  ld e, a                   ; 천장 바로 아래
  pop hl
  push hl
  inc hl
  inc hl
  ld d, [hl]
.down
  ld a, d
  add 8
  ld d, a
  ld b, a
  call CellAt
  cp T_SOLID
  jr z, .floor
  cp T_PLANK
  jr nz, .down
.floor
  ld a, d
  sub 8                     ; 바닥 바로 위 칸
  ld d, a
  pop hl
  push hl
  ld bc, 6
  add hl, bc
  ld a, e
  ld [hl+], a
  ld [hl], d
  pop hl
  ld bc, 16
  add hl, bc
  pop bc
  dec b
  jr nz, .actor
  ret

; C = x픽셀, B = y픽셀 → A = 칸 종류, HL = 칸 주소. BC, DE 보존
CellAt:
  ld a, b
  and $F8
  ld l, a
  ld h, HIGH(wMap) >> 2     ; (wMap | y/8*32) = ((wMap/4) | y&F8) * 4
  add hl, hl
  add hl, hl
  ld a, c
  rrca
  rrca
  rrca
  and 31
  or l
  ld l, a
  ld a, [hl]
  ret

; 바위 타일 16종: 바탕 무늬에 드러난 면의 테두리를 겹쳐 만든다
BuildRock:
  ld a, [wTheme]
  swap a
  ld l, a
  ld h, 0
  ld de, ThemeTiles
  add hl, de
  ld d, h
  ld e, l                   ; DE = 바탕 타일
  ld hl, wTiles
  ld c, 0
.tile
  push de
  push hl
  ld b, 16
.base
  ld a, [de]
  inc de
  ld [hl+], a
  dec b
  jr nz, .base
  pop hl
  ld b, c
  ld de, EdgeTop
  call .edge
  ld de, EdgeBottom
  call .edge
  ld de, EdgeLeft
  call .edge
  ld de, EdgeRight
  call .edge
  ld de, 16
  add hl, de
  pop de
  inc c
  bit 4, c
  jr z, .tile
  ld hl, wTiles
  ld de, $8800
  ld bc, 256
  jp CopyBytes
.edge                       ; B의 최하위 비트가 1이면 DE의 (남길 비트, 더할 비트)를 겹친다
  srl b
  ret nc
  push hl
  push bc
  ld b, 16
.byte
  ld a, [de]
  inc de
  and [hl]
  ld c, a
  ld a, [de]
  inc de
  or c
  ld [hl+], a
  dec b
  jr nz, .byte
  pop bc
  pop hl
  ret

; wMap 전체를 $9800에 그린다
DrawMap:
  ld hl, wMap
  ld de, SCRN0
.cell
  push de
  push hl
  call TileFor
  pop hl
  pop de
  ld [de], a
  inc de
  inc hl
  ld a, h
  cp HIGH(wMap) + 4
  jr nz, .cell
  ret

TileFor:                    ; HL = 칸 → A = 타일 번호
  ld a, [hl]
  dec a
  jr z, .solid
  dec a
  jr z, .plank
  dec a
  jr z, .urchin
  dec a
  jr z, .pearl
  dec a
  jr z, .door
  ; 빈칸: 바로 아래가 벽이면 가끔 장식을 놓고, 아니면 드문드문 무늬
  call Hash
  ld c, a
  ld de, 32
  push hl
  add hl, de
  ld a, h
  cp HIGH(wMap) + 4
  jr nc, .noFloor
  ld a, [hl]
  dec a
  jr nz, .noFloor
  pop hl
  ld a, c
  and 7
  cp 4
  ld b, BG_DECOR
  jr c, .decor
  ld a, BG_EMPTY
  ret
.decor
  add b
  ret
.noFloor
  pop hl
  ld a, c
  cp 14
  ld a, BG_EMPTY
  ret nc
  ld a, c
  and 1
  add BG_FAR
  ret
.plank
  ld a, BG_PLANK
  ret
.urchin
  ld a, BG_URCHIN
  ret
.pearl                      ; 등불 조각은 스프라이트로 그린다
  ld a, BG_EMPTY
  ret
.door                       ; 2×2칸: 왼쪽/위에 문이 있는지로 어느 조각인지 정한다
  dec hl
  ld a, [hl+]
  sub T_DOOR
  jr z, .right
  xor a
  jr .vertical
.right
  ld a, 1
.vertical
  ld b, a
  ld de, -32
  add hl, de
  ld a, [hl]
  cp T_DOOR
  ld a, b
  jr nz, .top
  add 2
.top
  add BG_DOOR
  ret
.solid                      ; 네 이웃이 빈칸이면 그쪽 면이 드러난다
  ld c, 0
  push hl
  ld de, -32
  add hl, de
  ld a, h
  cp HIGH(wMap)
  jr c, .noUp
  ld a, [hl]
  dec a
  jr z, .noUp
  set 0, c
.noUp
  pop hl
  push hl
  ld de, 32
  add hl, de
  ld a, h
  cp HIGH(wMap) + 4
  jr nc, .noDown
  ld a, [hl]
  dec a
  jr z, .noDown
  set 1, c
.noDown
  pop hl
  ld a, l
  and 31
  jr z, .noLeft
  dec hl
  ld a, [hl+]
  dec a
  jr z, .noLeft
  set 2, c
.noLeft
  ld a, l
  and 31
  cp 31
  jr z, .noRight
  inc hl
  ld a, [hl-]
  dec a
  jr z, .noRight
  set 3, c
.noRight
  ld a, c
  add BG_ROCK
  ret

Hash:                       ; HL = 칸 → A = 위치로 정해지는 난수. HL 보존
  ld a, l
  add h
  ld c, a
  swap a
  xor l
  add c
  rlca
  add l
  xor $5B
  ld c, a
  rrca
  rrca
  xor c
  ret
