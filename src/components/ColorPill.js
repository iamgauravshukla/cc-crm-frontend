import React from 'react';
import { pillStyle } from '../utils/columnColors';
import './ColorPill.css';

/** A value from a coloured column (Status, Promo, Payment Mode…) as a filled pill. */
export function ColorPill({ column, value, order, empty = '-' }) {
  if (!value) return <span className="cp-empty">{empty}</span>;
  return <span className="cp-pill" style={pillStyle(column, value, order)} title={value}>{value}</span>;
}

const pct = (n, total) => (total ? `${(n / total * 100).toFixed(1).replace(/\.0$/, '')}%` : '0%');

/**
 * Monday-style "battery": one segment per value, sized by its share. Hover or focus a
 * segment to see e.g. "Scheduled 3/8 · 37.5%".
 */
export function ColorBattery({ column, items = [], total, order, label }) {
  const sum = total ?? items.reduce((s, i) => s + i.count, 0);
  if (!sum) return <span className="cp-empty">-</span>;
  return (
    <div className="cp-battery" role="img" aria-label={`${label || column}: ${items.map(i => `${i.value || 'Empty'} ${i.count}`).join(', ')}`}>
      {items.filter(i => i.count > 0).map(i => {
        const { background } = pillStyle(column, i.value, order);
        return (
          <span key={i.value || '∅'} className="cp-seg" tabIndex={0} style={{ flexGrow: i.count, background }}
            data-tip={`${i.value || 'Empty'} ${i.count.toLocaleString('en-PH')}/${sum.toLocaleString('en-PH')} · ${pct(i.count, sum)}`} />
        );
      })}
    </div>
  );
}
