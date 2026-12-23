import React, { useId } from 'react';

/** One input for one booking column, whatever its type. `lists` holds the live dropdown values. */
export default function BookingFieldInput({ field, value, onChange, lists, className, autoFocus, onEnter }) {
  const listId = useId();
  const common = {
    className, autoFocus, value,
    'aria-label': field.label,
    onChange: e => onChange(e.target.value),
    onKeyDown: e => { if (e.key === 'Enter' && onEnter && field.type !== 'textarea') { e.preventDefault(); onEnter(); } },
  };

  if (field.type === 'bool') {
    return (
      <select {...common}>
        <option value="">Set value…</option>
        <option value="yes">☑ Checked</option>
        <option value="no">☐ Not checked</option>
      </select>
    );
  }
  if (field.type === 'select') {
    const options = typeof field.options === 'string' ? (lists[field.options] || []) : field.options;
    const known = !value || options.some(o => o === value);
    return (
      <select {...common}>
        <option value="">{field.clearable ? '— empty —' : 'Set value…'}</option>
        {!known && <option value={value}>{value}</option>}
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (field.type === 'textarea') return <textarea rows={3} {...common} />;
  if (field.type === 'number')   return <input type="number" min="0" step="any" onWheel={e => e.currentTarget.blur()} {...common} />;
  if (field.type === 'date' || field.type === 'time') return <input type={field.type} {...common} />;
  if (field.type === 'phone') return <input type="tel" placeholder="0917 123 4567 or N/A" {...common} />;
  if (field.type === 'email') return <input type="text" placeholder="name@example.com or N/A" {...common} />;
  return (
    <>
      <input type="text" placeholder={`${field.label}…`} list={field.suggest ? listId : undefined} {...common} />
      {field.suggest && <datalist id={listId}>{(lists[field.suggest] || []).map(o => <option key={o} value={o} />)}</datalist>}
    </>
  );
}
