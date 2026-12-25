; 타이머: 주기, 넘침 지연, 하강 에지에서 생기는 이상 동작, 직렬 포트
; M은 DIV를 0으로 만든 쓰기를 M0으로 센 M-cycle 번호다. ldh는 3번째 사이클에 접근한다.
INCLUDE "lib.inc"
HEADER "TEST TIMER", 0, 0

SECTION "Suite", ROM0
SuiteName: db "TIMER", 0

MACRO READ                  ; ldh a, [\1] 후 기록
  ldh a, [\1]
  REPORT
ENDM
MACRO SET_TAC
  ld a, \1
  ldh [rTAC], a
ENDM

TEST_START
  TEST "TAC 네 가지 주기: 515 M-cycle 동안의 TIMA", "Pan Docs, TAC: 256, 4, 16, 64 M-cycle마다 1 증가. 515를 나눈 몫"
  FOR SEL, 4
    SET_TAC 4 | SEL
    ld a, 0
    ldh [rDIV], a           ; M0
    ldh [rTIMA], a          ; M3
    DELAY 509
    READ rTIMA              ; M515
  ENDR
  EXPECT 2, 128, 32, 8
  TEST "TAC 비트 2가 0이면 멈춘다", "Pan Docs, TAC: Enable 비트"
  SET_TAC 1
  xor a
  ldh [rTIMA], a
  DELAY 200
  READ rTIMA
  EXPECT 0
  TEST "DIV는 64 M-cycle마다 오른다(M639 / M640)", "Pan Docs, DIV: 16384Hz = 256 T-cycle"
  ldh [rDIV], a
  DELAY 636
  READ rDIV
  ldh [rDIV], a
  DELAY 637
  READ rDIV
  EXPECT 9, 10
  TEST "DIV는 무엇을 써도 0이 된다", "Pan Docs, DIV: 아무 값이나 쓰면 $00"
  DELAY 300
  ld a, $FF
  ldh [rDIV], a
  READ rDIV
  EXPECT 0
  TEST "TIMA는 DIV와 같은 카운터에서 나온다(M6~M9)", "Pan Docs, Timer obscure behaviour: 시스템 카운터 비트 3의 하강 에지. 즉 M4, M8"
  SET_TAC 5
  FOR N, 4
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    ds N, 0
    READ rTIMA              ; M6+N
  ENDR
  EXPECT 1, 1, 2, 2

  TEST "넘친 뒤 한 사이클은 TIMA=0, 그다음 TMA(M7~M10)", "Pan Docs, Timer overflow behavior의 표: FF, 00, 23, 23"
  ld a, $23
  ldh [rTMA], a
  FOR N, 4
    ld a, $FE
    ldh [rDIV], a
    ldh [rTIMA], a
    ds 1 + N, 0
    READ rTIMA
  ENDR
  EXPECT $FF, $00, $23, $23
  TEST "IF는 재장전과 같은 사이클에 선다(M7~M10)", "Pan Docs, 같은 표: E0, E0, E4, E4"
  FOR N, 4
    SET_TAC 5
    xor a
    ldh [rIF], a
    ld a, $FE
    ldh [rDIV], a
    ldh [rTIMA], a
    ds 1 + N, 0
    READ rIF
  ENDR
  EXPECT $E0, $E0, $E4, $E4

; TAC=6(16 M-cycle)에서 TIMA=$FF면 M16이 사이클 A, M17이 사이클 B다. M(\2)에 \1을 쓴다
MACRO WRITE_AT
  SET_TAC 6
  ld a, $23
  ldh [rTMA], a
  xor a
  ldh [rIF], a
  ld a, $FF
  ldh [rDIV], a
  ldh [rTIMA], a            ; M3
  ld a, $77                 ; M5
  ds (\2) - 8, 0
  ldh [\1], a
  READ rTIMA
  READ rIF
ENDM
  TEST "사이클 A에 TIMA를 쓰면 재장전과 인터럽트가 취소된다", "Pan Docs, Timer overflow behavior 1번: 넘침이 없었던 것처럼 된다"
  WRITE_AT rTIMA, 16
  EXPECT $77, $E0
  TEST "사이클 B에 쓴 TIMA는 무시된다", "Pan Docs 2번: 그 사이클이 끝나면 어차피 TMA와 같다"
  WRITE_AT rTIMA, 17
  EXPECT $23, $E4
  TEST "사이클 B에 쓴 TMA는 TIMA에도 들어간다(M16, M17, M18)", "Pan Docs 3번: 같은 사이클에 TIMA로도 복사된다. M18이면 늦다"
  WRITE_AT rTMA, 16
  WRITE_AT rTMA, 17
  WRITE_AT rTMA, 18
  EXPECT $77, $E4, $77, $E4, $23, $E4

  TEST "선택된 비트가 1일 때 DIV를 쓰면 TIMA가 오른다(M9 / M10)", "Pan Docs, 하강 에지 1번. M9는 비트 3이 0, M10은 1"
  SET_TAC 5
  FOR N, 2
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    ds 3 + N, 0
    ldh [rDIV], a
    READ rTIMA
  ENDR
  EXPECT 2, 3
  TEST "선택된 비트가 1일 때 타이머를 끄면 TIMA가 오른다(M9 / M10)", "Pan Docs, 하강 에지 3번(흑백 기종에서만)"
  FOR N, 2
    SET_TAC 5
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    ld a, 1
    ds 1 + N, 0
    ldh [rTAC], a
    READ rTIMA
  ENDR
  EXPECT 2, 3
  TEST "TAC의 주기를 바꿀 때 생기는 하강 에지(4→5, 6, 7, 4)", "Pan Docs의 예: 카운터가 $xxF0이고 TAC=$FC일 때 5나 6을 쓰면 틱이 생기고 4나 7이면 아니다"
  FOR SEL, 5, 9
    SET_TAC 4
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    DELAY 232
    ld a, 4 | (SEL & 3)
    ldh [rTAC], a           ; M240 = $F0
    READ rTIMA
  ENDR
  EXPECT 1, 1, 0, 0

  TEST "직렬 전송: 상대가 없으면 $FF, 1024 M-cycle 뒤 인터럽트", "Pan Docs, Serial: 내부 클록 8192Hz × 8비트 = 4096 T-cycle. DIV로 16칸. 끊긴 선은 1로 읽힌다"
  xor a
  ldh [rTAC], a
  ldh [rIF], a
  ld a, $A5
  ldh [rSB], a
  ldh [rDIV], a
  ld a, $81
  ldh [rSC], a
.wait
  ldh a, [rSC]
  add a
  jr c, .wait
  READ rDIV
  READ rSB
  READ rIF
  EXPECT 16, $FF, $E8
  TEST_FINISH
