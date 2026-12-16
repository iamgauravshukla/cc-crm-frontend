import React from 'react';
import { FiPhone, FiMail, FiList, FiGrid } from 'react-icons/fi';
import ScrollableTable from './ScrollableTable';
import './ReportBookingList.css';

// Cards read better on phones, the table on anything wider
export const defaultLayout = () => (window.innerWidth < 760 ? 'cards' : 'table');

export function LayoutToggle({ layout, onChange }) {
  return (
    <div className="dd-viewtoggle" role="group" aria-label="Layout">
      <button type="button" className={layout === 'table' ? 'on' : ''} aria-pressed={layout === 'table'} onClick={() => onChange('table')} title="Table view"><FiList size={13} /></button>
      <button type="button" className={layout === 'cards' ? 'on' : ''} aria-pressed={layout === 'cards'} onClick={() => onChange('cards')} title="Card view"><FiGrid size={13} /></button>
    </div>
  );
}

const formatDay = (d) => d
  ? new Date(`${d}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
  : '—';
const peso = (n) => `₱${Number(n || 0).toLocaleString('en-PH')}`;

const StatusBadge = ({ status }) => (
  <span className={`status-badge status-${(status || '').toLowerCase().replace(/\s+/g, '-')}`}>{status}</span>
);
const Contact = ({ booking: b }) => (
  <div className="contact-info">
    {b.phone && <a href={`tel:${b.phone}`} title={b.phone}><FiPhone size={14} /></a>}
    {b.email && <a href={`mailto:${b.email}`} title={b.email}><FiMail size={14} /></a>}
  </div>
);

/**
 * The bookings behind a chart bar or report card. Shared by the CC Booking Report and
 * Daily Reports so both always show the same columns.
 */
export default function ReportBookingList({ bookings, layout, tableClassName = 'dr-drilldown-table-wrap' }) {
  if (layout === 'cards') {
    return (
      <div className="dd-cardgrid">
        {bookings.map((b, i) => (
          <div className="dd-card" key={i}>
            <div className="dd-card-top">
              <strong>{b.firstName} {b.lastName}</strong>
              <StatusBadge status={b.status} />
            </div>
            <dl className="dd-card-rows">
              <dt>Age</dt><dd>{b.age ?? '—'}</dd>
              <dt>Booking schedule</dt><dd><span>{formatDay(b.date)}</span>{b.time && <> <span>· {b.time}</span></>}</dd>
              <dt>Branch</dt><dd>{b.branch || '—'}</dd>
              <dt>Treatment</dt><dd>{b.treatment || '—'}</dd>
              <dt>Agent</dt><dd>{b.agent || '—'}</dd>
            </dl>
            <div className="dd-card-foot">
              <b>{peso(b.totalPrice)}</b>
              <Contact booking={b} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <ScrollableTable className={tableClassName}>
      <table className="bookings-table">
        <thead>
          <tr>
            <th>Name</th><th>Age</th><th>Booking Schedule</th><th>Branch</th><th>Treatment</th>
            <th>Status</th><th>Contact</th><th>Price</th><th>Agent</th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b, i) => (
            <tr key={i}>
              <td><strong>{b.firstName} {b.lastName}</strong></td>
              <td>{b.age ?? '-'}</td>
              <td className="dd-schedule">
                <span>{formatDay(b.date)}</span>
                {b.time && <small>{b.time}</small>}
              </td>
              <td>{b.branch}</td>
              <td>{b.treatment}</td>
              <td><StatusBadge status={b.status} /></td>
              <td className="contact-cell"><Contact booking={b} /></td>
              <td><strong>{peso(b.totalPrice)}</strong></td>
              <td>{b.agent}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollableTable>
  );
}
