import { NextResponse } from "next/server";
import { getPortalPayloadByToken } from "@/lib/portal-data";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const result = await getPortalPayloadByToken(token);
  return NextResponse.json(result.body, { status: result.status });
}
