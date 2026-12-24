;@ c000 | 01 | DIV 하강 에지 | TAC=5는 bit 3을 선택. 타이머 활성 12T 뒤에 DIV를 다시 리셋하면 1에서 0으로 전환
;@ c001 | 01 | TAC 하강 에지 | 활성 상태의 bit 3이 1인 12T에 TAC를 끄면 TIMA가 한 번 증가
;@ c002 | 00 | 오버플로 직후 | 타이머 활성 16T에 첫 증가. FF에서 00이 된 바로 그 M-cycle에 LDH가 읽음
;@ c003 | 73 | 4T 지연 재로드 | 오버플로 다음 M-cycle에 TMA=73을 로드. 첫 에지에서 4T 뒤 읽음
;@ c004 | 04 | 타이머 IF | 재로드가 IF의 bit 2만 요청
;@ c005 | 55 | 재로드 취소 | 오버플로와 같은 M-cycle에 TIMA=55를 쓰면 다음 재로드 취소
;@ c006 | 73 | 재로드 충돌 | 재로드 M-cycle에 TIMA를 쓰면 TMA의 값이 우선
;@ c007 | 55 | TMA 동시 쓰기 | 재로드와 같은 M-cycle의 새 TMA는 TIMA에도 전달
;@ c008 | 01 | DIV 주기 | 리셋 후 61 NOP와 LDH 읽기는 244+12=256 T
;@ c009 | 03 | 메모리 접근 순서 | 9 NOP 뒤 LDH 읽기는 48T째. bit 3 하강은 16, 32, 48T
MACRO reset
  xor a
  ldh [$07],a
  ldh [$0f],a
  ld a,$73
  ldh [$06],a
  ld a,\1
  ldh [$05],a
  ld a,$55
  ldh [$04],a
  nop
  ldh [$07],a
ENDM
SECTION "entry",ROM0[$100]
  jp Start
SECTION "test",ROM0[$150]
Start:
  di
  ld hl,$c000
  ld c,5
  reset 0
  ldh [$04],a
  ld a,[c]
  ld [hl+],a
  ld c,7
  reset 0
  xor a
  ld [c],a
  ldh a,[$05]
  ld [hl+],a
  reset 255
  nop
  ldh a,[$05]
  ld [hl+],a
  reset 255
  nop
  nop
  ldh a,[$05]
  ld [hl+],a
  ldh a,[$0f]
  and 31
  ld [hl+],a
  reset 255
  nop
  ldh [$05],a
  ldh a,[$05]
  ld [hl+],a
  ld c,5
  reset 255
  nop
  nop
  ldh [$05],a
  ld a,[c]
  ld [hl+],a
  reset 255
  nop
  nop
  ldh [$06],a
  ld a,[c]
  ld [hl+],a
  xor a
  ldh [$07],a
  ldh [$04],a
  ds 61,0
  ldh a,[$04]
  ld [hl+],a
  reset 0
  ds 9,0
  ldh a,[$05]
  ld [hl+],a
  ld a,$42
  ld [$cfff],a
  halt
