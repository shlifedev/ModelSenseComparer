# Spectral Path Tracer (380–720 nm) — NOTES

외부 렌더링 라이브러리 없이 순수 **WebGL2 (GLSL ES 3.00)** 로 작성한 파장 기반(Spectral) 패스 트레이서입니다. `out/index.html`을 서버 없이(`file://`) 더블클릭해 바로 실행할 수 있으며, 외부 네트워크 요청은 0건입니다.

## 구조

```text
out/
├── index.html                 # build.mjs로 인라인 번들링된 단일 실행 파일 (file:// 호환, 234.4 KB)
├── build.mjs                  # 의존성 0개 Node 번들러 (node out/build.mjs)
├── NOTES.md                   # 본 문서
└── src/
    ├── main.js                # URL 쿼리(?scene=1..5, ?verify=1) 파싱 및 진입점
    ├── math/
    │   ├── vec.js             # 벡터/카메라 기저/부호 있는 부피(signed volume) 유틸리티
    │   ├── spectral.js        # CIE 1931 2° CMF, Sellmeier 분산식, Planck 흑체 SPD, 금속 복소 굴절률, 해석해 프리즘 편각
    │   └── bvh.js             # 직접 구현한 Binned-SAH (16 bin, leaf ≤ 4, DFS pre-order) BVH 빌더
    ├── scenes/
    │   ├── diamond.js         # 57면(거들 포함 112 삼각형) 닫힌 Tolkowsky 라운드 브릴리언트 컷 다이아몬드 생성기
    │   ├── procedural.js      # 131,072 삼각형(512×128×2) 플루티드 트레포일 토러스 매듭 조각(Bishop 프레임) 생성기
    │   └── scenes.js          # 5개 장면 카메라/조명/재질 기본 설정
    ├── shaders/
    │   ├── common.glsl        # PCG RNG, ONB, Wyman–Sloan–Shirley CIE 1931 CMF, Sellmeier, Planck 흑체, Airy 박막 간섭, 도체 Fresnel, GGX/VNDF
    │   ├── lut.glsl           # Kulla–Conty(2017) 거친 금속(64×64, 1×64) 및 거친 유리(1024×32, 32×32) 방향 알베도 LUT GPU 베이킹
    │   ├── intersect.glsl     # 해석적 프리미티브(구/평면/회전 박스/원기둥/정삼각 프리즘) + BVH 순회(stack 48)
    │   ├── pathtrace.glsl     # 4파장 Hero-Wavelength 스펙트럴 패스 트레이서, NEE+BSDF+MIS(power heuristic), Thin-Lens DoF, MRT G-buffer
    │   ├── caustics.glsl      # 월드 공간 G-buffer 검증 기반 스펙트럴 포톤 스플래팅 + Scene 2 볼류메트릭 프리즘 빔
    │   ├── denoise.glsl       # 법선/깊이/알베도/휘도 가중 엣지-보존 À-trous 웨이블릿 디노이저
    │   ├── display.glsl       # 코스틱 합성, 색조 보존 sRGB 색역 압축, ACES 필름 톤매핑
    │   └── verify.glsl        # ?verify=1 전용 프리즘 편각 측정 및 10,000광선 BVH vs 전체 삼각형 청크 대조 셰이더
    ├── core/
    │   ├── gl.js              # WebGL2 컨텍스트/FBO/RGBA32F 텍스처 패킹/LUT 베이킹
    │   ├── renderer.js        # 멀티패스 렌더러(PT → 코스틱/빔 → 이동 중 À-trous → 디스플레이)
    │   └── verify.js          # ?verify=1 자동 검증 실행기 및 window.__verify 기록
    └── ui/
        ├── styles.css         # 다크 글래스모피즘 스튜디오 UI 및 검증 리포트 스타일
        └── ui.js              # 장면 전환(1~5), 재질/거칠기/유리/분산/박막/광원/조리개/초점 제어, 더블클릭 초점
```

## 물리 모델 요약

