#!/usr/bin/env node
'use strict';

// Generates 100 passing tests (out/tests/pass/*.lum + .expected)
// and 28 compile-fail tests (out/tests/fail/*.lum + .expected-err).

const fs = require('fs');
const path = require('path');

const PASS_DIR = path.join(__dirname, 'pass');
const FAIL_DIR = path.join(__dirname, 'fail');
fs.mkdirSync(PASS_DIR, { recursive: true });
fs.mkdirSync(FAIL_DIR, { recursive: true });

const passTests = [
  ['001_hello', `fn main() { print("hello lumen") }`, 'hello lumen'],
  ['002_int_arith', `fn main() { print(2 + 3 * 4 - 5 / 2) }`, '12'],
  ['003_int_rem', `fn main() { print(17 % 5); print(-17 % 5) }`, '2\n-2'],
  ['004_int_neg_unary', `fn main() { let x = 7; print(-x); print(--x) }`, '-7\n7'],
  ['005_bitwise', `fn main() { print(6 & 3); print(6 | 3); print(6 ^ 3); print(1 << 4); print(32 >> 2); print(~0) }`, '2\n7\n5\n16\n8\n-1'],
  ['006_hex_and_underscore', `fn main() { print(0xFF); print(1_000 + 234) }`, '255\n1234'],
  ['007_float_arith', `fn main() { let a = 1.5; let b = 2.0; print(a + b); print(a * b); print(b / 4.0); print(-a) }`, '3.5\n3\n0.5\n-1.5'],
  ['008_float_cmp', `fn main() { print(1.5 < 2.0); print(2.0 <= 2.0); print(3.0 > 4.0); print(2.5 >= 2.5); print(1.0 == 1.0); print(1.0 != 2.0) }`, 'true\ntrue\nfalse\ntrue\ntrue\ntrue'],
  ['009_float_casts', `fn main() { let i = 7; let f = i as float; print(f / 2.0); print(3.9 as int); print(-3.9 as int); print(true as int) }`, '3.5\n3\n-3\n1'],
  ['010_bool_ops', `fn main() { print(true && false); print(true || false); print(!false); print(!true) }`, 'false\ntrue\ntrue\nfalse'],
  ['011_short_circuit_and', `fn main() { let x = 0; let ok = x != 0 && (10 / x > 1); print(ok) }`, 'false'],
  ['012_short_circuit_or', `fn main() { let x = 0; let ok = x == 0 || (10 / x > 1); print(ok) }`, 'true'],
  ['013_local_inference', `fn main() { let a = 10; let b = 2.5; let c = true; let d = "ok"; print(a); print(b); print(c); print(d) }`, '10\n2.5\ntrue\nok'],
  ['014_mutable_compound', `fn main() { let mut x = 10; x += 5; x -= 3; x *= 2; x /= 4; x %= 4; print(x) }`, '2'],
  ['015_shadowing', `fn main() { let x = 1; let x = x + 10; { let x = x * 2; print(x) }; print(x) }`, '22\n11'],
  ['016_if_expr', `fn abs_v(x: int) -> int { if x < 0 { -x } else { x } }\nfn main() { print(abs_v(-9)); print(abs_v(4)) }`, '9\n4'],
  ['017_if_else_if', `fn sign(x: int) -> str { if x < 0 { "neg" } else if x > 0 { "pos" } else { "zero" } }\nfn main() { print(sign(-3)); print(sign(0)); print(sign(5)) }`, 'neg\nzero\npos'],
  ['018_if_nested_expr', `fn main() { let a = 5; let r = if a > 0 { if a > 3 { 100 } else { 50 } } else { 0 }; print(r) }`, '100'],
  ['019_while_loop', `fn main() { let mut i = 1; let mut s = 0; while i <= 10 { s += i; i += 1 }; print(s) }`, '55'],
  ['020_while_break_continue', `fn main() { let mut i = 0; let mut s = 0; while i < 20 { i += 1; if i % 2 == 0 { continue }; if i > 10 { break }; s += i }; print(s) }`, '25'],
  ['021_for_range_excl', `fn main() { let mut s = 0; for i in 0..5 { s += i }; print(s) }`, '10'],
  ['022_for_range_incl', `fn main() { let mut s = 0; for i in 1..=5 { s += i }; print(s) }`, '15'],
  ['023_for_continue_advances', `fn main() { let mut s = 0; for i in 0..10 { if i % 3 == 0 { continue }; s += i }; print(s) }`, '27'],
  ['024_for_break', `fn main() { let mut last = -1; for i in 0..100 { if i == 7 { last = i; break } }; print(last) }`, '7'],
  ['025_nested_loops', `fn main() { let mut c = 0; for i in 0..4 { for j in 0..5 { if j == 3 { break }; c += 1 } }; print(c) }`, '12'],
  ['026_for_empty_range', `fn main() { let mut s = 99; for i in 5..5 { s = i }; for i in 5..2 { s = i }; print(s) }`, '99'],
  ['027_for_range_eval_once', `let mut calls = 0\nfn lim() -> int { calls += 1; 4 }\nfn main() { let mut s = 0; for i in 0..lim() { s += i }; print(s); print(calls) }`, '6\n1'],
  ['028_recursion_fib', `fn fib(n: int) -> int { if n <= 1 { n } else { fib(n - 1) + fib(n - 2) } }\nfn main() { print(fib(10)); print(fib(15)) }`, '55\n610'],
  ['029_mutual_recursion', `fn is_even(n: int) -> bool { if n == 0 { true } else { is_odd(n - 1) } }\nfn is_odd(n: int) -> bool { if n == 0 { false } else { is_even(n - 1) } }\nfn main() { print(is_even(10)); print(is_odd(10)); print(is_odd(7)) }`, 'true\nfalse\ntrue'],
  ['030_forward_calls', `fn main() { print(a(5)) }\nfn a(x: int) -> int { b(x) + 1 }\nfn b(x: int) -> int { x * 3 }`, '16'],
  ['031_early_return', `fn find_sq(n: int) -> int { for i in 0..100 { if i * i == n { return i } }; -1 }\nfn main() { print(find_sq(49)); print(find_sq(50)) }`, '7\n-1'],
  ['032_unit_return', `fn say(x: int) { if x == 0 { return }; print(x) }\nfn main() { say(0); say(3) }`, '3'],
  ['033_globals_scalar', `let mut g = 10\nconst K = 5\nfn inc() { g += K }\nfn main() { inc(); inc(); print(g) }`, '20'],
  ['034_globals_ref', `struct Box { v: int }\nlet b: Box = Box { v: 1 }\nfn bump() { b.v += 41 }\nfn main() { bump(); gc_collect(); print(b.v) }`, '42'],
  ['035_struct_basic', `struct Vec2 { x: float, y: float }\nfn main() { let v = Vec2 { x: 3.0, y: 4.0 }; print(sqrt(v.x * v.x + v.y * v.y)) }`, '5'],
  ['036_struct_shorthand_mut', `struct Pt { x: int, y: int }\nfn main() { let x = 2; let y = 9; let p = Pt { x, y }; p.x += 10; print(p.x); print(p.y) }`, '12\n9'],
  ['037_struct_alignment', `struct Mixed { a: int, b: float, c: bool, d: float, e: int }\nfn main() { let m = Mixed { a: 1, b: 2.5, c: true, d: -3.25, e: 9 }; print(m.a); print(m.b); print(m.c); print(m.d); print(m.e) }`, '1\n2.5\ntrue\n-3.25\n9'],
  ['038_struct_nested_refs', `struct Inner { s: str }\nstruct Outer { a: Inner, b: str }\nfn main() { let o = Outer { a: Inner { s: "hi" }, b: "world" }; gc_collect(); print(o.a.s + " " + o.b) }`, 'hi world'],
  ['039_struct_empty', `struct Marker {}\nfn use_m(m: Marker) -> int { 7 }\nfn main() { let m = Marker {}; print(use_m(m)) }`, '7'],
  ['040_generic_fn_id', `fn id<T>(x: T) -> T { x }\nfn main() { print(id(42)); print(id(3.5)); print(id("ok")); print(id(true)) }`, '42\n3.5\nok\ntrue'],
  ['041_generic_fn_turbofish', `fn id<T>(x: T) -> T { x }\nfn main() { print(id::<int>(99)); print(id<str>("hi")) }`, '99\nhi'],
  ['042_generic_struct_box', `struct Box<T> { val: T }\nfn main() { let bi = Box { val: 12 }; let bs = Box<str> { val: "abc" }; print(bi.val); print(bs.val) }`, '12\nabc'],
  ['043_generic_struct_pair', `struct Pair<A, B> { first: A, second: B }\nfn swap<A, B>(p: Pair<A, B>) -> Pair<B, A> { Pair { first: p.second, second: p.first } }\nfn main() { let p = swap(Pair { first: 1, second: "two" }); print(p.first); print(p.second) }`, 'two\n1'],
  ['044_generic_nested', `struct Box<T> { val: T }\nfn main() { let b: Box<Box<int>> = Box { val: Box { val: 77 } }; print(b.val.val) }`, '77'],
  ['045_generic_array_helpers', `fn map<A, B>(xs: [A], f: fn(A) -> B) -> [B] { let out: [B] = []; for x in xs { out.push(f(x)) }; out }\nfn main() { let ys = map([1, 2, 3], fn(x) => x * 10); for y in ys { print(y) } }`, '10\n20\n30'],
  ['046_generic_filter', `fn filter<T>(xs: [T], p: fn(T) -> bool) -> [T] { let out: [T] = []; for x in xs { if p(x) { out.push(x) } }; out }\nfn main() { let ev = filter([1, 2, 3, 4, 5, 6], fn(x) => x % 2 == 0); print(ev.len()); print(ev[0]); print(ev[2]) }`, '3\n2\n6'],
  ['047_generic_fold', `fn fold<A, B>(xs: [A], init: B, f: fn(B, A) -> B) -> B { let mut acc = init; for x in xs { acc = f(acc, x) }; acc }\nfn main() { print(fold(["a", "b", "c"], "", fn(a, b) => a + b)) }`, 'abc'],
  ['048_generic_enum_option', `enum Option<T> { None, Some(T) }\nfn unwrap_or<T>(o: Option<T>, d: T) -> T { match o { Option::Some(v) => v, None => d } }\nfn main() { let a: Option<int> = Option::None; let b = Option::Some(55); print(unwrap_or(a, -1)); print(unwrap_or(b, -1)) }`, '-1\n55'],
  ['049_generic_enum_result', `enum Result<T, E> { Ok(T), Err(E) }\nfn safe_div(a: int, b: int) -> Result<int, str> { if b == 0 { Result::Err("div0") } else { Result::Ok(a / b) } }\nfn show(r: Result<int, str>) -> str { match r { Ok(v) => int_to_str(v), Err(e) => e } }\nfn main() { print(show(safe_div(10, 2))); print(show(safe_div(10, 0))) }`, '5\ndiv0'],
  ['050_generic_struct_with_arr', `struct Bag<T> { items: [T] }\nfn main() { let b = Bag { items: ["x", "y"] }; b.items.push("z"); print(b.items.len()); print(b.items[2]) }`, '3\nz'],
  ['051_enum_unit_variants', `enum Dir { N, E, S, W }\nfn name(d: Dir) -> str { match d { Dir::N => "north", E => "east", S => "south", W => "west" } }\nfn main() { print(name(Dir::N)); print(name(Dir::W)) }`, 'north\nwest'],
  ['052_enum_payload_float', `enum Shape { Circle(float), Rect(float, float) }\nfn area(s: Shape) -> float { match s { Circle(r) => 3.0 * r * r, Rect(w, h) => w * h } }\nfn main() { print(area(Shape::Circle(2.0))); print(area(Shape::Rect(3.0, 4.0))) }`, '12\n12'],
  ['053_enum_recursive_tree', `enum Tree<T> { Leaf(T), Node(Tree<T>, Tree<T>) }\nfn sum(t: Tree<int>) -> int { match t { Leaf(v) => v, Node(l, r) => sum(l) + sum(r) } }\nfn main() { let t = Tree::Node(Tree::Leaf(10), Tree::Node(Tree::Leaf(20), Tree::Leaf(12))); gc_collect(); print(sum(t)) }`, '42'],
  ['054_match_nested_patterns', `enum Opt<T> { None, Some(T) }\nfn desc(x: Opt<Opt<bool>>) -> int { match x { Opt::None => 0, Some(None) => 1, Some(Some(false)) => 2, Some(Some(true)) => 3 } }\nfn main() { print(desc(Opt::None)); print(desc(Opt::Some(Opt::None))); print(desc(Opt::Some(Opt::Some(false)))); print(desc(Opt::Some(Opt::Some(true)))) }`, '0\n1\n2\n3'],
  ['055_match_int_literals', `fn word(n: int) -> str { match n { 0 => "zero", 1 => "one", -1 => "minus", _ => "other" } }\nfn main() { print(word(0)); print(word(1)); print(word(-1)); print(word(9)) }`, 'zero\none\nminus\nother'],
  ['056_match_bool', `fn yn(b: bool) -> str { match b { true => "Y", false => "N" } }\nfn main() { print(yn(true)); print(yn(false)) }`, 'Y\nN'],
  ['057_match_str', `fn cmd(s: str) -> int { match s { "quit" => 0, "go" => 1, _ => -1 } }\nfn main() { print(cmd("go")); print(cmd("quit")); print(cmd("foo")) }`, '1\n0\n-1'],
  ['058_match_or_pattern', `enum E { A, B, C, D }\nfn grp(e: E) -> int { match e { A | B => 1, C | D => 2 } }\nfn main() { print(grp(E::A)); print(grp(E::B)); print(grp(E::C)); print(grp(E::D)) }`, '1\n1\n2\n2'],
  ['059_match_or_ints', `fn is_vowel_code(c: int) -> bool { match c { 97 | 101 | 105 | 111 | 117 => true, _ => false } }\nfn main() { print(is_vowel_code(101)); print(is_vowel_code(98)) }`, 'true\nfalse'],
  ['060_match_binding_payload', `enum Ev { Hit(int), Miss }\nfn main() { let e = Ev::Hit(25); let m = match e { Hit(d) => d * 2, Miss => 0 }; print(m) }`, '50'],
  ['061_match_scrutinee_once', `let mut n = 0\nfn pick() -> int { n += 1; 2 }\nfn main() { let r = match pick() { 1 => 10, 2 => 20, _ => 30 }; print(r); print(n) }`, '20\n1'],
  ['062_closure_basic', `fn main() { let f = fn(x: int) => x * 2; print(f(21)) }`, '42'],
  ['063_closure_capture_imm', `fn make_add(k: int) -> fn(int) -> int { fn(x: int) => x + k }\nfn main() { let a = make_add(10); let b = make_add(20); print(a(5)); print(b(5)) }`, '15\n25'],
  ['064_closure_capture_mut', `fn make_counter(start: int) -> fn() -> int { let mut c = start; fn() -> int { c += 1; c } }\nfn main() { let c = make_counter(0); print(c()); print(c()); print(c()) }`, '1\n2\n3'],
  ['065_closure_shared_cell', `struct Pair { get: fn() -> int, inc: fn() }\nfn make() -> Pair { let mut n = 10; Pair { get: fn() -> int { n }, inc: fn() { n += 5 } } }\nfn main() { let p = make(); print(p.get()); p.inc(); p.inc(); print(p.get()) }`, '10\n20'],
  ['066_closure_nested_capture', `fn main() { let mut x = 1; let f = fn() -> fn() -> int { fn() -> int { x += 10; x } }; let g = f(); print(g()); print(g()); print(x) }`, '11\n21\n21'],
  ['067_closure_capture_ref', `fn main() { let s = "lumen"; let f = fn(t: str) => s + "-" + t; gc_collect(); print(f("wasm")) }`, 'lumen-wasm'],
  ['068_closure_loop_isolation', `fn main() { let fns: [fn() -> int] = []; for i in 0..4 { let mut v = i * 10; fns.push(fn() -> int { v += 1; v }) }; print(fns[0]()); print(fns[1]()); print(fns[3]()); print(fns[0]()) }`, '1\n11\n31\n2'],
  ['069_closure_mut_after_create', `fn main() { let mut x = 1; let f = fn() -> int { x }; x = 99; print(f()) }`, '99'],
  ['070_closure_mut_ref_capture', `fn main() { let mut s = "a"; let append = fn(t: str) { s += t }; append("b"); gc_collect(); append("c"); print(s) }`, 'abc'],
  ['071_fn_as_first_class', `fn double(x: int) -> int { x * 2 }\nfn apply(x: int, f: fn(int) -> int) -> int { f(x) }\nfn main() { print(apply(21, double)) }`, '42'],
  ['072_closure_param_mut_nested', `fn main() { let make = fn(mut x: int) -> fn() -> int { fn() -> int { x += 2; x } }; let g = make(10); print(g()); print(g()) }`, '12\n14'],
  ['073_closure_self_call_imm', `fn main() { let f = fn(a: int, b: float) -> float { (a as float) + b }; print(f(3, 0.5)) }`, '3.5'],
  ['074_closure_iife', `fn main() { let r = (fn(x: int) => x * x)(9); print(r) }`, '81'],
  ['075_str_concat_eq_cmp', `fn main() { let a = "hel" + "lo"; print(a == "hello"); print(a != "world"); print("abc" < "abd"); print("z" > "a"); print("aa" <= "aa") }`, 'true\ntrue\ntrue\ntrue\ntrue'],
  ['076_str_methods', `fn main() { let s = "hello world"; print(s.len()); print(s.slice(6, 11)); print(s.contains("lo wo")); print(s.contains("xyz")); print(s.starts_with("hello")); print(s.byte_at(0)) }`, '11\nworld\ntrue\nfalse\ntrue\n104'],
  ['077_str_utf8', `fn main() { let s = "안녕"; print(s.len()); print(s + "!"); print(s == "안녕") }`, '6\n안녕!\ntrue'],
  ['078_str_escapes', `fn main() { print("a\\tb\\nc"); print("\\"hi\\"\\\\"); print("\\x41\\x42") }`, 'a\tb\nc\n"hi"\\\nAB'],
  ['079_str_from_byte_conversions', `fn main() { print(str_from_byte(65)); print(int_to_str(-42)); print(float_to_str(2.5)); print(bool_to_str(false)) }`, 'A\n-42\n2.5\nfalse'],
  ['080_str_int_min', `fn main() { print(int_to_str(-2147483647 - 1)) }`, '-2147483648'],
  ['081_arr_basic', `fn main() { let a = [10, 20, 30]; print(a.len()); print(a[0]); a[1] = 99; print(a[1]) }`, '3\n10\n99'],
  ['082_arr_grow_many', `fn main() { let a: [int] = []; for i in 0..200 { a.push(i) }; print(a.len()); print(a[0]); print(a[199]) }`, '200\n0\n199'],
  ['083_arr_float_grow', `fn main() { let a: [float] = []; for i in 0..50 { a.push((i as float) * 0.5) }; print(a[10]); print(a.pop()); print(a.len()) }`, '5\n24.5\n49'],
  ['084_arr_ref_grow_gc', `struct Item { name: str, v: int }\nfn main() { let a: [Item] = []; for i in 0..40 { a.push(Item { name: "i" + int_to_str(i), v: i }) }; gc_collect(); print(a[0].name); print(a[39].name); print(a.pop().v); print(a.len()) }`, 'i0\ni39\n39\n39'],
  ['085_arr_swap_remove', `fn main() { let a = [1, 2, 3, 4]; let r = a.swap_remove(1); print(r); print(a.len()); print(a[1]) }`, '2\n3\n4'],
  ['086_arr_clear_reserve', `fn main() { let a = ["a", "b", "c"]; a.reserve(64); a.clear(); print(a.len()); a.push("z"); print(a[0]) }`, '0\nz'],
  ['087_arr_free_fn_api', `fn main() { let a: [int] = []; push(a, 7); push(a, 8); print(len(a)); print(pop(a)); print(swap_remove(a, 0)); clear(a); print(len(a)) }`, '2\n8\n7\n0'],
  ['088_arr_2d', `fn main() { let g: [[int]] = []; for r in 0..3 { let row: [int] = []; for c in 0..4 { row.push(r * 10 + c) }; g.push(row) }; print(g[2][3]) }`, '23'],
  ['089_arr_compound_assign', `fn main() { let a = [1, 2, 3]; a[1] += 10; a[2] *= 4; print(a[1]); print(a[2]) }`, '12\n12'],
  ['090_arr_pop_releases_gc', `struct Big { id: int }\nfn main() { let a: [Big] = []; a.push(Big { id: 1 }); a.push(Big { id: 2 }); gc_collect(); let b = gc_live_objects(); let _x = a.pop(); gc_collect(); print(b >= gc_live_objects()) }`, 'true'],
  ['091_math_builtins', `fn main() { print(abs(-5)); print(abs_f(-2.5)); print(floor(3.9)); print(ceil(3.1)); print(trunc(-3.9)); print(min(3, 8)); print(max(3, 8)); print(min_f(1.5, 0.5)); print(max_f(1.5, 0.5)) }`, '5\n2.5\n3\n4\n-3\n3\n8\n0.5\n1.5'],
  ['092_math_trig_pow', `fn main() { print(to_int(pow(2.0, 10.0))); print(cos(0.0)); print(sin(0.0)); print(to_int(atan2(0.0, 1.0))) }`, '1024\n1\n0\n0'],
  ['093_gc_cycle_2', `enum Opt<T> { None, Some(T) }\nstruct N { next: Opt<N> }\nfn mk() { let a = N { next: Opt::None }; let b = N { next: Opt::Some(a) }; a.next = Opt::Some(b) }\nfn main() { gc_collect(); let b = gc_live_objects(); for i in 0..30 { mk() }; gc_collect(); print(gc_live_objects() - b) }`, '0'],
  ['094_gc_cycle_self', `enum Opt<T> { None, Some(T) }\nstruct N { self_ref: Opt<N> }\nfn mk() { let a = N { self_ref: Opt::None }; a.self_ref = Opt::Some(a) }\nfn main() { gc_collect(); let b = gc_live_objects(); for i in 0..30 { mk() }; gc_collect(); print(gc_live_objects() - b) }`, '0'],
  ['095_gc_cycle_arr', `struct G { peers: [G] }\nfn mk() { let a = G { peers: [] }; let b = G { peers: [] }; a.peers.push(b); b.peers.push(a) }\nfn main() { gc_collect(); let b = gc_live_objects(); for i in 0..20 { mk() }; gc_collect(); print(gc_live_objects() - b) }`, '0'],
  ['096_gc_memory_grow', `fn main() { let a: [str] = []; for i in 0..600 { a.push("item_" + int_to_str(i)) }; gc_collect(); print(a.len()); print(a[0]); print(a[599]) }`, '600\nitem_0\nitem_599'],
  ['097_opt_const_fold_dead', `const FLAG = false\nfn dead_fn() -> int { 12345 }\nfn main() { let x = (2 + 3) * (4 + 6) - 8 / 2; if FLAG { print(dead_fn()) } else { print(x) } }`, '46'],
  ['098_opt_licm_loop', `fn calc(n: int, a: int, b: int) -> int { let mut s = 0; for i in 0..n { let k = a * b + 7; s += k + i }; s }\nfn main() { print(calc(10, 3, 4)) }`, '235'],
  ['099_quicksort', `fn qsort(a: [int], lo: int, hi: int) { if lo >= hi { return }; let p = a[hi]; let mut i = lo; for j in lo..hi { if a[j] < p { let t = a[i]; a[i] = a[j]; a[j] = t; i += 1 } }; let t = a[i]; a[i] = a[hi]; a[hi] = t; qsort(a, lo, i - 1); qsort(a, i + 1, hi) }\nfn main() { let a = [9, 3, 7, 1, 8, 2, 6, 4, 5]; qsort(a, 0, a.len() - 1); let mut s = ""; for x in a { s += int_to_str(x) }; print(s) }`, '123456789'],
  ['100_block_comments_nested', `/* outer /* nested */ still comment */ fn main() { print(/* inline */ 123) }`, '123'],
];

