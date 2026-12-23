// Columns an admin can edit straight from the Master Bookings table, one booking or
// many at once. Keys match the server's BULK_FIELDS in booking.controller.js.
// `single` columns identify one customer, so they are never applied to a selection.
const VALIDATION = ['Approved', 'Pending', 'Rejected'];
const GENDERS = ['Male', 'Female'];

export const BOOKING_EDIT_FIELDS = [
  { key: 'status',             label: 'Status',                type: 'select', options: 'statuses' },
  { key: 'promo',              label: 'Promo',                 type: 'select', options: 'promoOptions', clearable: true },
  { key: 'treatment',          label: 'Treatment',             type: 'select', options: 'treatments' },
  { key: 'branch',             label: 'Branch',                type: 'select', options: 'branches' },
  { key: 'agent',              label: 'Agent',                 type: 'select', options: 'agents' },
  { key: 'date',               label: 'Appointment Date',      type: 'date' },
  { key: 'time',               label: 'Appointment Time',      type: 'time' },
  { key: 'bookingDate',        label: 'Booked On',             type: 'date' },
  { key: 'followUpDate',       label: 'Follow-up Date',        type: 'date', clearable: true },
  { key: 'area',               label: 'Treatment Area',        type: 'text', clearable: true },
  { key: 'freebie',            label: 'Freebie',               type: 'text', clearable: true },
  { key: 'totalPrice',         label: 'Price',                 type: 'number' },
  { key: 'paymentMode',        label: 'Payment Mode',          type: 'select', options: ['Cash', 'Debit', 'Credit'] },
  { key: 'age',                label: 'Age',                   type: 'number', clearable: true },
  { key: 'gender',             label: 'Gender',                type: 'select', options: GENDERS, clearable: true },
  { key: 'adInteracted',       label: 'Ad Interacted',         type: 'text', clearable: true },
  { key: 'bookingDetails',     label: 'Booking Details',       type: 'textarea', clearable: true },
  { key: 'remarks',            label: 'Remarks',               type: 'textarea', clearable: true },
  { key: 'purchaseDetails',    label: 'Purchase Details',      type: 'textarea', clearable: true },
  { key: 'isOts',              label: 'OTS',                   type: 'bool' },
  { key: 'isCompanion',        label: 'With Companion',        type: 'bool' },
  { key: 'isAdId',             label: 'Ad ID Status',          type: 'bool' },
  { key: 'isMetaConversion',   label: 'Meta Conversion',       type: 'bool' },
  { key: 'isPromoHunter',      label: 'Promo Hunter',          type: 'bool' },
  { key: 'isHighPriority',     label: 'High Priority',         type: 'bool' },
  { key: 'underageStatus',     label: 'Underage Status',       type: 'select', options: VALIDATION },
  { key: 'dbStatus',           label: 'Double Booking Status', type: 'select', options: VALIDATION },
  { key: 'cancelValidation',   label: 'Cancel Validation',     type: 'bool' },
  { key: 'companionTreatment', label: 'Companion Treatment',   type: 'select', options: 'treatments', clearable: true },
  { key: 'companionAge',       label: 'Companion Age',         type: 'number', clearable: true },
  { key: 'companionGender',    label: 'Companion Gender',      type: 'select', options: GENDERS, clearable: true },
  { key: 'companionFreebie',   label: 'Companion Freebie',     type: 'text', clearable: true },
  { key: 'companionArea',      label: 'Companion Area',        type: 'text', clearable: true },
  { key: 'firstName',          label: 'First Name',            type: 'text', single: true },
  { key: 'lastName',           label: 'Last Name',             type: 'text', single: true },
  { key: 'phone',              label: 'Phone',                 type: 'phone', single: true },
  { key: 'email',              label: 'Email',                 type: 'email', single: true, clearable: true },
  { key: 'socialMedia',        label: 'Instagram',             type: 'text', single: true, clearable: true },
  { key: 'companionFirstName', label: 'Companion First Name',  type: 'text', single: true, clearable: true },
  { key: 'companionLastName',  label: 'Companion Last Name',   type: 'text', single: true, clearable: true },
  { key: 'companionPhone',     label: 'Companion Number',      type: 'phone', single: true, clearable: true },
];

export const EDIT_FIELD_BY_KEY = Object.fromEntries(BOOKING_EDIT_FIELDS.map(f => [f.key, f]));

// "2:30 PM" → "14:30" for <input type="time">
export const toTimeInput = (t) => {
  const m = String(t || '').match(/(\d+):(\d+)\s*(AM|PM)/i);
  if (!m) return /^\d{2}:\d{2}$/.test(t || '') ? t : '';
  const h = (parseInt(m[1], 10) % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0);
  return `${String(h).padStart(2, '0')}:${m[2]}`;
};

// Editors work on strings; checkboxes use 'yes' / 'no'
export const toEditorValue = (field, booking) => {
  const v = booking[field.key];
  if (field.type === 'bool') return v ? 'yes' : 'no';
  if (field.type === 'time') return toTimeInput(v);
  return v === null || v === undefined ? '' : String(v);
};
export const fromEditorValue = (field, value) => field.type === 'bool' ? value === 'yes' : value;

// Blank means "clear this column", only allowed where the column is optional
export const canApply = (field, value) => value !== '' || !!field.clearable;
