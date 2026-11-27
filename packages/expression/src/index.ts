/**
 * A tiny calculator for recipe formulas: text and named numbers in, one number out.
 *
 *   evaluateExpression("round(6 * scale)", new Map([["scale", 2]]))  →  12
 *
 * A formula may use numbers, names from the scope, `+ - * /`, unary minus,
 * parentheses, and the functions in `FUNCTIONS`. Nothing else exists: no
 * strings, no member access, no way to reach a JavaScript object, so a hostile
 * recipe has nothing to escape into. Names resolve against a `Map`, never a
 * plain object, so `constructor` and friends are just unknown names.
 *
 * Anything it cannot work out (bad syntax, an unknown name, division by zero,
 * a non-finite result) throws an `Error` whose message says what is wrong.
 *
 * Depends on nothing. It reads and works out a formula in one pass and nests
 * one call per parenthesis, so it expects short input; callers should cap it.
 */

/** The named numbers a formula can read. */
export type Scope = ReadonlyMap<string, number>;

/** The functions a formula may call, and how many arguments each takes. */
const FUNCTIONS = new Map<string, { arity: number; apply: (...args: number[]) => number }>([
  ["round", { arity: 1, apply: Math.round }],
  ["floor", { arity: 1, apply: Math.floor }],
  ["ceil", { arity: 1, apply: Math.ceil }],
  ["min", { arity: 2, apply: Math.min }],
  ["max", { arity: 2, apply: Math.max }],
]);

const NAME = "[A-Za-z_][A-Za-z0-9_]*";

/** What the calculator reads as a name, so anything a formula should refer to has to match it. */
export const IDENTIFIER = new RegExp(`^${NAME}$`);

type Token =
  | { type: "number"; value: number }
  | { type: "name"; value: string }
  | { type: "symbol"; value: string }
  | { type: "end" };

/** A number, a name, a symbol, or any other non-space character, which is an error. */
const TOKEN = new RegExp(String.raw`(\d+\.?\d*|\.\d+)|(${NAME})|([-+*/(),])|(\S)`, "g");

const tokenize = (source: string): Token[] => [
  ...Array.from(source.matchAll(TOKEN), ([, number, name, symbol, unexpected]): Token => {
    if (number !== undefined) return { type: "number", value: Number(number) };
    if (name !== undefined) return { type: "name", value: name };
    if (symbol !== undefined) return { type: "symbol", value: symbol };
    throw new Error(`unexpected character "${unexpected}"`);
  }),
  { type: "end" },
];

/** Works out a formula against a scope of named numbers. Throws when it cannot. */
export const evaluateExpression = (source: string, scope: Scope): number => {
  const tokens = tokenize(source);
  let position = 0;

  /** Consumes the next token if it is one of these symbols, and says which. */
  const take = (...symbols: string[]) => {
    const token = tokens[position]!;
    if (token.type !== "symbol" || !symbols.includes(token.value)) return undefined;
    position += 1;
    return token.value;
  };
  const expect = (symbol: string) => {
    if (take(symbol) === undefined) throw new Error(`expected "${symbol}"`);
  };

  // One function per precedence level, loosest first. Each reads its part of
  // the formula and returns that part's value.
  const sum = (): number => {
    let value = product();
    for (let op = take("+", "-"); op !== undefined; op = take("+", "-")) {
      value = op === "+" ? value + product() : value - product();
    }
    return value;
  };

  const product = (): number => {
    let value = unary();
    for (let op = take("*", "/"); op !== undefined; op = take("*", "/")) {
      const right = unary();
      if (op === "/" && right === 0) throw new Error("division by zero");
      value = op === "*" ? value * right : value / right;
    }
    return value;
  };

  const unary = (): number => (take("-") === undefined ? operand() : -unary());

  const operand = (): number => {
    if (take("(") !== undefined) {
      const value = sum();
      expect(")");
      return value;
    }
    const token = tokens[position++]!;
    if (token.type === "number") return token.value;
    if (token.type === "name") {
      return take("(") === undefined ? lookup(token.value) : call(token.value);
    }
    throw new Error(
      token.type === "end" ? "unexpected end of expression" : `unexpected "${token.value}"`,
    );
  };

  const lookup = (name: string): number => {
    const value = scope.get(name);
    if (value === undefined) throw new Error(`unknown name "${name}"`);
    return value;
  };

  /** Reads the arguments after `name(` and applies the function. */
  const call = (name: string): number => {
    const fn = FUNCTIONS.get(name);
    if (fn === undefined) throw new Error(`unknown function "${name}"`);
    const args = [sum()];
    while (take(",") !== undefined) args.push(sum());
    expect(")");
    if (args.length !== fn.arity) {
      throw new Error(`${name}() takes ${fn.arity} argument${fn.arity === 1 ? "" : "s"}`);
    }
    return fn.apply(...args);
  };

  const result = sum();
  if (tokens[position]!.type !== "end") throw new Error("unexpected trailing input");
  if (!Number.isFinite(result)) throw new Error("result is not a finite number");
  return result;
};
