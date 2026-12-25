; CPU: 연산 결과와 플래그 전수 검사, 명령 길이(사이클), 메모리 접근 시점
INCLUDE "lib.inc"
INCLUDE "oracle.inc"        ; tests/oracle.mjs가 계산한 기대값

HEADER "TEST CPU", 0, 0

SECTION "Suite", ROM0
SuiteName: db "CPU", 0

; HL = HL을 왼쪽으로 1비트 회전한 값 + AF. 순서까지 반영되는 16비트 검사합
MACRO ACC
  push af
  pop bc
  add hl, hl
  ld a, l
  adc 0
  ld l, a
  add hl, bc
ENDM

MACRO REPORT_HL
  ld a, h
  REPORT
  ld a, l
  REPORT
ENDM

; 캐리 0/1 × A 256가지 × 피연산자 256가지 = 131072가지
MACRO ALU_SWEEP
  ld hl, 0
  FOR CY, 2
    ld de, 0
.loop\@
    or a
    IF CY
      scf
    ENDC
    ld a, d
    \1 a, e
    ACC
    inc e
    jr nz, .loop\@
    inc d
    jr nz, .loop\@
  ENDR
  REPORT_HL
ENDM

; 값 256가지 × 캐리 2가지. 인자마다 명령 하나
MACRO UNARY_SWEEP
  ld hl, 0
  REPT _NARG
    FOR CY, 2
      ld d, 0
.loop\@
      or a
      IF CY
        scf
      ENDC
      ld a, d
      \1
      ACC
      inc d
      jr nz, .loop\@
    ENDR
    SHIFT
  ENDR
  REPORT_HL
ENDM

; A 256가지 × 플래그 16가지. AF를 통째로 정해 놓고 명령을 하나씩 실행한다
MACRO AF_SWEEP
  REPT _NARG
    ld de, 0
.loop\@
    ld b, d
    ld a, e
    swap a
    ld c, a
    push bc
    pop af
    \1
    ACC
    inc e
    bit 4, e
    jr z, .loop\@
    ld e, 0
    inc d
    jr nz, .loop\@
    SHIFT
  ENDR
ENDM

; 4 M-cycle마다 TIMA가 1 오르므로, 같은 명령을 네 번 돌리면 증가량이 곧 M-cycle 수다.
; DIV 쓰기(M0) → TIMA 쓰기(M3) → 명령 4번 → ldh로 읽기(3번째 사이클): 6+4c → TIMA = c+1
MACRO TIME_BEGIN
  ld a, 0                   ; 플래그를 건드리지 않는다
  ldh [rDIV], a
  ldh [rTIMA], a
ENDM
MACRO TIME_END
  ldh a, [rTIMA]
  dec a
  REPORT
ENDM

; 읽기 시점. nop을 0~3개 끼워 네 번 읽고 더하면 floor((5+k+n)/4)의 합 = 5+n이 된다.
; RDCYCLE 명령, [A로 옮기는 명령], [명령 앞에 붙은 준비 사이클]
; 최상위 코드의 스택은 늘 비어 있으므로 SP를 바꿔도 $FFFE로 되돌리면 된다.
MACRO RDCYCLE
  ld e, 0
  FOR K, 4
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    ds 2 + K, 0
    \1
    IF _NARG > 1
      \2
    ENDC
    add e
    ld e, a
  ENDR
  IF _NARG > 2
    sub 5 + (\3)
  ELSE
    sub 5
  ENDC
  ld sp, $FFFE
  REPORT
ENDM

; 쓰기 시점. DIV에 쓰면 카운터가 0이 되는 것을 이용한다.
; 쓰기가 끝에서 r사이클 앞이면 네 번의 합이 r+4가 된다. \2 = 명령 길이
MACRO WRCYCLE
  ld e, 0
  FOR K, 4
    ld a, 1
    ldh [rTAC], a
    ld a, 0
    ldh [rTIMA], a
    \1
    ld a, 5
    ldh [rTAC], a
    ds K, 0
    ldh a, [rTIMA]
    add e
    ld e, a
  ENDR
  ld a, (\2) + 4
  sub e
  ld sp, $FFFE
  REPORT
ENDM

