; 인터럽트: 디스패치 시간, 우선순위, EI 지연, HALT와 HALT 버그
INCLUDE "lib.inc"
HEADER "TEST INT", 0, 0

SECTION "Suite", ROM0
SuiteName: db "INTERRUPTS", 0

; 모든 벡터는 B에 자기 주소를 넣고 HL로 뛴다(3 M-cycle)
MACRO VECTOR
SECTION "Vec\1", ROM0[\1]
  ld b, \1
  jp hl
ENDM
  VECTOR $40
  VECTOR $48
  VECTOR $50
  VECTOR $58
  VECTOR $60
SECTION "Zero", ROM0[$00]
  ld b, $EE                 ; 디스패치가 취소되면 $0000으로 온다
  jp hl

; IE, IF를 정하고 B, C를 0으로 만든다. IME=0
MACRO ARM
  di
  xor a
  ldh [rIF], a
  ld a, \1
  ldh [rIE], a
  ld a, \2
  ldh [rIF], a
  ld bc, 0
ENDM

TEST_START
  TEST "디스패치에 걸리는 시간", "Pan Docs, Interrupts: 대기 2 + 푸시 2 + 점프 1 = 5 M-cycle. 네 번 밀어 재서 더한 TIMA 합 = 14 + 시간"
  ld a, 5
  ldh [rTAC], a
  ld e, 0
  FOR K, 4
    ld hl, .c\@
    ARM IEF_SERIAL, 0
    ei
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    ds K, 0
    ld a, IEF_SERIAL
    ldh [rIF], a
.c\@
    ldh a, [rTIMA]
    add e
    ld e, a
  ENDR
  ld sp, $FFFE
  sub 14
  REPORT
  xor a
  ldh [rTAC], a
  EXPECT 5

  TEST "우선순위: 다섯 개가 동시에 대기하면 비트 0부터", "Pan Docs, Interrupt priorities: VBlank, STAT, 타이머, 시리얼, 조이패드 순서"
  ARM $1F, $1F
  FOR K, 5
    ld hl, .c\@
    ei
    nop
    nop
.c\@
    ld a, b
    REPORT
  ENDR
  ld sp, $FFFE
  EXPECT $40, $48, $50, $58, $60
  TEST "처리한 비트만 IF에서 지워지고 IME가 꺼진다", "Pan Docs, Interrupt handling 1: 해당 IF 비트와 IME를 0으로. 상위 3비트는 읽으면 1"
  ARM $1F, $1F
  ld hl, .ack
  ei
  nop
  nop
.ack
  ldh a, [rIF]
  REPORT
  ld b, 0                   ; IME가 켜져 있으면 다시 걸려 B가 바뀐다
  ld hl, .again
  nop
  nop
.again
  ld a, b
  REPORT
  ld sp, $FFFE
  EXPECT $FE, 0
  TEST "IE에서 꺼진 인터럽트는 걸리지 않는다", "Pan Docs: IME와 IE가 모두 켜져야 처리된다"
  ARM $00, $1F
  ld hl, .masked
  ei
  inc c
  inc c
  inc c
.masked
  ld a, c
  REPORT
  ld a, b
  REPORT
  ld sp, $FFFE
  EXPECT 3, 0

  TEST "EI는 다음 명령 하나가 끝난 뒤에 듣는다", "Pan Docs, IME: EI의 효과는 한 명령 늦다. INC C가 한 번만 실행된다"
  ARM IEF_SERIAL, IEF_SERIAL
  ld hl, .ei
  ei
  inc c
  inc c
  inc c
.ei
  ld a, c
  REPORT
  ld a, b
  REPORT
  ld sp, $FFFE
  EXPECT 1, $58
  TEST "EI 바로 뒤의 DI는 인터럽트를 막는다", "Pan Docs, IME: ei 다음에 di가 오면 그 사이에 인터럽트가 없다"
  ARM IEF_SERIAL, IEF_SERIAL
  ld hl, .eidi
  ei
  di
  inc c
  inc c
.eidi
  ld a, c
  REPORT
  ld a, b
  REPORT
  ld sp, $FFFE
  EXPECT 2, 0
  TEST "RETI는 지연 없이 IME를 켠다", "gbctr RETI: 마지막 사이클에서 IME=1. 돌아간 자리의 INC C가 실행되기 전에 다시 걸린다"
  ARM IEF_SERIAL, IEF_SERIAL
  ld hl, .isr
  ei
  nop
  inc c
  inc c
  jr .retiDone
