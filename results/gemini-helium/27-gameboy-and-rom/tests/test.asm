; Self-written Game Boy (DMG) Hardware Verification ROM
; Assembled with our own RGBDS-like assembler (zero external ROMs/code).
; No Nintendo logo data is stored in $0104-$0133.

INCLUDE "hw.inc"

DEF MAILBOX      EQU $C800
DEF MAIL_COUNT   EQU $C804
DEF MAIL_RECORDS EQU $C808

DEF ISR_COUNT    EQU $C000
DEF ISR_LOG_B    EQU $C001
DEF ISR_LOG_C    EQU $C002
DEF ISR_FIRST    EQU $C003
DEF STAT_HIT     EQU $C004
DEF FRAME_FLAG   EQU $C005
DEF SCENE_PHASE  EQU $C006

MACRO REC
    ; \1 = id, \2 = pass (reg A / imm), \3 = measLo, \4 = measHi, \5 = expLo, \6 = expHi
    LD A, \1
    LD [HL+], A
    LD A, \2
    LD [HL+], A
    LD A, \3
    LD [HL+], A
    LD A, \4
    LD [HL+], A
    LD A, \5
    LD [HL+], A
    LD A, \6
    LD [HL+], A
ENDM

; Interrupt vectors
SECTION "VecVBlank", ROM0[$0040]
    JP VBlankISR

SECTION "VecSTAT", ROM0[$0048]
    JP StatISR

SECTION "VecTimer", ROM0[$0050]
    JP TimerISR

SECTION "VecSerial", ROM0[$0058]
    RETI

SECTION "VecJoypad", ROM0[$0060]
    RETI

SECTION "Entry", ROM0[$0100]
    NOP
    JP Start

SECTION "HeaderPad", ROM0[$0104]
    DS $4C, 0

SECTION "Bank1Sig", ROMX[$4000], BANK[1]
Bank1Signature:
    DB $B1

SECTION "Bank2Sig", ROMX[$4000], BANK[2]
Bank2Signature:
    DB $B2

SECTION "Code", ROM0[$0150]
Start:
    DI
    LD SP, $DFFF

    ; Clear WRAM ($C000-$CFFF)
    LD HL, $C000
    LD BC, $1000
.clrWram:
    XOR A
    LD [HL+], A
    DEC BC
    LD A, B
    OR C
    JR NZ, .clrWram

    ; Wait for VBlank before turning LCD off (safe on real DMG)
    CALL WaitVBlankOrOff
    XOR A
    LDH [rLCDC], A
    LDH [rIE], A
    LDH [rIF], A

    ; Copy OAM DMA wait helper into HRAM
    CALL CopyDmaRoutine

    ; Mailbox cursor in DE (saved across tests at $C700)
    LD HL, MAIL_RECORDS
    CALL SavePtr

    ; --- 1. ADD8_HALF_CARRY: 0x0F + 0x01 = 0x10, F = $20 (H=1) ---
    LD A, $0F
    ADD A, $01
    LD B, A
    PUSH AF
    POP DE
    LD A, E ; F
    LD C, A
    CALL CheckPair
    ; helper CheckPair uses B=measLo, C=measHi, expects in wExpLo/wExpHi? Keep simple inline!

    ; Wait: let's rewrite cleanly using a dedicated RecordResult helper!
    JP RunAllTests

SavePtr:
    LD A, L
    LD [$C700], A
    LD A, H
    LD [$C701], A
    RET

LoadPtr:
    LD A, [$C700]
    LD L, A
    LD A, [$C701]
    LD H, A
    RET

CheckPair:
    RET

; RecordResult: id=D, measLo=B, measHi=C, expLo=wExpLo($C702), expHi=wExpHi($C703)
RecordResult:
    PUSH HL
    CALL LoadPtr
    LD A, D
    LD [HL+], A
    ; compare meas vs exp
    LD A, [$C702]
    CP B
    JR NZ, .fail
    LD A, [$C703]
    CP C
    JR NZ, .fail
    LD A, 1
    JR .store
.fail:
    XOR A
.store:
    LD [HL+], A
    LD A, B
    LD [HL+], A
    LD A, C
    LD [HL+], A
    LD A, [$C702]
    LD [HL+], A
    LD A, [$C703]
    LD [HL+], A
    CALL SavePtr
    LD A, [MAIL_COUNT]
    INC A
    LD [MAIL_COUNT], A
    POP HL
    RET

MACRO EXPECT
    LD A, \1
    LD [$C702], A
    LD A, \2
    LD [$C703], A
    LD D, \3
    CALL RecordResult
ENDM

RunAllTests:
    ; Reset mailbox pointer and count
    XOR A
    LD [MAIL_COUNT], A
    LD HL, MAIL_RECORDS
    CALL SavePtr

    ; ===== CPU TESTS =====

    ; Test 1: ADD8_HALF_CARRY ($0F + $01 -> A=$10, F=$20)
    LD A, $0F
    ADD A, $01
    LD B, A
    PUSH AF
    POP DE
    LD C, E
    EXPECT $10, $20, 1

    ; Test 2: SUB8_HALF_BORROW ($10 - $01 -> A=$0F, F=$60)
    LD A, $10
    SUB A, $01
    LD B, A
    PUSH AF
    POP DE
    LD C, E
    EXPECT $0F, $60, 2

    ; Test 3: ADD_HL_FLAGS (Z=1 preserved, HL=$0FFF+$0001=$1000, F=$A0)
    XOR A           ; Z=1
    LD HL, $0FFF
    LD BC, $0001
    ADD HL, BC
    PUSH AF
    POP DE
    LD B, H         ; $10 (high byte of result, $1000)
    LD C, E         ; F = $A0 (Z=1, N=0, H=1, C=0)
    EXPECT $10, $A0, 3

    ; Test 4: ADD_SP_E8_FLAGS (SP=$D8F8 + $08 -> SP=$D900, F=$30)
    LD SP, $D8F8
    ADD SP, $08
    PUSH AF
    POP DE
    LD HL, 0
    ADD HL, SP
    LD SP, $DFFF
    LD B, L         ; $00
    LD C, E         ; F = $30 (H=1, C=1)
    EXPECT $00, $30, 4

    ; Test 5: ADD_SP_NEG_FLAGS (SP=$D900 + (-1) -> SP=$D8FF, F=$00)
    LD SP, $D900
    ADD SP, -1
    PUSH AF
    POP DE
    LD HL, 0
    ADD HL, SP
    LD SP, $DFFF
    LD B, L         ; $FF
    LD C, E         ; F = $00 (no bit-3 or bit-7 carry!)
    EXPECT $FF, $00, 5

    ; Test 6: DAA_ADD_BCD ($19 + $28 -> DAA -> A=$47, F=$00)
    LD A, $19
    ADD A, $28
    DAA
    LD B, A
    PUSH AF
    POP DE
    LD C, E
    EXPECT $47, $00, 6

    ; Test 7: DAA_ADD_CARRY ($99 + $01 -> DAA -> A=$00, F=$90)
    LD A, $99
    ADD A, $01
    DAA
    LD B, A
    PUSH AF
    POP DE
    LD C, E
    EXPECT $00, $90, 7

    ; Test 8: DAA_SUB_BCD ($41 - $08 -> DAA -> A=$33, F=$40)
    LD A, $41
    SUB A, $08
    DAA
    LD B, A
    PUSH AF
    POP DE
    LD C, E
    EXPECT $33, $40, 8

    ; Test 9: RLA_Z_ZERO (A=$00, C=0: RLA -> F=$00; CB RL A -> F=$80)
    XOR A           ; A=0, Z=1, C=0
    RLA
    PUSH AF
    POP DE
    LD B, E         ; $00 (Z cleared!)
    XOR A           ; A=0, Z=1, C=0
    RL A
    PUSH AF
    POP DE
    LD C, E         ; $80 (Z set!)
    EXPECT $00, $80, 9

    ; Test 10: F_LOWER_NIBBLE_ZERO (POP AF masks low 4 bits to 0)
    LD BC, $12FF
    PUSH BC
    POP AF
    PUSH AF
    POP BC
    LD B, B
    EXPECT $12, $F0, 10

    ; Test 11: INC_HL_MEM_FLAGS (INC [$C100]=$FF with C=1 -> mem=$00, F=$B0)
    LD HL, $C100
    LD [HL], $FF
    SCF
    INC [HL]
    PUSH AF
    POP DE
    LD B, [HL]      ; $00
    LD C, E         ; $B0 (Z=1, N=0, H=1, C=1)
    EXPECT $00, $B0, 11

    ; Test 12: BIT_SWAP_CB (SWAP $3C -> $C3; BIT 7 -> Z=0, H=1, N=0, C preserved=0)
    SCF
    CCF
    LD A, $3C
    SWAP A
    LD B, A         ; $C3
    BIT 7, A
    PUSH AF
    POP DE
    LD C, E         ; $20 (H=1, Z=0, N=0, C=0)
    EXPECT $C3, $20, 12

    ; ===== INTERRUPT & HALT BUG TESTS =====

    ; Test 13: EI_DELAY_1_INSTR
    ; With IME=0 and pending timer IRQ, EI; LD B, $42; LD C, $99
    ; ISR must observe B=$42 and C=$00 (fires AFTER 1 instruction, not immediately).
    DI
    XOR A
    LD [ISR_COUNT], A
    LD [ISR_LOG_B], A
    LD [ISR_LOG_C], A
    LD B, $00
    LD C, $00
    LD A, $04
    LDH [rIE], A
    LDH [rIF], A
    EI
    LD B, $42
    LD C, $99
    DI
    XOR A
    LDH [rIE], A
    LDH [rIF], A
    LD A, [ISR_LOG_B]
    LD B, A
    LD A, [ISR_LOG_C]
    LD C, A
    EXPECT $42, $00, 13

    ; Test 14: EI_DI_CANCEL (EI; DI cancels pending interrupt before IME turns on)
    DI
    XOR A
    LD [ISR_COUNT], A
    LD A, $04
    LDH [rIE], A
    LDH [rIF], A
    EI
    DI
    NOP
    LD A, [ISR_COUNT]
    LD B, A         ; $00
    LDH A, [rIF]
    AND $04
    LD C, A         ; $04 (still pending!)
    XOR A
    LDH [rIE], A
    LDH [rIF], A
    EXPECT $00, $04, 14

    ; Test 15: HALT_BUG_REPEAT (IME=0, IE&IF != 0 -> HALT fails to advance PC on next fetch -> INC B runs twice!)
    DI
    LD B, 0
    LD A, $04
    LDH [rIE], A
    LDH [rIF], A
    HALT
    INC B
    NOP
    XOR A
    LDH [rIE], A
    LDH [rIF], A
    LD C, 0
    EXPECT $02, $00, 15

    ; Test 16: HALT_WAKE_NO_IME (IME=0, timer fires -> wakes from HALT without calling ISR)
    DI
    XOR A
    LD [ISR_COUNT], A
    LDH [rIF], A
    LDH [rTMA], A
    LD A, $FC
    LDH [rTIMA], A
    LDH [rDIV], A
    LD A, $04
    LDH [rIE], A
    LD A, $05       ; fast timer (16 T-cycles)
    LDH [rTAC], A
    HALT
    XOR A
    LDH [rTAC], A
    LDH A, [rIF]
    AND $04
    LD B, A         ; $04 (timer flag set)
    LD A, [ISR_COUNT]
    LD C, A         ; $00 (ISR NOT invoked)
    XOR A
    LDH [rIE], A
    LDH [rIF], A
    EXPECT $04, $00, 16

    ; Test 17: IRQ_PRIORITY_ORDER (VBlank + Timer both pending -> VBlank runs first)
    DI
    XOR A
    LD [ISR_COUNT], A
    LD [ISR_FIRST], A
    LD A, $05       ; IE = VBlank | Timer
    LDH [rIE], A
    LDH [rIF], A    ; IF = VBlank | Timer
    EI
    NOP             ; VBlank ($40) dispatched first
    NOP             ; Timer ($50) dispatched next
    DI
    XOR A
    LDH [rIE], A
    LDH [rIF], A
    LD A, [ISR_FIRST]
    LD B, A         ; $01 (VBlank)
    LD A, [ISR_COUNT]
    LD C, A         ; $02 (both ran)
    EXPECT $01, $02, 17

    ; ===== TIMER TESTS =====

    ; Test 18: TIMER_TAC_4096_RATE (1024 T-cycles/tick; wait 2048 T-cycles -> TIMA=2)
    ; Reset DIV BEFORE enabling TAC so we don't trigger a falling-edge glitch!
    DI
    XOR A
    LDH [rTAC], A
    LDH [rTIMA], A
    LDH [rTMA], A
    LDH [rIF], A
    LDH [rDIV], A   ; div=0 before timer enable
    LD A, $04       ; enable 4096 Hz (bit 9)
    LDH [rTAC], A   ; div=8 when TAC written (bit 9=0)
    ; Sync cleanly by resetting DIV again while bit 9 is 0 (no glitch)
    LDH [rDIV], A   ; div=0 at T=0; rest of writeM = +4T
    ; Need T=2048..2052 at readM of LDH A, [rTIMA] (fetch=4 + imm=4 = 8T before read)
    ; Loop: LD B, N (8T) + [DEC B (4T) + JR NZ (12T)]*(N-1) + DEC B (4T) + JR NZ not taken (8T)
    ; = 16*N + 4 T-cycles. For N=127: 2036 T-cycles -> 4 + 2036 + 8 = 2048 T-cycles!
    LD B, 127
