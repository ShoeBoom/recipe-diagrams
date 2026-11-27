/**
 * Turns a recipe and the cook's input values into the plain strings a table shows.
 *
 * The app calls this on every input change; the server never evaluates
 * formulas, it only checks the recipe's shape against schema.ts.
 *
 * Builds on the expression package for the derived formulas, template.ts for
 * the labels and layout.ts for where they go.
 */

import { evaluateExpression } from "@recipe-diagrams/expression";
import { layoutDish, type Layout } from "./layout.ts";
import type { Recipe, Step } from "./schema.ts";
import { renderTemplate } from "./template.ts";

/** Input id → current value. */
export type InputValues = Record<string, number>;

/** Every input at its default. */
export const inputValues = (recipe: Recipe): InputValues =>
  Object.fromEntries(recipe.inputs.map((input) => [input.id, input.default]));

/** A recipe with every slot filled in and laid out. */
export type RenderedRecipe = { title: string; setup: string[] } & Layout;

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/**
 * Renders every label for the given input values. A formula can fail for some
 * values and not others (dividing by an input that reached zero), so failures
 * come back as a list of `field: what went wrong` instead of throwing.
 */
export const renderRecipe = (
  recipe: Recipe,
  values: InputValues,
): { ok: true; rendered: RenderedRecipe } | { ok: false; errors: string[] } => {
  // Input values first, then derived formulas in declaration order, so each may use the names before it.
  const scope = new Map(Object.entries(values));
  for (const [name, formula] of Object.entries(recipe.derived)) {
    try {
      scope.set(name, evaluateExpression(formula, scope));
    } catch (error) {
      // Labels that use this name would only repeat the failure, so stop here.
      return { ok: false, errors: [`derived.${name}: ${reason(error)}`] };
    }
  }

  // A label that fails is recorded and rendering carries on, so one pass reports every broken label.
  const errors: string[] = [];
  const fill = (field: string, text: string) => {
    try {
      return renderTemplate(text, scope);
    } catch (error) {
      errors.push(`${field}: ${reason(error)}`);
      return "";
    }
  };
  /** Fills a step and everything under it, naming failures by their path in the recipe. */
  const fillStep = (path: string, step: Step): Step => ({
    from: step.from.map((input, i) =>
      typeof input === "string"
        ? fill(`${path}.from[${i}]`, input)
        : fillStep(`${path}.from[${i}]`, input),
    ),
    label: fill(`${path}.label`, step.label),
  });
  const rendered = {
    title: fill("title", recipe.title),
    setup: recipe.setup.map((text, i) => fill(`setup[${i}]`, text)),
    ...layoutDish(fillStep("dish", recipe.dish)),
  };
  return errors.length > 0 ? { ok: false, errors } : { ok: true, rendered };
};
