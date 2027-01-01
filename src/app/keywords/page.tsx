"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";

type Keyword = { id: number; phrase: string; category: string };

const CATEGORIES = ["General", "Home", "Home storage", "Travel", "Fitness", "Gifts", "Kids", "Seasonal"];

export default function KeywordsPage() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [phrase, setPhrase] = useState("");
  const [category, setCategory] = useState("General");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/keywords", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load keywords");
    const data = (await response.json()) as { keywords: Keyword[] };
    setKeywords(data.keywords);
  }

  useEffect(() => {
    load().catch((err: unknown) => setError(err instanceof Error ? err.message : "Load failed"));
  }, []);

  async function addKeyword(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const response = await fetch("/api/keywords", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phrase, category }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string };
    if (!response.ok) {
      setError(data.error ?? "Could not add that keyword");
      return;
    }
    setPhrase("");
    await load();
  }

  async function removeKeyword(id: number) {
    setError("");
    const response = await fetch(`/api/keywords?id=${id}`, { method: "DELETE" });
    if (!response.ok) {
      setError("Could not remove that keyword");
      return;
    }
    await load();
  }

  return (
    <AppShell>
      <h2>Watchlist</h2>
      <p className="muted">Add products you might find in B&M, Home Bargains, Poundland, The Range or TK Maxx.</p>
      <form className="stack" onSubmit={addKeyword}>
        <input
          value={phrase}
          onChange={(event) => setPhrase(event.target.value)}
          placeholder="e.g. heated airer"
          aria-label="Keyword"
        />
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="Category">
          {CATEGORIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <button className="btn" type="submit">
          Add keyword
        </button>
      </form>
      {error ? <p className="banner">{error}</p> : null}
      <section className="section">
        {keywords.map((keyword) => (
          <div className="keyword-row" key={keyword.id}>
            <div>
              <strong>{keyword.phrase}</strong>
              <div className="meta">{keyword.category}</div>
            </div>
            <button className="btn secondary" type="button" onClick={() => removeKeyword(keyword.id)}>
              Remove
            </button>
          </div>
        ))}
      </section>
    </AppShell>
  );
}
