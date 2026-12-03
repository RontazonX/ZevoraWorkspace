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

  // Aksi 1: Client menyetujui deliverable di kolom Client Review -> Done
  if (body.action === "approve_task") {
    const taskId = typeof body.task_id === "string" ? body.task_id.trim() : "";
    if (!taskId) {
      return NextResponse.json(
        { error: "ID deliverable wajib disertakan." },
        { status: 400 }
      );
    }

    const { data: targetTask, error: fetchErr } = await ctx.client
      .from("tasks")
      .select("id, project_id, status, is_client_visible")
      .eq("id", taskId)
      .eq("project_id", ctx.project.id)
      .eq("is_client_visible", true)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json(
        { error: fetchErr.message || "Gagal memeriksa deliverable." },
        { status: 500 }
      );
    }

    if (!targetTask) {
      return NextResponse.json(
        { error: "Deliverable tidak ditemukan pada proyek ini." },
        { status: 404 }
      );
    }

    if (targetTask.status !== "client_review") {
      return NextResponse.json(
        {
          error:
            "Hanya deliverable yang sedang menunggu Client Review yang dapat disetujui.",
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const { error: updateErr } = await ctx.client
      .from("tasks")
      .update({ status: "done", completed_at: now, updated_at: now })
      .eq("id", targetTask.id)
      .eq("project_id", ctx.project.id);

    if (updateErr) {
      return NextResponse.json(
        { error: updateErr.message || "Gagal menyetujui deliverable." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      approved_task_id: targetTask.id,
      status: "done",
    });
  }

  // Aksi 2: Client mengajukan revisi baru dengan pengecekan kuota
  if (ctx.project.allow_client_revisions === false) {
    return NextResponse.json(
      { error: "Pengajuan revisi melalui portal sedang dinonaktifkan." },
      { status: 403 }
    );
  }

  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const pageSection =
    typeof body.page_section === "string"
      ? body.page_section.trim().slice(0, 120)
      : "";
  const submittedByName =
    typeof body.submitted_by_name === "string"
      ? body.submitted_by_name.trim().slice(0, 100)
      : "";
  const referenceUrl = sanitizeUrl(
    typeof body.reference_url === "string" ? body.reference_url : null
  );

  if (!title || title.length > 200) {
    return NextResponse.json(
      { error: "Judul revisi wajib diisi (maksimal 200 karakter)." },
      { status: 400 }
    );
  }

  if (!description || description.length > 2000) {
    return NextResponse.json(
      { error: "Detail catatan revisi wajib diisi (maksimal 2000 karakter)." },
      { status: 400 }
    );
  }

  const limit =
    typeof ctx.project.revision_limit === "number"
      ? ctx.project.revision_limit
      : 3;

  if (limit > 0) {
    const { count, error: countErr } = await ctx.client
      .from("client_revisions")
      .select("id", { count: "exact", head: true })
      .eq("project_id", ctx.project.id)
      .neq("status", "declined");

    if (countErr) {
      return NextResponse.json(
        {
          error:
            "Tabel revisi client belum siap di database. Pastikan migrasi SQL terbaru sudah dijalankan.",
        },
        { status: 500 }
      );
    }

    if ((count ?? 0) >= limit) {
      return NextResponse.json(
        {
          error: `Kuota revisi proyek (${limit}x) sudah terpakai seluruhnya. Silakan hubungi tim Zevora untuk penambahan scope.`,
        },
        { status: 400 }
      );
    }
  }

  const { data: inserted, error: insertErr } = await ctx.client
    .from("client_revisions")
    .insert({
      project_id: ctx.project.id,
      title,
      page_section: pageSection || null,
      description,
      reference_url: referenceUrl,
      status: "open",
      submitted_by_name: submittedByName || null,
    })
    .select(
      "id, title, page_section, description, reference_url, status, admin_note, submitted_by_name, created_at"
    )
    .single();

  if (insertErr || !inserted) {
    return NextResponse.json(
      {
        error:
          insertErr?.message ||
          "Gagal menyimpan permintaan revisi. Pastikan migrasi SQL terbaru sudah dijalankan.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({ revision: inserted }, { status: 201 });
}
