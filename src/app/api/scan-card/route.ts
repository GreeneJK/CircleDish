import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isOwnPath, MEDIA_BUCKET } from "@/lib/media";
import { transcribeCard } from "@/lib/scan-card";
import { MAX_FILES_PER_PICK, mediaTypeFor } from "@/lib/files";
import { pdfProblem } from "@/lib/pdf-pages";
import { claimUsage, SCAN_LIMIT_MESSAGE } from "@/lib/usage";

export const maxDuration = 60;

const body = z.object({ paths: z.array(z.string()).min(1).max(MAX_FILES_PER_PICK) });

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub as string | undefined;
  if (!userId) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !parsed.data.paths.every((p) => isOwnPath(p, userId))) {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  const images = [];
  for (const path of parsed.data.paths) {
    const { data, error } = await supabase.storage.from(MEDIA_BUCKET).download(path);
    if (error || !data) return NextResponse.json({ error: "Couldn't read that file." }, { status: 400 });
    const bytes = new Uint8Array(await data.arrayBuffer());
    const mediaType = mediaTypeFor(path, data.type);
    if (mediaType === "application/pdf") {
      const problem = pdfProblem(bytes);
      if (problem) return NextResponse.json({ error: problem }, { status: 400 });
    }
    images.push({ data: bytes, mediaType });
  }

  // Daily caps keep the AI bill bounded. Checked last so a rejected file doesn't use up a read.
  const usage = await claimUsage(supabase, "scan");
  if (usage !== "ok") return NextResponse.json({ error: SCAN_LIMIT_MESSAGE[usage] }, { status: 429 });

  try {
    const draft = await transcribeCard(images);
    return NextResponse.json({ draft });
  } catch (e) {
    console.error("scan-card failed", e);
    return NextResponse.json(
      { error: "We couldn't read that automatically. You can type it in next to the original instead." },
      { status: 502 },
    );
  }
}
