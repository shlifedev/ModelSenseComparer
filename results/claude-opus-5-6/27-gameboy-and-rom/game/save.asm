; 배터리 저장. 같은 내용을 두 벌 써서 저장 도중 전원이 꺼져도 한 벌은 남는다.
; 내용: "MT1", 열린 스테이지 수, 엔딩을 봤는지, 스테이지별 최고 기록(분, 초 BCD), 검사합
DEF SAVE_SIZE EQU 5 + STAGES * 2

SECTION "SaveRam", SRAM[$A000]
sSaveA: ds SAVE_SIZE + 1
SECTION "SaveRamB", SRAM[$A100]
sSaveB: ds SAVE_SIZE + 1

SECTION "SaveWram", WRAM0
wSave:
wSaveMagic: ds 3
wUnlocked:  ds 1
wCleared:   ds 1
wBest:      ds STAGES * 2

SECTION "Save", ROM0
MACRO SRAM_ON
  ld a, $0A
  ld [$0000], a
ENDM
MACRO SRAM_OFF
  xor a
  ld [$0000], a
ENDM

SaveLoad:
  SRAM_ON
  ld hl, sSaveA
  call .try
  jr z, .done
  ld hl, sSaveB
  call .try
  jr z, .done
  ld hl, wSave              ; 처음이거나 둘 다 깨졌으면 새로 시작
  ld a, "M"
  ld [hl+], a
  ld a, "T"
  ld [hl+], a
  ld a, "1"
  ld [hl+], a
  ld a, 1
  ld [hl+], a
  xor a
  ld [hl+], a
  ld b, STAGES * 2
  ld a, $99                 ; 기록 없음
.fill
  ld [hl+], a
  dec b
  jr nz, .fill
.done
  SRAM_OFF
  ret
.try                        ; HL의 저장본이 멀쩡하면 wSave로 옮기고 Z
  push hl
  call Checksum
  cp [hl]
  pop hl
  ret nz
  ld a, [hl]
  cp "M"
  ret nz
  ld de, wSave
  ld b, SAVE_SIZE
.copy
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .copy
  xor a
  ret

Checksum:                   ; HL부터 SAVE_SIZE바이트 → A. HL은 그 다음을 가리킨다
  ld b, SAVE_SIZE
  ld a, $5A
.loop
  add [hl]
  rlca
  inc hl
  dec b
  jr nz, .loop
  ret

SaveStore:
  SRAM_ON
  ld de, sSaveA
  call .one
  ld de, sSaveB
  call .one
  SRAM_OFF
  ret
.one
  ld hl, wSave
  call Checksum
  ld c, a
  ld hl, wSave
  ld b, SAVE_SIZE
.copy
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .copy
  ld a, c
  ld [de], a
  ret
