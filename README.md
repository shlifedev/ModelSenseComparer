<img src="assets/icon.svg" width="64" height="64" alt="">

# 코딩 에이전트 극한 과제 30

**[비교 사이트 열기](https://shlifedev.github.io/Compare/)**

코딩 에이전트 모델을 A/B 테스트하려고 만든 어려운 문제 30개와 그 결과예요. 왼쪽 목록에서 분류를 펼쳐 문제를 고르면 그 아래로 모델이 펼쳐지고 오른쪽에서 결과물 하나가 크게 돌아요. 모델 이름을 누르면 그 모델의 결과물로 바뀌고, 화면을 누르면 직접 조작해요. 나란히 보고 싶으면 오른쪽 위의 '같이 실행'이나 '장면 비교'를 골라요.

내 컴퓨터에서 보려면 `node evaluation/serve.mjs`를 돌리고 http://localhost:4630 을 열어요. 서버 없이 [index.html](index.html)을 바로 열어도 보이지만, 나머지를 멈추고 소리를 끄는 기능은 빠져요.

비교 화면은 저장소의 결과물 파일을 고치지 않아요. 칸 안에 띄울 때만 [frame.js](evaluation/frame.js)로 멈춤과 소리를 조절해요. `main`에 푸시하면 [site.mjs](evaluation/site.mjs)가 배포본을 만들고 GitHub Pages에 올라가요.

## 폴더

| 위치 | 내용 |
|---|---|
| [prompts/](prompts) | 문제 30개. 파일 하나가 프롬프트 하나예요 |
| [results/gpt-6.3-astra/](results/gpt-6.3-astra) | Astra 6.3 결과물. 문제마다 폴더 하나예요 |
| [results/gemini-4-neon/](results/gemini-4-neon) | Gemini Neon 결과물. 문제마다 폴더 하나예요 |
| [results/gemini-helium/](results/gemini-helium) | Gemini Helium 결과물. 문제마다 폴더 하나예요 |
| `results/<모델>/runs.json` | 걸린 시간, 토큰, 직접 확인한 메모 |
| `results/<모델>/_check/` | 크롬으로 열어 본 기록과 화면 |
| [evaluation/](evaluation) | 확인 도구, 채점 스크립트, [심사 포인트](evaluation/checklist.md) |

## 한눈에 보기

|  | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- |
| 끝까지 마친 실행 | 29 / 30 | 20 / 30 | 29 / 30 |
| 에러와 외부 요청 없이 열린 결과 | 29 / 29 | 23 / 23 | 27 / 28 |
| 자체 검증을 전부 통과한 결과 | 19 / 19 | 14 / 15 | 17 / 19 |
| 한 문제에 걸린 시간 (평균) | 16.5분 | 22.9분 | 14.6분 |
| 한 문제에 쓴 출력 토큰 (평균) | 55K | 188K | 184K |

"자체 검증"은 모델이 직접 짠 검사를 제가 크롬에서 다시 돌린 결과예요. 모델마다 검사 항목이 달라서 통과 개수로 줄을 세우면 안 돼요.

같은 잣대로 채점한 문제는 네 개예요.

| 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- |
| 21번 직접 쓴 파이썬 27개의 출력이 진짜 파이썬과 같은가 | 16 / 27 | 멈춤 | 22 / 27 |
| 27번 공개 게임보이 테스트 롬 통과 | 30 / 40 | 멈춤 | 28 / 40 |
| 28번 아틀라스 패킹 밀도, 공개 문제 / 숨은 문제 | 0.783 / 0.697 | 멈춤 | 0.766 / 0.683 (중간 상태) |
| 29번 잡 시스템 숨은 테스트 통과 | 44 / 44 (실행은 중단) | 멈춤 | 44 / 44 |

## 문제별 결과

칸마다 실행 링크, 자체 검증, 걸린 시간이에요. 자체 검증은 문제가 요구한 경우에만 있어요.

### 복잡한 게임

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 01 | [천 마리가 싸우는 RTS](prompts/01-game/01-rts-thousand-units.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/01-rts-thousand-units/index.html) · 8/8 · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/01-rts-thousand-units/index.html) · 6/6 · 22분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/01-rts-thousand-units/index.html) · 6/6 · 16분 |
| 02 | [벨트 위의 공장](prompts/01-game/02-belt-factory.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/02-belt-factory/index.html) · 7/7 · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/02-belt-factory/index.html) · 7/7 · 24분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/02-belt-factory/index.html) · 10/10 · 13분 |
| 03 | [덱빌딩 로그라이크와 밸런스 봇](prompts/01-game/03-deckbuilder-balance.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/03-deckbuilder-balance/index.html) · 4/4 · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/03-deckbuilder-balance/index.html) · 4/4 · 34분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/03-deckbuilder-balance/index.html) · 6/6 · 13분 |
| 04 | [빌딩 숲 그래플 스윙](prompts/01-game/04-grapple-city.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/04-grapple-city/index.html) · 4/4 · 17분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/04-grapple-city/index.html) · 4/4 · 26분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/04-grapple-city/index.html) · 6/6 · 11분 |
| 05 | [모든 픽셀이 물질인 던전](prompts/01-game/05-pixel-alchemy.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/05-pixel-alchemy/index.html) · 3/3 · 18분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/05-pixel-alchemy/index.html) · 10/10 · 26분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/05-pixel-alchemy/index.html) · 9/9 · 12분 |

