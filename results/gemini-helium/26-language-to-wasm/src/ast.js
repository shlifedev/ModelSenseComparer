'use strict';

// Pretty-prints the AST as an array of { text, sourceLine, endLine, kind } entries
// so the playground can cross-highlight AST nodes <-> Source <-> IR <-> WAT.

function typeNodeToString(t) {
  if (!t) return '?';
  switch (t.kind) {
    case 'NamedType':
      if (t.typeArgs && t.typeArgs.length > 0) {
        return `${t.name}<${t.typeArgs.map(typeNodeToString).join(', ')}>`;
      }
      return t.name;
    case 'ArrayType':
      return `[${typeNodeToString(t.elem)}]`;
    case 'FnType':
      return `fn(${t.params.map(typeNodeToString).join(', ')}) -> ${typeNodeToString(t.ret)}`;
    case 'UnitType':
      return '()';
    default:
      return '?';
  }
}

function patToString(p) {
  if (!p) return '?';
  switch (p.kind) {
    case 'WildcardPat': return '_';
    case 'BindPat': return p.name;
    case 'LitPat': return p.litKind === 'str' ? JSON.stringify(p.value) : String(p.value);
    case 'VariantPat': {
      const head = p.enumName ? `${p.enumName}::${p.variant}` : p.variant;
      if (p.args && p.args.length > 0) {
        return `${head}(${p.args.map(patToString).join(', ')})`;
      }
      return head;
    }
    case 'OrPat':
      return p.patterns.map(patToString).join(' | ');
    default:
      return '?';
  }
}

