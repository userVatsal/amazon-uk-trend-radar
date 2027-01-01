"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { Sparkline } from "@/components/Sparkline";
import { calculateProfit, PROFIT_DEFAULTS } from "@/lib/profit";

type Product = {
  id: number;
  phrase: string;
  category: string;
  wikiTitle: string | null;
  score: number | null;
  growth: number | null;
  direction: string | null;
  status: string | null;
  firstSeen: string | null;
  daysTrending: number | null;
  historyLabel: string | null;
  historySource: string | null;
  amazonPriceGbp: number | null;
  amazonAsin: string | null;
  amazonTitle: string | null;
  amazonRank: number | null;
  relatedRising: Array<{ query: string; value: string }>;
  relatedTop: Array<{ query: string; value: string }>;
  autocomplete: string[];
  rssMatch: { title?: string; traffic?: string } | null;
  updatedAt: string | null;
  trends: Array<{ day: string; value: number }>;
  wiki: Array<{ day: string; value: number }>;
};

export default function ProductPage() {
  const params = useParams<{ id: string }>();
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");
  const [buy, setBuy] = useState("");
  const [sell, setSell] = useState("");
  const [referral, setReferral] = useState(String(PROFIT_DEFAULTS.referralFeePercent));
  const [fba, setFba] = useState(String(PROFIT_DEFAULTS.fbaFee));
  const [vat, setVat] = useState(false);

  useEffect(() => {
    fetch(`/api/products/${params.id}`, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load this product");
        const data = (await response.json()) as Product;
        setProduct(data);
        if (data.amazonPriceGbp) setSell(String(data.amazonPriceGbp));
      })
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [params.id]);

  const result = useMemo(
    () =>
      calculateProfit({
        buyCost: Number(buy),
        sellPrice: Number(sell),
        referralFeePercent: Number(referral) || 0,
        fbaFee: Number(fba) || 0,
        individualFee: PROFIT_DEFAULTS.individualFee,
        vatOnFees: vat,
      }),
    [buy, sell, referral, fba, vat],
  );

  const chart = product?.historySource === "google_trends" ? product.trends : product?.wiki ?? [];

  return (
    <AppShell>
      <p>
        <Link href="/">Back to radar</Link>
      </p>
      {error ? <p className="banner">{error}</p> : null}
      {product ? (
        <>
          <p className="eyebrow">{product.category}</p>
          <h2>{product.phrase}</h2>
          <div className="stats">
            <span className={`pill ${product.status ?? ""}`}>{product.status ?? "waiting"}</span>
            <span>{product.direction ?? "no direction yet"}</span>
            <span>Score {product.score ?? "–"}</span>
            <span>{product.daysTrending ? `${product.daysTrending} days trending` : "days unknown"}</span>
            <span>First seen {product.firstSeen ?? "–"}</span>
          </div>
          <p className="muted">
            {product.historyLabel ?? "No history source has returned data yet."} Updated{" "}
            {product.updatedAt ? new Date(product.updatedAt).toLocaleString("en-GB") : "not yet"}.
          </p>
          <Sparkline wide values={chart.map((point) => point.value)} />
          {chart.length > 0 ? (
            <p className="muted">
              {chart[0]?.day} to {chart[chart.length - 1]?.day}. Latest reading {chart[chart.length - 1]?.value}.
            </p>
          ) : null}

          <section className="section">
            <h2>Source signals</h2>
            <ul className="list">
              <li>
                Google Trends UK history: {product.trends.length > 0 ? `${product.trends.length} days saved` : "not available yet"}
              </li>
              <li>
                Wikipedia:{" "}
                {product.wikiTitle
                  ? `${product.wikiTitle}, ${product.wiki.length} days of pageviews`
                  : "no close article match"}
              </li>
              <li>
                UK trending searches:{" "}
                {product.rssMatch?.title ? `matched “${product.rssMatch.title}”` : "not in today's UK trending list"}
              </li>
            </ul>
            {product.relatedRising.length > 0 ? (
              <>
                <h3>Rising related searches</h3>
                <ul className="list">
                  {product.relatedRising.map((item) => (
                    <li key={item.query}>
                      {item.query} {item.value}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
            {product.autocomplete.length > 0 ? (
              <>
                <h3>Google Trends suggestions</h3>
                <ul className="list">
                  {product.autocomplete.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </section>

          <section className="section card" style={{ padding: 14 }}>
            <h2>Amazon.co.uk price</h2>
            {product.amazonPriceGbp ? (
              <p>
                £{product.amazonPriceGbp.toFixed(2)}
                {product.amazonTitle ? ` · ${product.amazonTitle}` : ""}
                {product.amazonRank ? ` · sales rank ${product.amazonRank.toLocaleString("en-GB")}` : ""}
              </p>
            ) : (
              <p className="muted">
                No Amazon price is stored yet. Add a Keepa API key to pull Amazon UK price and sales rank. This app does
                not read Amazon pages directly.
              </p>
            )}
            <p>
              <a href={`https://www.amazon.co.uk/s?k=${encodeURIComponent(product.phrase)}`} target="_blank" rel="noreferrer">
                Open this search on Amazon.co.uk
              </a>
            </p>
          </section>

          <section className="section">
            <h2>Profit calculator</h2>
            <p className="muted">Target: at least £3 profit and 30% ROI. Individual plan fee is 75p.</p>
            <div className="calc">
              <label>
                Buy cost (£)
                <input inputMode="decimal" value={buy} onChange={(event) => setBuy(event.target.value)} />
              </label>
              <label>
                Sell price (£)
                <input inputMode="decimal" value={sell} onChange={(event) => setSell(event.target.value)} />
              </label>
              <label>
                Referral fee %
                <input inputMode="decimal" value={referral} onChange={(event) => setReferral(event.target.value)} />
              </label>
              <label>
                FBA fee (£)
                <input inputMode="decimal" value={fba} onChange={(event) => setFba(event.target.value)} />
              </label>
              <label className="toggle">
                <input type="checkbox" checked={vat} onChange={(event) => setVat(event.target.checked)} />
                Add 20% VAT on Amazon fees
              </label>
            </div>
            <div className={`verdict ${result.verdict}`}>
              {result.verdict === "incomplete" ? (
                <p>{result.reasons[0]}</p>
              ) : (
                <>
                  <strong>
                    {result.verdict === "good" ? "Worth a closer look" : result.verdict === "loss" ? "Loses money" : "Too thin"}
                  </strong>
                  <p>
                    Profit £{result.profit.toFixed(2)} · ROI {result.roi?.toFixed(0)}% · fees £{result.totalFees.toFixed(2)}
                  </p>
                  <p>{result.reasons.join(" ")}</p>
                </>
              )}
            </div>
          </section>
        </>
      ) : null}
    </AppShell>
  );
}