const failTests = [
  ['001_lex_bad_char', `fn main() { let x = @5 }`, ['L007', 'hint:']],
  ['002_lex_unterminated_str', `fn main() { let s = "hello }`, ['L004', 'hint:']],
  ['003_lex_single_quote', `fn main() { let s = 'hi' }`, ['L007', 'double quotes']],
  ['004_parse_missing_brace', `fn main() { let x = 1`, ['P001']],
  ['005_parse_bad_top_level', `foobar 123`, ['P005']],
  ['006_parse_missing_colon_struct', `struct P { x int }`, ['P001', 'hint:']],
  ['007_parse_missing_arrow_match', `fn main() { match 1 { 1 2, _ => 3 } }`, ['P001', 'hint:']],
  ['008_type_mismatch_let', `fn main() { let x: int = "nope" }`, ['T010', 'expected']],
  ['009_type_int_float_mix', `fn main() { let x = 1 + 2.5 }`, ['T022', 'as float']],
  ['010_type_return_mismatch', `fn f() -> int { return "bad" }`, ['T011']],
  ['011_type_missing_return', `fn f() -> int { return }`, ['T012']],
  ['012_type_immutable_assign', `fn main() { let x = 1; x = 2 }`, ['T024', 'let mut']],
  ['013_type_undef_var', `fn main() { print(nope) }`, ['T019']],
  ['014_type_undef_fn', `fn main() { missing_fn(1) }`, ['T055']],
  ['015_type_wrong_arity', `fn f(a: int, b: int) -> int { a + b }\nfn main() { f(1) }`, ['T053']],
  ['016_type_unknown_type', `fn main() { let s: string = "hi" }`, ['T006', 'str']],
  ['017_type_unknown_field', `struct P { x: int }\nfn main() { let p = P { x: 1 }; print(p.z) }`, ['T028']],
  ['018_type_missing_field', `struct P { x: int, y: int }\nfn main() { let p = P { x: 1 } }`, ['T036']],
  ['019_type_empty_arr_untyped', `fn main() { let a = [] }`, ['T031', '[int]']],
  ['020_type_break_outside_loop', `fn main() { break }`, ['T013']],
  ['021_type_continue_outside_loop', `fn main() { continue }`, ['T014']],
  ['022_type_match_missing_variant', `enum E { A, B, C }\nfn f(e: E) -> int { match e { A => 1, B => 2 } }`, ['T061', 'E::C']],
  ['023_type_match_nested_missing', `enum O<T> { None, Some(T) }\nfn f(x: O<bool>) -> int { match x { None => 0, Some(true) => 1 } }`, ['T061', 'Some(false)']],
  ['024_type_match_int_no_wild', `fn f(x: int) -> int { match x { 0 => 1, 1 => 2 } }`, ['T061', '_']],
  ['025_type_match_bool_missing', `fn f(b: bool) -> int { match b { true => 1 } }`, ['T061', 'false']],
  ['026_type_match_arm_mismatch', `fn f(x: int) -> int { match x { 0 => 1, _ => "no" } }`, ['T060']],
  ['027_type_if_branch_mismatch', `fn f(c: bool) -> int { if c { 1 } else { "no" } }`, ['T058']],
  ['028_multi_error_recovery', `enum S { A, B }\nfn f(s: S) -> int { match s { A => 1 } }\nfn main() {\n  let x = 1\n  x = 2\n  let y: float = 42\n  print(undef_id)\n}`, ['T061', 'T024', 'T010', 'T019']],
];

for (const [name, src, expected] of passTests) {
  fs.writeFileSync(path.join(PASS_DIR, `${name}.lum`), src.trim() + '\n', 'utf8');
  fs.writeFileSync(path.join(PASS_DIR, `${name}.expected`), expected + '\n', 'utf8');
}

for (const [name, src, mustContain] of failTests) {
  fs.writeFileSync(path.join(FAIL_DIR, `${name}.lum`), src.trim() + '\n', 'utf8');
  fs.writeFileSync(path.join(FAIL_DIR, `${name}.expected-err`), JSON.stringify(mustContain) + '\n', 'utf8');
}

console.log(`Generated ${passTests.length} pass tests and ${failTests.length} fail tests.`);