- **스펙트럼 추적 및 색 변환**: 380~720 nm 구간에서 Hero Wavelength 샘플링(균등 간격 4파장 패킷)을 사용하고, 분산 굴절(`MAT_GLASS` 투과) 시 Hero 파장으로 수렴(`throughput *= vec4(4, 0, 0, 0)`)해 비편향성을 유지합니다. 색 일치는 Wyman–Sloan–Shirley(2013) CIE 1931 2° 해석 피팅과 수치 적분 정규화(`Y_norm = 106.935965944`)를 사용합니다.
- **Sellmeier 분산식**: Schott N-BK7(`n_d = 1.51680`), Schott N-SF11(`n_d = 1.78471`), 다이아몬드(`Peter 1923, n_d = 2.41726`), 물/비눗물(`Daimon & Masumura`).
- **박막 간섭(Thin-Film Interference)**: 공기와 막, 기질 사이의 복소 진폭 `s/p` Fresnel 계수를 사용한 정확한 Airy 다중 반사 식(`thinFilmReflectance`)으로 비눗방울(`n0=1, n1=water(λ), n2=1`)과 기름막(`n0=1, n1=1.49, n2=1.333`)의 두께/각도 의존 간섭색을 계산합니다.
- **에너지 보존 거친 금속·유리**: 시작 시 WebGL2 GPU에서 Heitz(2018) VNDF와 height-correlated Smith G2를 적분해 Kulla–Conty(2017) 방향 알베도 `E(μ, r)` / `E_avg(r)` LUT를 베이킹하고, 다중 산란 로브를 결합해 `roughness = 1.0`까지 에너지를 보존합니다. 금속(Au, Cu, Ag)은 Johnson & Christy(1972) 복소 굴절률 11점 테이블로 계산합니다.
- **광원 및 MIS**: Planck 흑체 복사(`c2 = 1.438776877e7 nm·K`)로 색온도를 조절하며, 사각형 면광원에 대해 NEE(직접 광원 샘플링)와 BSDF 샘플링을 Power Heuristic(β=2)으로 결합합니다.
- **코스틱 및 볼류메트릭 프리즘 빔**: 별도 버텍스 셰이더 패스에서 동일한 Sellmeier 식과 장면 기하/BVH로 스펙트럴 포톤을 추적해 G-buffer(법선/평면 거리)로 차폐와 빛 번짐을 걸러 `RGBA32F` 버퍼에 누적합니다. Scene 2의 공기 중 빛줄기 역시 동일한 굴절 경로로 계산한 가산(additive) 쿼드 세그먼트로 그립니다. 코스틱 패스가 켜진 갤러리 뷰(Scene 1, 2, 4)에서는 중복 집계를 막기 위해 `L → S+ → D → Camera` 경로의 직접광 기여를 억제합니다.
- **상호작용 디노이징과 수렴**: 카메라를 움직이는 동안(`isMoving`)과 초기 샘플(< 6 spp)에만 G-buffer 가이드 À-trous 디노이저를 적용하고, 멈춰 수렴할 때는 디노이저를 완전히 우회해 비편향 원본 패스 트레이싱 결과로 수렴시킵니다.
- **렌더링 안정화**: `OES_texture_float_linear`에 의존하지 않고 `NEAREST` 텍스처 + 수동 이중선형 보간을 사용했습니다. `out/src/`의 원본 코드를 수정한 뒤 `node out/build.mjs`로 `out/index.html`을 다시 생성할 수 있습니다.

## 직접 확인한 방법 및 측정값

### 1. 자동화 환경
- 브라우저: Headless Google Chrome (`--headless=new`, `--use-gl=angle --use-angle=metal`, `1280×760`)
- WebGL2 렌더러: `ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Pro, Unspecified Version)`
- 프로토콜: `index.html`
- 외부 네트워크 요청(`Network.requestWillBeSent` 감사): **0건**
- 콘솔 오류 / 런타임 예외: **0건 / 0건**

### 2. Node 단위 점검 (수학/메시/문법)
- `sellmeierIOR(587.6, BK7)` = `1.51680`
- `sellmeierIOR(587.6, SF11)` = `1.78471`
- `sellmeierIOR(589.3, DIAMOND)` = `2.41726`
- `CMF_INTEGRALS` = `{ x: 106.7094, y: 106.9360, z: 106.8063 }`
- 다이아몬드 메시: `112 tris`, `336 verts`, `volume: +0.3912`, `bvhNodes: 75`, `maxDepth: 7`
- 절차 생성 조각 메시: `131,072 tris`, `65,536 verts`, `bvhNodes: 84,173`, `maxDepth: 19`, 이음새(seam) 링 간격 `0.02042~0.03672`, 법선 `1 - dot` 최대 `0.03849`
- `vm.Script` 구문 검사: 통과

### 3. `?verify=1` GPU 실측 결과 (최종 빌드 기준, 소요 시간 `1.82s`, `allPass = true`)

| 항목 | 측정값 | 이론/기준값 | 오차 | 허용 범위 | 결과 |
|---|---:|---:|---:|---:|---|
| Furnace: Diffuse Lambertian (`albedo=1`, 128 spp) | `1.00017` | `1` | `0.017%` | ≤ 1.00% | PASS |
| Furnace: Rough Metal `r=0.10` (128 spp) | `0.99993` | `1` | `0.007%` | ≤ 1.00% | PASS |
| Furnace: Rough Metal `r=0.50` (128 spp) | `1.00030` | `1` | `0.030%` | ≤ 1.00% | PASS |
| Furnace: Rough Metal `r=0.85` (160 spp) | `0.99873` | `1` | `0.127%` | ≤ 1.00% | PASS |
| Furnace: Rough Metal `r=1.00` (160 spp) | `0.99903` | `1` | `0.097%` | ≤ 1.00% | PASS |
| Furnace: Rough Glass `n=1.5, r=0.10` (160 spp) | `0.99795` | `1` | `0.205%` | ≤ 1.00% | PASS |
| Furnace: Rough Glass `n=1.5, r=0.50` (192 spp) | `0.99991` | `1` | `0.009%` | ≤ 1.00% | PASS |
| Furnace: Rough Glass `n=1.5, r=0.90` (192 spp) | `1.00076` | `1` | `0.076%` | ≤ 1.00% | PASS |
| Furnace: Thin-Film Soap Bubble (`d=450nm`, 128 spp) | `1.00268` | `1` | `0.268%` | ≤ 1.00% | PASS |
| Cornell Box: NEE-only vs MIS (`96×96`, 128 vs 128 spp) | `0.38557` | `0.38557` | `0.001%` | ≤ 1.00% | PASS |
| Cornell Box: BSDF-only vs MIS (`96×96`, 384 vs 128 spp) | `0.38553` | `0.38557` | `0.008%` | ≤ 1.00% | PASS |
| Cornell Box: NEE-only vs BSDF-only | `0.38557` | `0.38553` | `0.009%` | ≤ 1.00% | PASS |
| Prism Deviation (SF11, `A=60°`, `θ₁=63°`) @ 450 nm | `71.13007°` | `71.13006°` | `0.00001°` | ≤ 0.05000° | PASS |
| Prism Deviation (SF11, `A=60°`, `θ₁=63°`) @ 550 nm | `67.17653°` | `67.17653°` | `0.00000°` | ≤ 0.05000° | PASS |
| Prism Deviation (SF11, `A=60°`, `θ₁=63°`) @ 650 nm | `65.32834°` | `65.32832°` | `0.00001°` | ≤ 0.05000° | PASS |
| BVH vs Brute-Force (`10,000 rays`, `131,072 tris`) | `10000` | `10000` | `0 mismatches (max Δt=0.00e+0)` | 0 mismatches | PASS |

