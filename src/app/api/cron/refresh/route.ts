import { requireViewer, writesBlocked } from "@/lib/auth";
import { refreshIfStale } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (writesBlocked(identity)) {
    return Response.json({ error: "Preview cannot refresh live data." }, { status: 409 });
  }
  await refreshIfStale();
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
}