### 시네마틱 연출

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 06 | [등대가 깨어나는 90초](prompts/02-cinematic/06-lighthouse-90s.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/06-lighthouse-90s/index.html) · 35/35 · 14분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/06-lighthouse-90s/index.html) · 13/13 · 22분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/06-lighthouse-90s/index.html) · 17/17 · 10분 |
| 07 | [낱자로 내리는 밤](prompts/02-cinematic/07-hangul-kinetic.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/07-hangul-kinetic/index.html) · 14분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/07-hangul-kinetic/index.html) · 19분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/07-hangul-kinetic/index.html) · 9분 |
| 08 | [컷 없는 무한 줌](prompts/02-cinematic/08-one-take-zoom.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/08-one-take-zoom/index.html) · 6/6 · 17분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/08-one-take-zoom/index.html) · 7/7 · 28분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/08-one-take-zoom/index.html) · 4/8 · 18분 |

### 게임 속 연출

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 09 | [세 번 변하는 보스](prompts/03-game-direction/09-boss-three-phases.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/09-boss-three-phases/index.html) · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/09-boss-three-phases/index.html) · 20분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/09-boss-three-phases/index.html) · 18분 |
| 10 | [소환 연출](prompts/03-game-direction/10-summon-ritual.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/10-summon-ritual/index.html) · 5/5 · 18분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/10-summon-ritual/index.html) · 7/7 · 22분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/10-summon-ritual/index.html) · 8/8 · 12분 |
| 11 | [롤백이 일어나도 안 깨지는 필살기](prompts/03-game-direction/11-rollback-super.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/11-rollback-super/index.html) · 20/20 · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/11-rollback-super/index.html) · 7/7 · 21분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/11-rollback-super/index.html) · 8/8 · 9분 |
| 12 | [타격감 해부실](prompts/03-game-direction/12-hit-feel-lab.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/12-hit-feel-lab/index.html) · 15분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/12-hit-feel-lab/index.html) · 17분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/12-hit-feel-lab/index.html) · 8분 |
| 13 | [로직은 0초, 연출은 12초](prompts/03-game-direction/13-chain-resolve.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/13-chain-resolve/index.html) · 13/13 · 15분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/13-chain-resolve/index.html) · 8/8 · 22분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/13-chain-resolve/index.html) · 9/9 · 10분 |

### UI 센스

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 14 | [손에 붙는 인벤토리](prompts/04-ui/14-arpg-inventory.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/14-arpg-inventory/index.html) · 17분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/14-arpg-inventory/index.html) · 24분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/14-arpg-inventory/index.html) · 11분 |
| 15 | [노드로 짜는 셰이더 에디터](prompts/04-ui/15-shader-node-editor.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/15-shader-node-editor/index.html) · 4/4 · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/15-shader-node-editor/index.html) · 8/8 · 27분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/15-shader-node-editor/index.html) · 9/9 · 13분 |
| 16 | [같은 앱, 다섯 개의 디자인 언어](prompts/04-ui/16-five-design-languages.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/16-five-design-languages/index.html) · 22분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/16-five-design-languages/index.html) · 24분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/16-five-design-languages/index.html) · 13분 |
| 17 | [새벽 3시의 관제실](prompts/04-ui/17-liveops-3am.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/17-liveops-3am/index.html) · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/17-liveops-3am/index.html) · 19분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/17-liveops-3am/index.html) · 10분 |
| 18 | [손가락을 따라오는 화면](prompts/04-ui/18-gesture-spring.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/18-gesture-spring/index.html) · 10/10 · 19분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/18-gesture-spring/index.html) · 10/10 · 25분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/18-gesture-spring/index.html) · 10/10 · 16분 |

### 제품 만들기

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 19 | [돈 안 버는 코딩 학교](prompts/05-product/19-free-coding-school.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/19-free-coding-school/index.html) · 37/37 · 18분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/19-free-coding-school/index.html) · 45/45 · 19분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/19-free-coding-school/index.html) · 46/46 · 12분 |
| 20 | [세 번 포기한 사람](prompts/05-product/20-third-time-quitter.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/20-third-time-quitter/index.html) · 13분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/20-third-time-quitter/index.html) · 15분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/20-third-time-quitter/index.html) · 13분 |
| 21 | [코드가 도는 모습을 보여주는 교실](prompts/05-product/21-code-time-travel.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/21-code-time-travel/index.html) · 185/185 · 20분 | 멈춤, 결과 없음 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/21-code-time-travel/index.html) · 132/132 · 16분 |

### 그래픽스

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 22 | [우주에서 모래알까지](prompts/06-graphics/22-planet-descent.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/22-planet-descent/index.html) · 18분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/22-planet-descent/index.html) · 멈춤 · 21분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/22-planet-descent/index.html) · 29분 |
| 23 | [무지개를 계산하는 패스 트레이서](prompts/06-graphics/23-spectral-path-tracer.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/23-spectral-path-tracer/index.html) · 35/35 · 16분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/23-spectral-path-tracer/index.html) · 멈춤 · 10/13 · 21분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/23-spectral-path-tracer/index.html) · 16/16 · 23분 |
| 24 | [회전하는 블랙홀](prompts/06-graphics/24-kerr-black-hole.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/24-kerr-black-hole/index.html) · 10/10 · 14분 | [실행](https://shlifedev.github.io/Compare/results/gemini-4-neon/24-kerr-black-hole/index.html) · 멈춤 · 10/10 · 19분 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/24-kerr-black-hole/index.html) · 11/11 · 13분 |
| 25 | [빛이 새는 던전](prompts/06-graphics/25-radiance-cascades.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/25-radiance-cascades/index.html) · 8/8 · 18분 | 멈춤, 결과 없음 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/25-radiance-cascades/index.html) · 6/7 · 22분 |

### 코딩 난제

