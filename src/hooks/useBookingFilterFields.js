import { useMemo } from 'react';
import { useConfig } from './useConfig';
import { useFilterOptions } from './useFilterOptions';
import { BOOKING_FILTER_FIELDS } from '../utils/bookingFilters';

// Configured values plus any others really present in bookings (imports drift)
const union = (a = [], b = []) => {
  const seen = new Set();
  return [...a, ...b].filter(v => {
    const k = String(v).trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/**
 * Filter fields for every booking column, with live dropdown values.
 * extra   — the page's own fields (e.g. a report's Date Range), listed first
 * exclude — column keys the page already controls another way
 */
export function useBookingFilterFields({ extra, exclude } = {}) {
  const { options: cfg } = useConfig();
  const live = useFilterOptions();
  const lists = {
    branches:   union(cfg.branches, live.branches),
    statuses:   union(cfg.statuses, live.statuses),
    agents:     union(cfg.agents, live.agents),
    treatments: union(cfg.treatments, live.treatments),
  };
  const key = JSON.stringify([lists, extra, exclude]);
  return useMemo(() => [
    ...(extra || []),
    ...BOOKING_FILTER_FIELDS
      .filter(f => !(exclude || []).includes(f.key))
      .map(f => typeof f.options === 'string' ? { ...f, options: lists[f.options] } : f),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [key]);
}
