export function Sparkline({ values, wide = false }: { values: number[]; wide?: boolean }) {
  if (values.length < 2) {
    return <span className="spark-empty">No history yet</span>;
  }
  const width = wide ? 320 : 112;
  const height = wide ? 140 : 36;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * (width - 4) + 2;
      const y = height - 3 - ((value - min) / span) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  return (
    <svg className={wide ? "chart" : "spark"} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Trend history">
      <polyline fill="none" stroke="currentColor" strokeWidth={wide ? 2.5 : 2} points={points} />
    </svg>
  );
}
