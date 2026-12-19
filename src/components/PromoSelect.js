import React from 'react';

/**
 * Promo dropdown fed by Configuration → Promos. A booking saved earlier with a typed
 * promo that isn't in the list keeps it as an extra option, so editing never wipes it.
 */
export default function PromoSelect({ value, onChange, options = [], name = 'promo', id }) {
  const known = !value || options.some(o => o.toLowerCase() === String(value).toLowerCase());
  return (
    <>
      <select id={id} name={name} value={value || ''} onChange={onChange}>
        <option value="">No promo</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
        {!known && <option value={value}>{value} (old value)</option>}
      </select>
      {options.length === 0 && <small className="form-hint">No promos yet. An admin can add them in Configuration → Promos.</small>}
    </>
  );
}
