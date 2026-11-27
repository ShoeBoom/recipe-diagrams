/**
 * Lays a dish out as the grid the table draws: ingredient rows, and one cell
 * per step spanning the rows of everything under it.
 *
 * Ingredients are the leaves, top to bottom in the order written. A step lands
 * one column right of its latest input, and its cell stretches right until the
 * step that uses it, so a product never goes blank while another branch
 * catches up. Columns are zero-based and don't count the ingredient column.
 *
 * Takes labels as given; rendering templates is render.ts's job.
 */

import type { Step } from "./schema.ts";

export type Cell = { rows: [number, number]; columns: [number, number]; label: string };

export type Layout = { ingredients: string[]; columnCount: number; cells: Cell[] };

/** The column a step lands in: 0 when it uses only ingredients, otherwise one right of its latest input. */
const column = (step: Step): number =>
  Math.max(...step.from.map((input) => (typeof input === "string" ? 0 : column(input) + 1)));

export const layoutDish = (dish: Step): Layout => {
  const ingredients: string[] = [];
  const cells: Cell[] = [];
  /** Appends the step's ingredients as rows, then its cell, which reaches the column before `usedAt`. */
  const place = (step: Step, usedAt: number) => {
    const first = ingredients.length;
    const at = column(step);
    for (const input of step.from) {
      if (typeof input === "string") ingredients.push(input);
      else place(input, at);
    }
    cells.push({
      rows: [first, ingredients.length - 1],
      columns: [at, usedAt - 1],
      label: step.label,
    });
  };
  const last = column(dish);
  place(dish, last + 1);
  return { ingredients, columnCount: last + 1, cells };
};
