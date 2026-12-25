; MBC1: ROM 뱅크, RAM 뱅크, RAM 잠금, 모드. 1MB(64뱅크) ROM, 32KB RAM
INCLUDE "lib.inc"
HEADER "TEST MBC1", 3, 3

SECTION "Suite", ROM0
SuiteName: db "MBC1", 0
FOR N, 1, 64                ; 모든 뱅크의 첫 바이트에 자기 번호를 적는다
  SECTION "Bank{d:N}", ROMX[$4000], BANK[N]
  db N
ENDR
SECTION "Bank0Mark", ROM0[$00]
  db 0

MACRO MAP                   ; MAP BANK1, BANK2, MODE
  ld a, \1
  ld [$2000], a
  ld a, \2
  ld [$4000], a
  ld a, \3
  ld [$6000], a
ENDM
MACRO SHOW_BANK
  ld a, [$4000]
  REPORT
ENDM

TEST_START
  TEST "BANK1 레지스터로 $4000-$7FFF가 바뀐다", "gbctr 14, MBC1: BANK1은 ROM 뱅크의 하위 5비트"
  FOR N, 1, 32, 6
    MAP N, 0, 0
    SHOW_BANK
  ENDR
  EXPECT 1, 7, 13, 19, 25, 31
  TEST "BANK1에 0을 쓰면 1이 된다. $20, $40도 하위 5비트가 0이라 마찬가지", "gbctr: BANK1은 0이 될 수 없다. 5비트만 쓴다"
  MAP 0, 0, 0
  SHOW_BANK
  MAP $20, 0, 0
  SHOW_BANK
  MAP $E3, 0, 0
  SHOW_BANK
  EXPECT 1, 1, 3
  TEST "BANK2는 ROM 뱅크의 비트 5-6이 된다", "gbctr의 예: BANK1=$12, BANK2=1이면 뱅크 $32. BANK1=0이면 $21"
  MAP $12, 1, 0
  SHOW_BANK
  MAP 0, 1, 0
  SHOW_BANK
  EXPECT $32, $21
  TEST "ROM보다 큰 뱅크 번호는 되감긴다(64뱅크)", "gbctr: 칩에 연결되지 않은 상위 주소선은 무시된다. BANK2=2 → 비트 6이 사라져 뱅크 5"
  MAP 5, 2, 0
  SHOW_BANK
  EXPECT 5
  TEST "모드 1이면 $0000-$3FFF도 BANK2를 따른다", "gbctr, MODE: 0이면 항상 뱅크 0, 1이면 BANK2 << 5"
  ld hl, RamCode
  ld de, wCode
  ld b, RamCodeEnd - RamCode
.copy
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .copy
  MAP 1, 1, 0
  ld a, [$0000]
  REPORT
  call wCode                ; 뱅크 0이 사라지므로 RAM에서 실행한다
  REPORT
  EXPECT 0, $20
  TEST "RAM은 $0A를 써야 열린다", "gbctr, RAMG: 하위 4비트가 $A일 때만. 닫혀 있으면 $FF"
  MAP 1, 0, 0
  ld a, $0A
  ld [$0000], a
  ld a, $5C
  ld [$A000], a
  ld a, [$A000]
  REPORT
  xor a
  ld [$0000], a
  ld a, [$A000]
  REPORT
  ld a, $11                 ; 닫힌 동안의 쓰기는 무시된다
  ld [$A000], a
  ld a, $FA                 ; 상위 4비트는 보지 않는다
  ld [$1FFF], a
  ld a, [$A000]
  REPORT
  EXPECT $5C, $FF, $5C
  TEST "모드 1이면 BANK2가 RAM 뱅크를 고르고, 모드 0이면 항상 0", "gbctr, MODE와 RAM 주소 표: 32KB RAM은 8KB × 4"
  ld b, 4                   ; 모드 1에서는 뱅크 0도 바뀌므로 RAM 접근도 RAM에서 실행한다
.write
  dec b
  ld a, $30
  add b
  ld c, a
  ld a, 1
  call wCode + (RamWrite - RamCode)
  ld a, b
  or a
  jr nz, .write
  FOR N, 4
    ld b, N
    xor a
    call wCode + (RamWrite - RamCode)
    REPORT
  ENDR
  MAP 1, 3, 0
  ld a, [$BFFF]
  REPORT
  EXPECT $30, $31, $32, $33, $30
  MAP 1, 0, 0
  xor a
  ld [$0000], a
  TEST_FINISH

RamCode:
  ld a, 1
  ld [$6000], a
  ld a, [$0000]
  ld b, a
  xor a
  ld [$6000], a
  ld a, b
  ret
RamWrite:                   ; B = RAM 뱅크, A = 1이면 C를 쓰고 0이면 읽어서 A로
  ld d, a
  ld a, b
  ld [$4000], a
  ld a, 1
  ld [$6000], a
  dec d
  jr nz, .read
  ld a, c
  ld [$BFFF], a
.read
  ld a, [$BFFF]
  ld c, a
  xor a
  ld [$6000], a
  ld [$4000], a
  ld a, c
  ret
RamCodeEnd:
