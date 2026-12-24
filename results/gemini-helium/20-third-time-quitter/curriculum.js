/* 네 번째 밤 — 커리큘럼, 추가 작은 도구, 용어 쪽지 */
(function () {
  "use strict";

  function jsStr(val, fallback) {
    return JSON.stringify(val !== undefined && val !== null ? String(val) : String(fallback));
  }

  function jsNum(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) && n > 0 ? String(Math.round(n)) : String(fallback);
  }

  function jsBool(val, fallback) {
    return typeof val === "boolean" ? String(val) : String(Boolean(fallback));
  }

  function jsNumArray(arr, fallback) {
    const src = Array.isArray(arr) && arr.length ? arr : fallback;
    const nums = src.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n !== 0).slice(0, 6);
    return "[" + (nums.length ? nums : fallback).join(", ") + "]";
  }

  function defaultProfile() {
    return {
      title: "오늘 마신 물",
      unit: "잔",
      goal: 5,
      color: "#2f7d6d",
      buttons: [1, 2],
      persist: true,
      footer: "오늘도 한 번이면 충분해요.",
      statusFnCode: [
        "function 상태문구(현재, 목표) {",
        '  if (현재 === 0) {',
        '    return "아직 시작 전이에요";',
        "  }",
        "  if (현재 >= 목표) {",
        '    return "오늘 목표를 채웠어요!";',
        "  }",
        '  return (목표 - 현재) + 단위 + " 남았어요";',
        "}"
      ].join("\n"),
      clickFnCode: [
        "function 눌렀을때(현재값, 얼마나) {",
        "  const 다음값 = 현재값 + 얼마나;",
        "  if (다음값 < 0) return 0;",
        "  return 다음값;",
        "}"
      ].join("\n")
    };
  }

  const GUIDED_STEPS = [
    {
      id: "step-1",
      shortLabel: "1. 이름표",
      kicker: "1 / 5 · 값과 이름표",
      time: "약 2분",
      title: "한 줄만 바꿔보기",
      filename: "my-counter.js",
      lang: "JS",
      toolId: "counter",
      body:
        "세 번쯤 멈춰본 사람을 위해 준비했어요. 오늘은 외우지 말고, 오른쪽의 진짜 카운터를 코드 한 줄로 건드려만 봐요. <code>const</code>는 오른쪽 값에 이름표를 붙이는 말이에요. 자바스크립트는 한글 이름표도 진짜로 이해해요.",
      suggestionsLabel: "고민된다면 눌러보기:",
      suggestions: [
        { label: "책 읽기 (쪽)", title: "오늘 읽은 책", unit: "쪽", goal: 20, color: "#b86427" },
        { label: "스트레칭 (분)", title: "몸 푼 시간", unit: "분", goal: 10, color: "#2f7d6d" },
        { label: "커피 줄이기 (잔)", title: "오늘 마신 커피", unit: "잔", goal: 2, color: "#6d597a" }
      ],
      hint:
        '1번 줄의 <code>"오늘 마신 물"</code> 안쪽 글자만 지우고 원하는 말로 바꿔 보세요. 양쪽 따옴표(<code>" "</code>)는 남겨 두어야 해요. 숫자(<code>목표</code>)에는 따옴표를 붙이지 않아요.',
      buildCode(p) {
        return [
          "const 제목 = " + jsStr(p.title, "오늘 마신 물") + ";",
          "const 단위 = " + jsStr(p.unit, "잔") + ";",
          "const 목표 = " + jsNum(p.goal, 5) + ";",
          "const 강조색 = " + jsStr(p.color, "#2f7d6d") + ";"
        ].join("\n");
      },
      lineHints(lineText, lineNum) {
        if (lineText.includes("const 제목")) return { text: "오른쪽 카드 맨 위의 큰 제목을 정하는 줄이에요.", zone: "title", role: "value" };
        if (lineText.includes("const 단위")) return { text: "숫자 옆에 붙는 단위 글자(잔, 쪽, 분)를 정해요.", zone: "unit", role: "value" };
        if (lineText.includes("const 목표")) return { text: "오늘 채우고 싶은 목표 숫자예요. 글자가 아니라서 따옴표가 없어요.", zone: "goal", role: "value" };
        if (lineText.includes("const 강조색")) return { text: "버튼과 진행 막대의 색이에요. # 뒤에 영문·숫자 6글자(HEX 색)가 들어가요.", zone: "theme", role: "value" };
        return { text: lineNum + "번 줄 — 자유롭게 값을 고치거나 console.log(...)를 적어볼 수도 있어요.", zone: null, role: "comment" };
      },
      missions: [
        {
          id: "change-title",
          text: '제목이나 목표 중 하나를 내 값으로 바꿔 보기 (에러 없이 실행됨)',
          check(ctx) {
            return (
              !ctx.hasError &&
              ctx.state &&
              (ctx.state.title !== "오늘 마신 물" ||
                ctx.state.unit !== "잔" ||
                Number(ctx.state.goal) !== 5 ||
                ctx.state.color !== "#2f7d6d")
            );
          }
        },
        {
          id: "click-preview",
          text: "오른쪽 실제 화면에서 +1 버튼을 눌러 숫자 올려 보기",
          check(ctx) {
            return Boolean(ctx.userClickedPreview);
          }
        }
      ],
      showTrace: false
    },
    {
      id: "step-2",
      shortLabel: "2. 고장 내기",
      kicker: "2 / 5 · 에러 길들이기",
      time: "약 2분",
      title: "일부러 망가뜨려 보기",
      filename: "break-it-safely.js",
      lang: "JS",
      toolId: "counter",
      body:
        "빨간 영문 에러가 뜰 때마다 '내가 망쳤다'고 닫아버리기 쉬워요. 오늘은 <strong>일부러 망가뜨려 볼게요.</strong> 틀려도 오른쪽 직전 화면은 안 망가지고, 아래에 한국어로 풀어쓴 쪽지가 뜰 뿐이에요.",
      breakDemoLabel: "일부러 따옴표 하나 지워보기",
      hint:
        "위의 <strong>일부러 따옴표 하나 지워보기</strong> 버튼을 누르거나, 1번 줄 끝의 따옴표 <code>\"</code>를 직접 지워 보세요. 에러 쪽지가 뜨면 그 따옴표를 다시 붙여 살려내면 끝이에요.",
      buildCode(p) {
        return [
          "const 제목 = " + jsStr(p.title, "오늘 마신 물") + ";",
          "const 단위 = " + jsStr(p.unit, "잔") + ";",
          "const 목표 = " + jsNum(p.goal, 5) + ";",
          "const 강조색 = " + jsStr(p.color, "#2f7d6d") + ";"
        ].join("\n");
      },
      lineHints(lineText) {
        if (lineText.includes("const 제목")) return { text: "이 줄의 닫는 따옴표(\")를 지워 보면 가장 흔한 문법 에러를 볼 수 있어요.", zone: "title", role: "value" };
        if (lineText.includes("const 단위")) return { text: "따옴표 없이 한글만 적으면 컴퓨터는 '그런 이름표가 있나?' 하고 찾아다녀요.", zone: "unit", role: "value" };
        if (lineText.includes("const 목표")) return { text: "목표라는 이름 대신 오타가 나도 아래 번역기가 비슷한 이름을 찾아 줘요.", zone: "goal", role: "value" };
        if (lineText.includes("const 강조색")) return { text: "색 코드도 글자라서 양쪽에 따옴표가 꼭 필요해요.", zone: "theme", role: "value" };
        return { text: "에러는 혼내는 말이 아니라, 컴퓨터가 '이 줄에서 헷갈려요' 하고 보낸 쪽지예요.", zone: null, role: "comment" };
      },
      missions: [
        {
          id: "break-once",
          text: "일부러 에러를 한 번 내서 한국어 번역 쪽지 보기",
          check(ctx) {
            return Boolean(ctx.stepFlags && ctx.stepFlags.brokeOnce);
          }
        },
        {
          id: "fix-it",
          text: "고장 난 줄을 직접 고쳐서 다시 잘 돌아가게 만들기",
          check(ctx) {
            return Boolean(ctx.stepFlags && ctx.stepFlags.fixedAfterBreak && !ctx.hasError);
          }
        }
      ],
      showTrace: false
    },
    {
      id: "step-3",
      shortLabel: "3. 조건(if)",
      kicker: "3 / 5 · 상황별 규칙",
      time: "약 3분",
      title: "상황에 따라 말 바꾸기",
      filename: "status-rule.js",
      lang: "JS",
      toolId: "counter",
      body:
        "이제 <code>if</code> 하나로 프로그램이 '생각하는 것처럼' 움직여요. 아래 <code>상태문구</code> 함수는 지금 숫자와 목표를 받아서 화면에 띄울 말을 돌려줘요. 오른쪽 아래 표에서 세 가지 상황이 동시에 바뀌는 걸 봐요.",
      suggestionsLabel: "문구 예시:",
      suggestions: [
        { label: "다정한 말투", applyStatus: 'function 상태문구(현재, 목표) {\n  if (현재 === 0) {\n    return "천천히 첫 번째만 해봐요";\n  }\n  if (현재 >= 목표) {\n    return "오늘 약속을 지켰어요!";\n  }\n  if (현재 >= 목표 / 2) {\n    return "벌써 절반 넘었어요";\n  }\n  return (목표 - 현재) + 단위 + " 남았어요";\n}' },
        { label: "담백한 말투", applyStatus: 'function 상태문구(현재, 목표) {\n  if (현재 === 0) {\n    return "시작 전";\n  }\n  if (현재 >= 목표) {\n    return "완료";\n  }\n  if (현재 >= 목표 / 2) {\n    return "절반 통과";\n  }\n  return (목표 - 현재) + 단위 + " 남음";\n}' }
      ],
      hint:
        '<code>"오늘 목표를 채웠어요!"</code> 부분을 내 말투로 바꾸면 바로 첫 번째 확인이 채워져요. <code>if (현재 >= 목표)</code> 위에 <code>if (현재 >= 목표 / 2) { return "절반!"; }</code>을 넣어 보면 중간 상태도 새로 생겨요.',
      buildCode(p) {
        return [
          "const 제목 = " + jsStr(p.title, "오늘 마신 물") + ";",
          "const 단위 = " + jsStr(p.unit, "잔") + ";",
          "const 목표 = " + jsNum(p.goal, 5) + ";",
          "const 강조색 = " + jsStr(p.color, "#2f7d6d") + ";",
          "",
          p.statusFnCode
        ].join("\n");
      },
      lineHints(lineText) {
        if (lineText.includes("function 상태문구")) return { text: "현재와 목표 두 값을 받아서 화면 문구를 결정하는 작은 일 묶음(함수)이에요.", zone: "status", role: "logic" };
        if (lineText.includes("현재 === 0")) return { text: "=== 는 '정말 똑같은가?' 묻는 기호예요. 아직 0일 때만 안쪽 return이 실행돼요.", zone: "status", role: "logic" };
        if (lineText.includes("현재 >= 목표 / 2")) return { text: "현재 숫자가 목표의 절반 이상일 때 실행되는 중간 조건이에요.", zone: "status", role: "logic" };
        if (lineText.includes("현재 >= 목표")) return { text: "현재 숫자가 목표보다 크거나 같아지면 이 줄의 문구가 나와요.", zone: "status", role: "logic" };
        if (lineText.includes("return")) return { text: "return 뒤의 글자를 오른쪽 화면으로 건네주고 이 함수를 끝내요.", zone: "status", role: "logic" };
        if (lineText.includes("const 제목")) return { text: "카드 맨 위의 큰 제목이에요.", zone: "title", role: "value" };
        if (lineText.includes("const 목표")) return { text: "if 조건문이 비교할 목표 숫자예요.", zone: "goal", role: "value" };
        if (lineText.includes("const 단위")) return { text: "숫자 뒤에 붙는 단위 글자예요.", zone: "unit", role: "value" };
        if (lineText.includes("const 강조색")) return { text: "버튼과 진행 막대의 색이에요.", zone: "theme", role: "value" };
        return { text: "if 조건은 위에서 아래로 차례대로 검사하고, 처음 맞는 줄에서 return으로 끝나요.", zone: "status", role: "comment" };
      },
      missions: [
        {
          id: "edit-status",
          text: "상태문구 안의 안내 문장을 내 말투로 하나 이상 바꿔 보기",
          check(ctx) {
            if (ctx.hasError || !ctx.state || !Array.isArray(ctx.state.statusSamples)) return false;
            const defaults = ["아직 시작 전이에요", "오늘 목표를 채웠어요!"];
            return ctx.state.statusSamples.some(
              (s, idx) => (idx === 0 && s.text !== defaults[0]) || (idx === 2 && s.text !== defaults[1]) || (idx === 1 && !s.text.includes("남았어요"))
            );
          }
        },
        {
          id: "reach-goal",
          text: "오른쪽에서 버튼을 눌러 목표를 채우고 문구 변화를 직접 확인하기",
          check(ctx) {
            return Boolean(ctx.state && Number(ctx.state.count) >= Number(ctx.state.goal));
          }
        }
      ],
      showTrace: true,
      traceMode: "status"
    },
    {
      id: "step-4",
      shortLabel: "4. 버튼과 목록",
      kicker: "4 / 5 · 배열과 이벤트",
      time: "약 3분",
      title: "버튼이 하는 일 바꿔보기",
      filename: "buttons-and-list.js",
      lang: "JS",
      toolId: "counter",
      body:
        "버튼은 마법이 아니라 <strong>눌릴 때 실행되는 작은 약속</strong>이에요. 대괄호 <code>[ ]</code> 안에 숫자를 넣으면 오른쪽에 그만큼 버튼이 생기고, 누를 때마다 <code>눌렀을때</code> 함수가 다음 숫자를 계산해요.",
      suggestionsLabel: "버튼 묶음 바꾸기:",
      suggestions: [
        { label: "실수 대비 [-1, 1, 2]", buttons: [-1, 1, 2] },
        { label: "큼직하게 [1, 5, 10]", buttons: [1, 5, 10] },
        { label: "아주 천천히 [-1, 1]", buttons: [-1, 1] }
      ],
      hint:
        '<code>const 더하기버튼 = [1, 2];</code>를 <code>[-1, 1, 2]</code>처럼 바꿔 보세요. 쉼표(<code>,</code>)로 숫자를 구분하면 오른쪽에 <code>-1</code> 버튼이 바로 생겨요.',
      buildCode(p) {
        return [
          "const 제목 = " + jsStr(p.title, "오늘 마신 물") + ";",
          "const 단위 = " + jsStr(p.unit, "잔") + ";",
          "const 목표 = " + jsNum(p.goal, 5) + ";",
          "const 강조색 = " + jsStr(p.color, "#2f7d6d") + ";",
          "const 더하기버튼 = " + jsNumArray(p.buttons, [1, 2]) + ";",
          "",
          p.statusFnCode,
          "",
          p.clickFnCode
        ].join("\n");
      },
      lineHints(lineText) {
        if (lineText.includes("const 더하기버튼")) return { text: "대괄호 [ ]는 순서대로 담아둔 목록(배열)이에요. 숫자 개수만큼 버튼이 생겨요.", zone: "buttons", role: "event" };
        if (lineText.includes("function 눌렀을때")) return { text: "버튼을 누를 때마다 실행되는 약속이에요. 지금 숫자와 버튼 숫자를 받아요.", zone: "buttons", role: "event" };
        if (lineText.includes("const 다음값")) return { text: "현재값에 버튼 숫자를 더해 임시로 담아둔 계산 결과예요.", zone: "count", role: "event" };
        if (lineText.includes("다음값 < 0")) return { text: "-1을 계속 눌러도 0 아래(음수)로 내려가지 않게 막는 안전장치예요.", zone: "count", role: "logic" };
        if (lineText.includes("function 상태문구")) return { text: "바뀐 다음값에 맞춰 문구를 골라주는 함수예요.", zone: "status", role: "logic" };
        if (lineText.includes("const 제목")) return { text: "카드 맨 위의 큰 제목이에요.", zone: "title", role: "value" };
        if (lineText.includes("const 목표")) return { text: "목표 숫자예요.", zone: "goal", role: "value" };
        return { text: "배열([ ])에 숫자를 추가하고 쉼표만 찍으면 화면 코드 안 고쳐도 버튼이 늘어나요.", zone: "buttons", role: "comment" };
      },
      missions: [
        {
          id: "change-buttons",
          text: "더하기버튼 배열을 [1, 2]가 아닌 나만의 버튼 조합으로 바꿔 보기",
          check(ctx) {
            if (ctx.hasError || !ctx.state || !Array.isArray(ctx.state.buttons)) return false;
            return ctx.state.buttons.join(",") !== "1,2";
          }
        },
        {
          id: "test-new-button",
          text: "오른쪽에서 새로 바뀐 버튼을 직접 한 번 눌러 보기",
          check(ctx) {
            return Boolean(ctx.stepFlags && ctx.stepFlags.buttonClickedAfterChange);
          }
        }
      ],
      showTrace: true,
      traceMode: "event"
    },
    {
      id: "step-5",
      shortLabel: "5. 가져가기",
      kicker: "5 / 5 · 완성 & 저장",
      time: "약 2분",
      title: "내 컴퓨터로 가져가기",
      filename: "my-tool.js",
      lang: "JS",
      toolId: "counter",
      body:
        "벌써 값, 에러 수리, 조건문, 배열, 함수까지 다 만져보셨어요. 아래의 <code>꼬리말</code>과 <code>새로고침해도남기기</code>를 정한 뒤, <strong>내 도구 파일(.html) 내려받기</strong>로 이 밤의 결과물을 그대로 가져가 보세요.",
      hint:
        '<code>새로고침해도남기기 = true;</code>로 두면 내려받은 파일이 내 브라우저에 기록을 기억해요. <code>꼬리말</code>을 내게 남기는 한 줄로 바꿔 보세요.',
      buildCode(p) {
        return [
          "const 제목 = " + jsStr(p.title, "오늘 마신 물") + ";",
          "const 단위 = " + jsStr(p.unit, "잔") + ";",
          "const 목표 = " + jsNum(p.goal, 5) + ";",
          "const 강조색 = " + jsStr(p.color, "#2f7d6d") + ";",
          "const 더하기버튼 = " + jsNumArray(p.buttons, [1, 2]) + ";",
          "const 새로고침해도남기기 = " + jsBool(p.persist, true) + ";",
          "const 꼬리말 = " + jsStr(p.footer, "오늘도 한 번이면 충분해요.") + ";",
          "",
          p.statusFnCode,
          "",
          p.clickFnCode
        ].join("\n");
      },
      lineHints(lineText) {
        if (lineText.includes("새로고침해도남기기")) return { text: "true면 창을 닫았다 열어도 숫자가 남고, false면 열 때마다 0에서 시작해요.", zone: "footer", role: "value" };
        if (lineText.includes("const 꼬리말")) return { text: "카드 맨 아래에 작게 남는 나만의 문장이에요.", zone: "footer", role: "value" };
        if (lineText.includes("const 더하기버튼")) return { text: "내려받을 HTML 파일에도 이 버튼들이 그대로 들어가요.", zone: "buttons", role: "event" };
        if (lineText.includes("function 상태문구")) return { text: "내가 바꾼 조건문이 파일 안의 <script>에 그대로 담겨요.", zone: "status", role: "logic" };
        if (lineText.includes("function 눌렀을때")) return { text: "버튼 클릭을 계산하는 규칙이에요.", zone: "buttons", role: "event" };
        if (lineText.includes("const 제목")) return { text: "내려받을 파일의 제목(<title>)과 화면 제목이 돼요.", zone: "title", role: "value" };
        return { text: "아래 '전체 HTML 코드 열어보기'를 누르면 내가 고친 줄이 어디에 들어갔는지 한눈에 보여요.", zone: null, role: "comment" };
      },
      missions: [
        {
          id: "download-file",
          text: "내 도구 파일(.html)로 내려받거나 전체 HTML 코드 열어보기",
          check(ctx) {
            return Boolean(ctx.stepFlags && (ctx.stepFlags.downloadedOnce || ctx.stepFlags.inspectedFullCode));
          }
        }
      ],
      showTrace: true,
      traceMode: "status",
      isExportStep: true
    }
  ];

  const WORKBENCH_TOOLS = [
    {
      id: "counter",
      tabLabel: "오늘의 카운터",
      kicker: "자유 작업실 · 카운터",
      title: "오늘의 작은 카운터",
      filename: "counter.js",
      lang: "JS",
      body: "방금 만든 카운터예요. 숫자와 문구, 버튼 규칙을 마음대로 고쳐보고 언제든 혼자 열리는 HTML 파일로 저장할 수 있어요.",
      defaultCode(p) {
        return GUIDED_STEPS[4].buildCode(p || defaultProfile());
      },
      traceMode: "status"
    },
    {
      id: "receipt",
      tabLabel: "오늘의 영수증",
      kicker: "자유 작업실 · 객체와 반복문",
      title: "오늘의 작은 영수증",
      filename: "receipt.js",
      lang: "JS",
      body:
        "중괄호 <code>{ 이름, 금액 }</code>는 여러 정보를 한 묶음으로 담는 <strong>객체</strong>이고, <code>for (const 항목 of 목록)</code>은 목록을 처음부터 끝까지 하나씩 더하는 <strong>반복문</strong>이에요. 예산을 넘겼을 때 메시지도 바꿔 보세요.",
      defaultCode() {
        return [
          'const 가게이름 = "오늘 밤 작은 영수증";',
          "const 오늘예산 = 15000;",
          "const 항목들 = [",
          '  { 이름: "아메리카노", 금액: 4500 },',
          '  { 이름: "삼각김밥", 금액: 1800 },',
          '  { 이름: "버스비", 금액: 1500 }',
          "];",
          "",
          "function 합계구하기(목록) {",
          "  let 합 = 0;",
          "  for (const 항목 of 목록) {",
          "    합 = 합 + Number(항목.금액 || 0);",
          "  }",
          "  return 합;",
          "}",
          "",
          "function 예산메시지(합계, 예산) {",
          "  if (합계 > 예산) {",
          '    return (합계 - 예산).toLocaleString() + "원 넘었어요";',
          "  }",
          '  return (예산 - 합계).toLocaleString() + "원 여유 있어요";',
          "}"
        ].join("\n");
      },
      traceMode: "receipt"
    },
    {
      id: "picker",
      tabLabel: "오늘 밤 뽑기판",
      kicker: "자유 작업실 · 배열과 무작위",
      title: "결정 미루기 뽑기판",
      filename: "picker.js",
      lang: "JS",
      body:
        "뭐 먹을지, 잠들기 전에 뭐 할지 고르기 귀찮을 때 쓰는 작은 도구예요. <code>후보</code> 배열에 내 항목을 넣고 <code>Math.random()</code>이 같은 걸 연달아 안 뽑게 하는 규칙도 만져 보세요.",
      defaultCode() {
        return [
          'const 제목 = "오늘 밤 뭐 할까";',
          'const 강조색 = "#b86427";',
          "const 후보 = [",
          '  "따뜻한 차 한 잔 마시기",',
          '  "좋아하는 노래 2곡 듣기",',
          '  "책 5쪽만 읽기",',
          '  "창문 열고 3분 숨 고르기",',
          '  "오늘은 일찍 이불 속으로"',
          "];",
          "",
          "function 하나뽑기(목록, 직전결과) {",
          '  if (목록.length === 0) return "후보를 한 줄 추가해 주세요";',
          "  if (목록.length === 1) return 목록[0];",
          "  let 고른것 = 목록[Math.floor(Math.random() * 목록.length)];",
          "  if (고른것 === 직전결과) {",
          "    const 다른후보 = 목록.filter((x) => x !== 직전결과);",
          "    고른것 = 다른후보[Math.floor(Math.random() * 다른후보.length)];",
          "  }",
          "  return 고른것;",
          "}"
        ].join("\n");
      },
      traceMode: "picker"
    },
    {
      id: "rawhtml",
      tabLabel: "HTML 뼈대",
      kicker: "자유 작업실 · 빈 화면 없이 시작하기",
      title: "숨기는 것 없는 진짜 HTML 한 장",
      filename: "my-page.html",
      lang: "HTML",
      body:
        "따라 치기 강의를 끝내고 빈 파일 앞에서 막막했던 적 있죠. 여기는 <strong>미리 감춘 껍데기가 0줄</strong>이에요. 오른쪽 화면의 모든 것이 아래 코드 전부예요. 아래 뼈대 버튼으로 다른 시작점도 꺼내 보세요.",
      snippets: [
        {
          label: "인사하는 버튼",
          code: [
            "<!doctype html>",
            '<html lang="ko">',
            "<head>",
            '  <meta charset="utf-8">',
            "  <style>",
            "    body { font-family: sans-serif; display: grid; place-items: center; min-height: 92vh; margin: 0; background: #faf7f2; color: #24201b; }",
            "    main { text-align: center; padding: 32px; border: 1px solid #dfd5c6; border-radius: 16px; background: #fff; }",
            "    button { margin-top: 12px; padding: 10px 18px; border: 0; border-radius: 999px; background: #2f7d6d; color: #fff; font-size: 15px; cursor: pointer; }",
            "  </style>",
            "</head>",
            "<body>",
            "  <main>",
            '    <h1 id="msg">네 번째 밤에 오신 걸 환영해요</h1>',
            '    <button id="btn">눌러서 인사 바꾸기</button>',
            "  </main>",
            "  <script>",
            '    const 인사말 = ["오늘도 수고했어요", "한 줄이면 충분해요", "천천히 가도 돼요"];',
            "    let 차례 = 0;",
            '    document.getElementById("btn").addEventListener("click", () => {',
            "      차례 = (차례 + 1) % 인사말.length;",
            '      document.getElementById("msg").textContent = 인사말[차례];',
            "    });",
            "  </script>",
            "</body>",
            "</html>"
          ].join("\n")
        },
        {
          label: "책상 전등 스위치",
          code: [
            "<!doctype html>",
            '<html lang="ko">',
            "<head>",
            '  <meta charset="utf-8">',
            "  <style>",
            "    body { font-family: sans-serif; display: grid; place-items: center; min-height: 92vh; margin: 0; background: #191613; color: #efe9dd; transition: background 0.3s, color 0.3s; }",
            "    body.lit { background: #f8ecd5; color: #2b2217; }",
            "    button { padding: 14px 24px; border-radius: 12px; border: 1px solid currentColor; background: transparent; color: inherit; font-size: 16px; cursor: pointer; }",
            "  </style>",
            "</head>",
            "<body>",
            '  <button id="lamp">전등 켜기</button>',
            "  <script>",
            "    let 켜짐 = false;",
            '    const btn = document.getElementById("lamp");',
            '    btn.addEventListener("click", () => {',
            "      켜짐 = !켜짐;",
            '      document.body.classList.toggle("lit", 켜짐);',
            '      btn.textContent = 켜짐 ? "전등 끄기" : "전등 켜기";',
            "    });",
            "  </script>",
            "</body>",
            "</html>"
          ].join("\n")
        },
        {
          label: "3분 숨 고르기",
          code: [
            "<!doctype html>",
            '<html lang="ko">',
            "<head>",
            '  <meta charset="utf-8">',
            "  <style>",
            "    body { font-family: sans-serif; display: grid; place-items: center; min-height: 92vh; margin: 0; background: #f4efe6; color: #25201b; }",
            "    .box { text-align: center; background: #fff; padding: 34px 40px; border-radius: 18px; border: 1px solid #ddd3c3; }",
            "    .time { font-size: 46px; font-weight: 700; font-variant-numeric: tabular-nums; margin: 8px 0 18px; }",
            "    button { padding: 9px 16px; margin: 0 4px; border-radius: 8px; border: 1px solid #c9bba6; background: #fff; cursor: pointer; }",
            "    .go { background: #2f7d6d; border-color: #2f7d6d; color: #fff; }",
            "  </style>",
            "</head>",
            "<body>",
            '  <div class="box">',
            "    <div>잠깐 숨 고르기</div>",
            '    <div class="time" id="clock">03:00</div>',
            '    <button class="go" id="toggle">시작</button>',
            '    <button id="reset">처음으로</button>',
            "  </div>",
            "  <script>",
            "    const 처음초 = 180;",
            "    let 남은초 = 처음초;",
            "    let 타이머 = null;",
            '    const clock = document.getElementById("clock");',
            '    const toggle = document.getElementById("toggle");',
            "    function 그리기() {",
            '      const 분 = String(Math.floor(남은초 / 60)).padStart(2, "0");',
            '      const 초 = String(남은초 % 60).padStart(2, "0");',
            '      clock.textContent = 분 + ":" + 초;',
            "    }",
            '    toggle.addEventListener("click", () => {',
            "      if (타이머) {",
            "        clearInterval(타이머); 타이머 = null; toggle.textContent = \"시작\";",
            "      } else {",
            '        toggle.textContent = "잠깐 멈춤";',
            "        타이머 = setInterval(() => {",
            "          if (남은초 > 0) { 남은초--; 그리기(); }",
            "          else { clearInterval(타이머); 타이머 = null; clock.textContent = \"잘 쉬었어요\"; }",
            "        }, 1000);",
            "      }",
            "    });",
            '    document.getElementById("reset").addEventListener("click", () => {',
            "      clearInterval(타이머); 타이머 = null; 남은초 = 처음초;",
            '      toggle.textContent = "시작"; 그리기();',
            "    });",
            "  </script>",
            "</body>",
            "</html>"
          ].join("\n")
        }
      ],
      defaultCode() {
        return this.snippets[0].code;
      },
      traceMode: "none"
    }
  ];

  const GLOSSARY_GROUPS = [
    {
      title: "오늘 코드에 나온 기호들",
      items: [
        { term: "const", desc: "값에 이름표를 붙여둘 때 써요. 보통 나중에 값을 통째로 덮어쓰지 않을 때 사용해요." },
        { term: "let", desc: "합계나 현재 숫자처럼 나중에 값이 계속 바뀔 수 있는 이름표를 만들 때 써요." },
        { term: "if (조건) { ... }", desc: "괄호 안의 조건이 맞으면(참이면) 중괄호 안쪽을 실행해요." },
        { term: "===  와  =", desc: "= 하나는 '오른쪽 값을 왼쪽에 담기', === 세 개는 '양쪽이 정말 똑같은지 묻기'예요." },
        { term: "function 이름() { ... }", desc: "자주 쓸 작은 일 묶음이에요. 이름 뒤에 ()를 붙여야 실제로 실행돼요." },
        { term: "return", desc: "계산한 결과를 바깥으로 건네주고, 그 함수를 바로 끝내요." },
        { term: "[a, b, c]", desc: "여러 값을 순서대로 담은 목록(배열)이에요. 쉼표로 구분해요." },
        { term: "{ 이름: ..., 금액: ... }", desc: "관련된 정보 여러 개에 이름표를 붙여 한 묶음(객체)으로 담는 방식이에요." },
        { term: "console.log(...)", desc: "화면이 아니라 오른쪽 아래 '쪽지장'에 몰래 값을 적어 확인하는 방법이에요." }
      ]
    },
    {
      title: "실제 영문 에러를 만났을 때 읽는 3줄",
      items: [
        { term: "1. 맨 앞 영문 종류", desc: "SyntaxError는 따옴표·괄호 같은 문장 부호 실수, ReferenceError는 오타나 없는 이름표, TypeError는 숫자·글자 같은 종류가 안 맞을 때예요." },
        { term: "2. 줄 번호 확인", desc: "에러는 대부분 그 줄, 아니면 바로 앞줄 끝에서 시작해요." },
        { term: "3. 한글 이름표 메모", desc: "이 사이트는 읽기 편하라고 const 제목 처럼 한글 이름을 썼어요. 실제 팀 코드에서는 보통 const title 처럼 영어를 쓰지만, 원리는 똑같아요." }
      ]
    }
  ];

  window.FourthNightCurriculum = {
    defaultProfile,
    GUIDED_STEPS,
    WORKBENCH_TOOLS,
    GLOSSARY_GROUPS
  };
})();
