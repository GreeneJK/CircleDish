import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";

export const cardSchema = z.object({
  is_recipe: z.boolean().describe("False if the photos or pages do not show a recipe."),
  title: z.string().describe("Recipe title as written, or a short sensible title if none is written."),
  credit: z.string().describe('Whose recipe it is, if the card says so (e.g. "From the kitchen of Ruth"). Empty string if not shown.'),
  servings: z.string().describe("Servings or yield as written. Empty string if not shown."),
  prep_minutes: z.number().int().nullable(),
  cook_minutes: z.number().int().nullable(),
  ingredient_sections: z.array(
    z.object({
      title: z.string().describe('Section heading such as "Frosting", or empty string.'),
      items: z.array(z.string()).describe('One ingredient per entry, exactly as written but with abbreviations kept, e.g. "1 1/2 c. flour, sifted".'),
    }),
  ),
  step_sections: z.array(
    z.object({
      title: z.string().describe("Section heading, or empty string."),
      steps: z.array(z.string()).describe("One instruction per entry, in order, in the card's own words."),
    }),
  ),
  notes: z.string().describe("Any extra notes, tips or oven temperatures not covered above. Empty string if none."),
  unsure: z.array(z.string()).describe("Words or quantities that were hard to read, so the person can double-check them."),
});

export type CardDraft = z.infer<typeof cardSchema>;

const PROMPT = `You are transcribing a family recipe from photos or PDF pages (a handwritten card front and back, a cookbook page,
a clipping or a printed recipe). If the files hold more than one recipe, transcribe the first complete one.
Copy what is written faithfully: keep the cook's wording, quantities and abbreviations. Do not invent ingredients,
steps or amounts. If instructions are written as one paragraph, split them into clear steps without rewording.
If something is illegible, make your best reading and list it under "unsure".`;

export async function transcribeCard(images: { data: Uint8Array; mediaType: string }[]) {
  const { output } = await generateText({
    model: process.env.CARD_MODEL || "anthropic/claude-sonnet-5.5",
    output: Output.object({ schema: cardSchema }),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          ...images.map((img) => ({ type: "file" as const, mediaType: img.mediaType, data: img.data })),
        ],
      },
    ],
  });
  return output;
}
