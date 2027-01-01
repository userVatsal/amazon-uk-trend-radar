import { requireViewer, writesBlocked } from "@/lib/auth";
import { runRefresh } from "@/lib/refresh";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (writesBlocked(identity)) {
    return Response.json({ error: "Preview cannot refresh live data." }, { status: 409 });
  }
  const result = await runRefresh();
  return Response.json(result, { headers: { "cache-control": "private, no-store" } });
}
