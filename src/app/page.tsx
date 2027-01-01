"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Sparkline } from "@/components/Sparkline";

type Product = {
  id: number;
  phrase: string;
  category: string;
  score: number | null;
  growth: number | null;
  direction: string | null;
  status: string | null;
  firstSeen: string | null;
  daysTrending: number | null;
  historyLabel: string | null;
  spark: Array<{ day: string; value: number }>;
};

type Dashboard = {
  products: Product[];
  categories: string[];
  sources: Array<{ source: string; ok: boolean; last_success_at: string | null; message: string | null }>;
  refresh: { running: boolean; last_success_at: string | null; last_error: string | null } | null;
  trending: Array<{ title: string; traffic: string | null }>;
  events: Array<{ name: string; date: string; endDate?: string; tip: string; daysUntil: number }>;
  preview: boolean;
};

function sourceLabel(source: string): string {
  const labels: Record<string, string> = {
    google_trends_autocomplete: "Google Trends suggestions",
    google_trends_interest: "Google Trends UK interest",
    google_trends_rss: "Google Trends UK trending searches",
    keepa: "Keepa Amazon UK prices",
    wikipedia: "Wikipedia pageviews",
  };
  return labels[source] ?? source;
}

function formatWhen(value: string | null | undefined): string {
  if (!value) return "not yet";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}

export default function HomePage() {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [minDays, setMinDays] = useState("0");
  const [sort, setSort] = useState("score");
  const [busy, setBusy] = useState(false);

  async function load() {
    const response = await fetch("/api/dashboard", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load the radar");
    setData((await response.json()) as Dashboard);
  }

  useEffect(() => {
    load()
      .then(async () => {
        const response = await fetch("/api/dashboard", { cache: "no-store" });
        const latest = (await response.json()) as Dashboard;
        const last = latest.refresh?.last_success_at ? Date.parse(latest.refresh.last_success_at) : 0;
        const stale = !last || Date.now() - last > 20 * 60 * 60 * 1000;
        if (stale && !latest.preview) {
          setBusy(true);
          await fetch("/api/refresh", { method: "POST" });
          await load();
        }
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Load failed"))
      .finally(() => setBusy(false));
  }, []);

  const products = useMemo(() => {
    const min = Number(minDays) || 0;
    const rows = (data?.products ?? []).filter((product) => {
      if (category !== "all" && product.category !== category) return false;
      if (status !== "all" && product.status !== status) return false;
      if ((product.daysTrending ?? 0) < min) return false;
      return true;
    });
    rows.sort((a, b) => {
      if (sort === "growth") return (b.growth ?? -999) - (a.growth ?? -999);
      if (sort === "days") return (b.daysTrending ?? -1) - (a.daysTrending ?? -1);
      return (b.score ?? -1) - (a.score ?? -1);
    });
    return rows;
  }, [data, category, status, minDays, sort]);

  async function refreshNow() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/refresh", { method: "POST" });
      if (!response.ok) throw new Error("Refresh failed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AppShell>
      <div className="banner">
        <strong>Updated {formatWhen(data?.refresh?.last_success_at)}.</strong>{" "}
        {data?.refresh?.running ? "A refresh is running. " : ""}
        Figures come from live sources. If a source fails, the last good reading stays on screen.
        {data?.preview ? " This preview does not write new data." : ""}
        {data?.sources?.some((source) => source.source === "google_trends_interest" && !source.ok)
          ? " Google Trends UK search-interest charts are not updating from this server right now, so charts use the last saved history or another labelled source."
          : ""}
      </div>

      <div className="actions">
        <button className="btn" onClick={refreshNow} disabled={busy}>
          {busy ? "Refreshing…" : "Refresh now"}
        </button>
      </div>
      {error ? <p className="banner">{error}</p> : null}

      <section>
        <h2>Coming up in the UK</h2>
        <div className="strip">
          {(data?.events ?? []).map((event) => (
            <article className="event" key={event.name}>
              <div className="when">
                {event.daysUntil <= 0 ? "Now" : `${event.daysUntil} days`} · {event.date.slice(8)}/{event.date.slice(5, 7)}
              </div>
              <strong>{event.name}</strong>
              <p>{event.tip}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="toolbar">
        <div className="row-2">
          <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Category">
            <option value="all">All categories</option>
            {(data?.categories ?? []).map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <select value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Status">
            <option value="all">All statuses</option>
            <option value="new">New</option>
            <option value="rising">Rising</option>
            <option value="peaking">Peaking</option>
            <option value="fading">Fading</option>
          </select>
        </div>
        <div className="row-2">
          <select value={minDays} onChange={(event) => setMinDays(event.target.value)} aria-label="Minimum days trending">
            <option value="0">Any length of trend</option>
            <option value="3">3+ days trending</option>
            <option value="7">7+ days trending</option>
            <option value="14">14+ days trending</option>
            <option value="30">30+ days trending</option>
          </select>
          <select value={sort} onChange={(event) => setSort(event.target.value)} aria-label="Sort">
            <option value="score">Sort by score</option>
            <option value="growth">Sort by growth</option>
            <option value="days">Sort by days trending</option>
          </select>
        </div>
      </section>

      <section>
        {products.map((product) => (
          <Link className="product" href={`/product/${product.id}`} key={product.id}>
            <div className="product-head">
              <div>
                <h3>{product.phrase}</h3>
                <div className="meta">{product.category}</div>
              </div>
              <div className="score">{product.score ?? "–"}</div>
            </div>
            <div className="stats">
              <span className={`pill ${product.status ?? ""}`}>{product.status ?? "waiting"}</span>
              {product.direction && product.direction !== product.status ? <span>{product.direction}</span> : null}
              <span>{product.daysTrending ? `${product.daysTrending} days trending` : "days trending unknown"}</span>
              <span>First seen {product.firstSeen ?? "–"}</span>
              <Sparkline values={product.spark.map((point) => point.value)} />
            </div>
            <div className="meta">
              {product.historyLabel ?? "No history series yet. Open the product for Google Trends suggestions."}
            </div>
          </Link>
        ))}
        {data && products.length === 0 ? <p className="muted">No products match these filters.</p> : null}
      </section>

      <section className="section">
        <h2>UK searches trending today</h2>
        <p className="muted">From the public Google Trends UK feed. Most of these are news, not products.</p>
        <ul className="list">
          {(data?.trending ?? []).map((item) => (
            <li key={item.title}>
              {item.title}
              {item.traffic ? ` · ${item.traffic}` : ""}
            </li>
          ))}
        </ul>
      </section>

      <section className="section">
        <h2>Data sources</h2>
        <ul className="list">
          {(data?.sources ?? []).map((source) => (
            <li key={source.source}>
              {sourceLabel(source.source)}: {source.ok ? "working" : "not updating"} · last good{" "}
              {formatWhen(source.last_success_at)} · {source.message}
            </li>
          ))}
        </ul>
      </section>
    </AppShell>
  );
}
