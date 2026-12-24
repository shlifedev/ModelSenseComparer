'use strict';

class Diagnostic {
  constructor(opts) {
    this.severity = opts.severity || 'error'; // 'error' | 'warning'
    this.code = opts.code || 'E000';
    this.message = opts.message || '';
    this.file = opts.file || '<input>';
    this.line = opts.line || 1;
    this.col = opts.col || 1;
    this.endLine = opts.endLine || this.line;
    this.endCol = opts.endCol || this.col + 1;
    this.hint = opts.hint || null;
  }
}

function makeSpan(line, col, endLine, endCol, offset, endOffset) {
  return {
    line: line || 1,
    col: col || 1,
    endLine: endLine || line || 1,
    endCol: endCol || col || 1,
    offset: offset || 0,
    endOffset: endOffset != null ? endOffset : (offset || 0),
  };
}

function formatDiagnostic(diag, source) {
  const sevLabel = diag.severity === 'warning' ? 'warning' : 'error';
  const lines = source ? source.split(/\r?\n/) : [];
  const lineIdx = Math.max(0, diag.line - 1);
  const srcLine = lines[lineIdx] != null ? lines[lineIdx] : '';
  const lineNumStr = String(diag.line);
  const pad = ' '.repeat(lineNumStr.length);

  const startCol = Math.max(1, diag.col);
  let caretLen = 1;
  if (diag.endLine === diag.line && diag.endCol > startCol) {
    caretLen = Math.min(diag.endCol - startCol, Math.max(1, srcLine.length - startCol + 2));
  } else if (diag.endLine > diag.line) {
    caretLen = Math.max(1, srcLine.length - startCol + 1);
  }
  const caretPad = ' '.repeat(Math.max(0, startCol - 1));
  const carets = '^'.repeat(Math.max(1, caretLen));

  const out = [];
  out.push(`${sevLabel}[${diag.code}]: ${diag.message}`);
  out.push(`  --> ${diag.file}:${diag.line}:${diag.col}`);
  if (lines.length > 0) {
    out.push(`  ${pad} |`);
    out.push(`  ${lineNumStr} | ${srcLine}`);
    out.push(`  ${pad} | ${caretPad}${carets}`);
  }
  if (diag.hint) {
    out.push(`  ${pad} = hint: ${diag.hint}`);
  }
  return out.join('\n');
}

function formatAllDiagnostics(diagnostics, source) {
  if (!diagnostics || diagnostics.length === 0) return '';
  return diagnostics.map((d) => formatDiagnostic(d, source)).join('\n\n');
}

module.exports = {
  Diagnostic,
  makeSpan,
  formatDiagnostic,
  formatAllDiagnostics,
};
