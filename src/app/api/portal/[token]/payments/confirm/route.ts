import { NextResponse } from "next/server";
import {
  resolvePortalWriteContext,
  sanitizeProofUrl,
} from "@/lib/portal-data";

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

  if (!ctx.project.show_payments_in_portal) {
    return NextResponse.json(
      { error: "Ringkasan pembayaran tidak ditampilkan di portal ini." },
      { status: 403 }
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

  const paymentId =
    typeof body.payment_id === "string" ? body.payment_id.trim() : "";
  const senderName =
    typeof body.transfer_sender_name === "string"
      ? body.transfer_sender_name.trim().slice(0, 120)
      : "";
  const transferNote =
    typeof body.transfer_note === "string"
      ? body.transfer_note.trim().slice(0, 1000)
      : "";
  const proofUrl = sanitizeProofUrl(
    typeof body.transfer_proof_url === "string" ? body.transfer_proof_url : null
  );

  if (!paymentId) {
    return NextResponse.json(
      { error: "ID termin pembayaran wajib disertakan." },
      { status: 400 }
    );
  }

  if (!senderName) {
    return NextResponse.json(
      { error: "Nama pengirim / rekening transfer wajib diisi." },
      { status: 400 }
    );
  }

  const { data: existingPay, error: fetchErr } = await ctx.client
    .from("project_payments")
    .select("id, project_id, status")
    .eq("id", paymentId)
    .eq("project_id", ctx.project.id)
    .maybeSingle();

  if (fetchErr) {
    return NextResponse.json(
      { error: fetchErr.message || "Gagal memeriksa data termin." },
      { status: 500 }
    );
  }

  if (!existingPay) {
    return NextResponse.json(
      { error: "Termin pembayaran tidak ditemukan." },
      { status: 404 }
    );
  }

  if (existingPay.status === "paid") {
    return NextResponse.json(
      { error: "Termin pembayaran ini sudah berstatus Lunas." },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  const nextStatus =
    existingPay.status === "unpaid" ? "invoiced" : existingPay.status;

  const { data: updated, error: updateErr } = await ctx.client
    .from("project_payments")
    .update({
      status: nextStatus,
      transfer_sender_name: senderName,
      transfer_note: transferNote || null,
      transfer_proof_url: proofUrl,
      transfer_submitted_at: now,
      updated_at: now,
    })
    .eq("id", existingPay.id)
    .eq("project_id", ctx.project.id)
    .select(
      "id, status, transfer_sender_name, transfer_note, transfer_proof_url, transfer_submitted_at"
    )
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      {
        error:
          updateErr?.message ||
          "Gagal mengirim bukti transfer. Pastikan migrasi SQL terbaru sudah dijalankan.",
      },
      { status: 500 }
    );
  }

  return NextResponse.json({ payment: updated }, { status: 200 });
}
