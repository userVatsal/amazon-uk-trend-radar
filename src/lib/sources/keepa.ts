import { fetchText } from "../http";

export type KeepaHit = {
  asin: string;
  title: string;
  priceGbp: number | null;
  salesRank: number | null;
};

export function keepaConfigured(): boolean {
  return (process.env.KEEPA_API_KEY?.trim() ?? "") !== "";
}

export async function searchKeepaUk(term: string): Promise<KeepaHit | null> {
  const key = process.env.KEEPA_API_KEY?.trim() ?? "";
  if (!key) return null;
  const url =
    "https://api.keepa.com/search?" +
    new URLSearchParams({
      key,
      domain: "2",
      type: "product",
      term,
      stats: "30",
      history: "0",
    }).toString();
  const response = await fetchText(url, {
    headers: { accept: "application/json", "accept-encoding": "gzip" },
    timeoutMs: 20000,
  });
  if (!response.ok) throw new Error(`Keepa search returned HTTP ${response.status}`);
  const parsed = JSON.parse(response.text) as {
    products?: Array<{
      asin?: string;
      title?: string;
      stats?: { current?: number[] };
    }>;
    error?: { message?: string };
  };
  if (parsed.error?.message) throw new Error("Keepa rejected the request");
  const product = parsed.products?.[0];
  if (!product?.asin) return null;
  const current = product.stats?.current ?? [];
  const pence = [current[18], current[0], current[1]].find((value) => typeof value === "number" && value > 0);
  const rank = typeof current[3] === "number" && current[3] > 0 ? current[3] : null;
  return {
    asin: product.asin,
    title: product.title?.trim() || product.asin,
    priceGbp: typeof pence === "number" ? pence / 100 : null,
    salesRank: rank,
  };
}
