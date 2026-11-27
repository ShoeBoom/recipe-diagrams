/**
 * The recipe document an author (usually an LLM) passes to `show_recipe`.
 *
 * A recipe is a tree: `dish` is the last step, and every step lists what goes
 * into it, ingredients as text and earlier steps nested. The table is laid out
 * from that nesting (see layout.ts), so the author never places rows or
 * columns and there is no layout to get wrong. On top of that, `inputs`
 * declares the numbers a cook can adjust, `derived` names formulas over them,
 * and any label may contain `{expression}` slots (see template.ts).
 *
 * The schema only knows labels and formulas as strings; whether they work is
 * found out by rendering them (see render.ts). Field descriptions become the
 * tool's JSON Schema, so they carry the authoring guidance an agent sees.
 *
 * Server only: client code imports the types from here, never the values.
 * Builds on the expression package only for what counts as a name.
 */

import { z } from "zod";
import { IDENTIFIER } from "@recipe-diagrams/expression";

/** An input id or a derived key. Formulas refer to it, so it has to be something the expression parser reads as a name. */
const Name = z
  .string()
  .regex(IDENTIFIER, "must be an identifier (letters, digits, underscore)")
  .describe("An identifier formulas can refer to: letters, digits and underscores.");

/** Any string an author writes: a label, a unit, a formula. The cap keeps formulas shallow enough to parse. */
const Text = z.string().max(500);

/** Fields every input control shares. */
const InputFields = {
  id: Name,
  label: Text,
  default: z.number(),
  step: z
    .number()
    .positive()
    .describe("How far one press of the buttons, or one notch of the slider, moves the value."),
  unit: Text.optional().describe('Shown next to the control, e.g. "g" or "%". Display only.'),
};

type Bounds = { default: number; min?: number; max?: number };

/** Bounds an author declares can't contradict each other or the default; missing bounds are skipped. */
const withinBounds = [
  z.refine<Bounds>(({ min = -Infinity, max = Infinity }) => min <= max, {
    path: ["min"],
    message: "must not be greater than max",
    // The default can't be checked against bounds that contradict each other.
    abort: true,
  }),
  z.refine<Bounds>(({ default: value, min = -Infinity }) => value >= min, {
    path: ["default"],
    message: "must be at least min",
  }),
  z.refine<Bounds>(({ default: value, max = Infinity }) => value <= max, {
    path: ["default"],
    message: "must be at most max",
  }),
];

/** −/+ buttons around a typed number. Bounds are optional; without them the value is free. */
const Stepper = z
  .object({
    ...InputFields,
    control: z.literal("stepper"),
    min: z.number().optional(),
    max: z.number().optional(),
  })
  .check(...withinBounds)
  .describe(
    "A typed number with -/+ buttons. Bounds are optional; give a `min` above zero to an input that formulas divide by.",
  );

/** A draggable range, so it needs both ends. */
const Slider = z
  .object({ ...InputFields, control: z.literal("slider"), min: z.number(), max: z.number() })
  .check(...withinBounds)
  .describe("A draggable range, so it needs both `min` and `max`.");

const RecipeInput = z.discriminatedUnion("control", [Stepper, Slider]);

/**
 * One action and what it acts on. `from` comes before `label` so an author
 * writes what goes in before what is done with it, which is cooking order.
 */
const Step = z
  .object({
    get from(): z.ZodArray<z.ZodUnion<readonly [typeof Text, typeof Step]>> {
      return z
        .array(z.union([Text, Step]))
        .min(1)
        .describe(
          'What the step uses, top to bottom: ingredients as text, e.g. "{1.5 * scale} cups flour" (fixed amounts are plain text), and earlier steps nested. Preparation written inline, such as "onion, diced", is a step over that ingredient unless it is bought that way. An ingredient used at two stages is split into a portion at each.',
        );
    },
    label: Text.describe(
      'What to do with everything in `from`, e.g. "Knead 8–10 min, then rest 1 hr". A rest or rise is a step with a single input.',
    ),
  })
  .describe(
    "A step. In the table its cell spans the rows of every ingredient under it, one column right of its latest input.",
  );

export const Recipe = z
  .object({
    title: Text.describe(
      'Heads the table and may carry the yield, e.g. "Banana Bread ({round(10 * scale)} slices)".',
    ),
    inputs: z
      .array(RecipeInput)
      .default([])
      .describe("The numbers a cook can adjust. Omit for a static recipe."),
    derived: z
      .record(Name, Text)
      .default({})
      .describe(
        'Name → formula over inputs and earlier derived names, so a shared factor is written once, e.g. { "scale": "servings / 10" }.',
      ),
    setup: z
      .array(Text)
      .default([])
      .describe("Recipe-wide prerequisites shown above the rows, such as preheating."),
    dish: Step.describe(
      "The last step, which every ingredient and step is reached from. Steps that happen at the same time, such as a sauce simmering while dough rises, are siblings.",
    ),
  })
  // Input ids and derived names share one namespace in formulas.
  .superRefine((recipe, ctx) => {
    const names = new Set(Object.keys(recipe.derived));
    recipe.inputs.forEach(({ id }, index) => {
      if (names.has(id)) {
        ctx.addIssue({
          code: "custom",
          path: ["inputs", index, "id"],
          message: `"${id}" is defined more than once`,
        });
      }
      names.add(id);
    });
  });

export type Recipe = z.infer<typeof Recipe>;
export type RecipeInput = Recipe["inputs"][number];
export type Step = Recipe["dish"];
