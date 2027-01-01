import { readTrend } from "../src/lib/analyze";
import { calculateProfit } from "../src/lib/profit";
import { upcomingEvents } from "../src/lib/seasonal";
import { closeWikiMatch } from "../src/lib/sources/wikipedia";

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message);
}

const profit = calculateProfit({
  buyCost: 4,
  sellPrice: 14,
  referralFeePercent: 15,
  fbaFee: 2.7,
  individualFee: 0.75,
  vatOnFees: false,
});
assert(profit.verdict === "good", "expected a good verdict");
assert(Math.abs(profit.profit - 4.45) < 0.001, `unexpected profit ${profit.profit}`);

const thin = calculateProfit({
  buyCost: 8,
  sellPrice: 12,
  referralFeePercent: 15,
  fbaFee: 2.7,
  individualFee: 0.75,
  vatOnFees: true,
});
assert(thin.verdict !== "good", "VAT fees should fail the target");

const rising = readTrend(
  [
    { day: "2026-12-01", value: 10 },
    { day: "2026-12-02", value: 12 },
    { day: "2026-12-03", value: 11 },
    { day: "2026-12-04", value: 14 },
    { day: "2026-12-05", value: 16 },
    { day: "2026-12-06", value: 18 },
    { day: "2026-12-07", value: 20 },
    { day: "2026-12-08", value: 28 },
    { day: "2026-12-09", value: 32 },
    { day: "2026-12-10", value: 36 },
    { day: "2026-12-11", value: 40 },
    { day: "2026-12-12", value: 44 },
    { day: "2026-12-13", value: 48 },
    { day: "2026-12-14", value: 52 },
  ],
  "interest",
);
assert(rising.direction === "rising", `expected rising, got ${rising.direction}`);
assert((rising.daysTrending ?? 0) >= 1, "days trending missing");

assert(closeWikiMatch("Packing cubes", "Packing cube"), "packing cubes should match");
assert(!closeWikiMatch("Pilates ring", "Pilates"), "pilates alone is too broad");

const events = upcomingEvents("2027-01-01", 4);
assert(events[0]?.name === "Pancake Day", "seasonal calendar order");
assert(events.some((event) => event.name === "Valentine's Day"), "Valentine's Day missing");

console.log("self-check ok");