.wait2048:
    DEC B
    JR NZ, .wait2048
    LDH A, [rTIMA]  ; reads at T=2048!
    LD B, A         ; expected 2
    XOR A
    LDH [rTAC], A
    LD C, 0
    EXPECT $02, $00, 18

    ; Test 19: TIMER_DIV_RESET_GLITCH
    ; TAC=$05 (bit 3, 16 T-cycles). Preload HL=rDIV and reset DIV while timer is off!
    DI
    XOR A
    LDH [rTAC], A
    LDH [rTIMA], A
    LD HL, rDIV
    LDH [rDIV], A   ; div=0 (bit 3=0)
    LD A, $05
    LDH [rTAC], A   ; div=4 -> +4T=8 (bit 3=1!)
    ; Next: LD [HL], A -> M1 fetch (8->12, bit 3=1), M2 write [$FF04] at T=12 resets div 12->0 -> falling edge!
    LD [HL], A      ; triggers 1->0 edge glitch -> TIMA becomes 1!
    LDH A, [rTIMA]  ; expected 1
    LD B, A
    XOR A
    LDH [rTAC], A
    LD C, 0
    EXPECT $01, $00, 19

    ; Test 20: TIMER_OVERFLOW_DELAY
    ; TAC=$05 (falling edge every 16 T-cycles: div 15->16).
    ; Reset DIV while timer is off so enabling TAC at div=4 causes zero glitch!
    DI
    XOR A
    LDH [rTAC], A
    LDH [rIF], A
    LD A, $5A
    LDH [rTMA], A
    LD A, $FF
    LDH [rTIMA], A
    LD HL, rTIMA
    LDH [rDIV], A   ; div=0 -> +4T=4 (bit 3=0)
    LD A, $05
    LDH [rTAC], A   ; M1(4->8), M2(8->12), M3 write TAC at T=12 (wait: bit 3=1 at 12, then +4T -> div=16, bit 3=0!)
    ; Wait: trace carefully!
    ;   LDH [rDIV], A write at T=0 -> +4T (div=4)
    ;   LD A, $05 (8T): div 4 -> 12 (bit 3=1)
    ;   LDH [rTAC], A: M1(12->16), M2(16->20), M3 write TAC at T=20 (bit 3=0 -> prev=0!), +4T (div=24, bit 3=1!)
    ; Wait — even cleaner: use LD [DE], A where DE=rTAC!
    ;   LDH [rDIV], A -> write at T=0, +4T (div=4)
    ;   LD [DE], A (8T): M1(4->8), M2 write TAC=$05 at T=8 (div=8 -> bit 3=1!), +4T (div=12)
    ;   Next instr LD B, [HL] (8T): M1(12->16, bit 3 falls 1->0 -> TIMA=$00, overflowDelay=4!)
    ;                              M2 reads TIMA at T=16 -> $00! +4T reloads TIMA=$5A & IF.2=1!
    ;   Next instr LD C, [HL] (8T): M2 reads TIMA -> $5A!
    XOR A
    LDH [rTAC], A
    LDH [rIF], A
    LD A, $FF
    LDH [rTIMA], A
    LD DE, rTAC
    LD A, $05
    LDH [rDIV], A   ; div=0 -> +4T (div=4, bit 3=0)
    LD [DE], A      ; M1(4->8), M2 write TAC=$05 at div=8 (prev=1!), +4T (div=12)
    LD B, [HL]      ; M1(12->16: falls 1->0! TIMA=$00, overflowDelay=4!), M2 reads $00, then reloads $5A!
    LD C, [HL]      ; M2 reads $5A!
    XOR A
    LDH [rTAC], A
    LDH [rIF], A
    EXPECT $00, $5A, 20

    ; Test 21: TIMER_WRITE_CANCEL_RELOAD
    ; Exact same cycle timing, except write TIMA=$77 during cycle A (M2 of LD [HL], D)!
    DI
    XOR A
    LDH [rTAC], A
    LDH [rIF], A
    LD A, $5A
    LDH [rTMA], A
    LD A, $FF
    LDH [rTIMA], A
    LD HL, rTIMA
    LD DE, rTAC
    LD D, $00       ; Wait! Don't clobber D! Use C=$77!
    LD C, $77
    LD A, $05
    LDH [rDIV], A   ; div=0 -> +4T (div=4, bit 3=0)
    LD [DE], A      ; M1(4->8), M2 write TAC=$05 at div=8 (prev=1!), +4T (div=12)
    ; Oops, D was part of DE! Use register B for $77 instead!
    NOP
    ; Re-do cleanly using B=$77 and DE=rTAC:
    XOR A
    LDH [rTAC], A
    LDH [rIF], A
    LD A, $FF
    LDH [rTIMA], A
    LD B, $77
    LD A, $05
    LDH [rDIV], A   ; div=0 -> +4T (div=4)
    LD [DE], A      ; M1(4->8), M2 write TAC=$05 at div=8 (prev=1!), +4T (div=12)
    LD [HL], B      ; M1(12->16: falls 1->0! TIMA=$00, overflowDelay=4!), M2 writes $77 cancelling reload & IRQ!
    NOP             ; let another M-cycle pass
    LD B, [HL]      ; should still be $77
    LDH A, [rIF]
    AND $04
    LD C, A         ; should be $00 (IRQ cancelled!)
    XOR A
    LDH [rTAC], A
    LDH [rIF], A
    EXPECT $77, $00, 21

    ; ===== OAM DMA TEST =====

    ; Test 22: OAM_DMA_COPY (160 bytes from $C400 to $FE00 via HRAM DMA routine)
    LD HL, $C400
    LD B, 0
