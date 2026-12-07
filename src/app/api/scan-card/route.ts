import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isOwnPath, MEDIA_BUCKET } from "@/lib/media";
import { transcribeCard } from "@/lib/scan-card";

export const maxDuration = 60;

const body = z.object({ paths: z.array(z.string()).min(1).max(4) });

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
    if (error || !data) return NextResponse.json({ error: "Couldn't read the photo." }, { status: 400 });
    images.push({ data: new Uint8Array(await data.arrayBuffer()), mediaType: data.type || "image/jpeg" });
  }

  try {
    const draft = await transcribeCard(images);
    return NextResponse.json({ draft });
  } catch (e) {
    console.error("scan-card failed", e);
    return NextResponse.json(
      { error: "We couldn't read that card automatically. You can type it in next to the photo instead." },
      { status: 502 },
    );
  }
}
