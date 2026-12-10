import "server-only";
import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatIngredient, formatMinutes, type IngredientSection, type StepSection } from "@/lib/recipe";

export type PdfRecipe = {
  title: string;
  credit_name: string | null;
  credit_note: string | null;
  summary: string | null;
  servings: string | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  notes: string | null;
  origin_story: string | null;
  tags: string[] | null;
  author_name: string | null;
  ingredients: IngredientSection[];
  steps: StepSection[];
  /** JPEG or PNG bytes of the original card, shown on their own page. */
  originalImages: { data: Buffer; format: "jpg" | "png" }[];
  /** First food photo, shown under the title. */
  foodImage?: { data: Buffer; format: "jpg" | "png" } | null;
};

const ink = "#2B2420";
const soft = "#6B5F57";
const tomato = "#B5452B";
const line = "#E8DED2";

const s = StyleSheet.create({
  page: { paddingTop: 54, paddingBottom: 60, paddingHorizontal: 54, fontFamily: "Helvetica", fontSize: 11, color: ink, lineHeight: 1.45 },
  credit: { fontFamily: "Times-Italic", fontSize: 14, color: tomato },
  title: { fontFamily: "Times-Bold", fontSize: 26, marginTop: 2, lineHeight: 1.15 },
  summary: { fontFamily: "Times-Italic", fontSize: 12, color: soft, marginTop: 6 },
  meta: { marginTop: 8, fontSize: 10, color: soft },
  rule: { borderBottomWidth: 1, borderBottomColor: line, marginVertical: 14 },
  cols: { flexDirection: "row", gap: 24 },
  left: { width: "38%" },
  right: { width: "62%" },
  h2: { fontFamily: "Times-Bold", fontSize: 15, marginBottom: 6 },
  h3: { fontFamily: "Helvetica-Bold", fontSize: 8.5, color: soft, textTransform: "uppercase", letterSpacing: 0.6, marginTop: 6, marginBottom: 3 },
  ingredient: { marginBottom: 3 },
  stepRow: { flexDirection: "row", marginBottom: 6 },
  stepNum: { width: 18, fontFamily: "Helvetica-Bold", color: tomato },
  stepText: { flex: 1 },
  box: { marginTop: 16, padding: 12, backgroundColor: "#FBF7F0", borderRadius: 6 },
  boxTitle: { fontFamily: "Helvetica-Bold", fontSize: 10, marginBottom: 3 },
  story: { fontFamily: "Times-Italic", fontSize: 12 },
  food: { marginTop: 12, maxHeight: 220, objectFit: "cover", borderRadius: 6 },
  footer: { position: "absolute", bottom: 28, left: 54, right: 54, flexDirection: "row", justifyContent: "space-between", fontSize: 8.5, color: soft },
  originalPage: { padding: 40, alignItems: "center", justifyContent: "center" },
  originalLabel: { fontFamily: "Times-Italic", fontSize: 12, color: soft, marginBottom: 10 },
  original: { maxWidth: "100%", maxHeight: 680, objectFit: "contain" },
});

function Footer({ title }: { title: string }) {
  return (
    <View style={s.footer} fixed>
      <Text>{title}</Text>
      <Text>From our Circle Dish recipe box</Text>
    </View>
  );
}

function RecipeDocument({ r }: { r: PdfRecipe }) {
  const meta = [
    r.servings && `Serves ${r.servings}`,
    formatMinutes(r.prep_minutes) && `Prep ${formatMinutes(r.prep_minutes)}`,
    formatMinutes(r.cook_minutes) && `Cook ${formatMinutes(r.cook_minutes)}`,
  ].filter(Boolean) as string[];
  let n = 0;
  return (
    <Document title={r.title} author={r.author_name ?? undefined} creator="Circle Dish" producer="Circle Dish">
      <Page size="LETTER" style={s.page} wrap>
        {r.credit_name && <Text style={s.credit}>from {r.credit_name}{r.credit_note ? `, ${r.credit_note}` : ""}</Text>}
        <Text style={s.title}>{r.title}</Text>
        {r.summary && <Text style={s.summary}>{r.summary}</Text>}
        {meta.length > 0 && <Text style={s.meta}>{meta.join("  ·  ")}</Text>}
        {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf images have no alt */}
        {r.foodImage && <Image style={s.food} src={{ data: r.foodImage.data, format: r.foodImage.format }} />}
        <View style={s.rule} />
        <View style={s.cols}>
          <View style={s.left}>
            <Text style={s.h2}>Ingredients</Text>
            {r.ingredients.map((sec, i) => (
              <View key={i} wrap={false}>
                {sec.title && <Text style={s.h3}>{sec.title}</Text>}
                {sec.items.map((it, j) => (
                  <Text key={j} style={s.ingredient}>{formatIngredient(it)}</Text>
                ))}
              </View>
            ))}
          </View>
          <View style={s.right}>
            <Text style={s.h2}>Steps</Text>
            {r.steps.map((sec, i) => (
              <View key={i}>
                {sec.title && <Text style={s.h3}>{sec.title}</Text>}
                {sec.steps.map((st, j) => (
                  <View key={j} style={s.stepRow} wrap={false}>
                    <Text style={s.stepNum}>{++n}.</Text>
                    <Text style={s.stepText}>{st}</Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </View>
        {r.notes && (
          <View style={s.box} wrap={false}>
            <Text style={s.boxTitle}>Notes and tips</Text>
            <Text>{r.notes}</Text>
          </View>
        )}
        {r.origin_story && (
          <View style={s.box}>
            <Text style={s.boxTitle}>The story behind it</Text>
            <Text style={s.story}>{r.origin_story}</Text>
          </View>
        )}
        {r.tags && r.tags.length > 0 && <Text style={[s.meta, { marginTop: 14 }]}>{r.tags.map((t) => `#${t}`).join("  ")}</Text>}
        <Footer title={r.title} />
      </Page>
      {r.originalImages.map((img, i) => (
        <Page key={i} size="LETTER" style={s.originalPage}>
          <Text style={s.originalLabel}>The original{r.originalImages.length > 1 ? ` (${i + 1} of ${r.originalImages.length})` : ""}</Text>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- react-pdf images have no alt */}
          <Image style={s.original} src={{ data: img.data, format: img.format }} />
        </Page>
      ))}
    </Document>
  );
}

export async function recipePdf(r: PdfRecipe): Promise<Buffer> {
  return renderToBuffer(<RecipeDocument r={r} />);
}