.fillDma:
    LD A, B
    XOR $A5
    LD [HL+], A
    INC B
    LD A, B
    CP 160
    JR NZ, .fillDma

    LD A, $C4
    CALL RunOamDmaHRAM

    ; Verify all 160 bytes match
    LD HL, $FE00
    LD B, 0
    LD C, 0 ; mismatch count
.chkDma:
    LD A, B
    XOR $A5
    CP [HL]
    JR Z, .dmaOk
    INC C
.dmaOk:
    INC HL
    INC B
    LD A, B
    CP 160
    JR NZ, .chkDma
    LD B, C         ; mismatch count = 0
    LD A, [$FE00]
    LD C, A         ; first byte = $A5
    EXPECT $00, $A5, 22

    ; ===== MBC1 TESTS =====

    ; Test 23: MBC1_ROM_BANK_SWITCH (bank 0 write maps to Bank 1; bank 2 maps to Bank 2)
    XOR A
    LD [$2000], A   ; MBC1 quirk: 0 -> Bank 1
    LD A, [$4000]
    LD B, A         ; expected $B1
    LD A, 2
    LD [$2000], A
    LD A, [$4000]
    LD C, A         ; expected $B2
    LD A, 1
    LD [$2000], A
    EXPECT $B1, $B2, 23

    ; Test 24: MBC1_SRAM_ENABLE_RW ($0A enables, $00 blocks writes)
    LD A, $0A
    LD [$0000], A
    LD A, $5C
    LD [$A000], A
    LD A, [$A000]
    LD B, A         ; expected $5C
    XOR A
    LD [$0000], A   ; disable SRAM
    LD A, $99
    LD [$A000], A   ; must be ignored
    LD A, $0A
    LD [$0000], A   ; re-enable
    LD A, [$A000]
    LD C, A         ; expected $5C
    XOR A
    LD [$0000], A
    EXPECT $5C, $5C, 24

    ; ===== PPU MODE, LYC & VISUAL TEST SCENE =====

    CALL SetupPpuTestScene

    ; Turn LCD on (BG+Win+OBJ, tile data $8000, BG map $9800, Win map $9C00)
    LD A, %11110011 ; LCDC=$F3 (LCD on, Win map $9C00, Win on, $8000 unsigned, BG map $9800, 8x8 OBJ, OBJ on, BG on)
    LDH [rLCDC], A

    ; Test 25: PPU_MODE_SEQUENCE (observe modes 2, 3, 0, and 1 -> bitmask $0F)
    LD B, 0
    LD DE, 20000
