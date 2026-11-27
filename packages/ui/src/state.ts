/**
 * A cook's session with one recipe: the input values they have set, and the
 * table those values produce.
 *
 * Builds on the recipe package's render, with Solid for the reactivity.
 */

import { createMemo } from "solid-js";
import { createStore } from "solid-js/store";
import { inputValues, renderRecipe } from "@recipe-diagrams/recipe/render";
import type { Recipe, RecipeInput } from "@recipe-diagrams/recipe/schema";

/** Keeps a value inside whatever bounds the input declares, and drops the float noise repeated stepping leaves behind (0.1 + 0.2). */
const clamp = (value: number, input: RecipeInput) =>
  Math.min(input.max ?? Infinity, Math.max(input.min ?? -Infinity, Number(value.toPrecision(12))));

export const createRecipeState = (recipe: Recipe) => {
  const [values, setValues] = createStore(inputValues(recipe));

  const outcome = createMemo(() => renderRecipe(recipe, values));

  return {
    recipe,
    /** Input id → current value. */
    values,
    /** The table for the current values, or `undefined` while a formula fails for them. */
    rendered: () => {
      const result = outcome();
      return result.ok ? result.rendered : undefined;
    },
    /** What went wrong for the current values; empty when the table rendered. */
    errors: () => {
      const result = outcome();
      return result.ok ? [] : result.errors;
    },
    set: (input: RecipeInput, value: number) => {
      if (Number.isFinite(value)) setValues(input.id, clamp(value, input));
    },
    reset: () => setValues(inputValues(recipe)),
    isDefault: () => recipe.inputs.every((input) => values[input.id] === input.default),
  };
};

export type RecipeState = ReturnType<typeof createRecipeState>;
