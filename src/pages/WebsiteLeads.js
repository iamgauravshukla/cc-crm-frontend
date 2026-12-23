import React, { useState, useEffect, useCallback } from 'react';
import { FiSearch, FiRefreshCw, FiMessageSquare, FiEdit2, FiX, FiCheck, FiTrash2, FiChevronRight, FiCopy, FiMaximize2, FiMinimize2 } from 'react-icons/fi';
import { getCallLeads, getBookingLeads, getLeadCenters, updateLead, deleteLeads } from '../services/api';
import Sidebar from '../components/Sidebar';
import Loader from '../components/Loader';
import { colorFor, pillStyle, textOn } from '../utils/columnColors';
import { parsePhone } from '../utils/phone';
import './WebsiteLeads.css';

const TABS = [
  { key: 'call', label: 'Consultancy Call' },
  { key: 'booking', label: 'Direct Booking' },
];

const LEAD_STATUSES = ['New', 'Contacted', 'Booked', 'Not Interested'];
const statusName = (s) => LEAD_STATUSES.find(x => x.toLowerCase() === String(s || 'New').trim().toLowerCase()) || String(s).trim();

// "Dec 23, 2026", "12:10 PM", "2h ago", in Philippine time
const PH = { timeZone: 'Asia/Manila' };
function fmtWhen(ts) {
  const d = ts ? new Date(ts) : null;
  if (!d || isNaN(d)) return { date: '—', time: '', ago: '', full: '' };
  const mins = Math.round((Date.now() - d) / 60000);
  const ago = mins < 1 ? 'just now' : mins < 60 ? `${mins}m ago` : mins < 1440 ? `${Math.floor(mins / 60)}h ago`
    : mins < 1440 * 7 ? `${Math.floor(mins / 1440)}d ago` : '';
  return {
    date: d.toLocaleDateString('en-PH', { ...PH, month: 'short', day: 'numeric', year: 'numeric' }),
    time: d.toLocaleTimeString('en-PH', { ...PH, hour: 'numeric', minute: '2-digit' }),
    ago,
    full: d.toLocaleString('en-PH', { ...PH, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }),
  };
}
// Website forms send numbers in any shape; show them the CRM's way when they are real numbers
const showPhone = (p) => { const r = parsePhone(p); return r.error || !r.value ? p : r.value; };
const telHref = (p) => `tel:${String(p).replace(/[^\d+]/g, '')}`;

function LeadStatus({ status }) {
  const name = statusName(status);
  return <span className="lead-badge" style={pillStyle('lead', name)}>{name}</span>;
}
// Centers get clearly different hues (and never a status colour's twin), in list order
const CENTER_COLORS = ['#579bfc', '#8e44c9', '#4eccc6', '#d6106f', '#cab641', '#225091', '#ff7575', '#037f4c', '#7f5347', '#9aadbd'];
function CenterPill({ center, centers }) {
  if (!center) return <span className="leads-muted">—</span>;
  const list = centers.filter(c => c !== 'ALL').map(c => c.toLowerCase());
  const i = list.indexOf(center.toLowerCase());
  const bg = CENTER_COLORS[(i >= 0 ? i : [...center].reduce((h, c) => h + c.charCodeAt(0), 0)) % CENTER_COLORS.length];
  return <span className="leads-center-badge" style={{ background: bg, color: textOn(bg) }}>{center}</span>;
}
function Detail({ label, children }) {
  const empty = children === undefined || children === null || children === '' || children === false;
  return (
    <div className="lead-detail-item">
      <span className="lead-detail-label">{label}</span>
      <span className="lead-detail-value">{empty ? <span className="leads-muted">—</span> : children}</span>
    </div>
  );
}
function CopyBtn({ value, label }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(value); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked */ }
  };
  return (
    <button type="button" className="lead-copy" onClick={copy} aria-label={`Copy ${label}`} title={`Copy ${label}`}>
      {done ? <FiCheck size={12} /> : <FiCopy size={12} />}
    </button>
  );
}