.modeLoop:
    LDH A, [rSTAT]
    AND $03
    CP 0
    JR NZ, .notM0
    SET 0, B
    JR .nextMode
.notM0:
    CP 1
    JR NZ, .notM1
    SET 1, B
    JR .nextMode
.notM1:
    CP 2
    JR NZ, .notM2
    SET 2, B
    JR .nextMode
.notM2:
    SET 3, B
.nextMode:
    LD A, B
    CP $0F
    JR Z, .allModesSeen
    DEC DE
    LD A, D
    OR E
    JR NZ, .modeLoop
.allModesSeen:
    LD C, 0
    EXPECT $0F, $00, 25

    ; Test 26: PPU_LYC_COINCIDENCE (LYC=42 -> STAT.2=4 at LY=42, STAT.2=0 at LY=43)
    LD A, 42
    LDH [rLYC], A
.waitLy42:
    LDH A, [rLY]
    CP 42
    JR NZ, .waitLy42
    LDH A, [rSTAT]
    AND $04
    LD B, A         ; expected $04
.waitLy43:
    LDH A, [rLY]
    CP 43
    JR NZ, .waitLy43
    LDH A, [rSTAT]
    AND $04
    LD C, A         ; expected $00
    EXPECT $04, $00, 26

    ; Now enable LYC + HBlank STAT interrupts to drive the visual test frame:
    ;   - LY 10: Window ON (line 0 -> color 1)
    ;   - LY 11..14: Window OFF (windowLine must NOT advance!)
    ;   - LY 15: Window ON (line 1 -> color 2!)
    ;   - LY 16: Window OFF
    ;   - LY 79..94 HBlank: toggle SCX between 0 (even next line) and 8 (odd next line)
    CALL WaitVBlankStart
    XOR A
    LD [SCENE_PHASE], A
    LD [FRAME_FLAG], A
    LDH [rSCX], A
    LDH [rSCY], A
    LD A, 10
    LDH [rWY], A
    LD A, 7
    LDH [rWX], A
    LD A, 10
    LDH [rLYC], A
    LD A, $40       ; STAT: LYC IRQ ONLY during LY=10..16 so HBlank doesn't cause STAT blocking!
    LDH [rSTAT], A
    XOR A
    LDH [rIF], A
    LD A, $03       ; IE: VBlank + STAT
    LDH [rIE], A
    EI

    ; Let 2 complete frames render cleanly so frameBuffer has the exact visual scene!
