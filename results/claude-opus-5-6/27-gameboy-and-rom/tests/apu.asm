; APU: 레지스터로 확인할 수 있는 동작
INCLUDE "lib.inc"
HEADER "TEST APU", 0, 0

SECTION "Suite", ROM0
SuiteName: db "APU", 0

MACRO WR
  ld a, \2
  ldh [\1], a
ENDM
MACRO STATUS                ; NR52 하위 4비트
  ldh a, [rNR52]
  and 15
  REPORT
ENDM

TEST_START
  WR rNR52, 0
  WR rNR52, $80
  WR rNR50, $77
  WR rNR51, $FF
  TEST "NR52: 트리거한 채널의 비트가 켜진다", "Pan Docs, NR52: 비트 0-3이 채널 1-4의 상태. DAC가 켜져 있어야 한다"
  WR rNR12, $F0
  WR rNR14, $80
  STATUS
  WR rNR22, $F0
  WR rNR24, $80
  STATUS
  WR rNR30, $80
  WR rNR34, $80
  STATUS
  WR rNR42, $F0
  WR rNR44, $80
  STATUS
  EXPECT 1, 3, 7, 15
  TEST "DAC를 끄면 채널도 꺼지고, 꺼진 DAC로는 켜지지 않는다", "Pan Docs, Channels: NRx2의 상위 5비트가 0이거나 NR30 비트 7이 0이면 DAC가 꺼진다"
  WR rNR12, $07
  STATUS
  WR rNR30, $00
  STATUS
  WR rNR14, $80
  STATUS
  EXPECT 14, 10, 10
  TEST "읽을 수 없는 비트는 1", "Pan Docs, Audio Registers: 쓰기 전용 비트. NR11 하위 6비트, NR13 전부, NR14의 비트 6만 읽힘, NR10 비트 7, NR32 비트 5-6만 읽힘"
  WR rNR10, $00
  WR rNR11, $80
  WR rNR13, $00
  WR rNR14, $40
  WR rNR32, $20
  FOR R, 5
    ldh a, [rNR10 + R]
    REPORT
  ENDR
  ldh a, [rNR32]
  REPORT
  EXPECT $80, $BF, $07, $FF, $FF, $BF

  TEST "길이 카운터는 256Hz(길이 8 → 30ms와 32ms 사이에 꺼진다)", "Pan Docs, DIV-APU: 512Hz의 2회마다. 8칸 = 31.25ms, 시작 위상에 따라 27.3~31.25ms. 26ms에는 켜져 있고 33ms에는 꺼져 있다"
  WR rNR52, 0
  WR rNR52, $80
  WR rNR22, $F0
  WR rNR21, 64 - 8
  WR rNR24, $C0
  DELAY 27262               ; 26ms = 27262 M-cycle
  STATUS
  DELAY 7340                ; 7ms
  STATUS
  EXPECT 2, 0
  TEST "길이가 꺼져 있으면 계속 울린다", "Pan Docs, NRx4 비트 6: Length enable"
  WR rNR21, 63
  WR rNR24, $80
  DELAY 20000
  STATUS
  EXPECT 2
  TEST "스윕이 2047을 넘으면 트리거하자마자 꺼진다", "Pan Docs, CH1 스윕: step이 0이 아니면 즉시 계산하고 $7FF를 넘으면 끈다. $600 + $300 = $900"
  WR rNR52, 0
  WR rNR52, $80
  WR rNR12, $F0
  WR rNR10, $11             ; 더하기, step 1
  WR rNR13, $00
  WR rNR14, $86
  STATUS
  WR rNR10, $19             ; 빼기면 넘치지 않는다
  WR rNR14, $86
  STATUS
  WR rNR10, $12             ; $600 + $180 = $780은 통과, 다음 계산에서 넘친다
  WR rNR14, $86
  STATUS
  DELAY 17000               ; 128Hz 두 번이면 반드시 한 번은 갱신
  STATUS
  EXPECT 0, 1, 1, 0

  TEST "파형 RAM은 채널이 꺼져 있으면 그대로 읽고 쓴다", "Pan Docs, Wave pattern RAM"
  WR rNR30, 0
  WR rWAVE, $12
  WR rWAVE + 15, $EF
  ldh a, [rWAVE]
  REPORT
  ldh a, [rWAVE + 15]
  REPORT
  EXPECT $12, $EF
  TEST "전원을 끄면 레지스터가 지워지고 쓰기가 무시된다. 파형 RAM은 남는다", "Pan Docs, NR52: 꺼지면 모든 APU 레지스터가 0이 되고 읽기 전용이 된다. NR52와 파형 RAM은 예외"
  WR rNR51, $F3
  WR rNR52, 0
  ldh a, [rNR51]
  REPORT
  WR rNR51, $F3
  ldh a, [rNR51]
  REPORT
  ldh a, [rNR52]
  REPORT
  ldh a, [rWAVE]
  REPORT
  EXPECT 0, 0, $70, $12
  WR rNR52, 0
  TEST_FINISH
