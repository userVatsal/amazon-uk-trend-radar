import { sparkline, type Point } from "./analyze";
import { sql } from "./db";
import { upcomingEvents } from "./seasonal";

export type DashboardProduct = {
  id: number;
  phrase: string;
  category: string;
  score: number | null;
  growth: number | null;
  direction: string | null;
  status: string | null;
  firstSeen: string | null;
  daysTrending: number | null;
  historySource: string | null;
  historyLabel: string | null;
  updatedAt: string | null;
  spark: Point[];
  amazonPriceGbp: number | null;
};

export async function getDashboard() {
  const products = await sql<{
    id: number;
    phrase: string;
    category: string;
    score: number | null;
    growth: number | null;
    direction: string | null;
    status: string | null;
    first_seen: string | null;
    days_trending: number | null;
    history_source: string | null;
    history_label: string | null;
    updated_at: string | null;
    amazon_price_gbp: string | null;
  }>(
    `select k.id, k.phrase, k.category, s.score, s.growth, s.direction, s.status,
            s.first_seen::text as first_seen, s.days_trending, s.history_source, s.history_label,
            s.updated_at::text as updated_at, s.amazon_price_gbp::text as amazon_price_gbp
     from keywords k
     left join keyword_signals s on s.keyword_id = k.id
     where k.active = true
     order by k.id`,
  );

  const withSparks: DashboardProduct[] = [];
  for (const product of products) {
    const source = product.history_source;
    const points = source
      ? await sql<Point>(
          `select day::text as day, value from trend_points
           where keyword_id = $1 and source = $2 order by day`,
          [product.id, source],
        )
      : [];
    withSparks.push({
      id: product.id,
      phrase: product.phrase,
      category: product.category,
      score: product.score,
      growth: product.growth,
      direction: product.direction,
      status: product.status,
      firstSeen: product.first_seen,
      daysTrending: product.days_trending,
      historySource: product.history_source,
      historyLabel: product.history_label,
      updatedAt: product.updated_at,
      spark: sparkline(points),
      amazonPriceGbp: product.amazon_price_gbp ? Number(product.amazon_price_gbp) : null,
    });
  }

  const sources = await sql<{
    source: string;
    ok: boolean;
    last_success_at: string | null;
    last_attempt_at: string | null;
    message: string | null;
  }>("select source, ok, last_success_at::text, last_attempt_at::text, message from source_status order by source");

  const state = await sql<{
    running: boolean;
    last_success_at: string | null;
    last_attempt_at: string | null;
    last_error: string | null;
  }>(
    "select running, last_success_at::text, last_attempt_at::text, last_error from refresh_state where id = 1",
  );

  const trending = await sql<{ title: string; traffic: string | null; captured_on: string }>(
    `select title, traffic, captured_on::text as captured_on
     from uk_trending
     where captured_on = (select max(captured_on) from uk_trending)
     order by sort_order nulls last, title
     limit 12`,
  );

  const categories = [...new Set(withSparks.map((product) => product.category))].sort();
  const today = new Date().toISOString().slice(0, 10);

  return {
    products: withSparks,
    categories,
    sources,
    refresh: state[0] ?? null,
    trending,
    events: upcomingEvents(today, 8),
    today,
  };
}

export async function getProduct(id: number) {
  const rows = await sql<{
    id: number;
    phrase: string;
    category: string;
    wiki_title: string | null;
    score: number | null;
    growth: number | null;
    direction: string | null;
    status: string | null;
    first_seen: string | null;
    days_trending: number | null;
    latest_value: number | null;
    history_source: string | null;
    history_label: string | null;
    amazon_price_gbp: string | null;
    amazon_asin: string | null;
    amazon_title: string | null;
    amazon_rank: number | null;
    related_rising: unknown;
    related_top: unknown;
    autocomplete: unknown;
    rss_match: unknown;
    updated_at: string | null;
  }>(
    `select k.id, k.phrase, k.category, k.wiki_title, s.score, s.growth, s.direction, s.status,
            s.first_seen::text as first_seen, s.days_trending, s.latest_value, s.history_source, s.history_label,
            s.amazon_price_gbp::text as amazon_price_gbp, s.amazon_asin, s.amazon_title, s.amazon_rank,
            s.related_rising, s.related_top, s.autocomplete, s.rss_match, s.updated_at::text as updated_at
     from keywords k
     left join keyword_signals s on s.keyword_id = k.id
     where k.id = $1 and k.active = true`,
    [id],
  );
  const product = rows[0];
  if (!product) return null;

  const trends = await sql<Point>(
    `select day::text as day, value from trend_points where keyword_id = $1 and source = 'google_trends' order by day`,
    [id],
  );
  const wiki = await sql<Point>(
    `select day::text as day, value from trend_points where keyword_id = $1 and source = 'wikipedia' order by day`,
    [id],
  );
  const sources = await sql<{ source: string; ok: boolean; last_success_at: string | null; message: string | null }>(
    "select source, ok, last_success_at::text, message from source_status order by source",
  );

  return {
    id: product.id,
    phrase: product.phrase,
    category: product.category,
    wikiTitle: product.wiki_title,
    score: product.score,
    growth: product.growth,
    direction: product.direction,
    status: product.status,
    firstSeen: product.first_seen,
    daysTrending: product.days_trending,
    latestValue: product.latest_value,
    historySource: product.history_source,
    historyLabel: product.history_label,
    amazonPriceGbp: product.amazon_price_gbp ? Number(product.amazon_price_gbp) : null,
    amazonAsin: product.amazon_asin,
    amazonTitle: product.amazon_title,
    amazonRank: product.amazon_rank,
    relatedRising: asList(product.related_rising),
    relatedTop: asList(product.related_top),
    autocomplete: asStrings(product.autocomplete),
    rssMatch: product.rss_match,
    updatedAt: product.updated_at,
    trends,
    wiki,
    sources,
  };
}

function asList(value: unknown): Array<{ query: string; value: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is { query: string; value?: string } => !!item && typeof item === "object" && "query" in item)
    .map((item) => ({ query: String(item.query), value: String(item.value ?? "") }));
}

function asStrings(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export async function listKeywords() {
  return sql<{ id: number; phrase: string; category: string; wiki_title: string | null }>(
    "select id, phrase, category, wiki_title from keywords where active = true order by lower(phrase)",
  );
}
