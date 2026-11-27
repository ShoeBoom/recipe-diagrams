// The MCP server at /mcp: one tool, `show_recipe`, and the app (built by the ui
// package) that displays its result in chat. Rendered on demand, not prerendered.
//
// Stateless by design: every request builds a fresh server, nothing is stored, and
// the recipe lives only in the tool call and its result in the conversation.

import {
  RESOURCE_MIME_TYPE,
  registerAppResource,
  registerAppTool,
} from "@modelcontextprotocol/ext-apps/server";
import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import type { APIRoute } from "astro";
import html from "@recipe-diagrams/ui/index.html?raw";
import { Recipe } from "@recipe-diagrams/recipe/schema";

const DIAGRAM = "ui://recipe-diagrams/diagram.html";

const handler = createMcpHandler(() => {
  const server = new McpServer({ name: "recipe-diagrams", version: "0.0.0" });

  registerAppTool(
    server,
    "show_recipe",
    {
      title: "Show recipe diagram",
      description: [
        "Shows a recipe as a Cooking for Engineers-style table: ingredients are rows,",
        "columns are stages, and each step's cell spans the ingredient rows it uses.",
        "Write the recipe as what goes into what: `dish` is the last step, and every",
        "step lists its ingredients and the earlier steps it uses; rows and columns",
        "are laid out from that nesting. Every ingredient and instruction of the",
        "source recipe appears exactly once, in a label or as a row.",
        "Declare `inputs` (such as servings) and the diagram gets live controls:",
        "any label may contain `{expression}` slots that are recalculated as the cook",
        "adjusts them. Expressions use numbers, input and derived names, + - * /,",
        "parentheses, round(), floor(), ceil(), min(a, b) and max(a, b). A slot renders",
        "the nearest kitchen fraction; `{expression|0}`, `|1` or `|2` render that many",
        "decimals. Numbers written outside a slot never change.",
      ].join(" "),
      inputSchema: Recipe,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
      _meta: { ui: { resourceUri: DIAGRAM } },
    },
    // The schema is the only check here; the app evaluates the formulas and reports back.
    (recipe) => ({
      content: [
        {
          type: "text",
          text: "The diagram is shown to the user. If its formulas fail to render, the errors reach you as context with their next message.",
        },
      ],
      structuredContent: { recipe },
    }),
  );

  registerAppResource(server, "Recipe diagram", DIAGRAM, { mimeType: RESOURCE_MIME_TYPE }, () => ({
    contents: [{ uri: DIAGRAM, mimeType: RESOURCE_MIME_TYPE, text: html }],
  }));

  return server;
});

export const prerender = false;

export const ALL: APIRoute = ({ request }) => handler.fetch(request);
