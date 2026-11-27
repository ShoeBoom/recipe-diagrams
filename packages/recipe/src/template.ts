/**
 * Labels are plain strings with `{expression}` or `{expression|format}` slots.
 * Everything outside a slot is literal text. A number that should scale lives
 * in a slot; a number that should stay fixed is just written as text.
 *
 * Formats:
 *   (none)  nearest kitchen fraction, e.g. "2 ½"
 *   0 1 2   that many decimal places, e.g. "{flour|0} g"
 *
 * Builds on the expression package, which works out what is inside a slot.
 */

import { evaluateExpression, type Scope } from "@recipe-diagrams/expression";

const FORMATS = ["fraction", "0", "1", "2"] as const;
type Format = (typeof FORMATS)[number];

/** Candidate fractions a cook can actually measure, as [value, symbol]. */
const FRACTIONS: [number, string][] = [
  [0, ""],
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
  [1, ""],
];

const formatNumber = (value: number, format: Format): string => {
  if (format !== "fraction") {
    const fixed = value.toFixed(Number(format));
    return fixed === "-0" || /^-0\.0+$/.test(fixed) ? fixed.slice(1) : fixed;
  }
  const sign = value < 0 ? "-" : "";
  const magnitude = Math.abs(value);
  let whole = Math.floor(magnitude);
  const remainder = magnitude - whole;
  let [nearest, symbol] = FRACTIONS[0]!;
  for (const [candidate, candidateSymbol] of FRACTIONS) {
    if (Math.abs(candidate - remainder) < Math.abs(nearest - remainder)) {
      [nearest, symbol] = [candidate, candidateSymbol];
    }
  }
  if (nearest === 1) whole += 1;
  if (whole === 0 && symbol === "") return magnitude > 0 ? `${sign}<⅛` : "0";
  if (whole === 0) return `${sign}${symbol}`;
  return `${sign}${whole}${symbol ? ` ${symbol}` : ""}`;
};

/** Turns one slot body, `expression` or `expression|format`, into its formatted number. */
const renderSlot = (body: string, scope: Scope): string => {
  const pipe = body.indexOf("|");
  const source = pipe === -1 ? body : body.slice(0, pipe);
  const formatText = pipe === -1 ? "fraction" : body.slice(pipe + 1).trim();
  const format = FORMATS.find((candidate) => candidate === formatText);
  if (format === undefined) {
    throw new Error(`unknown format "${formatText}" in {${body}}; use 0, 1, or 2`);
  }
  try {
    return formatNumber(evaluateExpression(source, scope), format);
  } catch (error) {
    throw new Error(`in {${body}}: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/** Fills every slot of a label from a scope of named numbers. Throws when a slot is malformed or cannot be worked out. */
export const renderTemplate = (text: string, scope: Scope): string =>
  // Splitting on `{…}` leaves literal text at even positions and slot bodies at odd ones.
  text
    .split(/\{([^{}]*)\}/)
    .map((part, index) => {
      if (index % 2 === 1) return renderSlot(part, scope);
      if (/[{}]/.test(part)) throw new Error(`unmatched "{" or "}" in "${text}"`);
      return part;
    })
    .join("");