.isr
  ld a, IEF_SERIAL
  ldh [rIF], a
  ld hl, .retiDone
  reti
.retiDone
  ld a, c
  REPORT
  ld sp, $FFFE
  EXPECT 0

  TEST "HALT 버그: HALT 다음의 한 바이트가 두 번 실행된다", "Pan Docs, halt bug: IME=0이고 IE&IF가 0이 아니면 PC가 증가하지 않는다. INC A 두 번"
  ARM IEF_SERIAL, IEF_SERIAL
  xor a
  halt
  inc a
  REPORT
  EXPECT 2
  TEST "HALT 버그: 두 바이트 명령이면 첫 바이트를 값으로도 읽는다", "3E 14(LD A,$14)가 3E 3E, 14로 읽힌다. A=$3E가 되고 $14(INC D)가 실행된다"
  ARM IEF_SERIAL, IEF_SERIAL
  ld d, 0
  halt
  ld a, $14
  REPORT
  ld a, d
  REPORT
  EXPECT $3E, 1
  TEST "IME=0인 HALT는 깨어나기만 하고 처리하지 않는다", "Pan Docs, halt: IME=0이면 핸들러를 부르지 않고 이어서 실행한다. IF도 그대로"
  ARM IEF_TIMER, 0
  ld a, $F0
  ldh [rTIMA], a
  ld a, 5
  ldh [rTAC], a
  halt
  nop
  xor a
  ldh [rTAC], a
  ldh a, [rIF]
  REPORT
  ld a, b
  REPORT
  EXPECT $E4, 0
  TEST "IME=1인 HALT에서 돌아올 주소는 HALT 다음", "Pan Docs, halt: 다음 명령을 실행하기 전에 핸들러를 부른다"
  ARM IEF_TIMER, 0
  ld a, $F0
  ldh [rTIMA], a
  ld a, 5
  ldh [rTAC], a
  ld hl, .woke
  ei
  nop
.halt1
  halt
  nop
.woke
  pop de
  xor a
  ldh [rTAC], a
  ld a, e
  sub LOW(.halt1)
  REPORT
  ld a, b
  REPORT
  EXPECT 1, $50
  TEST "EI 직후의 HALT에 이미 대기 중이면 HALT로 돌아온다", "Pan Docs, halt bug: 인터럽트가 처리되고 복귀 주소는 HALT 자신"
  ARM IEF_SERIAL, IEF_SERIAL
  ld hl, .eiHalt
  ei
.halt2
  halt
  nop
.eiHalt
  pop de
  ld a, e
  sub LOW(.halt2)
  REPORT
  ld a, b
  REPORT
  EXPECT 0, $58

  TEST "상위 바이트 푸시가 IE를 지우면 $0000으로 간다", "공개 문서에 정식 항목이 없어요. mooneye-gb의 ie_push 시험으로 알려진 실기 동작을 기억에 따라 옮겼어요. IF는 지워지지 않는다"
  jp IePush                 ; 주소 상위 바이트가 $20인 곳에서 실행한다
IePushBack:
  TEST "하위 바이트 푸시가 IE를 지우는 것은 늦다", "위와 같은 출처. 벡터는 상위 푸시 직후의 IE로 정해지므로 $58로 간다"
  jp IePushLow
IePushLowBack:

  TEST "IF에 0을 써도 상위 3비트는 1로 읽힌다", "Pan Docs, 전원 직후 표의 IF=$E1. 쓰지 않는 비트는 1"
  xor a
  ldh [rIF], a
  ldh a, [rIF]
  REPORT
  EXPECT $E0
  TEST_FINISH

SECTION "IePush", ROM0[$2000]
IePush:
  ARM IEF_SERIAL, IEF_SERIAL
  ld hl, .back
  ld sp, $0000              ; 상위 바이트가 $FFFF(IE)에 쓰인다
  ei
  nop
  nop
.back
  ld sp, $FFFE
  ld a, b
  REPORT
  ldh a, [rIF]
  REPORT
  EXPECT $EE, $E8
  jp IePushBack

SECTION "IePushLow", ROM0[$2100]
IePushLow:                  ; 하위 바이트도 $20 언저리라 비트 3이 0이다
  ARM IEF_SERIAL, IEF_SERIAL
  ld hl, .back
  ld sp, $0001
  jr .go
  ds $2120 - @, 0
.go
  ei
  nop
  nop
.back
  ld sp, $FFFE
  ld a, b
  REPORT
  ldh a, [rIF]
  REPORT
  EXPECT $58, $E0
  jp IePushLowBack
