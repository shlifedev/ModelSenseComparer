;@ c000 | 70 00 | APU 전원 | NR52 bit 7을 지우면 채널 비트와 NR50이 0, NR52의 읽기 전용 bit 4~6은 1
;@ c002 | ff | 4채널 트리거 | DAC를 켜고 NR14·24·34·44 bit 7을 쓰면 NR52의 하위 4비트가 모두 1
;@ c003 | f7 f3 f1 f0 | DAC 차단 | Noise, Wave, Pulse 2, Pulse 1 순으로 DAC를 끄면 각 채널 상태 비트도 즉시 해제
;@ c007 | f2 f0 | 길이 카운터 | 길이 64-63=1인 두 번째 펄스는 DIV 내부 bit 12의 첫 하강 에지에 종료
;@ c009 | f0 | 주파수 스윕 | 첫 펄스의 주파수 값 2040에 절반을 더하면 2047을 넘어 트리거 직후 정지
;@ c00a | a5 | Wave RAM | 파형 채널이 정지한 동안 FF30에 기록한 상하위 4비트가 모두 보존됨
MACRO setIO
  ld a,\2
  ldh [\1],a
ENDM
MACRO status
  ldh a,[$26]
  ld [hl+],a
ENDM
SECTION "entry",ROM0[$100]
  jp Start
SECTION "test",ROM0[$150]
Start:
  di
  ld hl,$c000
  setIO $26,0
  status
  ldh a,[$24]
  ld [hl+],a
  setIO $26,$80
  setIO $12,$80
  setIO $14,$80
  setIO $17,$80
  setIO $19,$80
  setIO $1a,$80
  setIO $1e,$80
  setIO $21,$80
  setIO $23,$80
  status
  setIO $21,0
  status
  setIO $1a,0
  status
  setIO $17,0
  status
  setIO $12,0
  status
  setIO $26,0
  setIO $04,0
  setIO $26,$80
  setIO $16,63
  setIO $17,$f0
  setIO $19,$c0
  status
.wait:
  ldh a,[$04]
  cp 32
  jr c,.wait
  status
  setIO $10,$11
  setIO $12,$80
  setIO $13,$f8
  setIO $14,$87
  status
  setIO $30,$a5
  ldh a,[$30]
  ld [hl+],a
  ld a,$42
  ld [$cfff],a
  halt
