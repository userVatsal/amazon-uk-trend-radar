import { readTrend, type Point } from "./analyze";
import { sql } from "./db";
import {
  fetchAutocompleteUk,
  fetchInterestUk,
  fetchUkTrendingRss,
  keywordMentioned,
} from "./sources/google-trends";
import { keepaConfigured, searchKeepaUk } from "./sources/keepa";
import { fetchPageviews, findWikiTitle } from "./sources/wikipedia";

type KeywordRow = {
  id: number;
  phrase: string;
  category: string;
  wiki_title: string | null;
  wiki_relation: string | null;
};

const STALE_MS = 20 * 60 * 60 * 1000;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function sharesToken(phrase: string, suggestion: string): boolean {
  const tokens = phrase
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((token) => token.length > 3);
  const haystack = suggestion.toLowerCase();
  return tokens.some((token) => haystack.includes(token));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function setSource(source: string, ok: boolean, message: string): Promise<void> {
  await sql(
    `insert into source_status (source, ok, last_attempt_at, last_success_at, message)
     values ($1, $2, now(), case when $2 then now() else null end, $3)
     on conflict (source) do update set
       ok = excluded.ok,
       last_attempt_at = now(),
       last_success_at = case when excluded.ok then now() else source_status.last_success_at end,
       message = excluded.message`,
    [source, ok, message],
  );
}

async function savePoints(keywordId: number, source: string, points: Point[]): Promise<void> {
  for (const point of points) {
    await sql(
      `insert into trend_points (keyword_id, source, day, value)
       values ($1, $2, $3::date, $4)
       on conflict (keyword_id, source, day) do update set value = excluded.value`,
      [keywordId, source, point.day, point.value],
    );
  }
}

async function loadPoints(keywordId: number, source: string): Promise<Point[]> {
  return sql<Point>(
    `select day::text as day, value from trend_points
     where keyword_id = $1 and source = $2
     order by day`,
    [keywordId, source],
  );
}

export async function refreshIfStale(): Promise<void> {
  const rows = await sql<{ last_success_at: string | null; running: boolean }>(
    "select last_success_at, running from refresh_state where id = 1",
  );
  const state = rows[0];
  if (state?.running) return;
  const last = state?.last_success_at ? Date.parse(state.last_success_at) : 0;
  if (last && Date.now() - last < STALE_MS) return;
  await runRefresh();
}

export async function runRefresh(): Promise<{ ok: boolean; message: string }> {
  const claimed = await sql<{ id: number }>(
    `update refresh_state
     set running = true, started_at = now(), last_attempt_at = now(), last_error = null
     where id = 1 and (running = false or started_at < now() - interval '12 minutes')
     returning id`,
  );
  if (claimed.length === 0) return { ok: true, message: "A refresh is already running" };

  const notes: string[] = [];
  try {
    let rssItems: Awaited<ReturnType<typeof fetchUkTrendingRss>> = [];
    try {
      rssItems = await fetchUkTrendingRss();
      const day = todayUtc();
      for (const [index, item] of rssItems.entries()) {
        await sql(
          `insert into uk_trending (captured_on, title, traffic, published_at, sort_order)
           values ($1::date, $2, $3, $4, $5)
           on conflict (captured_on, title) do update set
             traffic = excluded.traffic,
             published_at = excluded.published_at,
             sort_order = excluded.sort_order`,
          [day, item.title, item.traffic, item.publishedAt, index],
        );
      }
      await setSource("google_trends_rss", true, `Saved ${rssItems.length} UK trending searches`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Google Trends UK feed failed";
      await setSource("google_trends_rss", false, message);
      notes.push(message);
    }

    const keywords = await sql<KeywordRow>(
      "select id, phrase, category, wiki_title, wiki_relation from keywords where active = true order by id",
    );

    let trendsBlocked = false;
    let trendsSaved = 0;
    let wikiSaved = 0;
    let autoSaved = 0;
    let keepaSaved = 0;
    let trendsError = "";
    let wikiError = "";
    let autoError = "";
    let keepaError = "";

    for (const keyword of keywords) {
      if (!trendsBlocked) {
        try {
          const interest = await fetchInterestUk(keyword.phrase);
          await savePoints(keyword.id, "google_trends", interest.points);
          await sql(
            `insert into keyword_signals (keyword_id, related_rising, related_top, updated_at)
             values ($1, $2::jsonb, $3::jsonb, now())
             on conflict (keyword_id) do update set
               related_rising = excluded.related_rising,
               related_top = excluded.related_top,
               updated_at = now()`,
            [keyword.id, JSON.stringify(interest.rising), JSON.stringify(interest.top)],
          );
          trendsSaved += 1;
          await sleep(800);
        } catch (error) {
          trendsError = error instanceof Error ? error.message : "Google Trends interest failed";
          if (/HTTP 429|HTTP 403|HTTP 302/.test(trendsError)) trendsBlocked = true;
        }
      }

      try {
        const suggestions = await fetchAutocompleteUk(keyword.phrase);
        const relevant = suggestions.filter((suggestion) => keywordMentioned(keyword.phrase, suggestion) || sharesToken(keyword.phrase, suggestion));
        await sql(
          `insert into keyword_signals (keyword_id, autocomplete, updated_at)
           values ($1, $2::jsonb, now())
           on conflict (keyword_id) do update set autocomplete = excluded.autocomplete, updated_at = now()`,
          [keyword.id, JSON.stringify(relevant.length > 0 ? relevant : suggestions.slice(0, 3))],
        );
        autoSaved += 1;
      } catch (error) {
        autoError = error instanceof Error ? error.message : "Google Trends suggestions failed";
      }

      try {
        let title = keyword.wiki_title;
        if (!title) {
          title = await findWikiTitle(keyword.phrase);
          if (title) {
            await sql(
              "update keywords set wiki_title = $2, wiki_relation = 'close' where id = $1 and wiki_title is null",
              [keyword.id, title],
            );
            keyword.wiki_relation = "close";
          }
        }
        if (title) {
          const views = await fetchPageviews(title, 90);
          if (views.length > 0) {
            await savePoints(keyword.id, "wikipedia", views);
            wikiSaved += 1;
          }
        }
      } catch (error) {
        wikiError = error instanceof Error ? error.message : "Wikipedia pageviews failed";
      }

      const rssMatch = rssItems.find((item) => keywordMentioned(keyword.phrase, item.title)) ?? null;
      await sql(
        `insert into keyword_signals (keyword_id, rss_match, updated_at)
         values ($1, $2::jsonb, now())
         on conflict (keyword_id) do update set rss_match = excluded.rss_match, updated_at = now()`,
        [keyword.id, rssMatch ? JSON.stringify(rssMatch) : null],
      );

      if (keepaConfigured()) {
        try {
          const hit = await searchKeepaUk(keyword.phrase);
          if (hit) {
            await sql(
              `insert into keyword_signals (keyword_id, amazon_asin, amazon_title, amazon_price_gbp, amazon_rank, updated_at)
               values ($1, $2, $3, $4, $5, now())
               on conflict (keyword_id) do update set
                 amazon_asin = excluded.amazon_asin,
                 amazon_title = excluded.amazon_title,
                 amazon_price_gbp = excluded.amazon_price_gbp,
                 amazon_rank = excluded.amazon_rank,
                 updated_at = now()`,
              [keyword.id, hit.asin, hit.title, hit.priceGbp, hit.salesRank],
            );
            keepaSaved += 1;
          }
          await sleep(400);
        } catch (error) {
          keepaError = error instanceof Error ? error.message : "Keepa lookup failed";
        }
      }

      await recomputeKeyword(keyword.id, keyword.wiki_title, keyword.wiki_relation);
    }

    if (trendsSaved > 0) {
      await setSource("google_trends_interest", true, `Updated UK interest history for ${trendsSaved} keywords`);
    } else {
      await setSource(
        "google_trends_interest",
        false,
        trendsError || "Google Trends interest history was not updated",
      );
      if (trendsError) notes.push(trendsError);
    }

    if (autoSaved > 0) {
      await setSource("google_trends_autocomplete", true, `Updated suggestions for ${autoSaved} keywords`);
    } else {
      await setSource("google_trends_autocomplete", false, autoError || "No suggestions updated");
    }

    if (wikiSaved > 0) {
      await setSource("wikipedia", true, `Updated pageview history for ${wikiSaved} keywords`);
    } else {
      await setSource("wikipedia", false, wikiError || "No matching Wikipedia history");
    }

    if (!keepaConfigured()) {
      await setSource("keepa", false, "Keepa key not set");
    } else if (keepaError && keepaSaved === 0) {
      await setSource("keepa", false, keepaError);
    } else {
      await setSource("keepa", true, `Updated Amazon UK references for ${keepaSaved} keywords`);
    }

    const anyLive = rssItems.length > 0 || trendsSaved > 0 || wikiSaved > 0 || autoSaved > 0;
    await sql(
      `update refresh_state
       set running = false,
           last_success_at = case when $1 then now() else last_success_at end,
           last_error = $2
       where id = 1`,
      [anyLive, notes.length ? notes.join(" ") : null],
    );
    return {
      ok: anyLive,
      message: anyLive ? "Refresh finished" : "Refresh finished with no new live data",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Refresh failed";
    await sql("update refresh_state set running = false, last_error = $1 where id = 1", [message]);
    return { ok: false, message };
  }
}

export async function recomputeKeyword(
  keywordId: number,
  wikiTitle: string | null = null,
  wikiRelation: string | null = null,
): Promise<void> {
  const trends = await loadPoints(keywordId, "google_trends");
  const wiki = await loadPoints(keywordId, "wikipedia");
  const useTrends = trends.length >= 7;
  const points = useTrends ? trends : wiki;
  const source = useTrends ? "google_trends" : wiki.length >= 2 ? "wikipedia" : null;
  const read = readTrend(points, useTrends ? "interest" : "relative");
  const label = useTrends
    ? "Google Trends UK search interest"
    : source === "wikipedia"
      ? wikiRelation === "related"
        ? `Related Wikipedia pageviews for ${wikiTitle ?? "a matching article"}, worldwide`
        : `Wikipedia pageviews for ${wikiTitle ?? "the matching article"}, worldwide`
      : null;

  await sql(
    `insert into keyword_signals (
       keyword_id, score, growth, direction, status, first_seen, days_trending,
       latest_value, history_source, history_label, updated_at
     ) values ($1, $2, $3, $4, $5, $6::date, $7, $8, $9, $10, now())
     on conflict (keyword_id) do update set
       score = excluded.score,
       growth = excluded.growth,
       direction = excluded.direction,
       status = excluded.status,
       first_seen = excluded.first_seen,
       days_trending = excluded.days_trending,
       latest_value = excluded.latest_value,
       history_source = excluded.history_source,
       history_label = excluded.history_label,
       updated_at = now()`,
    [
      keywordId,
      read.score,
      read.growth,
      read.direction,
      read.status,
      read.firstSeen,
      read.daysTrending,
      read.latestValue,
      source,
      label,
    ],
  );
}