TEST_START

  TEST "ADD A,r 전수(131072가지)의 결과와 Z N H C", "tests/oracle.mjs의 1비트 전가산기 8개로 따로 계산한 검사합. H는 비트 3, C는 비트 7의 자리올림"
  ALU_SWEEP add
  EXPECT HIGH(ORA_ADD), LOW(ORA_ADD)
  TEST "ADC A,r 전수", "같은 전가산기에 캐리를 넣어 계산"
  ALU_SWEEP adc
  EXPECT HIGH(ORA_ADC), LOW(ORA_ADC)
  TEST "SUB A,r 전수", "피연산자를 뒤집고 캐리 1을 넣은 전가산기(2의 보수 뺄셈). 빌림 = 자리올림의 반대"
  ALU_SWEEP sub
  EXPECT HIGH(ORA_SUB), LOW(ORA_SUB)
  TEST "SBC A,r 전수", "같은 방식으로 빌림까지 넣어 계산"
  ALU_SWEEP sbc
  EXPECT HIGH(ORA_SBC), LOW(ORA_SBC)
  TEST "AND/XOR/OR/CP 전수", "비트별 진리표로 계산. AND만 H=1, CP는 SUB와 플래그가 같고 A는 그대로(gbctr 명령 설명)"
  ALU_SWEEP and
  ALU_SWEEP xor
  ALU_SWEEP or
  ALU_SWEEP cp
  EXPECT HIGH(ORA_AND), LOW(ORA_AND), HIGH(ORA_XOR), LOW(ORA_XOR), HIGH(ORA_OR), LOW(ORA_OR), HIGH(ORA_CP), LOW(ORA_CP)

  TEST "INC/DEC r 전수", "전가산기에 1을 더하고 뺀 값. C는 바뀌지 않는다(gbctr INC r, DEC r)"
  UNARY_SWEEP inc a, dec a
  EXPECT HIGH(ORA_INCDEC), LOW(ORA_INCDEC)
  TEST "회전/시프트/SWAP 12종 전수", "8글자 문자열을 밀고 돌려서 따로 계산. RLCA/RRCA/RLA/RRA는 Z가 항상 0(gb-opcodes 표)"
  UNARY_SWEEP rlc a, rrc a, rl a, rr a, sla a, sra a, swap a, srl a, rlca, rrca, rla, rra
  EXPECT HIGH(ORA_SHIFT), LOW(ORA_SHIFT)
  TEST "CPL/SCF/CCF: A 256 × 플래그 16가지", "gb-opcodes 표: CPL은 N=H=1, SCF는 N=H=0 C=1, CCF는 N=H=0 C 반전, 나머지는 유지"
  ld hl, 0
  AF_SWEEP cpl, scf, ccf
  REPORT_HL
  EXPECT HIGH(ORA_MISC), LOW(ORA_MISC)

  TEST "BIT/RES/SET: 비트 8 × 값 256 × 플래그 16가지", "0과 1의 배열로 따로 계산. BIT은 Z=비트의 반대, N=0, H=1, C 유지. RES와 SET은 플래그를 바꾸지 않는다"
  ld hl, 0
  FOR NB, 8
    AF_SWEEP bit NB\, a, res NB\, a, set NB\, a
  ENDR
  REPORT_HL
  EXPECT HIGH(ORA_BITS), LOW(ORA_BITS)

  TEST "DAA: BCD 덧셈 00~99 + 00~99", "십진 덧셈 결과 그 자체(만 가지). DAA 알고리즘을 쓰지 않고 계산"
  ld hl, 0
  ld de, 0
.daaAdd
  call BcdPair
  jr c, .daaAddSkip
  ld a, d
  add e
  daa
  ACC
.daaAddSkip
  inc e
  jr nz, .daaAdd
  inc d
  jr nz, .daaAdd
  REPORT_HL
  EXPECT HIGH(ORA_DAAADD), LOW(ORA_DAAADD)
  TEST "DAA: BCD 뺄셈 00~99 - 00~99", "십진 뺄셈 결과 그 자체(만 가지). 음수면 100을 더하고 C=1"
  ld hl, 0
  ld de, 0
.daaSub
  call BcdPair
  jr c, .daaSubSkip
  ld a, d
  sub e
  daa
  ACC
