// Every booking column that can be filtered, shared by Master Bookings, Kanban,
// Customer Lookup, Sales Report, Agent and Ad Performance. Keys match the server's
// FIELDS in services/bookingFilters.service.js.

const DATE_PRESETS = {
  today:     'Today',
  yesterday: 'Yesterday',
  tomorrow:  'Tomorrow',
  thisWeek:  'This Week',
  next7:     'Next 7 Days',
  next30:    'Next 30 Days',
  last7:     'Last 7 Days',
  last30:    'Last 30 Days',
  last90:    'Last 90 Days',
  thisMonth: 'This Month',
  lastMonth: 'Last Month',
  custom:    'Custom Range',
};
const presets = (keys) => keys.map(value => ({ value, label: DATE_PRESETS[value] }));
const VALIDATION = ['Pending', 'Approved', 'Rejected'];

// options: a fixed list, or the name of a live list supplied by useBookingFilterFields
const select   = (key, fieldLabel, group, options) => ({ key, fieldLabel, group, type: 'select', multiSelect: true, stack: true, options });
const text     = (key, fieldLabel, group) => ({ key, fieldLabel, group, type: 'text', stack: true });
const checkbox = (key, fieldLabel, group = 'Checks & Approvals') => ({ key, fieldLabel, group, type: 'bool' });

export const BOOKING_FILTER_FIELDS = [
  select('branch', 'Branch', 'Booking', 'branches'),
  select('status', 'Status', 'Booking', 'statuses'),
  select('agent', 'Agent', 'Booking', 'agents'),
  select('treatment', 'Treatment', 'Booking', 'treatments'),
  text('promo', 'Promo', 'Booking'),
  text('area', 'Treatment Area', 'Booking'),
  text('freebie', 'Freebie', 'Booking'),
  { key: 'price', fieldLabel: 'Total Price (₱)', group: 'Booking', type: 'range', unit: '₱' },
  { ...select('paymentMode', 'Payment Mode', 'Booking', ['Cash', 'Credit', 'Debit', 'Unknown']), noEmpty: true },
  text('bookingDetails', 'Booking Details', 'Booking'),
  text('remarks', 'Remarks', 'Booking'),
  text('purchaseDetails', 'Purchase Details', 'Booking'),
  text('adInteracted', 'Ad Interacted', 'Booking'),

  { key: 'appointmentDate', fieldLabel: 'Appointment Date', group: 'Dates', type: 'datepreset', allowFuture: true,
    options: presets(['today', 'yesterday', 'tomorrow', 'thisWeek', 'next7', 'next30', 'thisMonth', 'last30', 'last90', 'lastMonth', 'custom']) },
  { key: 'createdDate', fieldLabel: 'Booked On', group: 'Dates', type: 'datepreset',
    options: presets(['today', 'yesterday', 'thisWeek', 'last7', 'thisMonth', 'lastMonth', 'last30', 'last90', 'custom']) },
  { key: 'followUp', fieldLabel: 'Follow-up Date', group: 'Dates', type: 'datepreset', allowFuture: true,
    options: [{ value: 'today', label: 'Due today' }, { value: 'overdue', label: 'Overdue' }, { value: 'next7', label: 'Next 7 days' }, { value: 'any', label: 'Any follow-up set' }, { value: 'custom', label: 'Custom Range' }] },

  checkbox('isOts', 'OTS'),
  checkbox('isCompanion', 'With Companion'),
  checkbox('isAdId', 'Ad ID Status (incorrect)'),
  checkbox('isMetaConversion', 'Meta Conversion'),
  checkbox('isPromoHunter', 'Promo Hunter'),
  checkbox('isHighPriority', 'High Priority'),
  checkbox('cancelValidation', 'Cancel Validation'),
  select('underageStatus', 'Underage Status', 'Checks & Approvals', VALIDATION),
  select('dbStatus', 'Double Booking Status', 'Checks & Approvals', VALIDATION),

  text('firstName', 'First Name', 'Customer'),
  text('lastName', 'Last Name', 'Customer'),
  { key: 'age', fieldLabel: 'Age', group: 'Customer', type: 'range' },
  select('gender', 'Gender', 'Customer', ['Male', 'Female']),
  text('phone', 'Phone', 'Customer'),
  text('email', 'Email', 'Customer'),
  text('socialMedia', 'Instagram / Facebook', 'Customer'),
  { key: 'contact', fieldLabel: 'Contact Info', group: 'Customer', type: 'select', single: true, noEmpty: true,
    options: ['Phone & email', 'Has phone', 'Phone only', 'Email only', 'No contact info'] },

  text('companionFirstName', 'Companion First Name', 'Companion'),
  text('companionLastName', 'Companion Last Name', 'Companion'),
  text('companionPhone', 'Companion Number', 'Companion'),
  { key: 'companionAge', fieldLabel: 'Companion Age', group: 'Companion', type: 'range' },
  select('companionGender', 'Companion Gender', 'Companion', ['Male', 'Female']),
  select('companionTreatment', 'Companion Treatment', 'Companion', 'treatments'),
  text('companionFreebie', 'Companion Freebie', 'Companion'),
  text('companionArea', 'Companion Area', 'Companion'),
];

