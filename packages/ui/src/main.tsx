/**
 * Entry point of the MCP app. The host loads this page in a sandboxed iframe
 * and sends the `show_recipe` tool result; the recipe in it is rendered, and
 * any formula errors are passed to the model as context. The page takes on the
 * host's theme, colours and fonts (see theme.css).
 */

import {
  App,
  applyDocumentTheme,
  applyHostFonts,
  applyHostStyleVariables,
} from "@modelcontextprotocol/ext-apps";
import { createEffect } from "solid-js";
import { render } from "solid-js/web";
import type { Recipe } from "@recipe-diagrams/recipe/schema";
import { RecipeDiagram } from "./RecipeDiagram.tsx";
import { createRecipeState, type RecipeState } from "./state.ts";
import "./theme.css";

/** The formula errors as text, with the input values they occur at. */
const describeErrors = (state: RecipeState) => {
  const inputs = Object.entries(state.values).map(([id, value]) => `${id} = ${value}`);
  return [
    `The recipe diagram fails to render for inputs: ${inputs.join(", ") || "none"}`,
    ...state.errors(),
  ].join("\n");
};

const app = new App({ name: "recipe-diagrams", version: "0.0.0" });
// The SDK swallows handler errors unless asked to report them.
app.onerror = (error) => console.error(error);

app.addEventListener("toolresult", (result) => {
  // The server validated the recipe before putting it here, so it is taken as is.
  const { recipe } = result.structuredContent as { recipe: Recipe };
  render(() => {
    const state = createRecipeState(recipe);
    // The host keeps only the latest update and passes it to the model with the
    // user's next message, so errors are sent as they change and, once fixed,
    // cleared with one empty update. Nothing is sent while the diagram renders.
    if (app.getHostCapabilities()?.updateModelContext) {
      createEffect((hadErrors: boolean) => {
        const hasErrors = state.errors().length > 0;
        if (hasErrors || hadErrors) {
          void app.updateModelContext({
            content: hasErrors ? [{ type: "text", text: describeErrors(state) }] : [],
          });
        }
        return hasErrors;
      }, false);
    }
    return <RecipeDiagram state={state} />;
  }, document.getElementById("root")!);
});

/** Applies whatever subset of theme, style variables and fonts the host sends. */
const applyHostStyles = () => {
  const { theme, styles } = app.getHostContext() ?? {};
  if (theme) applyDocumentTheme(theme);
  if (styles?.variables) applyHostStyleVariables(styles.variables);
  if (styles?.css?.fonts) applyHostFonts(styles.css.fonts);
};
// Changes arrive as partial updates; the SDK merges them into the host context before this runs.
app.addEventListener("hostcontextchanged", applyHostStyles);

await app.connect();
applyHostStyles();