.waitF1:
    LD A, [FRAME_FLAG]
    CP 2
    JR C, .waitF1

    ; Mark mailbox DONE so host reads all 26 ROM checks + 5 PPU framebuffer checks!
    LD A, 'G'
    LD [MAILBOX+0], A
    LD A, 'B'
    LD [MAILBOX+1], A
    LD A, 'O'
    LD [MAILBOX+2], A
    LD A, 'K'
    LD [MAILBOX+3], A

    ; Keep looping cleanly with interrupts enabled so the test scene stays crisp on screen!
.forever:
    HALT
    JR .forever

WaitVBlankOrOff:
    LDH A, [rLCDC]
    AND $80
    RET Z
WaitVBlankStart:
.w:
    LDH A, [rLY]
    CP 144
    JR C, .w
    RET

CopyDmaRoutine:
    LD HL, DmaRoutineSrc
    LD DE, $FF80
    LD B, DmaRoutineEnd - DmaRoutineSrc
.cp:
    LD A, [HL+]
    LD [DE], A
    INC DE
    DEC B
    JR NZ, .cp
    RET

DmaRoutineSrc:
    LDH [rDMA], A
    LD A, 40
.wait:
    DEC A
    JR NZ, .wait
    RET
DmaRoutineEnd:
DEF RunOamDmaHRAM EQU $FF80

SetupPpuTestScene:
    ; Identity palettes: 0->0, 1->1, 2->2, 3->3
    LD A, $E4
    LDH [rBGP], A
    LDH [rOBP0], A
    LDH [rOBP1], A

    ; Clear VRAM ($8000-$9FFF)
    LD HL, $8000
    LD BC, $2000
.clrV:
    XOR A
    LD [HL+], A
    DEC BC
    LD A, B
    OR C
    JR NZ, .clrV

    ; Tile 0: solid color 0 (already cleared)
    ; Tile 1 (Window line counter test):
    ;   row 0 = color 1, row 1 = color 2, rows 2..7 = color 3
    LD HL, $8010
    DB $00 ; placeholder? No, write code!
    REPT 0
    ENDR
    LD A, $FF
    LD [HL+], A
    XOR A
    LD [HL+], A     ; row 0: color 1
    XOR A
    LD [HL+], A
    LD A, $FF
    LD [HL+], A     ; row 1: color 2
    LD B, 6
