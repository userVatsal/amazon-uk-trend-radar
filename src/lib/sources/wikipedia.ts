import { fetchText } from "../http";
import type { Point } from "../analyze";

const WIKI_UA = "AmazonUKTrendRadar/1.0 (private sourcing dashboard; educational use)";

const STOP = new Set(["the", "and", "with", "for", "your", "own", "litre", "kids", "men"]);

export function closeWikiMatch(phrase: string, title: string): boolean {
  const norm = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const keyword = norm(phrase);
  const article = norm(title);
  if (!keyword || !article) return false;
  if (keyword === article) return true;
  const singular = (value: string) => value.replace(/s\b/g, "").replace(/\s+/g, " ").trim();
  if (singular(keyword) === singular(article)) return true;
  const keywordTokens = keyword.split(" ").filter((token) => token.length > 2 && !STOP.has(token));
  const articleTokens = new Set(article.split(" "));
  if (keywordTokens.length < 2) return false;
  const articleList = article.split(" ").filter((token) => token.length > 2 && !STOP.has(token));
  if (articleList.length > keywordTokens.length + 1) return false;
  return keywordTokens.every(
    (token) => articleTokens.has(token) || articleTokens.has(token.replace(/s$/, "")),
  );
}

export async function findWikiTitle(phrase: string): Promise<string | null> {
  const url =
    "https://en.wikipedia.org/w/api.php?" +
    new URLSearchParams({
      action: "query",
      list: "search",
      srsearch: phrase,
      srlimit: "5",
      format: "json",
    }).toString();
  const response = await fetchText(url, { headers: { "user-agent": WIKI_UA, accept: "application/json" } });
  if (!response.ok) throw new Error(`Wikipedia search returned HTTP ${response.status}`);
  const parsed = JSON.parse(response.text) as { query?: { search?: Array<{ title?: string }> } };
  for (const hit of parsed.query?.search ?? []) {
    if (hit.title && closeWikiMatch(phrase, hit.title)) return hit.title;
  }
  return null;
}

export async function fetchPageviews(title: string, days = 90): Promise<Point[]> {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 1);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - (days - 1));
  const stamp = (date: Date) => date.toISOString().slice(0, 10).replace(/-/g, "");
  const article = encodeURIComponent(title.replace(/ /g, "_"));
  const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user/${article}/daily/${stamp(start)}/${stamp(end)}`;
  const response = await fetchText(url, { headers: { "user-agent": WIKI_UA, accept: "application/json" } });
  if (response.status === 404) return [];
  if (!response.ok) throw new Error(`Wikipedia pageviews returned HTTP ${response.status}`);
  const parsed = JSON.parse(response.text) as { items?: Array<{ timestamp?: string; views?: number }> };
  const points: Point[] = [];
  for (const item of parsed.items ?? []) {
    const raw = item.timestamp ?? "";
    if (raw.length < 8 || typeof item.views !== "number") continue;
    points.push({
      day: `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`,
      value: item.views,
    });
  }
  return points;
}
