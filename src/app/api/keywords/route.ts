import { requireViewer, writesBlocked } from "@/lib/auth";
import { sql } from "@/lib/db";
import { listKeywords } from "@/lib/queries";

export const dynamic = "force-dynamic";

const CATEGORIES = new Set([
  "General",
  "Home",
  "Home storage",
  "Travel",
  "Fitness",
  "Gifts",
  "Kids",
  "Seasonal",
]);

export async function GET(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const keywords = await listKeywords();
  return Response.json({ keywords }, { headers: { "cache-control": "private, no-store" } });
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (writesBlocked(identity)) {
    return Response.json({ error: "Preview cannot change the watchlist." }, { status: 409 });
  }

  const body = (await request.json().catch(() => null)) as { phrase?: string; category?: string } | null;
  const phrase = body?.phrase?.trim().replace(/\s+/g, " ") ?? "";
  const category = body?.category?.trim() || "General";
  if (phrase.length < 2 || phrase.length > 80) {
    return Response.json({ error: "Use a keyword between 2 and 80 characters." }, { status: 400 });
  }
  if (!CATEGORIES.has(category)) {
    return Response.json({ error: "Choose a category from the list." }, { status: 400 });
  }

  const active = await sql<{ count: string }>("select count(*)::text as count from keywords where active = true");
  if (Number(active[0]?.count ?? 0) >= 40) {
    return Response.json({ error: "The watchlist is limited to 40 keywords." }, { status: 400 });
  }

  const existing = await sql<{ id: number; active: boolean }>(
    "select id, active from keywords where lower(phrase) = lower($1)",
    [phrase],
  );
  if (existing[0]?.active) {
    return Response.json({ error: "That keyword is already on the list." }, { status: 409 });
  }
  if (existing[0]) {
    await sql("update keywords set active = true, category = $2 where id = $1", [existing[0].id, category]);
    return Response.json({ ok: true, id: existing[0].id });
  }

  const inserted = await sql<{ id: number }>(
    "insert into keywords (phrase, category) values ($1, $2) returning id",
    [phrase, category],
  );
  return Response.json({ ok: true, id: inserted[0]?.id });
}

export async function DELETE(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  if (writesBlocked(identity)) {
    return Response.json({ error: "Preview cannot change the watchlist." }, { status: 409 });
  }
  const url = new URL(request.url);
  const id = Number(url.searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) {
    return Response.json({ error: "Unknown keyword" }, { status: 400 });
  }
  await sql("update keywords set active = false where id = $1", [id]);
  return Response.json({ ok: true });
}