.daaSubSkip
  inc e
  jr nz, .daaSub
  inc d
  jr nz, .daaSub
  REPORT_HL
  EXPECT HIGH(ORA_DAASUB), LOW(ORA_DAASUB)
  TEST "DAA: A 256 × 플래그 16가지 전수", "rgbds 문서 gbz80(7)의 DAA 설명을 옮긴 표. BCD가 아닌 입력까지 포함"
  ld hl, 0
  AF_SWEEP daa
  REPORT_HL
  EXPECT HIGH(ORA_DAAALL), LOW(ORA_DAAALL)

  TEST "ADD HL,rr 4096쌍", "1비트 전가산기 16개. H는 비트 11, C는 비트 15의 자리올림, Z는 유지(gbctr ADD HL, rr)"
  call SweepAddHl
  REPORT_HL
  EXPECT HIGH(ORA_ADDHL), LOW(ORA_ADDHL)
  TEST "ADD SP,e와 LD HL,SP+e (SP 64 × e 256가지)", "부호 확장한 16비트 합. H와 C는 하위 바이트의 부호 없는 덧셈에서, Z=N=0(gbctr)"
  call SweepSpRel
  REPORT_HL
  EXPECT HIGH(ORA_SPREL), LOW(ORA_SPREL)
  TEST "POP AF는 F의 하위 4비트를 버린다", "gbctr: F 레지스터의 비트 3-0은 항상 0"
  ld bc, $12FF
  push bc
  pop af
  push af
  pop bc
  ld a, b
  REPORT
  ld a, c
  REPORT
  EXPECT $12, $F0

  ; ---- 사이클
  ld a, 5
  ldh [rTAC], a
  TEST "기본 명령 212개의 M-cycle [잰 개수, 틀린 개수, 처음 틀린 번호]", "gb-opcodes 표(gbdev.io)의 사이클 수. TIMA로 잰다"
  ld d, 0
  call MeasureAll
  EXPECT 212, 0, 0
  TEST "CB 명령 256개의 M-cycle [잰 개수(256=0), 틀린 개수, 번호]", "gb-opcodes 표: 레지스터 2, BIT [HL] 3, 나머지 [HL] 4"
  ld d, 1
  call MeasureAll
  EXPECT 0, 0, 0

  TEST "JR e, JR cc 성립/불성립", "gbctr: JR e 3, JR cc 3/2"
  TIME_BEGIN
  REPT 4
    jr :+
:
  ENDR
  TIME_END
  or a
  scf
  TIME_BEGIN
  REPT 4
    jr c, :+
:
  ENDR
  TIME_END
  scf
  TIME_BEGIN
  REPT 4
    jr nc, :+
:
  ENDR
  TIME_END
  EXPECT 3, 3, 2
  TEST "JP nn, JP cc 성립/불성립, JP HL", "gbctr: JP 4, JP cc 4/3, JP HL 1(앞의 LD HL,nn 3을 더해 4)"
  TIME_BEGIN
  REPT 4
    jp :+
:
  ENDR
  TIME_END
  xor a
  TIME_BEGIN
  REPT 4
    jp z, :+
:
  ENDR
  TIME_END
  xor a
  TIME_BEGIN
  REPT 4
    jp nz, :+
:
  ENDR
  TIME_END
  TIME_BEGIN
  REPT 4
    ld hl, :+
    jp hl
:
  ENDR
  TIME_END
  EXPECT 4, 4, 3, 4
  TEST "CALL nn, CALL cc 성립/불성립", "gbctr: CALL 6, CALL cc 6/3"
  TIME_BEGIN
  REPT 4
    call :+
:
  ENDR
  TIME_END
  xor a
  TIME_BEGIN
  REPT 4
    call z, :+
:
  ENDR
  TIME_END
  xor a
  TIME_BEGIN
  REPT 4
    call nz, :+
:
  ENDR
  TIME_END
  add sp, 16
  EXPECT 6, 6, 3
  TEST "RET, RETI, RET cc 성립/불성립, RST+RET", "gbctr: RET 4, RETI 4, RET cc 5/2, RST 4(+RET 4 = 8)"
  MACRO RET4                ; 돌아갈 주소 네 개를 미리 쌓아 둔다
    ld hl, .r4\@
    push hl
    ld hl, .r3\@
    push hl
    ld hl, .r2\@
    push hl
    ld hl, .r1\@
    push hl
    xor a
    TIME_BEGIN
    \1
.r1\@
    \1
.r2\@
    \1
.r3\@
    \1