### 4. 장면별 렌더링 성능 및 시각 확인 (`?scene=1..5`, `1280×760`)
- Scene 1 (코넬 박스, 4초 누적): `240 spp`, `60.1 fps` — 따뜻한 벽면 색 번짐, 거친 금구(에너지 보존), 분산 유리구 및 바닥 코스틱 확인.
- Scene 2 (암실의 프리즘, 4초 누적): `170 spp`, `59.9 fps` — 입사 백색광, 프리즘 내부 수평 굴절, 380~720 nm 연속 무지개 빔 및 우측 스크린 수직 스펙트럼 띠 확인.
- Scene 3 (비눗방울과 기름막, 4초 누적): `148 spp`, `60.1 fps` — 4개 비눗방울의 각도 의존 간섭색, 어두운 현무암 바닥 위 소용돌이 기름막 다차 간섭 및 가장자리 부드러운 감쇠 확인.
- Scene 4 (다이아몬드, 5초 누적): `146 spp`, `37.0 fps` — 57면 브릴리언트 컷 내부 전반사 광채 및 어두운 벨벳 바닥 위 방사형 파이어 코스틱 확인.
- Scene 5 (절차 생성 조각, 4.5초 누적): `38 spp`, `14.0 fps` (`131,072 tris`, BVH 빌드 `318.6 ms` / 다른 실행에서 `180.5 ms`) — 플루티드 금 조각의 하이라이트와 그림자, 원형 받침대 구도 확인.
- 카메라 회전 상호작용 테스트(Scene 5): 회전 전 `denoising: false` → `orbit(0.35, 0.1)` 직후 `spp: 3, denoising: true` → 정지 후 `spp: 35, denoising: false` 복귀, `roughness=0.92`·`aperture=0.03`·`focusDist=4.2` 변경 시 예외 0건 확인.

## 확인하지 않은 부분 및 한계

- **브라우저/플랫폼 범위**: macOS의 Headless Chrome(Apple M5 Pro, Metal ANGLE)에서만 테스트했습니다. Safari, Firefox, Windows/Linux GPU 및 소프트웨어 래스터라이저(SwiftShader)에서는 직접 실행·측정하지 않았습니다.
- **실제 마우스/트랙패드 드래그 및 더블클릭 초점 UI**: 코드에 연결되어 있으며 `orbit()`/`setParam()` API 경유 동작은 확인했지만, 사람이 직접 포인터 드래그·휠 줌·더블클릭 포커스를 조작하는 E2E 이벤트 테스트는 하지 않았습니다.
- **코스틱 표현의 한계**: 양방향 패스 트레이싱(BDPT/VCM) 대신 화면 공간 G-buffer 기반 점진적 포톤 스플래팅을 사용합니다. 따라서 거울/유리 너머에서 보이는 코스틱이나 화면 밖 광자 경계에서는 한계가 있을 수 있습니다. Scene 2 프리즘 유리 본체는 암실 배경 대비 은은한 림 라이트로만 드러나며, 실제 유리 내부 2차 전반사 빔(부 무지개)은 볼류메트릭 패스에 별도로 넣지 않았습니다.
- **장면 1 검증 모드 분리**: 코넬 박스 NEE/BSDF/MIS 1% 이내 비교(`?verify=1`)는 분산이 적은 순수 램버트 블록 구성(`uCornellPureMode=1`, 코스틱 패스 OFF)에서 측정했습니다. 유리구/금구/코스틱이 포함된 기본 갤러리 뷰에 대해 동일한 3방식 비교는 수행하지 않았습니다.
- **Scene 3 비눗방울 반사 형태**: 직사각형 스튜디오 면광원을 실제 반사하므로 비눗방울 표면에 사각 하이라이트가 보입니다(원형 소프트박스/HDR 환경맵은 미사용).
- **화이트 퍼니스 범위**: 거친 유리는 `n=1.5`(r=0.10, 0.50, 0.90)로 검증했습니다. 다이아몬드 수준 굴절률(`n=2.42`)에서의 화이트 퍼니스 오차는 별도 측정하지 않았습니다.
- **일부 고분산/어두운 영역 노이즈**: 정지 후 디노이저를 우회하는 비편향 수렴 방식이므로, Scene 1 유리구 내부나 Scene 3 기름막 반사의 고주파 영역, Scene 4 다이아몬드 파이어 코스틱은 충분한 샘플 수(수백~수천 spp)가 쌓일수록 더 매끄러워집니다.
- **원본 `src/` 직접 실행 불가**: `out/src/main.js`는 `out/build.mjs`로 인라인 번들링하기 위한 원본 소스 구조이며(`shaders_bundle.js` 가상 import), 개발 시에도 `node out/build.mjs` 실행 후 `out/index.html`을 여는 흐름을 사용합니다.