.t1Rest:
    LD A, $FF
    LD [HL+], A
    LD [HL+], A     ; rows 2..7: color 3
    DEC B
    JR NZ, .t1Rest

    ; Tile 10 ($80A0): solid color 1
    LD HL, $80A0
    LD B, 8
.t10:
    LD A, $FF
    LD [HL+], A
    XOR A
    LD [HL+], A
    DEC B
    JR NZ, .t10

    ; Tile 11 ($80B0): solid color 2
    LD HL, $80B0
    LD B, 8
.t11:
    XOR A
    LD [HL+], A
    LD A, $FF
    LD [HL+], A
    DEC B
    JR NZ, .t11

    ; Tile 12 ($80C0): solid color 3
    LD HL, $80C0
    LD B, 8
.t12:
    LD A, $FF
    LD [HL+], A
    LD [HL+], A
    DEC B
    JR NZ, .t12

    ; Tile 13 ($80D0): transparent color 0 in row 0, col 0; rest color 1
    LD HL, $80D0
    LD A, $7F
    LD [HL+], A
    XOR A
    LD [HL+], A
    LD B, 7
.t13:
    LD A, $FF
    LD [HL+], A
    XOR A
    LD [HL+], A
    DEC B
    JR NZ, .t13

    ; Window tilemap ($9C00): fill top 4 rows with Tile 1
    LD HL, $9C00
    LD B, 128
    LD A, 1
.winFill:
    LD [HL+], A
    DEC B
    JR NZ, .winFill

    ; BG tilemap ($9800):
    ;   Rows 10..11 (LY 80..95): alternating Tile 0 and Tile 12 for SCX raster test!
    LD HL, $9800 + 10 * 32
    LD C, 2
.rasRow:
    LD B, 16
.rasCol:
    XOR A
    LD [HL+], A
    LD A, 12
    LD [HL+], A
    DEC B
    JR NZ, .rasCol
    DEC C
    JR NZ, .rasRow

    ;   Row 12 (LY 96..103): col 2 = Tile 10 (color 1) for BG-over-OBJ test!
    LD A, 10
    LD [$9800 + 12 * 32 + 2], A

    ; Clear OAM buffer at $C500
    LD HL, $C500
    LD B, 160
    XOR A
.clrOam:
    LD [HL+], A
    DEC B
    JR NZ, .clrOam

    ; Sprite Priority test at LY=40..47:
    ;   OAM #0: Y=56, X=56 (screen 48..55), Tile 10 (color 1)
    ;   OAM #1: Y=56, X=54 (screen 46..53), Tile 11 (color 2) -> smaller X wins at screen x=48!
    ;   OAM #2: Y=56, X=80 (screen 72..79), Tile 12 (color 3) -> lower OAM wins at screen x=72!
    ;   OAM #3: Y=56, X=80 (screen 72..79), Tile 10 (color 1)
    ;   OAM #4: Y=56, X=104 (screen 96..103), Tile 13 (color 0 at pixel 0, color 1 elsewhere)
    ;   OAM #5: Y=56, X=104 (screen 96..103), Tile 12 (color 3) -> shows through OAM #4's transparent pixel (96,40)!
    LD HL, $C500
    LD [HL], 56
    INC L
    LD [HL], 56
    INC L
    LD [HL], 10
    INC L
    LD [HL], 0
    INC L

    LD [HL], 56
    INC L
    LD [HL], 54
    INC L
    LD [HL], 11
    INC L
    LD [HL], 0
    INC L

    LD [HL], 56
    INC L
    LD [HL], 80
    INC L
    LD [HL], 12
    INC L
    LD [HL], 0
    INC L

    LD [HL], 56
    INC L
    LD [HL], 80
    INC L
    LD [HL], 10
    INC L
    LD [HL], 0
    INC L

    LD [HL], 56
    INC L
    LD [HL], 104
    INC L
    LD [HL], 13
    INC L
    LD [HL], 0
    INC L

    LD [HL], 56
    INC L
    LD [HL], 104
    INC L
    LD [HL], 12
    INC L
    LD [HL], 0
    INC L

    ; 10-sprite-per-line limit test at LY=60..67:
    ;   OAM #6..#17: 12 sprites at Y=76, X=8,16,24,...,96 (screen x=0,8,...,88), Tile 12 (color 3)
    LD D, 8
    LD B, 12
