;@ c000 | 01 b0 00 13 00 d8 01 4d ff fe | 부팅 직후 | DMG 시작값 AF=01B0, BC=0013, DE=00D8, HL=014D, SP=FFFE
;@ c010 | 10 20 | ADD 하프 캐리 | 0F+01은 하위 4비트에서만 캐리가 나므로 H=1
;@ c012 | 00 b0 | ADC 캐리 | FF+00+C는 100이므로 Z·H·C가 모두 1
;@ c014 | ff 70 | SBC 빌림 | 00에서 캐리 1을 빼면 하위 4비트와 8비트 모두 빌림
;@ c016 | 83 00 | DAA 덧셈 | BCD 45+38=83. 이진 합 7D에 06 보정
;@ c018 | 01 10 | DAA 자리 올림 | 99+02=101이므로 BCD 결과는 01, 캐리 1
;@ c01a | 29 40 | DAA 뺄셈 | 45-16=29. 하위 자리 빌림으로 이진 차 2F에서 6을 빼고 N 유지
;@ c01c | 80 20 10 00 | ADD HL | 0FFF+0001에서 bit 11만 올림. A와 기존 Z 유지
;@ c020 | 00 00 ff fe | LD HL,SP-2 | SP=0. 음수 오프셋 FE를 더해도 하위 니블·바이트 올림 없음
;@ c024 | 00 30 00 01 | ADD SP,+3 | FFFE+03에서 니블과 바이트 캐리가 모두 발생
;@ c028 | 03 10 03 b0 30 00 18 00 | CB 메모리 | 81 순환 왼쪽은 03, bit 7은 0, SWAP 후 30, SRA 후 18
;@ c030 | 00 10 00 90 | 회전 Z 차이 | 80을 왼쪽으로 밀면 0. RLA는 Z를 지우고 CB RL은 Z 설정
;@ c034 | a5 f0 | POP AF | F 하위 네 비트는 기록 불가
;@ c036 | 02 | 조건 분기와 스택 | CP가 같으면 NZ 미실행, Z CALL과 RST가 각각 B를 한 번씩 증가
MACRO capture
  push af
  pop de
  ld a,d
  ld [hl+],a
  ld a,e
  ld [hl+],a
ENDM
SECTION "RST",ROM0[$28]
  inc b
  ret
SECTION "entry",ROM0[$100]
  jp Start
SECTION "test",ROM0[$150]
Start:
  di
  ld [$c008],sp
  push hl
  push de
  push bc
  push af
  ld hl,$c000
  ld b,4
.init:
  pop de
  ld a,d
  ld [hl+],a
  ld a,e
  ld [hl+],a
  dec b
  jr nz,.init
  ld a,[$c008]
  ld b,a
  ld a,[$c009]
  ld [hl+],a
  ld [hl],b
  ld hl,$c010
  ld a,$0f
  add a,1
  capture
  scf
  ld a,$ff
  adc a,0
  capture
  ld a,0
  sbc a,0
  capture
  ld a,$45
  add a,$38
  daa
  capture
  ld a,$99
  add a,2
  daa
  capture
  ld a,$45
  sub $16
  daa
  capture
  ld hl,$0fff
  ld bc,1
  ld a,$80
  add hl,bc
  ld b,h
  ld c,l
  ld hl,$c01c
  capture
  ld [hl],b
  inc hl
  ld [hl],c
  xor a
  ld sp,0
  ld hl,sp-2
  ld b,h
  ld c,l
  ld sp,$fffe
  ld hl,$c020
  capture
  ld [hl],b
  inc hl
  ld [hl],c
  inc hl
  xor a
  add sp,3
  ld [$c026],sp
  ld sp,$fffe
  capture
  ld a,[$c026]
  ld b,a
  ld a,[$c027]
  ld [hl+],a
  ld [hl],b
  ld hl,$c100
  ld [hl],$81
  rlc [hl]
  ld a,[hl]
  ld hl,$c028
  capture
  ld a,3
  bit 7,a
  capture
  ld a,3
  swap a
  capture
  ld a,$30
  sra a
  capture
  and a
  ld a,$80
  rla
  capture
  and a
  ld a,$80
  rl a
  capture
  ld de,$a5ff
  push de
  pop af
  capture
  ld b,0
  cp a
  call nz,IncB
  call z,IncB
  rst $28
  ld [hl],b
  ld a,$42
  ld [$cfff],a
  halt
IncB:
  inc b
  ret
