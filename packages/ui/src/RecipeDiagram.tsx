/**
 * Renders a recipe as a Cooking for Engineers-style table with adjustable inputs.
 *
 * Give it the state from `createRecipeState`, which holds the recipe, the input
 * values and the rendered table, so this file is only the view.
 *
 * Styled with Tailwind utilities whose colours are the host's style variables
 * (see theme.css). Sizes inside the
 * table are in `em`, which keeps the proportions of the recipe-diagrams PNG
 * renderer at any font size.
 */

import { For, Match, Show, Switch, createMemo, type ComponentProps } from "solid-js";
import type { Cell } from "@recipe-diagrams/recipe/layout";
import type { RenderedRecipe } from "@recipe-diagrams/recipe/render";
import type { RecipeInput } from "@recipe-diagrams/recipe/schema";
import type { RecipeState } from "./state.ts";

export function RecipeDiagram(props: { state: RecipeState }) {
  return (
    <div class="grid gap-5 font-mono text-[12px] leading-[1.4] text-text-primary md:text-[15px]">
      <Show when={props.state.recipe.inputs.length > 0}>
        <form
          class="flex flex-wrap items-end gap-x-5 gap-y-3"
          onSubmit={(event) => event.preventDefault()}
        >
          <For each={props.state.recipe.inputs}>
            {(input) => (
              <InputControl
                input={input}
                value={props.state.values[input.id] ?? input.default}
                onChange={(value) => props.state.set(input, value)}
              />
            )}
          </For>
          <button
            type="button"
            class="h-9.5 cursor-pointer border border-border-primary bg-background-primary px-3.5 disabled:cursor-default disabled:opacity-40"
            onClick={props.state.reset}
            disabled={props.state.isDefault()}
          >
            Reset
          </button>
        </form>
      </Show>
      <Show
        when={props.state.rendered()}
        fallback={
          <ul class="list-disc pl-10 text-text-danger">
            <For each={props.state.errors()}>{(error) => <li>{error}</li>}</For>
          </ul>
        }
      >
        {(rendered) => <RecipeTable rendered={rendered()} />}
      </Show>
    </div>
  );
}

const inputId = (input: RecipeInput) => `recipe-input-${input.id}`;

/** Picks the widget the recipe asked for; both report plain numbers through `onChange`. */
function InputControl(props: {
  input: RecipeInput;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label class="grid gap-1" for={inputId(props.input)}>
      <span class="text-xs font-semibold tracking-wider uppercase">{props.input.label}</span>
      <Show when={props.input.control === "slider"} fallback={<Stepper {...props} />}>
        <Slider {...props} />
      </Show>
    </label>
  );
}

function Slider(props: ComponentProps<typeof InputControl>) {
  return (
    <span class="inline-flex h-9.5 items-center gap-3">
      <input
        id={inputId(props.input)}
        class="w-44 cursor-pointer accent-text-primary"
        type="range"
        min={props.input.min}
        max={props.input.max}
        step={props.input.step}
        value={props.value}
        onInput={(event) => props.onChange(Number(event.currentTarget.value))}
      />
      <output class="min-w-14 font-semibold tabular-nums" for={inputId(props.input)}>
        {props.value}
        <Show when={props.input.unit}>
          {(unit) => <span class="pl-1 font-normal text-text-secondary">{unit()}</span>}
        </Show>
      </output>
    </span>
  );
}

const STEP_BUTTON =
  "size-9 cursor-pointer bg-background-tertiary text-[1.1rem] hover:bg-background-info";