.r4\@
    TIME_END
  ENDM
  RET4 ret
  RET4 reti
  di
  RET4 ret z
  xor a
  TIME_BEGIN
  REPT 4
    ret nz
  ENDR
  TIME_END
  TIME_BEGIN
  REPT 4
    rst $30
  ENDR
  TIME_END
  EXPECT 4, 4, 5, 2, 8

  ; ---- 접근 시점
  TEST "읽기 시점: LD A,[HL] / LD A,[HL+] / LDH A,[n] / LDH A,[C] / LD A,[nn]", "gbctr의 명령별 M-cycle 표: 각각 M2 M2 M3 M2 M4"
  ld hl, rTIMA
  RDCYCLE ld a\, [hl]
  RDCYCLE ld a\, [hl+], dec l
  RDCYCLE ldh a\, [rTIMA]
  ld c, LOW(rTIMA)
  RDCYCLE ldh a\, [c]
  RDCYCLE ld a\, [rTIMA]
  EXPECT 2, 2, 3, 2, 4
  TEST "읽기 시점: XOR A,[HL] / POP의 상위 바이트", "gbctr: XOR A,[HL] M2, POP은 하위 M2 상위 M3"
  ld hl, rTIMA
  RDCYCLE xor a\, [hl]       ; A = 0이므로 결과가 읽은 값 그대로다
  MACRO POP_AT
    ld sp, hl               ; 2사이클
    pop bc
  ENDM
  ld hl, rDIV               ; 하위 = DIV, 상위 = TIMA
  RDCYCLE POP_AT, ld a\, b, 2
  EXPECT 2, 3
  TEST "읽기 시점: BIT 0,[HL] (nop 3~6개일 때 TIMA의 홀짝)", "gbctr: BIT b,(HL)은 M3에서 읽는다. floor((6+k+3)/4) = 2 2 2 3이므로 k=3만 홀수"
  ld hl, rTIMA
  FOR K, 4
    ld a, 0
    ldh [rDIV], a
    ldh [rTIMA], a
    ds 3 + K, 0
    bit 0, [hl]
    ld a, 0
    jr z, .even\@
    inc a
.even\@
    REPORT
  ENDR
  EXPECT 0, 0, 0, 1
  TEST "쓰기 시점: LD [HL],A / LD [HL],n / LDH [n],A / LD [nn],A", "gbctr: M2, M3, M3, M4"
  ld hl, rDIV
  WRCYCLE ld [hl]\, a, 2
  WRCYCLE ld [hl]\, 0, 3
  WRCYCLE ldh [rDIV]\, a, 3
  WRCYCLE ld [rDIV]\, a, 4
  EXPECT 2, 3, 3, 4
  TEST "쓰기 시점: INC [HL] / SET 0,[HL]", "gbctr: INC [HL]은 M2 읽기 M3 쓰기, CB [HL]은 M3 읽기 M4 쓰기"
  ld hl, rDIV
  WRCYCLE inc [hl], 3
  WRCYCLE set 0\, [hl], 4
  EXPECT 3, 4
  TEST "쓰기 시점: LD [nn],SP의 하위/상위", "gbctr: 하위 M4, 상위 M5"
  ld sp, $0012
  WRCYCLE ld [rDIV]\, sp, 5
  ld sp, $0012
  WRCYCLE ld [rDIV - 1]\, sp, 5
  EXPECT 4, 5
  TEST "쓰기 시점: PUSH의 상위/하위, CALL의 상위", "gbctr: PUSH M3 M4, CALL M5"
  MACRO AT_HL               ; 매번 SP를 HL로 맞춘 뒤 실행
    ld sp, hl
    \1
  ENDM
  MACRO CALL_NEXT
    call :+
:
  ENDM
  ld bc, 0
  ld hl, rDIV + 1
  WRCYCLE AT_HL push bc, 4
  ld hl, rDIV + 2           ; 상위 바이트(0)는 TIMA로 간다
  WRCYCLE AT_HL push bc, 4
  ld hl, rDIV + 1
  WRCYCLE AT_HL CALL_NEXT, 6
  EXPECT 3, 4, 5

  TEST_FINISH

SECTION "Rst30", ROM0[$30]
  ret

SECTION "Helpers", ROM0
; D와 E가 모두 올바른 BCD가 아니면 캐리를 세운다
BcdPair:
  ld a, d
  call .check
  ret c
  ld a, e
.check
  cp $A0
  ccf
  ret c
  and $0F
  cp 10
  ccf
  ret

