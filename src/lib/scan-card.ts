import "server-only";
import { generateText, Output } from "ai";
import { cardSchema } from "@/lib/card-draft";

export { cardSchema };
export type { CardDraft } from "@/lib/card-draft";

const PROMPT = `You are transcribing ONE family recipe from photos or PDF pages (a handwritten card front and back, a cookbook page,
a clipping or a printed recipe). All the files you are given belong to the same recipe. If they hold more than one recipe,
transcribe the first complete one.
Copy what is written faithfully: keep the cook's wording, quantities and abbreviations. Do not invent ingredients,
steps, amounts, stories or credits. If instructions are written as one paragraph, split them into clear steps without rewording.
Fill every field you can find on the page. For each field in "confidence", say "sure" when it is clearly written,
"unsure" when you had to guess at handwriting, smudges or a cut-off page, and "missing" when it is not on the page.
If something is illegible, make your best reading and list the exact words you guessed under "unsure".
A name that is part of the written title (for example "Grandma Ruth's Lemon Bars") is clearly written: credit confidence is "sure".
Keep the recipe fields to what the page says. Anything about HOW you read it (a crossed-out word you skipped, a replacement
you used, a word you guessed) goes only in "check_notes", never in notes, story or any other field. When a replacement is written
as an instruction ("use 1/4 cup honey instead"), put the replacement in the ingredients as a normal line ("1/4 cup honey").
Section headings go in the section "title" fields, never as "##" or "Crust:" lines inside the items or steps.
Last, look for a photograph of the finished dish (common on printed recipes, cookbook pages and clippings, rare on handwritten
cards). If there is one, report where it is in "food_photo" so it can be cut out. The files are labelled "File 1", "File 2" and so on.`;

export async function transcribeCard(images: { data: Uint8Array; mediaType: string }[]) {
  const { output } = await generateText({
    model: process.env.CARD_MODEL || "anthropic/claude-sonnet-5.5",
    output: Output.object({ schema: cardSchema }),
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: PROMPT },
          ...images.flatMap((img, i) => [
            { type: "text" as const, text: `File ${i + 1} (${img.mediaType === "application/pdf" ? "PDF" : "photo"}):` },
            { type: "file" as const, mediaType: img.mediaType, data: img.data },
          ]),
        ],
      },
    ],
  });
  return output;
}
