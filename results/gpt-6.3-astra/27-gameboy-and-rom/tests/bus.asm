;@ c000 | 11 22 11 | MBC1 ROM | 초기 뱅크 1, 2 선택, 0을 쓰면 뱅크 1로 매핑
;@ c003 | ff 88 99 ff | MBC1 RAM | 잠금 시 FF. 모드 1에서 RAM 뱅크 0과 1에 쓴 값이 독립적으로 유지
;@ c007 | 00 50 9f | DMA 복사 | C100부터 160바이트를 FE00에 복사. 오프셋 0, 80, 159 확인
;@ c00a | ff | DMA 버스 잠금 | DMA 진행 중 HRAM에서 WRAM을 읽으면 FF
;@ c00b | 77 | 에코 RAM | E123은 C123의 미러
SECTION "entry",ROM0[$100]
  jp Start
SECTION "MBC1 RAM battery",ROM0[$147]
  db 3,1,3
SECTION "test",ROM0[$150]
Start:
  di
  xor a
  ldh [$40],a
  ld hl,$c000
  ld a,[$4000]
  ld [hl+],a
  ld a,2
  ld [$2000],a
  ld a,[$4000]
  ld [hl+],a
  xor a
  ld [$2000],a
  ld a,[$4000]
  ld [hl+],a
  ld a,[$a000]
  ld [hl+],a
  ld a,10
  ld [0],a
  ld a,1
  ld [$6000],a
  ld a,$88
  ld [$a000],a
  ld a,1
  ld [$4000],a
  ld a,$99
  ld [$a000],a
  xor a
  ld [$4000],a
  ld a,[$a000]
  ld [hl+],a
  ld a,1
  ld [$4000],a
  ld a,[$a000]
  ld [hl+],a
  xor a
  ld [0],a
  ld a,[$a000]
  ld [hl+],a
  ld hl,$c100
.fill:
  ld a,l
  ld [hl+],a
  cp 159
  jr nz,.fill
  ld hl,Transfer
  ld de,$ff80
  ld b,End-Transfer
.copy:
  ld a,[hl+]
  ld [de],a
  inc de
  dec b
  jr nz,.copy
  call $ff80
  ld hl,$c007
  ld a,[$fe00]
  ld [hl+],a
  ld a,[$fe50]
  ld [hl+],a
  ld a,[$fe9f]
  ld [hl+],a
  ld a,c
  ld [hl+],a
  ld a,$77
  ld [$c123],a
  ld a,[$e123]
  ld [hl],a
  ld a,$42
  ld [$cfff],a
  halt
Transfer:
  ld a,$c1
  ldh [$46],a
  ld a,[$c100]
  ld c,a
  ld b,40
.wait:
  dec b
  jr nz,.wait
  ret
End:
SECTION "one",ROMX[$4000],BANK[1]
  db $11
SECTION "two",ROMX[$4000],BANK[2]
  db $22
