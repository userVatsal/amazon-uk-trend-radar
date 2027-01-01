import { requireViewer } from "@/lib/auth";
import { getProduct } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return Response.json({ error: "Unknown product" }, { status: 400 });
  }
  const product = await getProduct(numeric);
  if (!product) return Response.json({ error: "Unknown product" }, { status: 404 });
  return Response.json(product, { headers: { "cache-control": "private, no-store" } });
}
