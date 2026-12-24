;@ c000 | 02 03 00 | 모드 경계 | LCD 활성 후 12T는 OAM, 80T는 전송 시작, 252T는 기본 HBlank 시작
;@ c003 | ff 5a | VRAM 잠금 | 모드 3에서는 FF, 모드 0에서는 이전에 쓴 5A
;@ c005 | 01 | 스캔라인 | 456 dots가 지나면 LY가 1이 됨
;@ c006 | 02 | STAT 인터럽트 | 모드 0 진입 시 STAT bit 3의 상승 에지가 IF bit 1을 설정
;@ c007 | 00 | STAT 차단 | HBlank와 OAM 조건을 함께 켜면 연속된 두 모드에서 STAT 선이 계속 높으므로 재요청 없음
;@ c008 | 01 90 | 수직 귀선 | 화면 144줄을 그린 직후 모드 1, LY=144
;@ c00a | 03 | VBlank 및 STAT | 144번째 줄이 시작될 때 VBlank와 LY=LYC 요청이 동시에 발생
SECTION "entry",ROM0[$100]
  jp Start
SECTION "test",ROM0[$150]
Start:
  di
  xor a
  ldh [$40],a
  ld a,$5a
  ld [$8000],a
  ld hl,$c000
  ld a,40
  ldh [$41],a
  ld a,$91
  ldh [$40],a
  ldh a,[$41]
  and 3
  ld [hl+],a
  xor a
  ldh [$0f],a
  ds 6,0
  ldh a,[$41]
  and 3
  ld [hl+],a
  ld a,[$8000]
  ld [$c003],a
  ds 28,0
  ldh a,[$41]
  and 3
  ld [hl+],a
  inc hl
  ld a,[$8000]
  ld [hl+],a
  ldh a,[$0f]
  and 31
  ld [$c006],a
  xor a
  ldh [$0f],a
  ds 23,0
  ldh a,[$44]
  ld [hl+],a
  inc hl
  ldh a,[$0f]
  and 31
  ld [hl+],a
  ld a,144
  ldh [$45],a
  ld a,64
  ldh [$41],a
  xor a
  ldh [$0f],a
.wait:
  ldh a,[$44]
  cp 144
  jr nz,.wait
  ldh a,[$41]
  and 3
  ld [hl+],a
  ldh a,[$44]
  ld [hl+],a
  ldh a,[$0f]
  and 31
  ld [hl+],a
  ld a,$42
  ld [$cfff],a
  halt
