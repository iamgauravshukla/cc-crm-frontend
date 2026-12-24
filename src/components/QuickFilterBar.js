/**
 * QuickFilterBar — the Monday.com-style filter bar used on every page.
 *
 * Props:
 *   fields        – array of field configs (see below)
 *   activeFilters – array of active filter objects (controlled by the parent)
 *   onChange      – (newFilters) => void
 *   resultCount   – optional number for "Showing N results"
 *   resultLabel   – suffix for the count (default: "results")
 *   className     – extra class on the bar, for a page's own styling
 *   renderToolbar – optional (filterButton) => node; draws the page's own toolbar above
 *                   the chips, with the Filter button placed wherever it wants
 *
 * Field config: { key, fieldLabel, type, group?, options?, ... }
 *   'select'     – options: string[]; multiSelect to pick several, single for one fixed choice
 *   'text'       – contains / does not contain / is / is not
 *   'bool'       – checked / not checked
 *   'range'      – min and/or max
 *   'datepreset' – options: { value, label }[]; 'custom' shows from/to pickers
 *   'daterange'  – always from/to pickers
 *   stack        – several filters on this field may be active together
 *   allowFuture  – custom dates may be later than today
 *   noEmpty      – hides the "is empty" conditions (they only exist on stackable fields and dates)
 *
 * Filter shape: { id, field, fieldLabel, operator, value, values?, dateFrom, dateTo, min?, max?, displayValue }
 *
 * Several filters can be queued in the builder ("+ Add another") and applied in one go,
 * so the page reloads once instead of once per filter.
 */

import React, { useState } from 'react';
import { FiFilter, FiX, FiPlus } from 'react-icons/fi';
import { todayManila } from '../utils/dates';

const EMPTY_OPS = ['is empty', 'is not empty'];
const isEmptyOp = (op) => EMPTY_OPS.includes(op);
const BLANK = { field: '', operator: 'is', value: '', values: [], from: '', to: '' };

const operatorsFor = (cfg) => {
  if (!cfg) return [];
  // Page-level filters and fixed choices keep their simple form
  const empties = (cfg.stack || cfg.allowFuture) && !cfg.noEmpty ? EMPTY_OPS : [];
  switch (cfg.type) {
    case 'text':       return ['contains', 'does not contain', 'is', 'is not', ...empties];
    case 'select':     return cfg.single ? [] : ['is', 'is not', ...empties];
    case 'datepreset': return empties.length ? ['is', ...empties] : [];
    default:           return [];
  }
};

const describe = (cfg, b) => {
  if (isEmptyOp(b.operator)) return b.operator;
  const not = b.operator === 'is not' ? '≠ ' : '';
  switch (cfg.type) {
    case 'daterange':  return `${b.from} – ${b.to}`;
    case 'datepreset': return b.value === 'custom' ? `${b.from} – ${b.to}` : cfg.options.find(o => o.value === b.value)?.label || b.value;
    case 'bool':       return b.value === 'yes' ? 'Checked' : 'Not checked';
    case 'range': {
      const u = cfg.unit || '';
      if (b.from !== '' && b.to !== '') return `${u}${b.from} – ${u}${b.to}`;
      return b.from !== '' ? `≥ ${u}${b.from}` : `≤ ${u}${b.to}`;
    }
    case 'text': {
      const prefix = { 'contains': 'contains ', 'does not contain': 'without ' }[b.operator] ?? not;
      return `${prefix}“${b.value.trim()}”`;
    }
    default: return not + (cfg.multiSelect ? b.values.join(', ') : b.value);
  }
};

const isComplete = (cfg, b) => {
  if (!cfg) return false;
  if (isEmptyOp(b.operator)) return true;
  switch (cfg.type) {
    case 'daterange':  return !!(b.from && b.to);
    case 'datepreset': return b.value === 'custom' ? !!(b.from && b.to) : !!b.value;
    case 'range':      return (b.from !== '' || b.to !== '') && !rangeInverted(b);
    case 'select':     return cfg.multiSelect ? b.values.length > 0 : !!b.value;
    case 'text':       return !!b.value.trim();
    default:           return !!b.value;
  }
};
const rangeInverted = (b) => b.from !== '' && b.to !== '' && Number(b.from) > Number(b.to);

