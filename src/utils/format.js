// Money/number formatting — always Philippine grouping (1,234,567), never the
// viewer's OS region (an India-set machine would otherwise show 12,34,567).
export const PH_LOCALE = 'en-PH';

export const fmtNum = (n, opts) => Number(n || 0).toLocaleString(PH_LOCALE, opts);

export const peso = (n, decimals = 0) =>
  `₱${fmtNum(n, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;

// Compact peso for chart axes and bar labels: ₱950 / ₱45k / ₱1.2M / ₱3.4B
export const pesoShort = (v) => {
  const n = Number(v) || 0;
  const a = Math.abs(n);
  const trim = (x) => x.toFixed(1).replace(/\.0$/, '');
  if (a >= 1e9) return `₱${trim(n / 1e9)}B`;
  if (a >= 1e6) return `₱${trim(n / 1e6)}M`;
  if (a >= 1e3) return `₱${Math.round(n / 1e3)}k`;
  return `₱${fmtNum(Math.round(n))}`;
};
