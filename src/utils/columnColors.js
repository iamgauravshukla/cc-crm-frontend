// One colour per value for the "status-like" booking columns, shared by the Master
// Bookings table, its cards, its totals row and the Kanban board. Text colour is picked
// for contrast, and every fixed colour below reads at 4.5:1 or better with its text.

const STATUS = {
  'pending':               '#ffcb00',
  'pencil booking':        '#9aadbd',
  'scheduled':             '#579bfc',
  'at the shop':           '#4eccc6',
  'nearby':                '#66ccff',
  'on the way':            '#0073b0',
  'will be late':          '#fdab3d',
  'cancelled':             '#5f6368',
  'no show':               '#bb3354',
  'arrived on treatment':  '#9d50dd',
  'arrived & bought':      '#00c875',
  'arrived not potential': '#d6304b',
  'comeback':              '#9cd326',
  'comeback & bought':     '#037f4c',
  'refund':                '#7f5347',
  'old client':            '#cab641',
  'promo hunter':          '#d6106f',
  'no data':               '#c4c4c4',
};
const VALIDATION = { approved: '#00c875', pending: '#fdab3d', rejected: '#d6304b' };
const FIXED = {
  status:         STATUS,
  underageStatus: VALIDATION,
  dbStatus:       VALIDATION,
  paymentMode:    { cash: '#00c875', debit: '#ff7575', credit: '#784bd1', other: '#a0a0a0' },
  gender:         { female: '#ff5ac4', male: '#579bfc', other: '#a0a0a0' },
  // Website Leads status
  lead:           { new: '#579bfc', contacted: '#fdab3d', booked: '#00c875', 'not interested': '#5f6368' },
};
// For values without a fixed colour (promos, statuses added later in Configuration)
const PALETTE = ['#8e44c9', '#fdab3d', '#4eccc6', '#ff642e', '#9cd326', '#579bfc', '#d6106f', '#cab641', '#7f5347', '#225091', '#037f4c', '#bb3354'];
export const EMPTY_COLOR = '#797e93';

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const luminance = (hex) => {
  const [r, g, b] = hex.match(/\w\w/g).map(x => parseInt(x, 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
// White or near-black, whichever stands out more on this background
export const textOn = (bg) => {
  const l = luminance(bg);
  return (1.05 / (l + 0.05)) >= ((l + 0.05) / (luminance('#1f1f1f') + 0.05)) ? '#ffffff' : '#1f1f1f';
};

/**
 * Background for a value in a column. `order` (e.g. the configured promos) gives those
 * values the first palette colours in turn, so a short list never repeats a colour.
 */
export function colorFor(column, value, order = []) {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return EMPTY_COLOR;
  const fixed = FIXED[column]?.[v];
  if (fixed) return fixed;
  const i = order.findIndex(o => String(o).trim().toLowerCase() === v);
  return PALETTE[(i >= 0 ? i : hash(v)) % PALETTE.length];
}

export const pillStyle = (column, value, order) => {
  const bg = colorFor(column, value, order);
  return { background: bg, color: textOn(bg) };
};