function Stepper(props: ComponentProps<typeof InputControl>) {
  return (
    <>
      <span class="inline-flex items-center border border-border-primary bg-background-primary">
        <button
          type="button"
          class={STEP_BUTTON}
          aria-label={`Decrease ${props.input.label}`}
          onClick={() => props.onChange(props.value - props.input.step)}
        >
          −
        </button>
        <input
          id={inputId(props.input)}
          class="h-9 w-18 [appearance:textfield] bg-background-primary text-center [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          type="number"
          inputmode="decimal"
          min={props.input.min}
          max={props.input.max}
          step={props.input.step}
          value={props.value}
          onChange={(event) => props.onChange(Number(event.currentTarget.value))}
        />
        <button
          type="button"
          class={STEP_BUTTON}
          aria-label={`Increase ${props.input.label}`}
          onClick={() => props.onChange(props.value + props.input.step)}
        >
          +
        </button>
        <Show when={props.input.unit}>
          {(unit) => <span class="px-2.5 text-text-secondary">{unit()}</span>}
        </Show>
      </span>
    </>
  );
}

/** One slot per (row, column): where a step's cell starts it spans down and right, slots it covers render nothing. */
type Slot = { kind: "cell"; cell: Cell } | { kind: "covered" } | { kind: "empty" };

/** Shared by every cell below the title bar: thin rule, side padding relative to the font. */
const CELL = "border border-border-primary px-[0.55em] align-middle wrap-break-word";

function RecipeTable(props: { rendered: RenderedRecipe }) {
  const grid = createMemo(() => {
    const { ingredients, columnCount, cells } = props.rendered;
    return ingredients.map((_, row) =>
      Array.from({ length: columnCount }, (_, column): Slot => {
        const cell = cells.find(
          ({ rows, columns }) =>
            rows[0] <= row && row <= rows[1] && columns[0] <= column && column <= columns[1],
        );
        if (cell === undefined) return { kind: "empty" };
        if (cell.rows[0] !== row || cell.columns[0] !== column) return { kind: "covered" };
        return { kind: "cell", cell };
      }),
    );
  });
  const columnCount = () => props.rendered.columnCount + 1;

  // Ingredient column takes 30% of the width, or 24% once there are six or more stages (matches the PNG renderer).
  const ingredientWidth = () => (props.rendered.columnCount >= 6 ? "w-[24%]" : "w-[30%]");
  // About 7 characters per step column; narrower screens scroll sideways instead of squeezing labels.
  const minWidth = () => `${props.rendered.columnCount * 7}em`;

  return (
    <div class="overflow-x-auto">
      <table
        class="w-full table-fixed border-4 border-background-inverse bg-background-primary"
        style={{ "min-width": minWidth() }}
      >
        {/* Fixed layout sizes columns from <col>, since the first row is one cell spanning them all. */}
        <colgroup>
          <col class={ingredientWidth()} />
        </colgroup>
        <thead>
          <tr>
            <th
              class="border border-background-inverse bg-background-inverse px-[0.6em] text-left py-[0.45em] text-[1.47em] leading-[1.3] font-bold text-text-inverse"
              colSpan={columnCount()}
            >
              {props.rendered.title}
            </th>
          </tr>
          <For each={props.rendered.setup}>
            {(step) => (
              <tr>
                <th
                  class={`${CELL} bg-background-tertiary py-[0.55em] text-left font-semibold`}
                  colSpan={columnCount()}
                >
                  {step}
                </th>
              </tr>
            )}
          </For>
        </thead>
        <tbody>
          <For each={props.rendered.ingredients}>
            {(ingredient, row) => (
              <tr class="group">
                <th
                  class={`${CELL} py-[0.5em] text-left font-semibold group-odd:bg-background-secondary group-even:bg-background-tertiary`}
                >
                  {ingredient}
                </th>
                <For each={grid()[row()]}>
                  {(slot) => (
                    <Switch>
                      <Match when={slot.kind === "cell" && slot.cell}>
                        {(cell) => (
                          <td
                            class={`${CELL} bg-background-info py-[0.5em] text-center font-medium`}
                            rowSpan={cell().rows[1] - cell().rows[0] + 1}
                            colSpan={cell().columns[1] - cell().columns[0] + 1}
                          >
                            {cell().label}
                          </td>
                        )}
                      </Match>
                      <Match when={slot.kind === "empty"}>
                        <td class={`${CELL} bg-background-primary`} />
                      </Match>
                    </Switch>
                  )}
                </For>
              </tr>
            )}
          </For>
        </tbody>
      </table>
    </div>
  );
}