; x += $3A7B, y += $9E35로 만든 4096쌍을 더한다. 검사합에 AF와 HL을 차례로 넣는다
SweepAddHl:
  ld hl, $1234
  ld a, l
  ldh [hTmp], a
  ld a, h
  ldh [hTmp + 1], a
  ld de, $5678              ; DE = y
  ld bc, 4096
  ld hl, 0
.loop
  push bc
  push hl                   ; 검사합
  ldh a, [hTmp]
  ld l, a
  ldh a, [hTmp + 1]
  ld h, a
  push hl
  xor a                     ; Z=1, 나머지 0
  add hl, de
  push af
  pop bc                    ; BC = AF
  ld a, l
  ldh [hTmp + 2], a
  ld a, h
  ldh [hTmp + 3], a
  pop hl                    ; x
  push bc
  ld bc, $3A7B
  add hl, bc
  ld a, l
  ldh [hTmp], a
  ld a, h
  ldh [hTmp + 1], a
  ld hl, $9E35
  add hl, de
  ld d, h
  ld e, l
  pop bc
  pop hl
  call Mix
  ldh a, [hTmp + 2]
  ld c, a
  ldh a, [hTmp + 3]
  ld b, a
  call Mix
  pop bc
  dec bc
  ld a, b
  or c
  jr nz, .loop
  ret

Mix:                        ; HL = rotl(HL) + BC
  add hl, hl
  ld a, l
  adc 0
  ld l, a
  add hl, bc
  ret

; SP = $0000부터 $0437씩 64가지, e = 0~255. RAM에 코드를 만들어 실행한다
SweepSpRel:
  ld hl, .template
  ld de, wCode
  ld b, .templateEnd - .template
.copy
  ld a, [hl+]
  ld [de], a
  inc de
  dec b
  jr nz, .copy
  ld hl, 0
  xor a
  ldh [hTmp], a             ; e
  ldh [hTmp + 1], a         ; SP 하위
  ldh [hTmp + 2], a
  ld a, 64
  ldh [hTmp + 3], a
.loop
  push hl
  ldh a, [hTmp]
  ld [wCode + (.e1 - .template) + 1], a
  ld [wCode + (.e2 - .template) + 1], a
  ldh a, [hTmp + 1]
  ld [wCode + (.s1 - .template) + 1], a
  ld [wCode + (.s2 - .template) + 1], a
  ldh a, [hTmp + 2]
  ld [wCode + (.s1 - .template) + 2], a
  ld [wCode + (.s2 - .template) + 2], a
  ld [wSaveSp], sp
  ld bc, $FFF0
  push bc
  pop af                    ; 플래그를 전부 세워 두고 시작
  jp wCode
.back
  ld hl, wSaveSp
  ld a, [hl+]
  ld h, [hl]
  ld l, a
  ld sp, hl
  pop hl
  FOR I, 4                  ; F1, 결과1, F2, 결과2
    ld a, [wOut + I * 2]
    ld c, a
    ld a, [wOut + I * 2 + 1]
    ld b, a
    call Mix
  ENDR
  ldh a, [hTmp]
  inc a
  ldh [hTmp], a
  jr nz, .loop
  ldh a, [hTmp + 1]
  add $37
  ldh [hTmp + 1], a
  ldh a, [hTmp + 2]
  adc $04
  ldh [hTmp + 2], a
  ldh a, [hTmp + 3]
  dec a
  ldh [hTmp + 3], a
  jr nz, .loop
  ret
.template                   ; wCode에서 실행되지만 상대 분기가 없어 위치와 무관하다
.s1
  ld sp, 0
.e1
  add sp, 0
  ld [wOut + 2], sp
  ld sp, wOut + 2
  push af
.s2
  ld sp, 0
.e2
  ld hl, sp+0
  ld sp, wOut + 6
  push af
  ld a, l
  ld [wOut + 6], a
  ld a, h
  ld [wOut + 7], a
  jp .back
.templateEnd

; ---- 명령 사이클 재기. D = 0 기본, 1 CB
MeasureAll:
  xor a
  ldh [hTmp], a             ; 잰 개수
  ldh [hTmp + 1], a         ; 틀린 개수
  ldh [hTmp + 2], a         ; 처음 틀린 번호
  ld e, 0