const FIELD_BY_KEY = Object.fromEntries(BOOKING_FILTER_FIELDS.map(f => [f.key, f]));

// Views saved before each checkbox had its own filter used one combined "Flags" field
const LEGACY_FLAGS = {
  'Promo hunter':     'isPromoHunter',
  'Has companion':    'isCompanion',
  'OTS':              'isOts',
  'Cancel validated': 'cancelValidation',
};
const legacyFlags = (f) => valuesOf(f).map(v => {
  const off = f.operator === 'is not';
  if (v === 'Has follow-up') return { field: 'followUp', op: off ? 'empty' : 'notEmpty' };
  return LEGACY_FLAGS[v] && { field: LEGACY_FLAGS[v], op: off ? 'unchecked' : 'checked' };
}).filter(Boolean);

const valuesOf = (f) => f.values || String(f.value || '').split(',').filter(Boolean);
const TEXT_OPS = { 'contains': 'contains', 'does not contain': 'notContains', 'is': 'is', 'is not': 'isNot' };

const toCondition = (f) => {
  const field = f.field;
  if (f.operator === 'is empty')     return { field, op: 'empty' };
  if (f.operator === 'is not empty') return { field, op: 'notEmpty' };
  switch (FIELD_BY_KEY[field].type) {
    case 'bool':       return { field, op: f.value === 'no' ? 'unchecked' : 'checked' };
    case 'range':      return { field, op: 'between', min: f.min, max: f.max };
    case 'datepreset': return f.value === 'custom'
      ? { field, op: 'between', from: f.dateFrom, to: f.dateTo }
      : { field, op: 'preset', preset: f.value };
    case 'text':       return { field, op: TEXT_OPS[f.operator] || 'contains', values: [f.value] };
    default:           return { field, op: f.operator === 'is not' ? 'isNot' : 'is', values: valuesOf(f) };
  }
};

// Active filter chips → the `cf` query param. Page-level filters that are not booking
// columns (a report's own Date Range) are left for the page to handle.
// Two "is" filters on one column mean either value; everything else narrows further.
export const toFilterParams = (filters) => {
  const out = [], includes = {};
  for (const f of filters || []) {
    if (f.field === 'flags') { out.push(...legacyFlags(f)); continue; }
    if (!FIELD_BY_KEY[f.field]) continue;
    const c = toCondition(f);
    if (c.op === 'is') {
      if (includes[c.field]) { includes[c.field].values.push(...c.values); continue; }
      includes[c.field] = c;
    }
    out.push(c);
  }
  return out.length ? { cf: JSON.stringify(out) } : {};
};
