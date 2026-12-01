import React from "react";
import { isSupabaseConfiguredServer } from "@/lib/supabase/server";
import { getPortalPayloadByToken } from "@/lib/portal-data";
import {
  PortalClientView,
  type RemotePortalError,
} from "@/components/portal/portal-client-view";

export const dynamic = "force-dynamic";

export default async function ClientPortalPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const serverConfigured = isSupabaseConfiguredServer();

  let initialData = null;
  let initialError: RemotePortalError | null = null;

  if (serverConfigured && token) {
    const result = await getPortalPayloadByToken(token);
    if (result.status === 200) {
      initialData = result.body;
    } else {
      initialError = {
        status: result.status,
        code: result.body.code,
        message: result.body.error,
      };
    }
  }

  return (
    <PortalClientView
      token={token}
      serverConfigured={serverConfigured}
      initialData={initialData}
      initialError={initialError}
    />
  );
}
