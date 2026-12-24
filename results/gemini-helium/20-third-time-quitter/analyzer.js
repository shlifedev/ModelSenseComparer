/* 네 번째 밤 — 친절한 한국어 에러 번역기 & 오타 도우미 */
(function () {
  "use strict";

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const prev = [];
    const curr = [];
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      curr[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
  }

  function findClosestIdentifier(missingName, code, extraNames) {
    const candidates = new Set(extraNames || []);
    const re = /(?:const|let|var|function)\s+([\p{L}_$][\p{L}\p{N}_$]*)/gu;
    let m;
    while ((m = re.exec(code || "")) !== null) {
      candidates.add(m[1]);
    }
    let best = null;
    let bestDist = Infinity;
    candidates.forEach((name) => {
      if (name === missingName) return;
      const dist = levenshtein(missingName, name);
      const limit = name.length <= 2 ? 1 : Math.max(2, Math.floor(name.length / 2));
      if (dist <= limit && dist < bestDist) {
        best = name;
        bestDist = dist;
      }
    });
    return best;
  }

  // Scan strings and brackets to give exact line & character hints for syntax errors.
  function scanSyntaxBalance(code) {
    const lines = String(code || "").split("\n");
    const stack = [];
    let inBlockComment = false;
    const openToClose = { "(": ")", "{": "}", "[": "]" };
    const closeToOpen = { ")": "(", "}": "{", "]": "[" };
    const pairLabel = {
      "(": "소괄호 ( )",
      "{": "중괄호 { }",
      "[": "대괄호 [ ]",
      ")": "소괄호 )",
      "}": "중괄호 }",
      "]": "대괄호 ]"
    };

    for (let li = 0; li < lines.length; li++) {
      const line = lines[li];
      let quote = null;
      let quoteCol = -1;
      for (let ci = 0; ci < line.length; ci++) {
        const ch = line[ci];
        const next = line[ci + 1];

        if (inBlockComment) {
          if (ch === "*" && next === "/") {
            inBlockComment = false;
            ci++;
          }
          continue;
        }

        if (quote) {
          if (ch === "\\") {
            ci++;
            continue;
          }
          if (ch === quote) {
            quote = null;
          }
          continue;
        }

        if (ch === "/" && next === "/") break;
        if (ch === "/" && next === "*") {
          inBlockComment = true;
          ci++;
          continue;
        }

        if (ch === '"' || ch === "'") {
          quote = ch;
          quoteCol = ci + 1;
          continue;
        }

        if (openToClose[ch]) {
          stack.push({ ch, line: li + 1, col: ci + 1 });
        } else if (closeToOpen[ch]) {
          const top = stack[stack.length - 1];
          if (top && top.ch === closeToOpen[ch]) {
            stack.pop();
          } else {
            return {
              kind: "unmatched-close",
              line: li + 1,
              ch,
              expected: top ? openToClose[top.ch] : null,
              label: pairLabel[ch]
            };
          }
        }
      }

      if (quote) {
        return {
          kind: "unclosed-quote",
          line: li + 1,
          quote,
          col: quoteCol
        };
      }
    }

    if (stack.length > 0) {
      const unclosed = stack[stack.length - 1];
      return {
        kind: "unclosed-open",
        line: unclosed.line,
        ch: unclosed.ch,
        expected: openToClose[unclosed.ch],
        label: pairLabel[unclosed.ch]
      };
    }

    return null;
  }

  function clampLine(line, code) {
    const total = Math.max(1, String(code || "").split("\n").length);
    const n = Number(line);
    if (!Number.isFinite(n) || n < 1) return 1;
    if (n > total) return total;
    return Math.round(n);
  }

  function getLineText(code, lineNum) {
    const lines = String(code || "").split("\n");
    return (lines[lineNum - 1] || "").trim();
  }

  function formatRaw(raw) {
    if (!raw) return "UnknownError";
    const name = raw.name ? String(raw.name) : "";
    const msg = raw.message ? String(raw.message) : String(raw);
    if (name && !msg.startsWith(name)) return name + ": " + msg;
    return msg;
  }

  function analyzeError(raw, code, extraIdentifiers) {
    const rawStr = formatRaw(raw);
    const name = raw && raw.name ? String(raw.name) : "";
    const message = (raw && raw.message ? String(raw.message) : rawStr)
      .replace(/^Uncaught\s+/i, "")
      .replace(/^[A-Za-z]+Error:\s*/, "")
      .trim();
    const balance = scanSyntaxBalance(code);
    let line = raw && raw.line ? clampLine(raw.line, code) : null;

    // 1. Contract error (valid JS, but an expected variable/function was removed)
    if (name === "ContractError") {
      return {
        line: line || 1,
        badge: "이름표 확인",
        title: message.split("\n")[0],
        explanation: raw.explanation || "문법은 맞는데, 화면이 꺼내 쓰려던 이름표가 안 보여요.",
        hint: raw.hint || "지워진 줄을 다시 적거나, 오른쪽 위의 '잘 되던 코드로 되돌리기'를 눌러 보세요.",
        raw: raw.rawDetail || message
      };
    }

    // 2. Unclosed quote caught by our scanner (very common & exact)
    if (
      balance &&
      balance.kind === "unclosed-quote" &&
      (name === "SyntaxError" || /Invalid or unexpected token|Unterminated string|Unexpected token|Unexpected identifier/i.test(message))
    ) {
      const qLabel = balance.quote === '"' ? '큰따옴표(")' : "작은따옴표(')";
      return {
        line: balance.line,
        badge: balance.line + "번 줄 · 따옴표",
        title: "글자 끝의 따옴표가 하나 빠졌어요",
        explanation:
          balance.line +
          "번 줄에서 " +
          qLabel +
          "가 열렸는데 닫히지 않았어요. 컴퓨터는 글자가 어디서 끝나는지 찾다가 여기서 멈췄어요.",
        hint:
          balance.line +
          "번 줄 끝을 보고 " +
          balance.quote +
          " 하나만 다시 붙여 보세요. (참고: " +
          (getLineText(code, balance.line) || "빈 줄") +
          ")",
        raw: rawStr
      };
    }

    // 3. ReferenceError: X is not defined
    const refMatch = message.match(/^(?:Can't find variable:\s*|)(\S+)\s+is not defined/i) ||
                     message.match(/^Can't find variable:\s*([^\s]+)/i);
    if (name === "ReferenceError" || refMatch) {
      const missing = refMatch ? refMatch[1] : "";
      const suggestion = missing ? findClosestIdentifier(missing, code, extraIdentifiers) : null;
      const targetLine = line || 1;
      if (missing) {
        return {
          line: targetLine,
          badge: targetLine + "번 줄 · 없는 이름",
          title: '"' + missing + '"라는 이름표를 아직 못 찾았어요',
          explanation: suggestion
            ? targetLine +
              '번 줄에서 "' +
              missing +
              '"을(를) 찾았는데 그런 이름표가 없어요. 혹시 위에 있는 "' +
              suggestion +
              '"을 쓰려다 글자가 하나 어긋났을까요?'
            : targetLine +
              '번 줄에서 "' +
              missing +
              '"을(를) 쓰려고 했는데 위에서 먼저 만든 적이 없어요. 글자를 직접 적고 싶었다면 따옴표(" ")로 감싸야 해요.',
          hint: suggestion
            ? '"' + missing + '"을(를) "' + suggestion + '"(으)로 고쳐 보세요.'
            : '오타인지 확인하거나, 그냥 글자라면 "' + missing + '"처럼 따옴표를 붙여 보세요.',
          raw: rawStr
        };
      }
      return {
        line: targetLine,
        badge: targetLine + "번 줄 · 없는 이름",
        title: "선언하지 않은 이름을 불러왔어요",
        explanation: targetLine + "번 줄에 있는 이름표 중 아직 만들지 않았거나 오타가 난 이름이 있어요.",
        hint: "위쪽 줄에 적어둔 이름과 토씨 하나까지 같은지 비교해 보세요.",
        raw: rawStr
      };
    }

    // 4. Reassigning a const
    if (/Assignment to constant variable|Attempted to assign to readonly property/i.test(message)) {
      const targetLine = line || 1;
      return {
        line: targetLine,
        badge: targetLine + "번 줄 · const 규칙",
        title: "바꿀 수 없는 이름표에 새 값을 넣으려 했어요",
        explanation:
          targetLine +
          "번 줄에서 const로 붙여둔 이름표의 값을 바꾸려고 했어요. const는 '고정 이름표'라서, 나중에 바뀌어야 하는 값에는 let을 써야 해요.",
        hint: "그 이름표를 처음 만든 줄의 const를 let으로 바꾸면 바로 해결돼요.",
        raw: rawStr
      };
    }

    // 5. Missing/unmatched bracket or brace
    if (balance && (balance.kind === "unclosed-open" || balance.kind === "unmatched-close")) {
      const bLine = balance.line;
      if (balance.kind === "unclosed-open") {
        return {
          line: bLine,
          badge: bLine + "번 줄 · 괄호 짝",
          title: balance.label + "의 닫는 짝이 빠졌어요",
          explanation:
            bLine +
            "번 줄에서 연 " +
            balance.ch +
            "의 짝(" +
            balance.expected +
            ")이 끝까지 나오지 않았어요. 괄호는 항상 열고 닫는 짝이 맞아야 해요.",
          hint: "관련된 줄의 끝에 " + balance.expected + " 하나를 채워 넣어 보세요.",
          raw: rawStr
        };
      }
      return {
        line: bLine,
        badge: bLine + "번 줄 · 괄호 짝",
        title: balance.label + "이(가) 하나 더 들어가 있어요",
        explanation:
          bLine +
          "번 줄의 " +
          balance.ch +
          "에 맞는 여는 괄호를 못 찾았어요." +
          (balance.expected ? " 혹시 " + balance.expected + "를 쓰려던 걸까요?" : " 실수로 하나 더 남았을 수 있어요."),
        hint: balance.expected
          ? bLine + "번 줄의 " + balance.ch + "를 " + balance.expected + "로 바꿔 보세요."
          : bLine + "번 줄에서 남는 " + balance.ch + "를 지워 보세요.",
        raw: rawStr
      };
    }

    // 6. TypeError: not a function
    if (/is not a function/i.test(message)) {
      const targetLine = line || 1;
      return {
        line: targetLine,
        badge: targetLine + "번 줄 · 타입",
        title: "기능이 아닌 것에 괄호 ()를 붙였어요",
        explanation:
          targetLine +
          "번 줄에서 숫자나 글자 같은 값을 함수(function)처럼 실행하려고 했어요. 이름 뒤에 ()를 붙이면 '실행해줘'라는 뜻이 돼요.",
        hint: "함수 이름이 맞는지 확인하거나, 불필요한 ()가 붙지 않았는지 봐주세요.",
        raw: rawStr
      };
    }

    // 7. TypeError: null / undefined property access
    if (/Cannot read propert|is not an object|undefined is not|null is not/i.test(message)) {
      const targetLine = line || 1;
      return {
        line: targetLine,
        badge: targetLine + "번 줄 · 빈 값",
        title: "비어 있는 값 안을 열어보려다 멈췄어요",
        explanation:
          targetLine +
          "번 줄에서 값이 아직 비어 있는데(undefined 또는 null) 그 안의 항목을 꺼내려 했어요.",
        hint: "배열이나 객체 이름이 정확한지, 비어 있지 않은지 확인해 보세요.",
        raw: rawStr
      };
    }

    // 8. Missing comma / unexpected identifier / token
    if (/Unexpected identifier|Unexpected string|Unexpected number|Unexpected token/i.test(message)) {
      const targetLine = line || 1;
      return {
        line: targetLine,
        badge: targetLine + "번 줄 · 문장 기호",
        title: "쉼표나 기호 하나가 어긋났어요",
        explanation:
          targetLine +
          "번 줄(또는 바로 앞줄 끝)에서 컴퓨터가 다음 내용을 어떻게 이어 읽어야 할지 헷갈려하고 있어요. 배열의 쉼표(,), 따옴표(\"), 세미콜론(;)이 빠졌을 때 자주 나오는 쪽지예요.",
        hint: targetLine + "번 줄과 바로 위 줄 끝을 천천히 비교해 보세요.",
        raw: rawStr
      };
    }

    // 9. Already declared identifier
    if (/has already been declared|already declared/i.test(message)) {
      const targetLine = line || 1;
      return {
        line: targetLine,
        badge: targetLine + "번 줄 · 이름 겹침",
        title: "같은 이름표가 두 번 붙었어요",
        explanation:
          targetLine +
          "번 줄에서 이미 위에서 쓰고 있는 이름을 다시 const나 let으로 만들려고 했어요.",
        hint: "하나를 지우거나, 둘 중 하나의 이름을 다르게 바꿔 보세요.",
        raw: rawStr
      };
    }

    // Fallback (always kind and honest)
    const targetLine = line || 1;
    return {
      line: targetLine,
      badge: targetLine + "번 줄 · 확인 필요",
      title: "컴퓨터가 이 줄을 읽다가 잠깐 멈췄어요",
      explanation:
        targetLine +
        "번 줄 근처에서 뜻이 통하지 않는 부분이 생겼어요. 아래 영문 원문은 외우지 않아도 괜찮고, 방금 고친 글자부터 확인하면 대부분 바로 보여요.",
      hint: "방금 바꾼 줄을 살펴보거나, 오른쪽 위 버튼으로 직전의 잘 되던 코드로 되돌릴 수 있어요.",
      raw: rawStr
    };
  }

  function safeHexColor(value, fallback) {
    const str = String(value || "").trim();
    if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(str)) return str;
    if (/^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/.test(str)) return str;
    return fallback || "#2f7d6d";
  }

  window.FourthNightAnalyzer = {
    analyzeError,
    scanSyntaxBalance,
    findClosestIdentifier,
    safeHexColor
  };
})();