.loop
  call ExpectedCycles
  or a
  jr z, .next
  ld b, a
  push bc
  call MeasureOp
  pop bc
  ld c, a
  ldh a, [hTmp]
  inc a
  ldh [hTmp], a
  ld a, c
  cp b
  jr z, .next
  ldh a, [hTmp + 1]
  inc a
  ldh [hTmp + 1], a
  dec a
  jr nz, .next
  ld a, e
  ldh [hTmp + 2], a
.next
  inc e
  jr nz, .loop
  ldh a, [hTmp]
  REPORT
  ldh a, [hTmp + 1]
  REPORT
  ldh a, [hTmp + 2]
  REPORT
  ret

ExpectedCycles:
  ld a, d
  or a
  jr nz, .cb
  ld hl, OpCycles
  ld b, 0
  ld c, e
  add hl, bc
  ld a, [hl]
  ret
.cb
  ld a, e
  and 7
  cp 6
  ld a, 2
  ret nz
  ld a, e
  and $C0
  cp $40
  ld a, 3
  ret z
  inc a
  ret

; 명령 E를 네 번 이어 붙인 코드를 RAM에 만들고 TIMA로 잰다.
; DIV 쓰기 M0, TIMA 쓰기 M3, jp 4, 명령 4c, jp 4, 읽기 3 → 14+4c → TIMA = 3+c
MeasureOp:
  ld hl, wCode
  ld c, 4
.copy
  ld a, d
  or a
  jr z, .plain
  ld a, $CB
  ld [hl+], a
  ld a, e
  ld [hl+], a
  jr .next
.plain
  ld a, e
  ld [hl+], a
  push hl
  ld hl, OpLength
  add hl, de                ; D = 0
  ld a, [hl]
  pop hl
  dec a
  jr z, .next
  ld [hl], $90              ; 즉치: $90 또는 $CA90. 어디로 읽고 써도 안전한 곳
  inc hl
  dec a
  jr z, .next
  ld [hl], $CA
  inc hl
.next
  dec c
  jr nz, .copy
  ld a, $C3
  ld [hl+], a
  ld a, LOW(.back)
  ld [hl+], a
  ld [hl], HIGH(.back)
  push de
  ld [wSaveSp], sp
  ld sp, $CB80
  ld bc, $CA90
  ld de, $CA90
  ld hl, $CA90
  xor a
  ldh [rDIV], a
  ldh [rTIMA], a
  jp wCode
.back
  ldh a, [rTIMA]
  sub 3
  ld b, a
  ld hl, wSaveSp
  ld a, [hl+]
  ld h, [hl]
  ld l, a
  ld sp, hl
  pop de
  ld a, b
  ret

; 0은 여기서 재지 않는 명령(분기, HALT, STOP, CB 접두사, 정의되지 않은 명령)
OpCycles:
  db 1,3,2,2,1,1,2,1, 5,2,2,2,1,1,2,1
  db 0,3,2,2,1,1,2,1, 0,2,2,2,1,1,2,1
  db 0,3,2,2,1,1,2,1, 0,2,2,2,1,1,2,1
  db 0,3,2,2,3,3,3,1, 0,2,2,2,1,1,2,1
  REPT 6
    db 1,1,1,1,1,1,2,1
  ENDR
  db 2,2,2,2,2,2,0,2, 1,1,1,1,1,1,2,1
  REPT 8
    db 1,1,1,1,1,1,2,1
  ENDR
  db 0,3,0,0,0,4,2,0, 0,0,0,0,0,0,2,0
  db 0,3,0,0,0,4,2,0, 0,0,0,0,0,0,2,0
  db 3,3,2,0,0,4,2,0, 4,0,4,0,0,0,2,0
  db 3,3,2,1,0,4,2,0, 3,2,4,1,0,0,2,0
OpLength:
  db 1,3,1,1,1,1,2,1, 3,1,1,1,1,1,2,1
  REPT 3
    db 2,3,1,1,1,1,2,1, 2,1,1,1,1,1,2,1
  ENDR
  ds 128, 1
  REPT 2
    db 1,1,3,3,3,1,2,1, 1,1,3,1,3,3,2,1
  ENDR
  REPT 2
    db 2,1,1,1,1,1,2,1, 2,1,3,1,1,1,2,1
  ENDR

SECTION "CpuWram", WRAM0[$CC00]
wSaveSp: ds 2
wOut: ds 8
