import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import BookingFieldInput from './BookingFieldInput';
import { toEditorValue, canApply } from '../utils/bookingEditFields';

/**
 * Popover opened by double-clicking a table cell. When the row is part of a larger
 * selection it offers to write the value to every selected booking, like Monday.
 *
 * onSave(value, applyToAll) must return a promise; a rejection is shown in the popover.
 */
export default function CellEditor({ field, booking, anchor, selectedCount, lists, onSave, onClose }) {
  const initial = toEditorValue(field, booking);
  const [value, setValue]   = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState('');
  const [pos, setPos]       = useState({ top: anchor.bottom + 4, left: anchor.left });
  const ref = useRef(null);

  // Keep the popover on screen
  useLayoutEffect(() => {
    const { width, height } = ref.current.getBoundingClientRect();
    const below = anchor.bottom + 4;
    setPos({
      left: Math.max(8, Math.min(anchor.left, window.innerWidth - width - 8)),
      top: below + height > window.innerHeight - 8 ? Math.max(8, anchor.top - height - 4) : below,
    });
  }, [anchor, error]);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    // The cell is measured once, so scrolling away from it closes the editor
    const onScroll = (e) => { if (!ref.current?.contains(e.target)) onClose(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [onClose]);

  const many = selectedCount > 1 && !field.single;
  const valid = canApply(field, value);

  const save = async (all) => {
    if (!valid || saving) return;
    if (!all && value === initial) { onClose(); return; }
    setSaving(true); setError('');
    try { await onSave(value, all); }
    catch (err) { setError(err.response?.data?.error || 'Could not save'); setSaving(false); }
  };

  return (
    <div className="cell-editor" ref={ref} style={pos} role="dialog" aria-label={`Edit ${field.label}`}>
      <div className="cell-editor-title">{field.label}</div>
      <BookingFieldInput field={field} value={value} onChange={setValue} lists={lists} autoFocus onEnter={many ? undefined : () => save(false)} />
      {selectedCount > 1 && field.single && <div className="cell-editor-note">Identifies one customer, so it only changes this booking.</div>}
      {error && <div className="cell-editor-error">{error}</div>}
      <div className="cell-editor-actions">
        <button type="button" onClick={onClose} disabled={saving}>Cancel</button>
        <button type="button" className={many ? '' : 'primary'} onClick={() => save(false)} disabled={!valid || saving}>
          {many ? 'Only this booking' : saving ? 'Saving…' : 'Save'}
        </button>
        {many && (
          <button type="button" className="primary" onClick={() => save(true)} disabled={!valid || saving}>
            {saving ? 'Saving…' : `Apply to all ${selectedCount} selected`}
          </button>
        )}
      </div>
    </div>
  );
}