// The filter object for what the builder holds
const toFilter = (cfg, b, id) => {
  const blank = isEmptyOp(b.operator);
  const isRange = cfg.type === 'range';
  return {
    id,
    field: b.field,
    fieldLabel: cfg.fieldLabel,
    operator: b.operator,
    value: blank ? '' : cfg.type === 'daterange' ? 'custom' : cfg.multiSelect ? b.values.join(',') : b.value.trim(),
    values: cfg.multiSelect && !blank ? b.values : undefined,
    dateFrom: isRange || blank ? '' : b.from,
    dateTo:   isRange || blank ? '' : b.to,
    min: isRange ? b.from : undefined,
    max: isRange ? b.to : undefined,
    displayValue: describe(cfg, b),
  };
};

// Adds one filter to a list. A field that can't stack replaces its earlier filter. On a
// list field that can, the same condition twice merges ("is Scheduled" + "is Pending" →
// "is Scheduled, Pending"): kept apart, the two would together match nothing.
const addTo = (list, f, cfg) => {
  if (!cfg?.stack) return [...list.filter(x => x.field !== f.field), f];
  const same = cfg.multiSelect && f.values && list.find(x => x.field === f.field && x.operator === f.operator && x.values);
  if (!same) return [...list, f];
  const values = [...new Set([...same.values, ...f.values])];
  const merged = { ...same, values, value: values.join(','), displayValue: describe(cfg, { operator: f.operator, values }) };
  return list.map(x => (x === same ? merged : x));
};

// Back from a filter object to the builder's form
const toBuilder = (c, f) => ({
  field: f.field,
  operator: f.operator || 'is',
  value: c.multiSelect ? '' : (f.value || ''),
  values: c.multiSelect ? (f.values || String(f.value || '').split(',').filter(Boolean)) : [],
  from: (c.type === 'range' ? f.min : f.dateFrom) ?? '',
  to:   (c.type === 'range' ? f.max : f.dateTo) ?? '',
});

let seq = 0;
const newId = () => `${Date.now()}-${seq++}`;

function DateInputs({ cfg, b, patch }) {
  const cap = cfg.allowFuture ? undefined : todayManila();
  const fromMax = b.to && (!cap || b.to < cap) ? b.to : cap;
  return (
    <div className="qf-builder-row">
      <label>Range</label>
      <div className="qf-custom-dates">
        <input type="date" value={b.from} max={fromMax} onChange={e => patch({ from: e.target.value })} aria-label="From date" />
        <span>to</span>
        <input type="date" value={b.to} min={b.from || undefined} max={cap} onChange={e => patch({ to: e.target.value })} aria-label="To date" />
      </div>
    </div>
  );
}

