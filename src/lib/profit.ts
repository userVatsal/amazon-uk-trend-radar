export type ProfitInput = {
  buyCost: number;
  sellPrice: number;
  referralFeePercent: number;
  fbaFee: number;
  individualFee: number;
  vatOnFees: boolean;
};

export type ProfitResult = {
  referralFee: number;
  feesBeforeVat: number;
  vat: number;
  totalFees: number;
  profit: number;
  roi: number | null;
  verdict: "good" | "thin" | "loss" | "incomplete";
  reasons: string[];
};

export const PROFIT_DEFAULTS = {
  referralFeePercent: 15,
  fbaFee: 2.7,
  individualFee: 0.75,
  vatOnFees: false,
  targetRoi: 30,
  targetProfit: 3,
};

export function calculateProfit(input: ProfitInput): ProfitResult {
  const buy = Number(input.buyCost);
  const sell = Number(input.sellPrice);
  if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) {
    return {
      referralFee: 0,
      feesBeforeVat: 0,
      vat: 0,
      totalFees: 0,
      profit: 0,
      roi: null,
      verdict: "incomplete",
      reasons: ["Enter the shop price and the Amazon selling price."],
    };
  }

  const referralFee = sell * (input.referralFeePercent / 100);
  const feesBeforeVat = referralFee + input.fbaFee + input.individualFee;
  const vat = input.vatOnFees ? feesBeforeVat * 0.2 : 0;
  const totalFees = feesBeforeVat + vat;
  const profit = sell - buy - totalFees;
  const roi = (profit / buy) * 100;
  const reasons: string[] = [];
  if (profit < PROFIT_DEFAULTS.targetProfit) {
    reasons.push(`Profit is under £${PROFIT_DEFAULTS.targetProfit.toFixed(2)}.`);
  }
  if (roi < PROFIT_DEFAULTS.targetRoi) {
    reasons.push(`ROI is under ${PROFIT_DEFAULTS.targetRoi}%.`);
  }
  let verdict: ProfitResult["verdict"] = "good";
  if (profit < 0) verdict = "loss";
  else if (reasons.length > 0) verdict = "thin";
  if (verdict === "good") {
    reasons.push("Meets the £3 profit and 30% ROI targets.");
  }
  return { referralFee, feesBeforeVat, vat, totalFees, profit, roi, verdict, reasons };
}
