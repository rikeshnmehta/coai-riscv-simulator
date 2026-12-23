// Two-state, bounded combinational SystemVerilog. No host-language code generation.
export type Signals = Record<string, number>
export type Ports = { inputs: Signals; outputs: Signals }
export interface Circuit extends Ports {
  evaluate(inputs: Signals): Signals
}
export interface SVEvaluator {
  compile(source: string): Circuit
}
export class SyntaxIssue extends Error {
  constructor(
    public line: number,
    message: string,
  ) {
    super(message)
  }
}
type Token = { s: string; line: number }
function lex(source: string) {
  const tokens: Token[] = []
  const pattern =
    /\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/|\d[\d_]*'[sS]?[bBoOdDhH][\da-fA-F_?xXzZ]+|'[01]|\d[\d_]*|[a-zA-Z_$][\w$]*|>>>|<<<|==|!=|<=|>=|&&|\|\||<<|>>|~\^|\^~|./gy
  let line = 1
  for (const [s] of source.matchAll(pattern)) {
    if (!/^\s|^\/[/*]/.test(s)) tokens.push({ s, line })
    line += s.split('\n').length - 1
  }
  tokens.push({ s: '<end>', line })
  return tokens
}

const mask = (width: number) => (1n << BigInt(width)) - 1n
type Bits = { n: bigint; w: number; signed: boolean; wild: bigint; fill?: boolean }
const bits = (n: bigint, w = 32, signed = false, wild = 0n): Bits => ({
  n: BigInt.asUintN(w, n),
  w,
  signed,
  wild: BigInt.asUintN(w, wild),
})
const numeric = (v: Bits) => (v.signed ? BigInt.asIntN(v.w, v.n) : v.n)
const resize = (v: Bits, w: number) => bits(v.fill ? -1n : numeric(v), w, v.signed, v.wild)
const flag = (b: boolean) => bits(b ? 1n : 0n, 1)
type Env = Map<string, Bits>
type Expr = (env: Env, context?: number) => Bits
type Statement = (env: Env) => void
function literal(t: Token): Bits {
  const str = t.s.replaceAll('_', '').toLowerCase()
  if (str === "'1") return { ...bits(1n, 1), fill: true }
  if (str === "'0") return bits(0n, 1)
  if (!str.includes("'")) return bits(BigInt(str), 32, true)
  const [width, raw] = str.split("'"),
    w = Number(width)
  if (w < 1 || w > 256) throw new SyntaxIssue(t.line, 'Literal width must be 1–256')
  const signed = raw.startsWith('s'),
    base = raw[+signed],
    digits = raw.slice(1 + Number(signed))
  const radix = ({ b: 2, o: 8, d: 10, h: 16 } as Record<string, number>)[base]
  let n = 0n,
    wild = 0n
  for (const c of digits) {
    const z = 'z?'.includes(c),
      d = z || c === 'x' ? 0 : parseInt(c, radix)
    if (Number.isNaN(d)) throw new SyntaxIssue(t.line, `Bad digit in ${t.s}`)
    n = n * BigInt(radix) + BigInt(d)
    wild = wild * BigInt(radix) + BigInt(z ? radix - 1 : 0)
  }
  return bits(n, w, signed, wild)
}
const levels = ['||', '&&', '|', '^ ~^ ^~', '&', '== !=', '< <= > >=', '<< >> >>> <<<', '+ -', '* / %'].map(
  (s) => s.split(' '),
)
function binary(op: string, a: Bits, b: Bits, context = 0) {
  const signed = a.signed && b.signed
  const compare = ['==', '!=', '<', '<=', '>', '>=', '&&', '||'].includes(op)
  const shift = ['<<', '<<<', '>>', '>>>'].includes(op)
  const w = Math.max(a.w, shift ? 0 : b.w, compare ? 0 : context)
  const x = a.fill ? mask(w) : signed ? numeric(a) : a.n,
    y = b.fill ? mask(w) : signed ? numeric(b) : b.n
  const out = (n: bigint) => bits(n, w, signed)
  const distance = b.n > 256n ? 256n : b.n
  switch (op) {
    case '+':
      return out(x + y)
    case '-':
      return out(x - y)
    case '*':
      return out(x * y)
    case '/':
      return out(y ? x / y : 0n)
    case '%':
      return out(y ? x % y : 0n)
    case '&':
      return out(x & y)
    case '|':
      return out(x | y)
    case '^':
      return out(x ^ y)
    case '^~':
    case '~^':
      return out(~(x ^ y))
    case '<<':
    case '<<<':
      return bits(numeric(a) << distance, w, a.signed)
    case '>>':
      return bits(a.n >> distance, w, a.signed)
    case '>>>':
      return bits(numeric(a) >> distance, w, a.signed)
    case '==':
      return flag(x === y)
    case '!=':
      return flag(x !== y)
    case '<':
      return flag(x < y)
    case '>':
      return flag(x > y)
    case '<=':
      return flag(x <= y)
    case '>=':
      return flag(x >= y)
    case '&&':
      return flag(!!x && !!y)
    default:
      return flag(!!x || !!y)
  }
}
const concat = (a: Bits, b: Bits) =>
  bits((a.n << BigInt(b.w)) | b.n, Math.min(a.w + b.w, 256), false, (a.wild << BigInt(b.w)) | b.wild)
class Parser {
  pos = 0
  inputs: Signals = Object.create(null)
  outputs: Signals = Object.create(null)
  vars: Env = new Map()
  constructor(private tokens: Token[]) {}
  get token() {
    return this.tokens[this.pos]
  }
  get current(): string {
    return this.token.s
  }
  fail(msg: string): never {
    throw new SyntaxIssue(this.token.line, msg)
  }
  take(s: string) {
    if (this.current !== s) return false
    this.pos++
    return true
  }
  expect(s: string) {
    if (!this.take(s)) this.fail(`Expected '${s}', found '${this.current}'`)
  }
  id() {
    if (!/^[a-z_$]/i.test(this.current)) this.fail('Expected an identifier')
    return this.tokens[this.pos++].s
  }
  integer() {
    if (!/^\d+$/.test(this.current)) this.fail('Expected a constant bit index')
    const n = Number(this.tokens[this.pos++].s)
    if (n > 255) this.fail('Maximum bit index is 255')
    return n
  }
  declaration() {
    const kind = this.current
    if (!['input', 'output', 'logic', 'wire', 'reg'].includes(kind))
      this.fail('Expected a port or logic declaration')
    this.pos++
    if (kind === 'input' || kind === 'output') this.take('logic') || this.take('wire') || this.take('reg')
    const signed = this.take('signed')
    let w = 1
    if (this.take('[')) {
      w = this.integer() + 1
      this.expect(':')
      this.expect('0')
      this.expect(']')
    }
    do {
      const name = this.id()
      if (this.vars.has(name)) this.fail(`Duplicate signal '${name}'`)
      this.vars.set(name, bits(0n, w, signed))
      if (kind === 'input') this.inputs[name] = w
      if (kind === 'output') this.outputs[name] = w
      if (this.current !== ',' || ['input', 'output'].includes(this.tokens[this.pos + 1].s)) break
      this.pos++
    } while (true)
  }
  slice() {
    this.expect('[')
    const upper = this.expression()
    const lower = this.take(':') ? this.expression() : upper
    this.expect(']')
    return (env: Env) => {
      const hi = Math.min(256, Number(upper(env).n)),
        lo = Math.min(256, Number(lower(env).n))
      return { lo, w: Math.max(1, hi - lo + 1) }
    }
  }
  atom(): Expr {
    const token = this.token
    let expr: Expr
    if (['!', '~', '-', '+', '&', '|', '^'].includes(token.s)) {
      this.pos++
      const operand = this.atom()
      return (e, c) => {
        const a = operand(e),
          v = resize(a, Math.max(a.w, c ?? 0))
        if (token.s === '!') return flag(!a.n)
        if (token.s === '&') return flag(a.n === mask(a.w))
        if (token.s === '|') return flag(!!a.n)
        if (token.s === '^') return flag(a.n.toString(2).split('1').length % 2 === 0)
        return bits(token.s === '~' ? ~v.n : token.s === '-' ? -v.n : v.n, v.w, v.signed)
      }
    }
    if (this.take('(')) {
      expr = this.expression()
      this.expect(')')
    } else if (this.take('{')) {
      const first = this.expression()
      if (this.take('{')) {
        const part = this.expression()
        this.expect('}')
        this.expect('}')
        expr = (e) => {
          const v = part(e),
            times = Math.min(256, Number(first(e).n))
          let result = bits(0n, 0)
          for (let i = 0; i < times; i++) result = concat(result, v)
          return result
        }
      } else {
        const list = [first]
        while (this.take(',')) list.push(this.expression())
        this.expect('}')
        expr = (e) => list.map((item) => item(e)).reduce(concat)
      }
    } else if (/^[\d']/.test(token.s)) {
      this.pos++
      const v = literal(token)
      expr = () => v
    } else if (this.take('$signed') || this.take('$unsigned')) {
      this.expect('(')
      const inner = this.expression()
      this.expect(')')
      expr = (e) => ({ ...inner(e), signed: token.s === '$signed' })
    } else {
      const name = this.id()
      if (!this.vars.has(name)) throw new SyntaxIssue(token.line, `Undeclared signal '${name}'`)
      expr = (e) => e.get(name)!
    }
    while (this.current === '[') {
      const range = this.slice(),
        base = expr
      expr = (e) => {
        const { lo, w } = range(e)
        return bits(base(e).n >> BigInt(lo), w)
      }
    }
    return expr
  }
  expression(min = 0): Expr {
    let expr = this.atom()
    for (;;) {
      const op = this.current,
        prec = levels.findIndex((level) => level.includes(op))
      if (prec < min) break
      this.pos++
      const lhs = expr,
        rhs = this.expression(prec + 1)
      expr = (e, c) => binary(op, lhs(e), rhs(e), c)
    }
    if (!min && this.take('?')) {
      const cond = expr,
        yes = this.expression()
      this.expect(':')
      const no = this.expression()
      expr = (e, c) => (cond(e).n ? yes(e, c) : no(e, c))
    }
    return expr
  }
  target() {
    const name = this.id(),
      decl = this.vars.get(name)
    if (!decl || name in this.inputs) this.fail(`Expected writable signal, got '${name}'`)
    const slice = this.current === '[' ? this.slice() : undefined
    return (env: Env) => {
      const { w, lo } = slice ? slice(env) : { w: decl.w, lo: 0 }
      return {
        w,
        put: (n: bigint) => {
          const offset = BigInt(lo),
            prev = env.get(name)!.n
          env.set(name, bits((prev & ~(mask(w) << offset)) | ((n & mask(w)) << offset), decl.w, decl.signed))
        },
      }
    }
  }
  assignment(): Statement {
    const group = this.take('{'),
      targets = [this.target()]
    if (group) {
      while (this.take(',')) targets.push(this.target())
      this.expect('}')
    }
    this.expect('=')
    const rhs = this.expression()
    this.expect(';')
    return (env) => {
      const dest = targets.map((t) => t(env)),
        width = dest.reduce((n, t) => n + t.w, 0)
      let n = resize(rhs(env, width), width).n
      for (const t of dest.reverse()) {
        t.put(n)
        n >>= BigInt(t.w)
      }
    }
  }
  statement(): Statement {
    if (this.take(';')) return () => {}
    if (this.take('begin')) {
      const stmts: Statement[] = []
      while (!this.take('end')) stmts.push(this.statement())
      return (e) => {
        for (const s of stmts) s(e)
      }
    }
    if (this.take('if')) {
      this.expect('(')
      const cond = this.expression()
      this.expect(')')
      const yes = this.statement(),
        no = this.take('else') ? this.statement() : undefined
      return (e) => {
        if (cond(e).n) yes(e)
        else no?.(e)
      }
    }
    const z = this.take('casez')
    if (z || this.take('case')) {
      this.expect('(')
      const selector = this.expression()
      this.expect(')')
      const arms: { patterns: Expr[]; run: Statement }[] = []
      let fallback: Statement | undefined
      while (!this.take('endcase')) {
        if (this.take('default')) {
          this.take(':')
          fallback = this.statement()
          continue
        }
        const patterns = [this.expression()]
        while (this.take(',')) patterns.push(this.expression())
        this.expect(':')
        arms.push({ patterns, run: this.statement() })
      }
      return (e) => {
        const v = selector(e)
        for (const { patterns, run } of arms) {
          if (
            patterns.some((p) => {
              const b = p(e)
              return ((v.n ^ b.n) & ~(z ? b.wild | v.wild : 0n)) === 0n
            })
          ) {
            run(e)
            return
          }
        }
        fallback?.(e)
      }
    }
    return this.assignment()
  }
  parse(): Circuit {
    this.expect('module')
    this.id()
    this.expect('(')
    if (this.current !== ')') {
      do {
        this.declaration()
      } while (this.take(','))
    }
    this.expect(')')
    this.expect(';')
    const blocks: Statement[] = []
    while (!this.take('endmodule')) {
      if (this.take('assign')) blocks.push(this.assignment())
      else if (this.take('always_comb')) blocks.push(this.statement())
      else if (['logic', 'wire', 'reg'].includes(this.current)) {
        this.declaration()
        this.expect(';')
      } else this.fail('Expected a declaration, assign, always_comb or endmodule')
    }
    this.expect('<end>')
    const { inputs, outputs, vars } = this
    return {
      inputs,
      outputs,
      evaluate(values) {
        const env = new Map(vars)
        for (const [name, w] of Object.entries(inputs))
          env.set(name, bits(BigInt(values[name] ?? 0), w, vars.get(name)!.signed))
        // Continuous assignments can occur in reverse dependency order. Bound feedback.
        for (let pass = 0; pass < Math.min(blocks.length, 128); pass++) {
          const before = new Map(env)
          for (const run of blocks) run(env)
          if ([...env].every(([name, v]) => before.get(name)!.n === v.n)) break
        }
        return Object.fromEntries(Object.keys(outputs).map((k) => [k, Number(env.get(k)!.n & 0xffffffffn)]))
      },
    }
  }
}
export const evaluator: SVEvaluator = { compile: (source) => new Parser(lex(source)).parse() }
export type Vector = { name: string; inputs: Signals; expected: Signals }
export function testbench(c: Circuit, vectors: Vector[]) {
  return vectors.map((v) => {
    const actual = c.evaluate(v.inputs)
    return { ...v, actual, pass: Object.entries(v.expected).every(([key, val]) => actual[key] === val >>> 0) }
  })
}