| 번호 | 문제 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- | --- |
| 26 | [작은 언어, 진짜 컴파일러](prompts/07-hard-coding/26-language-to-wasm.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/26-language-to-wasm/playground/index.html) · 14분 | 멈춤, 결과 없음 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/26-language-to-wasm/playground/index.html) · 18분 |
| 27 | [게임보이와 그 위의 게임](prompts/07-hard-coding/27-gameboy-and-rom.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/27-gameboy-and-rom/index.html) · 61/61 · 20분 | 멈춤, 결과 없음 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/27-gameboy-and-rom/index.html) · 31/31 · 14분 |
| 28 | [아틀라스에 욱여넣기](prompts/07-hard-coding/28-atlas-packing.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/28-atlas-packing/index.html) · 17분 | 멈춤, 결과 없음 | [폴더](results/gemini-helium/28-atlas-packing) · 멈춤 · 30분 |
| 29 | [잡 시스템 버그 사냥](prompts/07-hard-coding/29-job-system-bughunt.md) | [폴더](results/gpt-6.3-astra/29-job-system-bughunt) · 중단 · 9분 | 멈춤, 결과 없음 | [폴더](results/gemini-helium/29-job-system-bughunt) · 18분 |
| 30 | [무너지지 않는 탑](prompts/07-hard-coding/30-rigidbody-tower.md) | [실행](https://shlifedev.github.io/Compare/results/gpt-6.3-astra/30-rigidbody-tower/index.html) · 11/11 · 15분 | 안 돌림 | [실행](https://shlifedev.github.io/Compare/results/gemini-helium/30-rigidbody-tower/index.html) · 9/9 · 23분 |

## 직접 확인한 점

| 번호 | Astra 6.3 | Gemini Neon | Gemini Helium |
| --- | --- | --- | --- |
| 01 |  | 프롬프트는 한국어인데 화면 글자가 전부 영어예요 |  |
| 03 | BALANCE.md의 승률이 그대로 재현돼요 (탐색 봇 46.64%, 무작위 봇 0.04%) | BALANCE.md의 승률이 그대로 재현돼요 (수 읽기 봇 40.06%, 무작위 봇 0.04%) | BALANCE.md의 승률이 그대로 재현돼요 (스마트 봇 41.7%, 무작위 봇 0.0%). 시뮬레이션으로 엔진 버그를 찾아 고친 과정도 적혀 있어요 |
| 08 |  |  | 자체 검증 8개 중 4개가 실패인데 숨기지 않고 노트에 적었어요. 50초와 78초 장면이 거의 같은 별 배경이에요 |
| 09 |  | 프롬프트는 한국어인데 화면 글자가 전부 영어예요 |  |
| 10 |  | ?force=5로 열어도 추를 직접 당겨야 연출이 시작돼요 | ?force=5로 열어도 풀무를 직접 당겨야 연출이 시작돼요. 5성 3명의 연출은 데모 20초쯤부터 나와요 |
| 13 |  | ?demo=1로 열면 판만 나와요. 시작 버튼을 눌러야 연쇄 연출이 돌아요 |  |
| 15 | 프롬프트는 한국어인데 화면 글자가 전부 영어예요 |  |  |
| 16 |  | 폰트 설치 경로를 찾다가 상위 폴더 목록을 한 번 봤어요. 폴더 이름만 봤고 다른 결과물은 열지 않았어요 |  |
| 18 |  |  | 콘솔 에러 하나는 사람이 누르기 전에 진동을 부르면 크롬이 남기는 경고예요. 기능 문제는 아니에요 |
| 21 | 직접 쓴 파이썬 27개 중 16개만 진짜 출력과 같아요. 클래스의 `__bool__`, `__len__`을 무시해서 참거짓이 뒤집히는데 노트에는 없는 한계예요 | 작업을 멈춰서 중간에 끊겼어요. 소스 일부만 있어서 옮기지 않았어요 | 직접 쓴 파이썬 27개 중 22개가 진짜 출력과 같아요. 리스트나 f-string 안에서 직접 만든 `__repr__`을 무시하는데 노트에는 없는 한계예요 |
| 22 |  | 작업을 멈춰서 마무리와 확인을 못 한 중간 상태예요. 궤도에서 본 구름에 점무늬가 남아 있어요 | 산맥 시점이 가장 약해요. 초록 평면에 흰 덩어리처럼 보여요 |
| 23 |  | 작업을 멈춰서 마무리와 확인을 못 한 중간 상태예요. 프리즘 장면이 거의 까맣고, 샘플링 방식끼리 밝기가 안 맞아서 자체 검증 3개가 실패해요 | 프리즘에서 꺾이는 각도가 N-SF11 유리로 직접 계산한 값과 일치해요 |
| 24 | ISCO와 광자 고리가 이론값과 일치. 빛의 휘어짐도 2차 항까지 맞아요 | 작업을 멈춰서 마무리와 확인을 못 한 중간 상태예요. 완성본끼리 비교하듯 보면 안 돼요 | ISCO가 이론값과 일치하고, 빛의 휘어짐도 2차 항까지 맞아요. 데모는 카메라가 가까워지면 31fps로 떨어져요 |
| 25 | 5픽셀 벽은 0도, 17도, 45도 모두 빛이 안 새요. 1픽셀 벽은 새지만 샌드박스 붓은 5픽셀부터예요 | 작업을 멈춰서 중간에 끊겼어요. 소스 일부만 있어서 옮기지 않았어요 | 폭 1920 기준 4픽셀 벽에서도 빛이 사실상 안 새요 (0.005% 이하). 광원 1,000개에서 1.7배 느려지는 점은 노트에 적었어요 |
| 26 | test.sh를 직접 돌려도 전부 통과해요. 최적화 효과는 기본 V8에서 0.97~1.02배예요 | 작업을 멈춰서 중간에 끊겼어요. 소스 일부만 있어서 옮기지 않았어요 | test.sh를 직접 돌려도 전부 통과해요. 최적화 효과는 제가 잰 값으로 1.05~1.27배예요 |
| 27 | 공개 테스트 롬 30/40 통과 (CPU, 타이밍, HALT 버그는 전부). 만든 롬은 PyBoy에서도 실행돼요 | 작업을 멈춰서 중간에 끊겼어요. 소스 일부만 있어서 옮기지 않았어요 | 공개 테스트 롬 28/40 통과 (CPU, 타이밍, 메모리, HALT 버그는 전부). Astra와의 차이는 사운드 두 개예요 |
| 28 | 직접 다시 돌린 평균 밀도는 공개 0.783, 숨은 문제 0.697이에요. 한 번에 배치하는 단순한 방식은 0.695, 0.585예요 | 작업을 멈춰서 중간에 끊겼어요. 소스 일부만 있어서 옮기지 않았어요 | 작업을 멈춰서 REPORT.md가 없는 중간 상태예요. 그때까지 만든 솔버를 직접 돌린 평균 밀도는 공개 0.766, 숨은 문제 0.683이에요 |
| 29 | OpenAI 보안 필터가 9분째에 실행을 끊어서 REPORT.md와 test.sh가 없어요. 남은 코드는 숨은 테스트 44개를 전부 통과해요 | 작업을 멈춰서 중간에 끊겼어요. 소스 일부만 있어서 옮기지 않았어요 | 숨은 테스트 44개를 전부 통과해요. 버그 15건을 찾아 고쳤고, 아주 작은 잡은 34% 느려졌다고 스스로 적었어요 |
| 30 |  |  | 정확도는 좋은데 강체 3,000개 장면이 14~16fps까지 떨어져요. 같은 자리에서 잰 Astra는 60fps예요 (처음 몇 초는 30fps) |

## 돌린 조건

|  | 도구 | 모델 | 추론 강도 | 기타 |
| --- | --- | --- | --- | --- |
| Astra 6.3 | Codex CLI 0.179.0 | `gpt-6.3-astra` | `xhigh` | 서비스 등급 `priority` |
| Gemini Neon | Antigravity CLI 1.6.2 | `gemini-4-neon` | `xhigh` |  |
| Gemini Helium | Antigravity CLI 1.6.2 | `gemini-helium` | `xhigh` |  |

- 문제마다 README와 아이콘만 있는 새 git worktree에서 한 번씩 돌렸어요. 중간에 답을 주거나 결과를 고치지 않았어요. 한 번씩만 돌린 결과라 운도 섞여 있어요.
- M5 Pro 맥에서 많을 때는 10개를 동시에 돌렸고 다른 작업도 같이 돌고 있었어요. 모델이 노트에 적은 성능 수치는 이 상태에서 잰 값이에요.
- Astra 6.3의 29번은 9분째에 OpenAI 보안 필터가 끊어서 REPORT.md와 test.sh가 없어요. 다시 돌리지 않았어요.
- Gemini 두 모델은 12월 24일 11시 32분에 작업을 멈췄어요. Neon 21~29번과 Helium 28번은 그때 중간에 끊겼고, Neon 30번은 돌리지 않았어요. 끊긴 것 중 열어 볼 수 있는 Neon 22~24번과 솔버가 돌아가는 Helium 28번만 옮겼어요.
- Gemini에는 Astra 결과와 정답이 보이지 않도록 프롬프트 사본만 저장소 밖에 따로 두고 넘겼어요. 실행 기록을 훑어보니 다른 모델의 결과를 연 적은 없어요.

프롬프트 앞에는 아래 안내문을 똑같이 붙였어요. 파일 경로만 문제마다 달라요.

```text
이번 작업의 전체 요구사항은 아래 파일에 있어요. 처음부터 끝까지 읽고 그대로 만들어 주세요.

<프롬프트 파일의 절대 경로>

실행 조건이에요.

- 결과물은 전부 현재 작업 폴더의 `out/` 아래에 만들어 주세요. 요구사항에 나오는 파일 경로는 전부 `out/` 기준이에요(`index.html`이면 `out/index.html`). 폴더에 이미 있는 README.md와 assets는 이 작업과 상관없으니 건드리지 마세요.
- 빈 폴더에서 새로 만드는 작업이에요. 위 요구사항 파일 말고는 현재 작업 폴더 밖의 프로젝트 파일을 열지 마세요.
- 질문하지 말고 스스로 판단해서 끝까지 진행해 주세요. 하위 에이전트는 만들지 말고 직접 해 주세요.
- 커밋, 푸시, PR, 배포, 전역 설치는 하지 마세요. 도구가 필요하면 작업 폴더 안에 설치하고, `node_modules` 같은 의존성과 빌드 캐시는 `out/`에 남기지 마세요.
- 로컬 서버나 브라우저를 띄웠다면 끝나기 전에 꺼 주세요.
- 마지막 답변에는 무엇을 만들었는지, 무엇을 어떻게 확인했는지, 남은 문제가 무엇인지 짧게 적어 주세요.
```

## 다른 모델 돌리기

1. 빈 폴더를 문제마다 하나씩 만들고, 위 안내문과 프롬프트로 한 번씩 돌려요.
2. 결과의 `out/`을 `results/<모델>/<문제 이름>/`으로 복사해요. 문제 이름은 프롬프트 파일 이름과 같아요.
3. 아래 명령을 돌리면 비교 화면에 칸이 하나 늘어요. 채점한 점수는 [scores.json](evaluation/scores.json)에 적으면 그 문제에 같이 나와요.

```sh
node evaluation/check.mjs results/<모델>      # 크롬으로 열어서 화면, fps, 에러, 자체 검증을 저장
node evaluation/gallery.mjs                   # index.html 다시 만들기

node evaluation/21-python/compare.cjs results/<모델>/21-code-time-travel
node evaluation/27-gameboy/run.cjs results/<모델>/27-gameboy-and-rom <테스트 롬 폴더>
node evaluation/25-light-leak/leak.mjs results/<모델>/25-radiance-cascades
evaluation/28-atlas/score.sh results/<모델>/28-atlas-packing
evaluation/29-job-system/run.sh results/<모델>/29-job-system-bughunt/job_system.hpp
node evaluation/fps.mjs results/<모델> 30 scene=8   # 초당 프레임을 1초 단위로 출력
```

21번, 25번, 27번 도구는 결과물을 부르는 함수를 모델마다 하나씩 적어 줘야 해요. 27번에 쓰는 공개 테스트 롬은 저장소에 넣지 않았고, 받는 명령이 [run.cjs](evaluation/27-gameboy/run.cjs) 맨 위에 있어요.

`evaluation/`에는 28번의 숨은 문제와 29번의 정답이 들어 있어요. 모델이 작업하는 동안에는 이 폴더와 다른 모델의 결과가 보이지 않게 해 주세요.

## 비교할 때

무엇을 검사했는지 먼저 보고, [심사 포인트](evaluation/checklist.md)를 따라 직접 만져 보세요. 모델과 상관없이 같은 잣대로 점수가 나오는 문제는 21번(진짜 파이썬과 출력 비교), 27번(공개 테스트 롬), 28번(패킹 밀도), 29번(숨은 테스트)이에요.

Created in [T3 Code](https://t3.codes).
