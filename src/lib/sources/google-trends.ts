import { fetchText, stripGooglePrefix } from "../http";
import type { Point } from "../analyze";

export type TrendsInterest = {
  points: Point[];
  rising: Array<{ query: string; value: string }>;
  top: Array<{ query: string; value: string }>;
};

export type RssItem = {
  title: string;
  traffic: string | null;
  publishedAt: string | null;
};

type ExploreWidget = {
  id?: string;
  token?: string;
  request?: unknown;
};

function parseJson(text: string): unknown {
  return JSON.parse(stripGooglePrefix(text));
}

export async function fetchInterestUk(keyword: string): Promise<TrendsInterest> {
  const exploreReq = {
    comparisonItem: [{ keyword, geo: "GB", time: "today 3-m" }],
    category: 0,
    property: "",
  };
  const exploreUrl =
    "https://trends.google.com/trends/api/explore?hl=en-GB&tz=0&req=" +
    encodeURIComponent(JSON.stringify(exploreReq));
  const explore = await fetchText(exploreUrl, { headers: { accept: "application/json" } });
  if (!explore.ok) {
    throw new Error(`Google Trends interest returned HTTP ${explore.status}`);
  }
  const parsed = parseJson(explore.text) as { widgets?: ExploreWidget[] };
  const widgets = parsed.widgets ?? [];
  const seriesWidget = widgets.find((widget) => widget.id === "TIMESERIES");
  const relatedWidget = widgets.find((widget) => widget.id === "RELATED_QUERIES");
  if (!seriesWidget?.token || !seriesWidget.request) {
    throw new Error("Google Trends did not return an interest chart for this keyword");
  }

  const seriesUrl =
    "https://trends.google.com/trends/api/widgetdata/multiline?hl=en-GB&tz=0&req=" +
    encodeURIComponent(JSON.stringify(seriesWidget.request)) +
    "&token=" +
    encodeURIComponent(seriesWidget.token);
  const series = await fetchText(seriesUrl, { headers: { accept: "application/json" } });
  if (!series.ok) throw new Error(`Google Trends chart returned HTTP ${series.status}`);
  const seriesJson = parseJson(series.text) as {
    default?: { timelineData?: Array<{ time?: string; value?: number[]; hasData?: boolean[] }> };
  };
  const points: Point[] = [];
  for (const row of seriesJson.default?.timelineData ?? []) {
    const unix = Number(row.time);
    const value = row.value?.[0];
    if (!Number.isFinite(unix) || typeof value !== "number") continue;
    if (row.hasData && row.hasData[0] === false) continue;
    const day = new Date(unix * 1000).toISOString().slice(0, 10);
    points.push({ day, value });
  }
  if (points.length === 0) throw new Error("Google Trends returned an empty chart");

  let rising: TrendsInterest["rising"] = [];
  let top: TrendsInterest["top"] = [];
  if (relatedWidget?.token && relatedWidget.request) {
    const relatedUrl =
      "https://trends.google.com/trends/api/widgetdata/relatedsearches?hl=en-GB&tz=0&req=" +
      encodeURIComponent(JSON.stringify(relatedWidget.request)) +
      "&token=" +
      encodeURIComponent(relatedWidget.token);
    const related = await fetchText(relatedUrl, { headers: { accept: "application/json" } });
    if (related.ok) {
      const relatedJson = parseJson(related.text) as {
        default?: {
          rankedList?: Array<{
            rankedKeyword?: Array<{ query?: string; formattedValue?: string; value?: number }>;
          }>;
        };
      };
      const lists = relatedJson.default?.rankedList ?? [];
      top = readQueries(lists[0]?.rankedKeyword);
      rising = readQueries(lists[1]?.rankedKeyword);
    }
  }

  return { points, rising, top };
}

function readQueries(
  rows: Array<{ query?: string; formattedValue?: string; value?: number }> | undefined,
): Array<{ query: string; value: string }> {
  return (rows ?? [])
    .filter((row) => typeof row.query === "string" && row.query.trim() !== "")
    .slice(0, 8)
    .map((row) => ({
      query: row.query!.trim(),
      value: row.formattedValue ?? (typeof row.value === "number" ? String(row.value) : ""),
    }));
}

export async function fetchUkTrendingRss(): Promise<RssItem[]> {
  const response = await fetchText("https://trends.google.com/trending/rss?geo=GB", {
    headers: { accept: "application/rss+xml, application/xml, text/xml" },
  });
  if (!response.ok) throw new Error(`Google Trends UK feed returned HTTP ${response.status}`);
  const items: RssItem[] = [];
  const blocks = response.text.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const block of blocks) {
    const title = decodeXml(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
    if (!title) continue;
    const traffic = decodeXml(block.match(/<ht:approx_traffic>([\s\S]*?)<\/ht:approx_traffic>/)?.[1] ?? "").trim();
    const pub = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1]?.trim() ?? "";
    const published = pub ? new Date(pub) : null;
    items.push({
      title,
      traffic: traffic || null,
      publishedAt: published && !Number.isNaN(published.getTime()) ? published.toISOString() : null,
    });
  }
  if (items.length === 0) throw new Error("Google Trends UK feed had no searches");
  return items;
}

export async function fetchAutocompleteUk(keyword: string): Promise<string[]> {
  const url =
    "https://trends.google.com/trends/api/autocomplete/" +
    encodeURIComponent(keyword) +
    "?hl=en-GB&tz=0";
  const response = await fetchText(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`Google Trends suggestions returned HTTP ${response.status}`);
  const parsed = parseJson(response.text) as { default?: { topics?: Array<{ title?: string }> } };
  return (parsed.default?.topics ?? [])
    .map((topic) => topic.title?.trim() ?? "")
    .filter((title) => title !== "")
    .slice(0, 6);
}

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function keywordMentioned(phrase: string, title: string): boolean {
  const tokens = phrase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length > 2 && !["the", "and", "with", "for"].includes(token));
  if (tokens.length === 0) return false;
  const haystack = title.toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}