.limLoop:
    LD [HL], 76
    INC L
    LD [HL], D
    INC L
    LD [HL], 12
    INC L
    LD [HL], 0
    INC L
    LD A, D
    ADD A, 8
    LD D, A
    DEC B
    JR NZ, .limLoop

    ; BG-over-OBJ test at LY=100 (row 12, col 2 = x=16..23 is color 1; col 3 = x=24..31 is color 0)
    ;   OAM #18: Y=112 (96+16), X=28 (screen 20..27), Tile 12 (color 3), flags=$80 (behind BG 1..3)
    LD [HL], 112
    INC L
    LD [HL], 28
    INC L
    LD [HL], 12
    INC L
    LD [HL], $80
    INC L

    ; Copy $C500-$C59F into OAM ($FE00-$FE9F) using OAM DMA
    LD A, $C5
    CALL RunOamDmaHRAM

    ; Initialize visual screen registers
    LD A, 10
    LDH [rWY], A
    LD A, 7
    LDH [rWX], A
    RET

; Interrupt handlers
VBlankISR:
    PUSH AF
    LD A, [ISR_FIRST]
    OR A
    JR NZ, .hasFirst
    LD A, $01
    LD [ISR_FIRST], A
.hasFirst:
    LD A, [ISR_COUNT]
    INC A
    LD [ISR_COUNT], A
    LD A, [FRAME_FLAG]
    INC A
    LD [FRAME_FLAG], A
    ; Reset window & SCX for next frame, and restore LYC-only STAT IRQ
    XOR A
    LDH [rSCX], A
    LDH [rSCY], A
    LD A, 10
    LDH [rLYC], A
    LD A, $40
    LDH [rSTAT], A
    LDH A, [rLCDC]
    OR $20          ; ensure Window enabled for LY=10 check
    LDH [rLCDC], A
    POP AF
    RETI

StatISR:
    PUSH AF
    LDH A, [rSTAT]
    AND $03
    CP 0
    JR Z, .hblank

    ; LYC transition handler for Window line counter test.
    ; Always wait for Mode 0 (HBlank) of the current line before toggling LCDC.5
    ; so changes apply cleanly to the very start (x=0) of the NEXT scanline!
    LDH A, [rLY]
    CP 10
    JR NZ, .chk14
    ; Wait for HBlank of LY=10, then turn Window OFF for LY=11..14
.w10hb:
    LDH A, [rSTAT]
    AND $03
    JR NZ, .w10hb
    LDH A, [rLCDC]
    AND $DF
    LDH [rLCDC], A
    LD A, 14
    LDH [rLYC], A
    JR .done

.chk14:
    CP 14
    JR NZ, .chk15
    ; Wait for HBlank of LY=14, then re-enable Window for LY=15 (must render row 1 = color 2!)
.w14hb:
    LDH A, [rSTAT]
    AND $03
    JR NZ, .w14hb
    LDH A, [rLCDC]
    OR $20
    LDH [rLCDC], A
    LD A, 15
    LDH [rLYC], A
    JR .done

.chk15:
    ; Wait for HBlank of LY=15, then turn Window OFF and switch to HBlank IRQ for raster test!
.w15hb:
    LDH A, [rSTAT]
    AND $03
    JR NZ, .w15hb
    LDH A, [rLCDC]
    AND $DF
    LDH [rLCDC], A
    LD A, 200
    LDH [rLYC], A
    LD A, $08       ; HBlank IRQ only (no STAT blocking!)
    LDH [rSTAT], A
    JR .done

.hblank:
    ; Mid-scanline SCX raster wave on LY=79..94 (takes effect on next line LY=80..95)
    LDH A, [rLY]
    CP 79
    JR C, .done
    CP 95
    JR Z, .resetScx
    JR NC, .done
    INC A           ; next line
    AND $01
    JR Z, .even
    LD A, 8
    LDH [rSCX], A
    JR .done
.resetScx:
.even:
    XOR A
    LDH [rSCX], A
.done:
    POP AF
    RETI

TimerISR:
    PUSH AF
    LD A, [ISR_FIRST]
    OR A
    JR NZ, .tHasFirst
    LD A, $04
    LD [ISR_FIRST], A
.tHasFirst:
    LD A, [ISR_COUNT]
    INC A
    LD [ISR_COUNT], A
    LD A, B
    LD [ISR_LOG_B], A
    LD A, C
    LD [ISR_LOG_C], A
    POP AF
    RETI
