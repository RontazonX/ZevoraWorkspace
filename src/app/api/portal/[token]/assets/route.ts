import { NextResponse } from "next/server";
import { resolvePortalWriteContext, sanitizeUrl } from "@/lib/portal-data";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const ctx = await resolvePortalWriteContext(token);

  if (!ctx.ok) {
    return NextResponse.json(
      { error: ctx.error, code: ctx.code },
      { status: ctx.status }
    );
  }

  const body = (await request.json().catch(() => null)) as Record<
    string,
    unknown
  > | null;
  if (!body) {
    return NextResponse.json(
      { error: "Payload permintaan tidak valid." },
      { status: 400 }
    );
  }

  const assetId = typeof body.asset_id === "string" ? body.asset_id.trim() : "";
  if (!assetId) {
    return NextResponse.json(
      { error: "ID kebutuhan materi wajib disertakan." },
      { status: 400 }
    );
  }

  const rawLink =
    typeof body.client_link === "string" ? body.client_link.trim() : "";
  const normalizedLink = rawLink
    ? sanitizeUrl(
        /^https?:\/\//i.test(rawLink) ? rawLink : `https://${rawLink}`
      )
    : null;
  const clientNotes =
    typeof body.client_notes === "string"
      ? body.client_notes.trim().slice(0, 2000)
      : "";

  if (!normalizedLink && !clientNotes) {
    return NextResponse.json(
      {
        error:
          "Isi minimal tautan materi (https://...) atau catatan keterangan materi.",
      },
      { status: 400 }
    );
  }

  const { data: existing, error: fetchErr } = await ctx.client
    .from("client_asset_requests")
    .select("id, project_id")
    .eq("id", assetId)
    .eq("project_id", ctx.project.id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json(
      {
        error:
          "Tabel kebutuhan materi belum siap di database. Pastikan migrasi SQL terbaru sudah dijalankan.",
      },
      { status: 500 }
    );
  }

  if (!existing) {
    return NextResponse.json(
      { error: "Item kebutuhan materi tidak ditemukan." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();
  const { data: updated, error: updateErr } = await ctx.client
    .from("client_asset_requests")
    .update({
      status: "submitted",
      client_link: normalizedLink,
      client_notes: clientNotes || null,
      submitted_at: now,
      updated_at: now,
    })
    .eq("id", existing.id)
    .eq("project_id", ctx.project.id)
    .select(
      "id, title, description, status, client_link, client_notes, submitted_at, created_at"
    )
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: updateErr?.message || "Gagal mengirim materi ke tim Zevora." },
      { status: 500 }
    );
  }

  return NextResponse.json({ asset: updated }, { status: 200 });
}
