;@ p0,0 | 01 | 배경 타일 | tile 0의 low plane만 FF, BGP는 항등 매핑
;@ p80,0 | 02 | 윈도 시작 | WX=87에서 실제 첫 픽셀은 87-7=80, 윈도 타일 첫 행 색은 2
;@ p80,4 | 01 | 윈도 숨김 | WX=167이면 화면에 윈도 픽셀 없음
;@ p80,9 | 03 | 윈도 내부 Y | 1~8줄은 WX=167로 숨김. 9줄에서 두 번째 윈도 행의 색 3 출력
;@ p28,16 | 03 | OBJ X 우선 | 먼저 등록한 OAM의 X가 더 크므로 겹친 위치에서 작은 X의 색 3 우선
;@ p50,16 | 02 | OBJ 동률 | 같은 X에서 OAM 번호가 낮은 타일 색 2 우선
;@ p70,16 | 01 | OBJ와 BG | 속성 bit 7은 BG 색 번호가 0이 아니면 OBJ를 가림
;@ p100,24 | 01 | 한 줄 10개 | X=0인 10개도 검색 한도를 소비하므로 11번째 OBJ는 표시 안 됨
;@ p20,32 | 01 | 중간 스크롤 전 | 타일 열 2는 SCX=0에서 짝수 열, 색 1
;@ p132,32 | 02 | 중간 스크롤 후 | 같은 줄 도중 SCX=8로 변경. 열 16이 17로 이동해 색 2
SECTION "entry",ROM0[$100]
  jp Start
SECTION "test",ROM0[$150]
Start:
  di
  xor a
  ldh [$40],a
  ld a,$e4
  ldh [$47],a
  ldh [$48],a
  ld hl,Tiles
  ld de,$8000
  ld b,64
  call Copy
  ld hl,Sprites
  ld de,$fe00
  ld b,64
  call Copy
  ld hl,$9c00
  ld [hl],1
  ld hl,$9881
  ld b,10
.odd:
  ld a,2
  ld [hl+],a
  inc hl
  dec b
  jr nz,.odd
  ld a,87
  ldh [$4b],a
  ld a,$f3
  ldh [$40],a
  ds 70,0
  ld a,167
  ldh [$4b],a
  ld a,8
  call Sync
  ds 64,0
  ld a,87
  ldh [$4b],a
  ld a,10
  call Sync
  ld a,167
  ldh [$4b],a
  ld a,32
  call Sync
  ds 22,0
  ld a,8
  ldh [$43],a
  ld a,144
  call Sync
  ld a,$42
  ld [$cfff],a
  halt
Sync:
  ld c,a
.loop:
  ldh a,[$44]
  cp c
  jr nz,.loop
  ret
Copy:
  ld a,[hl+]
  ld [de],a
  inc de
  dec b
  jr nz,Copy
  ret
Tiles:
  dw $00ff,$00ff,$00ff,$00ff,$00ff,$00ff,$00ff,$00ff
  dw $ff00,$ffff
  ds 12,0
  dw $ff00,$ff00,$ff00,$ff00,$ff00,$ff00,$ff00,$ff00
  ds 16,255
Sprites:
  db 32,36,2,0, 32,33,3,0
  db 32,58,2,0, 32,58,3,0
  db 32,78,3,128
  db 40,0,3,0, 40,0,3,0, 40,0,3,0, 40,0,3,0, 40,0,3,0
  db 40,0,3,0, 40,0,3,0, 40,0,3,0, 40,0,3,0, 40,0,3,0
  db 40,108,3,0
