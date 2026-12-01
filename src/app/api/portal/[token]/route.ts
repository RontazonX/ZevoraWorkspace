import { NextResponse } from "next/server";
import { createPortalAdminClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const admin = createPortalAdminClient();

  if (!admin) {
    return NextResponse.json(
      { error: "Supabase service key belum dikonfigurasi di server." },
      { status: 503 }
    );
  }

  const { data: project, error: projErr } = await admin
    .from("projects")
    .select(
      "id, name, client_name, description, accent_color, phase, start_date, target_date, portal_enabled, show_payments_in_portal, updated_at"
    )
    .eq("portal_token", token)
    .eq("portal_enabled", true)
    .maybeSingle();

  if (projErr || !project) {
    return NextResponse.json(
      { error: "Portal tidak ditemukan atau sedang dinonaktifkan." },
      { status: 404 }
    );
  }

  const [milestonesRes, tasksRes, paymentsRes] = await Promise.all([
    admin
      .from("milestones")
      .select("id, title, description, status, due_date, position")
      .eq("project_id", project.id)
      .order("position"),
    admin
      .from("tasks")
      .select("id, milestone_id, title, status, due_date, position")
      .eq("project_id", project.id)
      .eq("is_client_visible", true)
      .order("position"),
    project.show_payments_in_portal
      ? admin
          .from("project_payments")
          .select("id, label, amount, currency, status, due_date, paid_at")
          .eq("project_id", project.id)
          .order("created_at")
      : Promise.resolve({
          data: [] as {
            id: string;
            label: string;
            amount: number | string;
            currency: string;
            status: string;
            due_date: string | null;
            paid_at: string | null;
          }[],
          error: null,
        }),
  ]);

  return NextResponse.json({
    project,
    milestones: milestonesRes.data ?? [],
    tasks: tasksRes.data ?? [],
    payments: (paymentsRes.data ?? []).map((item) => ({
      ...item,
      amount: Number(item.amount),
    })),
  });
}
