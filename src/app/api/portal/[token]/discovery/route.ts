import { NextResponse } from "next/server";
import {
  isDiscoveryBriefFilled,
  sanitizeDiscoveryBrief,
} from "@/lib/discovery-presets";
import { resolvePortalWriteContext } from "@/lib/portal-data";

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
      { error: "Payload konsep discovery tidak valid." },
      { status: 400 }
    );
  }

  const existingFull = sanitizeDiscoveryBrief(ctx.project.discovery_brief, {
    includeTeamNotes: true,
  });

  if (existingFull?.status === "approved") {
    return NextResponse.json(
      {
        error:
          "Konsep & Discovery sudah disetujui dan dikunci oleh tim Zevora. Hubungi tim jika ingin melakukan perubahan.",
        code: "DISCOVERY_LOCKED",
      },
      { status: 403 }
    );
  }

  const sanitized = sanitizeDiscoveryBrief(body, { includeTeamNotes: false });
  if (!sanitized || !isDiscoveryBriefFilled(sanitized)) {
    return NextResponse.json(
      {
        error:
          "Isi minimal gambaran website, tujuan, gaya visual, warna, atau struktur halaman terlebih dahulu.",
      },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const toSave = {
    ...sanitized,
    status: "submitted" as const,
    submitted_by_name:
      sanitized.submitted_by_name || ctx.project.client_name || "Client",
    submitted_at: existingFull?.submitted_at || now,
    updated_at: now,
    ...(existingFull?.team_direction_notes
      ? { team_direction_notes: existingFull.team_direction_notes }
      : {}),
  };

  const { error: updateErr } = await ctx.client
    .from("projects")
    .update({
      discovery_brief: toSave,
      updated_at: now,
    })
    .eq("id", ctx.project.id);

  if (updateErr) {
    const msg = (updateErr.message ?? "").toLowerCase();
    const isMissingColumn =
      updateErr.code === "42703" ||
      msg.includes("discovery_brief") ||
      msg.includes("schema cache");

    return NextResponse.json(
      {
        error: isMissingColumn
          ? "Kolom discovery_brief belum aktif di database. Jalankan migrasi SQL discovery brief terbaru di Supabase."
          : updateErr.message || "Gagal menyimpan konsep discovery.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      discovery_brief: sanitizeDiscoveryBrief(toSave, {
        includeTeamNotes: false,
      }),
    },
    { status: 200 }
  );
}