export default function QuickFilterBar({
  fields = [],
  activeFilters = [],
  onChange,
  resultCount,
  resultLabel = 'results',
  renderToolbar,
  className,
}) {
  const [open, setOpen]           = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [b, setB]                 = useState(BLANK);      // the filter being built
  const [optionQuery, setOptionQuery] = useState('');     // narrows long option lists
  const [queued, setQueued]       = useState([]);         // filters added but not applied yet

  const patch = (p) => setB(prev => ({ ...prev, ...p }));
  const cfg = fields.find(f => f.key === b.field);
  const operators = operatorsFor(cfg);
  const groups = [...new Set(fields.map(f => f.group || ''))];

  const show = (state, id) => { setB(state); setEditingId(id); setOptionQuery(''); setQueued([]); setOpen(true); };
  const close = () => { setOpen(false); setEditingId(null); setB(BLANK); setQueued([]); };
  const fieldCfg = (key) => fields.find(f => f.key === key);

  const pickField = (key) => {
    setOptionQuery('');
    setB({ ...BLANK, field: key, operator: operatorsFor(fields.find(f => f.key === key))[0] || 'is' });
  };

  const openEdit = (f) => {
    const c = fieldCfg(f.field);
    if (!c) return; // e.g. an old saved view's field — it can be removed, not edited
    show(toBuilder(c, f), f.id);
  };

  const ready = isComplete(cfg, b);
  const started = !!b.field && !ready;            // a field picked but its value not finished
  // What "Apply" would add: the queued filters, plus the one on screen if it is finished
  const toApply = editingId ? [] : ready ? addTo(queued, toFilter(cfg, b, newId()), cfg) : queued;
  const canApply = editingId ? ready : toApply.length > 0 && !started;

  // "+ Add another": park the finished filter and start a fresh one
  const queueCurrent = () => {
    if (!ready || editingId) return;
    setQueued(addTo(queued, toFilter(cfg, b, newId()), cfg));
    setB(BLANK);
    setOptionQuery('');
  };

  // Take a queued filter back into the form to change it
  const editQueued = (f) => {
    const c = fieldCfg(f.field);
    if (!c) return;
    const rest = queued.filter(x => x.id !== f.id);
    setQueued(ready ? addTo(rest, toFilter(cfg, b, newId()), cfg) : rest);
    setB(toBuilder(c, f));
    setOptionQuery('');
  };

  const apply = () => {
    if (!canApply) return;
    if (editingId) {
      onChange(activeFilters.map(f => f.id === editingId ? toFilter(cfg, b, editingId) : f));
    } else {
      onChange(toApply.reduce((list, f) => addTo(list, f, fieldCfg(f.field)), activeFilters));
    }
    close();
  };

  const filterButton = (
    <button type="button" className={`qf-toolbar-btn${open ? ' active' : ''}`} onClick={() => open ? close() : show(BLANK, null)}>
      <FiFilter size={14} />
      <span>Filter</span>
      {activeFilters.length > 0 && <span className="qf-count-badge">{activeFilters.length}</span>}
    </button>
  );

  const chip = (label, selected, onClick, key = label) => (
    <button type="button" key={key} className={`qf-value-chip${selected ? ' selected' : ''}`} onClick={onClick}>
      {cfg?.multiSelect && selected && <span className="qf-chip-tick">✓ </span>}{label}
    </button>
  );

  return (
    <div className={`qf-bar${className ? ` ${className}` : ''}`}>
      {renderToolbar && renderToolbar(filterButton)}

      <div className="qf-chips-row">
        {!renderToolbar && filterButton}
        {resultCount != null && (
          <span className="qf-result-count">Showing {Number(resultCount).toLocaleString('en-PH')} {resultLabel}</span>
        )}
        <div className="qf-chips">
          {activeFilters.map(f => (
            <div key={f.id} className="qf-chip" onClick={() => openEdit(f)} title="Click to edit">
              <span className="qf-chip-field">{f.fieldLabel}</span>
              <span className="qf-chip-sep">:</span>
              <span className="qf-chip-value">{f.displayValue}</span>
              <button
                type="button"
                className="qf-chip-remove"
                onClick={e => { e.stopPropagation(); if (editingId === f.id) close(); onChange(activeFilters.filter(x => x.id !== f.id)); }}
                aria-label={`Remove ${f.fieldLabel} filter`}
              >
                <FiX size={11} />
              </button>
            </div>
          ))}
          <button type="button" className="qf-add-btn" onClick={() => show(BLANK, null)}>+ Add filter</button>
        </div>
        {activeFilters.length > 0 && (
          <button type="button" className="qf-clear-btn" onClick={() => { close(); onChange([]); }}>Clear all</button>
        )}
      </div>

      {open && (
        <div className="qf-builder">
          <div className="qf-builder-header">
            <span>{editingId ? 'Edit filter' : queued.length ? 'Add filters' : 'Add filter'}</span>
            <button type="button" className="qf-builder-close" onClick={close} aria-label="Close"><FiX size={15} /></button>
          </div>

          {queued.length > 0 && (
            <div className="qf-queued" aria-live="polite">
              <span className="qf-queued-label">Ready to apply</span>
              {queued.map(f => (
                <div key={f.id} className="qf-chip qf-chip-queued" onClick={() => editQueued(f)} title="Click to change">
                  <span className="qf-chip-field">{f.fieldLabel}</span>
                  <span className="qf-chip-sep">:</span>
                  <span className="qf-chip-value">{f.displayValue}</span>
                  <button type="button" className="qf-chip-remove" aria-label={`Remove ${f.fieldLabel} filter`}
                    onClick={e => { e.stopPropagation(); setQueued(queued.filter(x => x.id !== f.id)); }}>
                    <FiX size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="qf-builder-body">
            <div className="qf-builder-row">
              <label>Field</label>
              <select value={b.field} onChange={e => pickField(e.target.value)} aria-label="Filter field">
                <option value="">Select field...</option>
                {groups.map(g => {
                  const items = fields.filter(f => (f.group || '') === g).map(f => <option key={f.key} value={f.key}>{f.fieldLabel}</option>);
                  return g ? <optgroup key={g} label={g}>{items}</optgroup> : items;
                })}
              </select>
            </div>

            {operators.length > 0 && (
              <div className="qf-builder-row">
                <label>Condition</label>
                <div className="qf-operator-btns">
                  {operators.map(op => (
                    <button type="button" key={op} className={`qf-op-btn${b.operator === op ? ' active' : ''}`} onClick={() => patch({ operator: op })}>{op}</button>
                  ))}
                </div>
              </div>
            )}

            {cfg && !isEmptyOp(b.operator) && (
              <>
                {cfg.type === 'select' && (
                  <div className="qf-builder-row">
                    <label>
                      Value
                      {b.values.length > 0 && <span className="qf-multi-hint"> · {b.values.length} selected</span>}
                    </label>
                    <div className="qf-value-col">
                      {cfg.options.length > 15 && (
                        <input className="qf-chip-search" placeholder={`Search ${cfg.options.length} options…`} value={optionQuery} onChange={e => setOptionQuery(e.target.value)} autoFocus />
                      )}
                      <div className="qf-value-chips">
                        {cfg.options
                          .filter(o => !optionQuery || o.toLowerCase().includes(optionQuery.toLowerCase()) || b.values.includes(o))
                          .map(o => cfg.multiSelect
                            ? chip(o, b.values.includes(o), () => patch({ values: b.values.includes(o) ? b.values.filter(v => v !== o) : [...b.values, o] }))
                            : chip(o, b.value === o, () => patch({ value: o })))}
                      </div>
                    </div>
                  </div>
                )}

                {cfg.type === 'bool' && (
                  <div className="qf-builder-row">
                    <label>Value</label>
                    <div className="qf-value-chips">
                      {chip('☑ Checked', b.value === 'yes', () => patch({ value: 'yes' }))}
                      {chip('☐ Not checked', b.value === 'no', () => patch({ value: 'no' }))}
                    </div>
                  </div>
                )}

                {cfg.type === 'text' && (
                  <div className="qf-builder-row">
                    <label>Value</label>
                    <input
                      className="qf-chip-search"
                      style={{ marginBottom: 0 }}
                      value={b.value}
                      onChange={e => patch({ value: e.target.value })}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }}
                      placeholder={`Type ${cfg.fieldLabel.toLowerCase()}…`}
                      aria-label={`${cfg.fieldLabel} value`}
                      autoFocus
                    />
                  </div>
                )}

                {cfg.type === 'range' && (
                  <div className="qf-builder-row">
                    <label title="Leave one side empty for “at least” / “at most”">Between</label>
                    <div className="qf-custom-dates">
                      <input type="number" min="0" placeholder="Min (optional)" value={b.from} onChange={e => patch({ from: e.target.value })} onWheel={e => e.currentTarget.blur()} aria-label="Minimum" />
                      <span>to</span>
                      <input type="number" min="0" placeholder="Max (optional)" value={b.to} onChange={e => patch({ to: e.target.value })} onWheel={e => e.currentTarget.blur()} aria-label="Maximum" />
                    </div>
                    {rangeInverted(b) && <span className="qf-range-err">Min is larger than max</span>}
                  </div>
                )}

                {cfg.type === 'datepreset' && (
                  <div className="qf-builder-row">
                    <label>Period</label>
                    <div className="qf-value-chips">
                      {cfg.options.map(o => chip(o.label, b.value === o.value, () => patch({ value: o.value }), o.value))}
                    </div>
                  </div>
                )}
                {(cfg.type === 'daterange' || (cfg.type === 'datepreset' && b.value === 'custom')) && <DateInputs cfg={cfg} b={b} patch={patch} />}
              </>
            )}
          </div>

          <div className="qf-builder-footer">
            {!editingId && (
              <button type="button" className="qf-builder-another" disabled={!ready} onClick={queueCurrent}
                title={ready ? 'Keep this filter and add one more before applying' : 'Finish this filter first'}>
                <FiPlus size={14} /> Add another
              </button>
            )}
            {started && queued.length > 0 && <span className="qf-builder-hint">Finish or clear this filter to apply</span>}
            <button type="button" className="qf-builder-cancel" onClick={close}>Cancel</button>
            <button type="button" className="qf-builder-apply" disabled={!canApply} onClick={apply}>
              {editingId ? 'Update filter' : toApply.length > 1 ? `Apply ${toApply.length} filters` : 'Apply filter'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
