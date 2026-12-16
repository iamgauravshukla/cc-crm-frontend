import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { fmtNum, peso } from '../utils/format';
import './AdResults.css';

const pct = (part, whole) => (whole > 0 ? `${(part / whole * 100).toFixed(1)}%` : '—');

const METRICS = [
  { key: 'bookings', label: 'Bookings', show: fmtNum },
  { key: 'arrived',  label: 'Arrived',  show: fmtNum },
  { key: 'bought',   label: 'Bought',   show: fmtNum },
  { key: 'revenue',  label: 'Revenue',  show: peso },
];

/** Where bookings came from, and the top 10 Meta ads by the chosen measure. */
export default function AdResults({ data }) {
  const [metricKey, setMetricKey] = useState('bookings');
  const metric = METRICS.find(m => m.key === metricKey);
  const ads = [...data.ads].sort((a, b) => b[metricKey] - a[metricKey]).slice(0, 10).filter(a => a[metricKey] > 0);
  const { comebackCredited: credited, comebackNoAd: uncredited } = data;
  const max = ads[0]?.[metricKey] || 1;

  return (
    <>
      <div className="adr-sources">
        {data.sources.map(s => (
          <div className="adr-source" key={s.key}>
            <span className="adr-source-name">{s.label}</span>
            <strong>{fmtNum(s.bookings)} <small>bookings</small></strong>
            <span>{pct(s.arrived, s.bookings)} arrived · {fmtNum(s.bought)} bought</span>
            <span>{peso(s.revenue)} revenue</span>
            {s.key === 'ad' && credited.count > 0 && <span>incl. {peso(credited.revenue)} from comebacks</span>}
          </div>
        ))}
      </div>

      <div className="adr-head">
        <h3>Top 10 ads by {metric.label.toLowerCase()} <small>of {fmtNum(data.totalAds)}</small></h3>
        <div className="tab-group" role="group" aria-label="Rank ads by">
          {METRICS.map(m => (
            <button type="button" key={m.key} className={`tab-btn${m.key === metricKey ? ' active' : ''}`}
              aria-pressed={m.key === metricKey} onClick={() => setMetricKey(m.key)}>{m.label}</button>
          ))}
        </div>
      </div>

      {ads.length === 0 ? <p className="adr-note">No ads to show for this period.</p> : (
        <ol className="adr-list">
          {ads.map(a => (
            <li key={a.adId}>
              <div className="adr-label">
                <span className="adr-id">{a.adId}</span>
                <small>{[a.topBranch, a.topTreatment].filter(Boolean).join(' · ') || '—'}</small>
              </div>
              <div className="adr-bar-row">
                <div className="adr-track"><div className="adr-bar" style={{ width: `${Math.max(1, a[metricKey] / max * 100)}%` }} /></div>
                <strong>{metric.show(a[metricKey])}</strong>
              </div>
              <small className="adr-detail">
                {a.bookings > 0
                  ? <>{fmtNum(a.bookings)} bookings · {pct(a.arrived, a.bookings)} arrived · {fmtNum(a.bought)} bought ({pct(a.bought, a.arrived)} of arrivals)</>
                  : 'No bookings in this period'}
                {a.comebacks > 0 && ` · ${fmtNum(a.comebacks)} comeback ${a.comebacks === 1 ? 'sale' : 'sales'}`} · {peso(a.revenue)}
              </small>
            </li>
          ))}
        </ol>
      )}

      <p className="adr-note">
        {credited.count > 0 && (
          <>{fmtNum(credited.count)} comeback sales ({peso(credited.revenue)}) are credited to the first ad the customer booked from, matched by phone number. </>
        )}
        {uncredited.count > 0 && (
          <>{fmtNum(uncredited.count)} comeback sales ({peso(uncredited.revenue)}) can’t be matched to an ad, so ad revenue is still understated. </>
        )}
        Branch and treatment are each ad’s most common. <Link to="/ad-performance">See all ads</Link> (that page doesn’t include credited comebacks).
      </p>
    </>
  );
}