function WebsiteLeads() {
  const [activeTab, setActiveTab] = useState('call');
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [centers, setCenters] = useState(['ALL']);
  const [selectedCenter, setSelectedCenter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('latest');
  const [lastRefresh, setLastRefresh] = useState(null);
  const [statusFilter, setStatusFilter] = useState('All');
  const [expanded, setExpanded] = useState(new Set());

  // Edit modal state
  const [editModal, setEditModal] = useState(null); // { lead, type }
  const [editStatus, setEditStatus] = useState('');
  const [editFeedback, setEditFeedback] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState('');

  // Multi-select + delete (Admin only)
  const [user] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const isAdmin = user?.role === 'Admin';
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [deleting, setDeleting] = useState(false);

  // Fetch available centers once
  useEffect(() => {
    getLeadCenters()
      .then(res => setCenters(res.data.data || ['ALL']))
      .catch(() => setCenters(['ALL']));
  }, []);

  const fetchLeads = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { center: selectedCenter, search, sort };
      const res = activeTab === 'call'
        ? await getCallLeads(params)
        : await getBookingLeads(params);
      setLeads(res.data.data || []);
      setSelectedIds(new Set());
      setExpanded(new Set());
      setLastRefresh(new Date());
    } catch (err) {
      setError('Failed to fetch leads. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, selectedCenter, search, sort]);

  useEffect(() => {
    fetchLeads();
  }, [fetchLeads]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearch('');
    setStatusFilter('All');
  };

  const openEditModal = (lead) => {
    setEditModal({ lead, type: activeTab });
    setEditStatus(lead.status || 'New');
    setEditFeedback(lead.feedback || '');
    setEditError('');
  };

  const closeEditModal = () => {
    setEditModal(null);
    setEditError('');
  };

  // ── Multi-select + delete ───────────────────────────────────────────────────
  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // Status chips filter what is shown; "select all" ticks only those rows
  const statusCounts = leads.reduce((m, l) => { const st = statusName(l.status); m[st] = (m[st] || 0) + 1; return m; }, {});
  const shown = statusFilter === 'All' ? leads : leads.filter(l => statusName(l.status) === statusFilter);
  const colCount = (isAdmin ? 1 : 0) + 9;

  const toggleSelectAll = () => {
    const all = shown.length > 0 && shown.every(l => selectedIds.has(l.rowIndex));
    setSelectedIds(prev => {
      const next = new Set(prev);
      shown.forEach(l => (all ? next.delete(l.rowIndex) : next.add(l.rowIndex)));
      return next;
    });
  };

  const toggleExpand = (id) => setExpanded(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const allExpanded = shown.length > 0 && shown.every((l, i) => expanded.has(l.rowIndex ?? i));
  const toggleExpandAll = () => setExpanded(allExpanded ? new Set() : new Set(shown.map((l, i) => l.rowIndex ?? i)));

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(`Delete ${selectedIds.size} selected lead(s)? This cannot be undone.`)) return;
    setDeleting(true);
    setError('');
    try {
      await deleteLeads(activeTab, [...selectedIds]);
      setSelectedIds(new Set());
      fetchLeads();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to delete leads');
    } finally {
      setDeleting(false);
    }
  };

  const saveEdit = async () => {
    if (!editModal) return;
    setEditSaving(true);
    setEditError('');
    try {
      await updateLead(editModal.type, editModal.lead.rowIndex, {
        status: editStatus,
        feedback: editFeedback,
      });
      // Update local state so table reflects change immediately
      setLeads(prev => prev.map(l =>
        l.rowIndex === editModal.lead.rowIndex
          ? { ...l, status: editStatus, feedback: editFeedback }
          : l
      ));
      closeEditModal();
    } catch (err) {
      setEditError('Failed to save. Please try again.');
    } finally {
      setEditSaving(false);
    }
  };

  return (
    <>
      <Sidebar />
      <div className="main-content">
        <div className="page-container">

          {/* Header */}
          <div className="page-header">
            <div>
              <h1 className="page-title">Website Leads</h1>
              <p className="page-subtitle">
                Leads submitted through your website booking & consultation forms
              </p>
            </div>
            <button className="refresh-btn" onClick={fetchLeads} disabled={loading}>
              <FiRefreshCw size={14} className={loading ? 'spin' : ''} />
              Refresh
            </button>
          </div>

          {/* Tabs */}
          <div className="leads-tabs">
            {TABS.map(tab => (
              <button
                key={tab.key}
                className={`leads-tab ${activeTab === tab.key ? 'active' : ''}`}
                onClick={() => handleTabChange(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Filters */}
          <div className="leads-filters">
            <div className="leads-filter-group">
              <label>Wellness Center</label>
              <select
                className="leads-select"
                value={selectedCenter}
                onChange={e => setSelectedCenter(e.target.value)}
              >
                {centers.map(c => (
                  <option key={c} value={c}>{c === 'ALL' ? 'All Centers' : c}</option>
                ))}
              </select>
            </div>

            <div className="leads-filter-group">
              <label>Search</label>
              <div className="leads-search-wrapper">
                <FiSearch size={14} className="leads-search-icon" />
                <input
                  className="leads-search"
                  type="text"
                  placeholder="Name, email, phone, treatment…"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="leads-filter-group">
              <label>Sort by</label>
              <select
                className="leads-select"
                value={sort}
                onChange={e => setSort(e.target.value)}
              >
                <option value="latest">Latest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>

            {lastRefresh && (
              <div className="leads-refresh-time">
                Updated {lastRefresh.toLocaleTimeString('en-PH')}
              </div>
            )}
          </div>

          {/* Content */}
          {error && <div className="leads-error-banner">{error}</div>}

          {loading ? (
            <Loader />
          ) : leads.length === 0 ? (
            <div className="leads-empty">
              <FiMessageSquare size={40} />
              <p>No {activeTab === 'call' ? 'consultancy call' : 'direct booking'} leads found</p>
              <span>
                {selectedCenter !== 'ALL' ? `for ${selectedCenter} ` : ''}
                {search ? `matching "${search}"` : ''}
              </span>
            </div>
          ) : (
            <div className="leads-table-wrapper">
              <div className="leads-toolbar">
                <div className="leads-status-chips" role="group" aria-label="Filter by status">
                  {[['All', leads.length], ...LEAD_STATUSES.map(st => [st, statusCounts[st] || 0])].map(([st, n]) => (
                    <button key={st} type="button" aria-pressed={statusFilter === st}
                      className={`leads-chip ${statusFilter === st ? 'active' : ''}`}
                      onClick={() => setStatusFilter(st)}>
                      {st !== 'All' && <span className="leads-chip-dot" style={{ background: colorFor('lead', st) }} />}
                      {st} <span className="leads-chip-n">{n}</span>
                    </button>
                  ))}
                </div>
                <button type="button" className="leads-expand-all" onClick={toggleExpandAll}>
                  {allExpanded ? <FiMinimize2 size={13} /> : <FiMaximize2 size={13} />}
                  {allExpanded ? 'Collapse all' : 'Expand all'}
                </button>
              </div>

              {/* Bulk delete bar (Admin only) */}
              {isAdmin && selectedIds.size > 0 && (
                <div className="bulk-action-bar leads-bulk-bar">
                  <span className="bulk-selected-count">{selectedIds.size} selected</span>
                  <button className="btn btn-danger btn-sm" onClick={handleDeleteSelected} disabled={deleting}>
                    <FiTrash2 size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                    {deleting ? 'Deleting…' : `Delete ${selectedIds.size}`}
                  </button>
                  <button className="btn btn-secondary btn-sm" onClick={() => setSelectedIds(new Set())}>Clear</button>
                </div>
              )}

              {shown.length === 0 ? (
                <div className="leads-empty leads-empty-sm"><p>No “{statusFilter}” leads here</p></div>
              ) : (
              <div className="table-responsive">
                <table className="leads-table">
                  <thead>
                    <tr>
                      {isAdmin && (
                        <th className="checkbox-col">
                          <input type="checkbox" aria-label="Select all"
                            checked={shown.length > 0 && shown.every(l => selectedIds.has(l.rowIndex))}
                            onChange={toggleSelectAll} />
                        </th>
                      )}
                      <th className="leads-chev-col"><span className="sr-only">Expand</span></th>
                      <th>Submitted</th>
                      <th>Center</th>
                      <th>Lead</th>
                      <th>Treatment</th>
                      {activeTab === 'call'
                        ? <th className="leads-hide-sm">Message</th>
                        : <th className="leads-hide-sm">Schedule</th>}
                      <th>Status</th>
                      <th className="leads-hide-sm">Feedback</th>
                      <th className="leads-actions-col"><span className="sr-only">Edit</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((lead, idx) => {
                      const id = lead.rowIndex ?? idx;
                      const open = expanded.has(id);
                      const when = fmtWhen(lead.timestamp);
                      return (
                      <React.Fragment key={id}>
                      <tr className={`lead-row${open ? ' open' : ''}${selectedIds.has(lead.rowIndex) ? ' row-selected' : ''}`}
                        onClick={e => { if (!e.target.closest('a,button,input,select,textarea')) toggleExpand(id); }}>
                        {isAdmin && (
                          <td className="checkbox-col">
                            <input type="checkbox" aria-label={`Select ${lead.fullname || 'lead'}`}
                              checked={selectedIds.has(lead.rowIndex)} onChange={() => toggleSelect(lead.rowIndex)} />
                          </td>
                        )}
                        <td className="leads-chev-col">
                          <button type="button" className="leads-chev" aria-expanded={open}
                            aria-label={open ? 'Hide details' : 'Show details'} onClick={() => toggleExpand(id)}>
                            <FiChevronRight size={15} />
                          </button>
                        </td>
                        <td className="leads-when-cell leads-when" title={when.full}>
                          <span>{when.date}</span>
                          <small>{when.time}{when.ago && ` · ${when.ago}`}</small>
                        </td>
                        <td className="leads-center-cell"><CenterPill center={lead.center} centers={centers} /></td>
                        <td className="leads-person">
                          <span className="leads-name">{lead.fullname || '—'}</span>
                          <small>
                            {lead.phone ? <a href={telHref(lead.phone)} className="leads-link">{showPhone(lead.phone)}</a> : null}
                            {lead.phone && lead.email ? ' · ' : ''}
                            {lead.email ? <a href={`mailto:${lead.email}`} className="leads-link">{lead.email}</a> : null}
                          </small>
                        </td>
                        <td className="leads-treatment">{lead.treatment || '—'}</td>
                        <td className="leads-hide-sm leads-text-cell">
                          <div className="leads-clamp">
                            {activeTab === 'call' ? (lead.message || <span className="leads-muted">—</span>) : (lead.schedule || <span className="leads-muted">—</span>)}
                          </div>
                        </td>
                        <td className="leads-status-cell"><LeadStatus status={lead.status} /></td>
                        <td className="leads-hide-sm leads-text-cell"><div className="leads-clamp">{lead.feedback || <span className="leads-muted">—</span>}</div></td>
                        <td className="leads-actions-col">
                          <button className="lead-edit-btn" title="Edit status & feedback" aria-label="Edit status & feedback" onClick={() => openEditModal(lead)}>
                            <FiEdit2 size={13} />
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr className="lead-detail-row">
                          <td colSpan={colCount}>
                            <div className="lead-detail">
                              <div className="lead-detail-grid">
                                <Detail label="Submitted">{when.full}</Detail>
                                <Detail label="Wellness center"><CenterPill center={lead.center} centers={centers} /></Detail>
                                <Detail label="Full name">{lead.fullname}</Detail>
                                <Detail label="Phone">
                                  {lead.phone && <>
                                    <a href={telHref(lead.phone)} className="leads-link">{showPhone(lead.phone)}</a>
                                    <CopyBtn value={showPhone(lead.phone)} label="phone number" />
                                  </>}
                                </Detail>
                                <Detail label="Email">
                                  {lead.email && <>
                                    <a href={`mailto:${lead.email}`} className="leads-link">{lead.email}</a>
                                    <CopyBtn value={lead.email} label="email" />
                                  </>}
                                </Detail>
                                <Detail label="Treatment">{lead.treatment}</Detail>
                                {activeTab === 'booking' && <>
                                  <Detail label="Age">{lead.age}</Detail>
                                  <Detail label="Schedule">{lead.schedule}</Detail>
                                  <Detail label="Payment method">{lead.paymentMethod}</Detail>
                                </>}
                                <Detail label="Status"><LeadStatus status={lead.status} /></Detail>
                              </div>
                              {activeTab === 'call' && (
                                <div className="lead-detail-block">
                                  <span className="lead-detail-label">Message</span>
                                  <p>{lead.message || <span className="leads-muted">No message</span>}</p>
                                </div>
                              )}
                              <div className="lead-detail-block">
                                <span className="lead-detail-label">Feedback / notes</span>
                                <p>{lead.feedback || <span className="leads-muted">No notes yet</span>}</p>
                              </div>
                              <div className="lead-detail-actions">
                                <button type="button" className="lead-modal-save" onClick={() => openEditModal(lead)}>
                                  <FiEdit2 size={13} /> Update status & notes
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                      </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          )}

          {/* For whoever connects a website form */}
          <details className="leads-api-hint">
            <summary>Website integration: where the forms send leads</summary>
            <div className="leads-api-urls">
              <span>Consultancy call</span>
              <code>POST https://miraculous-serenity-production-5d5a.up.railway.app/api/leads?type=call&amp;center=YOUR_CENTER</code>
              <span>Direct booking</span>
              <code>POST https://miraculous-serenity-production-5d5a.up.railway.app/api/leads?type=booking&amp;center=YOUR_CENTER</code>
            </div>
          </details>

        </div>
      </div>

      {/* ── Edit Modal ── */}
      {editModal && (
        <div className="lead-modal-overlay" onClick={closeEditModal}>
          <div className="lead-modal" onClick={e => e.stopPropagation()}>
            <div className="lead-modal-header">
              <div>
                <h3>Edit Lead</h3>
                <p className="lead-modal-name">{editModal.lead.fullname} · {editModal.lead.center}</p>
              </div>
              <button className="lead-modal-close" onClick={closeEditModal}>
                <FiX size={18} />
              </button>
            </div>

            <div className="lead-modal-body">
              <label className="lead-modal-label">Status</label>
              <select
                className="lead-modal-select"
                value={editStatus}
                onChange={e => setEditStatus(e.target.value)}
              >
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Booked">Booked</option>
                <option value="Not Interested">Not Interested</option>
              </select>

              <label className="lead-modal-label" style={{ marginTop: 14 }}>
                Feedback / Notes
              </label>
              <textarea
                className="lead-modal-textarea"
                placeholder="What happened when you contacted them? Add any notes here…"
                value={editFeedback}
                onChange={e => setEditFeedback(e.target.value)}
                rows={4}
              />

              {editError && <div className="lead-modal-error">{editError}</div>}
            </div>

            <div className="lead-modal-footer">
              <button className="lead-modal-cancel" onClick={closeEditModal} disabled={editSaving}>
                Cancel
              </button>
              <button className="lead-modal-save" onClick={saveEdit} disabled={editSaving}>
                <FiCheck size={14} />
                {editSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default WebsiteLeads;
