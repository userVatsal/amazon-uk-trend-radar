import { requireViewer } from "@/lib/auth";
import { getDashboard } from "@/lib/queries";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;

  const data = await getDashboard();
  return Response.json(
    { ...data, preview: identity.stage === "preview" },
    { headers: { "cache-control": "private, no-store" } },
  );
}
