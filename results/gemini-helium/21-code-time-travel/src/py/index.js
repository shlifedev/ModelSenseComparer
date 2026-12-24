// Public entry point for running and tracing Python source code

import { parse } from './parser.js';
import { compileModule } from './compiler.js';
import { PythonVM } from './vm.js';
import { explainPythonError } from './errors_ko.js';

export function runAndTrace(source, options = {}) {
  const { trace = true, maxSteps = 150000, maxRecursion = 200 } = options;
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  let codeObj;
  try {
    const ast = parse(source);
    codeObj = compileModule(ast);
  } catch (err) {
    const pyType = err.pyType || 'SyntaxError';
    const line = err.line || 1;
    const msg = err.message || String(err);
    const hint = explainPythonError(pyType, msg, line);
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    return {
      ok: false,
      stdout: '',
      error: { type: pyType, message: msg, line, hint, isCompileError: true },
      trace: null,
      elapsedMs: elapsed,
    };
  }

  const vm = new PythonVM({ trace, maxSteps, maxRecursion });
  const result = vm.run(codeObj);
  const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
  return {
    ...result,
    elapsedMs: elapsed,
  };
}
