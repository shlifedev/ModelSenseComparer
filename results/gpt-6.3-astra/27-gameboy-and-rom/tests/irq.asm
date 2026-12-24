;@ c000 | 11 41 | EI 지연과 우선순위 | EI 다음 INC B가 먼저 실행. VBlank가 Timer보다 앞서며 Timer는 RETI 직후 실행
;@ c002 | 00 | IF 자동 해제 | 두 벡터를 모두 처리한 뒤 요청 비트가 없어야 함
;@ c003 | 02 | HALT 버그 | IME=0, IE와 IF 일치 시 다음 opcode PC 증가가 누락되어 INC D를 두 번 실행
;@ c004 | 3e | HALT 즉시값 | LD A,d8의 opcode 3E 자체를 피연산자로 한 번 더 읽음
;@ c005 | 01 | DI 즉시 적용 | EI 다음 DI는 지연 중인 활성화를 취소하므로 IF가 유지됨
;@ c006 | 02 | 인터럽트 진입 시간 | 타이머 활성 시점부터 EI 4T, NOP 4T, 진입 20T, LDH 12T로 합계 40T. TIMA 두 번 증가
;@ c007 | 00 | EI 다음 HALT | 이미 요청이 걸린 상태에서 EI, HALT를 실행하면 복귀 주소는 HALT 자신의 주소
;@ c008 | 04 | IME=0 대기 | HALT에 들어간 뒤 생긴 Timer 요청은 CPU만 깨우고 IF bit 2를 유지
;@ c009 | 02 03 | 진입 시간 경계 | 4T와 8T를 각각 추가해 44T, 48T에 읽으면 3번째 TIMA 증가 경계를 사이에 둠
SECTION "vblank",ROM0[$40]
  ld a,b
  ld [$c000],a
  inc b
  reti
SECTION "timer",ROM0[$50]
  ld a,b
  add a,$2f
  ld [$c001],a
  reti
SECTION "serial",ROM0[$58]
  jp CapturePC
SECTION "joy",ROM0[$60]
  ldh a,[$05]
  ld [hl+],a
  reti
SECTION "entry",ROM0[$100]
  jp Start
SECTION "test",ROM0[$150]
Start:
  di
  ld b,$10
  ld a,5
  ld [$ffff],a
  ldh [$0f],a
  ei
  inc b
  inc b
  di
  ldh a,[$0f]
  and 31
  ld [$c002],a
  ld d,0
  ld a,1
  ldh [$0f],a
  halt
  inc d
  ld a,d
  ld [$c003],a
  halt
  ld a,0
  ld [$c004],a
  ei
  di
  ldh a,[$0f]
  and 31
  ld [$c005],a
  ld hl,$c006
  ld a,16
  ld [$ffff],a
  ldh [$0f],a
  xor a
  ldh [$05],a
  ld a,5
  ldh [$04],a
  nop
  ldh [$07],a
  ei
  nop
  di
  ld hl,$c009
  xor a
  ldh [$07],a
  ld a,16
  ldh [$0f],a
  xor a
  ldh [$05],a
  ld a,5
  ldh [$04],a
  nop
  ldh [$07],a
  nop
  ei
  nop
  di
  xor a
  ldh [$07],a
  ld a,16
  ldh [$0f],a
  xor a
  ldh [$05],a
  ld a,5
  ldh [$04],a
  nop
  ldh [$07],a
  nop
  nop
  ei
  nop
  di
  xor a
  ldh [$07],a
  ld a,$ff
  ld [$c007],a
  ld a,8
  ld [$ffff],a
  ldh [$0f],a
  ei
Trapped:
  halt
  jp AfterTrap
CapturePC:
  pop hl
  ld a,l
  sub LOW(Trapped)
  ld [$c007],a
AfterTrap:
  di
  ld a,4
  ld [$ffff],a
  xor a
  ldh [$0f],a
  dec a
  ldh [$05],a
  ld a,5
  ldh [$07],a
  halt
  ldh a,[$0f]
  and 31
  ld [$c008],a
  ld a,$42
  ld [$cfff],a
  halt