function printAst(program) {
  const lines = [];

  function emit(depth, text, span, kind) {
    const line = span ? span.line : 1;
    const endLine = span ? (span.endLine || line) : line;
    lines.push({
      text: '  '.repeat(depth) + text,
      sourceLine: line,
      endLine,
      kind: kind || 'node',
    });
  }

  function visitExpr(expr, depth) {
    if (!expr) return;
    switch (expr.kind) {
      case 'IntLit': emit(depth, `Int(${expr.value})`, expr.span, 'lit'); break;
      case 'FloatLit': emit(depth, `Float(${expr.value})`, expr.span, 'lit'); break;
      case 'BoolLit': emit(depth, `Bool(${expr.value})`, expr.span, 'lit'); break;
      case 'StrLit': emit(depth, `Str(${JSON.stringify(expr.value)})`, expr.span, 'lit'); break;
      case 'UnitLit': emit(depth, 'Unit()', expr.span, 'lit'); break;
      case 'Ident': emit(depth, `Ident(${expr.name})`, expr.span, 'ident'); break;
      case 'Unary':
        emit(depth, `Unary(${expr.op})`, expr.span, 'expr');
        visitExpr(expr.operand, depth + 1);
        break;
      case 'Binary':
        emit(depth, `Binary(${expr.op})`, expr.span, 'expr');
        visitExpr(expr.left, depth + 1);
        visitExpr(expr.right, depth + 1);
        break;
      case 'Cast':
        emit(depth, `Cast(as ${typeNodeToString(expr.targetType)})`, expr.span, 'expr');
        visitExpr(expr.expr, depth + 1);
        break;
      case 'Assign':
        emit(depth, `Assign(${expr.op})`, expr.span, 'assign');
        visitExpr(expr.target, depth + 1);
        visitExpr(expr.value, depth + 1);
        break;
      case 'Field':
        emit(depth, `Field(.${expr.field})`, expr.span, 'expr');
        visitExpr(expr.object, depth + 1);
        break;
      case 'Index':
        emit(depth, 'Index([])', expr.span, 'expr');
        visitExpr(expr.object, depth + 1);
        visitExpr(expr.index, depth + 1);
        break;
      case 'Call': {
        const ta = expr.typeArgs && expr.typeArgs.length > 0
          ? `<${expr.typeArgs.map(typeNodeToString).join(', ')}>`
          : '';
        emit(depth, `Call${ta}`, expr.span, 'call');
        visitExpr(expr.callee, depth + 1);
        for (const a of expr.args) visitExpr(a, depth + 1);
        break;
      }
      case 'MethodCall':
        emit(depth, `Method(.${expr.method})`, expr.span, 'call');
        visitExpr(expr.object, depth + 1);
        for (const a of expr.args) visitExpr(a, depth + 1);
        break;
      case 'ArrayLit':
        emit(depth, `Array[${expr.elements.length}]`, expr.span, 'expr');
        for (const el of expr.elements) visitExpr(el, depth + 1);
        break;
      case 'StructLit': {
        const ta = expr.typeArgs && expr.typeArgs.length > 0
          ? `<${expr.typeArgs.map(typeNodeToString).join(', ')}>`
          : '';
        emit(depth, `StructLit(${expr.name}${ta})`, expr.span, 'expr');
        for (const f of expr.fields) {
          emit(depth + 1, `.${f.name}:`, f.span, 'field');
          visitExpr(f.value, depth + 2);
        }
        break;
      }
      case 'EnumCtor': {
        const ta = expr.typeArgs && expr.typeArgs.length > 0
          ? `<${expr.typeArgs.map(typeNodeToString).join(', ')}>`
          : '';
        emit(depth, `EnumCtor(${expr.enumName}${ta}::${expr.variant})`, expr.span, 'expr');
        for (const a of expr.args) visitExpr(a, depth + 1);
        break;
      }
      case 'Closure': {
        const ps = expr.params.map((p) => (p.type ? `${p.name}: ${typeNodeToString(p.type)}` : p.name)).join(', ');
        const rt = expr.retType ? ` -> ${typeNodeToString(expr.retType)}` : '';
        emit(depth, `Closure(${ps})${rt}`, expr.span, 'fn');
        if (expr.body.kind === 'Block') visitBlock(expr.body, depth + 1);
        else visitExpr(expr.body, depth + 1);
        break;
      }
      case 'If':
        emit(depth, 'If', expr.span, 'ctrl');
        visitExpr(expr.cond, depth + 1);
        visitBlock(expr.thenBlock, depth + 1);
        if (expr.elseBranch) {
          if (expr.elseBranch.kind === 'Block') visitBlock(expr.elseBranch, depth + 1);
          else visitExpr(expr.elseBranch, depth + 1);
        }
        break;
      case 'Match':
        emit(depth, 'Match', expr.span, 'ctrl');
        visitExpr(expr.scrutinee, depth + 1);
        for (const arm of expr.arms) {
          emit(depth + 1, `Arm(${patToString(arm.pattern)})`, arm.span, 'arm');
          if (arm.body.kind === 'Block') visitBlock(arm.body, depth + 2);
          else visitExpr(arm.body, depth + 2);
        }
        break;
      case 'Block':
        visitBlock(expr, depth);
        break;
      case 'ErrorExpr':
        emit(depth, '<error>', expr.span, 'error');
        break;
      default:
        emit(depth, expr.kind, expr.span, 'expr');
    }
  }

  function visitStmt(stmt, depth) {
    if (!stmt) return;
    switch (stmt.kind) {
      case 'Let': {
        const mut = stmt.mutable ? 'mut ' : '';
        const ty = stmt.type ? `: ${typeNodeToString(stmt.type)}` : '';
        emit(depth, `Let(${mut}${stmt.name}${ty})`, stmt.span, 'stmt');
        visitExpr(stmt.init, depth + 1);
        break;
      }
      case 'ExprStmt':
        emit(depth, 'ExprStmt', stmt.span, 'stmt');
        visitExpr(stmt.expr, depth + 1);
        break;
      case 'Return':
        emit(depth, 'Return', stmt.span, 'ctrl');
        if (stmt.value) visitExpr(stmt.value, depth + 1);
        break;
      case 'Break':
        emit(depth, 'Break', stmt.span, 'ctrl');
        break;
      case 'Continue':
        emit(depth, 'Continue', stmt.span, 'ctrl');
        break;
      case 'While':
        emit(depth, 'While', stmt.span, 'ctrl');
        visitExpr(stmt.cond, depth + 1);
        visitBlock(stmt.body, depth + 1);
        break;
      case 'ForRange':
        emit(depth, `ForRange(${stmt.name} in ${stmt.inclusive ? '..=' : '..'})`, stmt.span, 'ctrl');
        visitExpr(stmt.start, depth + 1);
        visitExpr(stmt.end, depth + 1);
        visitBlock(stmt.body, depth + 1);
        break;
      case 'ForIn':
        emit(depth, `ForIn(${stmt.name})`, stmt.span, 'ctrl');
        visitExpr(stmt.iter, depth + 1);
        visitBlock(stmt.body, depth + 1);
        break;
      default:
        emit(depth, stmt.kind, stmt.span, 'stmt');
    }
  }

  function visitBlock(block, depth) {
    emit(depth, 'Block', block.span, 'block');
    for (const s of block.stmts) visitStmt(s, depth + 1);
    if (block.tail) {
      emit(depth + 1, 'Tail', block.tail.span, 'tail');
      visitExpr(block.tail, depth + 2);
    }
  }

  emit(0, 'Program', program.span, 'root');
  for (const decl of program.decls) {
    switch (decl.kind) {
      case 'StructDecl': {
        const tp = decl.typeParams.length ? `<${decl.typeParams.join(', ')}>` : '';
        emit(1, `Struct(${decl.name}${tp})`, decl.span, 'decl');
        for (const f of decl.fields) {
          emit(2, `${f.name}: ${typeNodeToString(f.type)}`, f.span, 'field');
        }
        break;
      }
      case 'EnumDecl': {
        const tp = decl.typeParams.length ? `<${decl.typeParams.join(', ')}>` : '';
        emit(1, `Enum(${decl.name}${tp})`, decl.span, 'decl');
        for (const v of decl.variants) {
          const vs = v.fields.length ? `(${v.fields.map(typeNodeToString).join(', ')})` : '';
          emit(2, `${v.name}${vs}`, v.span, 'variant');
        }
        break;
      }
      case 'FnDecl': {
        const tp = decl.typeParams.length ? `<${decl.typeParams.join(', ')}>` : '';
        const ps = decl.params.map((p) => `${p.name}: ${typeNodeToString(p.type)}`).join(', ');
        const rt = decl.retType ? typeNodeToString(decl.retType) : '()';
        const prefix = decl.exported ? 'ExportFn' : 'Fn';
        emit(1, `${prefix}(${decl.name}${tp}(${ps}) -> ${rt})`, decl.span, 'fn');
        visitBlock(decl.body, 2);
        break;
      }
      case 'ImportFnDecl': {
        const ps = decl.params.map((p) => `${p.name}: ${typeNodeToString(p.type)}`).join(', ');
        const rt = decl.retType ? typeNodeToString(decl.retType) : '()';
        emit(1, `ImportFn(${decl.name}(${ps}) -> ${rt})`, decl.span, 'decl');
        break;
      }
      case 'GlobalDecl': {
        const kw = decl.isConst ? 'Const' : (decl.mutable ? 'GlobalMut' : 'Global');
        const ty = decl.type ? `: ${typeNodeToString(decl.type)}` : '';
        emit(1, `${kw}(${decl.name}${ty})`, decl.span, 'decl');
        visitExpr(decl.init, 2);
        break;
      }
      default:
        emit(1, decl.kind, decl.span, 'decl');
    }
  }

  return lines;
}

module.exports = { printAst, typeNodeToString, patToString };
