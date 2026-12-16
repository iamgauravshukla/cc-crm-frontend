import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL ||
  (typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:5001/api'
    : 'https://miraculous-serenity-production-5d5a.up.railway.app/api');

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle token expiration
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const signup = (data) => api.post('/auth/signup', data);
export const login = (data) => api.post('/auth/login', data);
export const getMe = () => api.get('/auth/me');

// Booking APIs
export const createBooking      = (data)         => api.post('/bookings', data);
export const getOldBookings     = (params)        => api.get('/bookings/old', { params });
export const getBookingById     = (id)            => api.get(`/bookings/${id}`);
export const deleteBooking      = (rowNumber)     => api.delete(`/bookings/${rowNumber}`);
export const bulkUpdateStatus   = (data)          => api.post('/bookings/bulk-status', data);
export const bulkEditBookings   = (data)          => api.post('/bookings/bulk-edit', data);
export const bulkDeleteBookings = (recordIds)     => api.post('/bookings/bulk-delete', { recordIds });
export const getCustomerHistory = (query, params) => api.get('/bookings/customer', { params: { query, ...params } });
export const exportBookings     = (params)        => api.get('/bookings/export', { params, responseType: 'blob' });
export const getBookingIds      = (params)        => api.get('/bookings/ids', { params });
export const getActivityLog     = (bookingId)     => api.get(`/bookings/${bookingId}/activity`);
export const getKanbanBookings  = (params)        => api.get('/bookings/kanban', { params });
export const getFilterOptions   = ()              => api.get('/bookings/filter-options');
export const updateBooking      = (id, data)      => api.put(`/bookings/${id}`, data);
export const updateValidation   = (id, data)      => api.patch(`/bookings/${id}/validation`, data);
export const updateBookingFlags = (id, data)      => api.patch(`/bookings/${id}/flags`, data);
export const importBookings     = (formData)      => api.post('/bookings/import', formData, {
  headers: { 'Content-Type': 'multipart/form-data' },
  timeout: 5 * 60 * 1000, // large files can take a few minutes
});

// Saved Views APIs — page scopes views per screen ('bookings' | 'daily-reports' | 'cc-report')
export const getSavedViews    = (page)       => api.get('/saved-views', { params: page ? { page } : {} });
export const createSavedView  = (data)       => api.post('/saved-views', data);
export const deleteSavedView  = (id)         => api.delete(`/saved-views/${id}`);

// Analytics APIs
export const getAdPerformance = (params) => api.get('/analytics/ad-performance', { params });
export const getAgentBookings = (params) => api.get('/analytics/agent-bookings', { params });
export const getSalesBookings = (params) => api.get('/analytics/sales-bookings', { params });
export const getSalesReport = (params = {}) => api.get('/analytics/sales-report', { params });

// Daily Reports API
export const getDailyReports = (params) => api.get('/bookings/daily-reports', { params });
export const getOTSBookings = (params) => api.get('/bookings/daily-reports/ots', { params });
export const getOverallBookings = (params) => api.get('/bookings/daily-reports/overall', { params });
export const getTomorrowBookings = (params) => api.get('/bookings/daily-reports/tomorrow', { params });
export const getNext7DaysBookings = (params) => api.get('/bookings/daily-reports/next7days', { params });
export const getCancellations = (params) => api.get('/bookings/daily-reports/cancellations', { params });
export const getArrivalsToday = (params) => api.get('/bookings/daily-reports/arrivals-today', { params });
export const getTomorrowSummary = (params) => api.get('/bookings/daily-reports/tomorrow-summary', { params });
export const getCCReport = (params) => api.get('/bookings/cc-report', { params });
export const getCCReportDrilldown = (section, params) => api.get('/bookings/cc-report/drilldown', { params: { section, ...params } });

// Website Leads APIs (GET — protected, for CRM)
export const getCallLeads = (params) => api.get('/leads/call', { params });
export const getBookingLeads = (params) => api.get('/leads/booking', { params });
export const getLeadCenters = () => api.get('/leads/centers');
export const updateLead = (type, rowIndex, data) => api.patch(`/leads/${type}/${rowIndex}`, data);
export const deleteLeads = (type, ids) => api.post(`/leads/${type}/bulk-delete`, { ids });

// Session Tracker (treatment packages) APIs
export const getPackages      = (params)        => api.get('/packages', { params });
export const getPackageStats  = ()              => api.get('/packages/stats');
export const getPackage       = (id)            => api.get(`/packages/${id}`);
export const createPackage    = (data)          => api.post('/packages', data);
export const updatePackage    = (id, data)      => api.patch(`/packages/${id}`, data);
export const markSessionDone  = (id, sid)       => api.post(`/packages/${id}/sessions/${sid}/done`);
export const scheduleSession  = (id, sid, data) => api.post(`/packages/${id}/sessions/${sid}/schedule`, data);
export const sessionNoShow    = (id, sid)       => api.post(`/packages/${id}/sessions/${sid}/no-show`);
export const remindSession    = (id, sid, channel) => api.post(`/packages/${id}/sessions/${sid}/remind`, { channel });
export const addPackageLog    = (id, data)      => api.post(`/packages/${id}/contact-logs`, data);

// Chat QA APIs (Admin only)
export const getQaPages         = (fresh)    => api.get('/qa/pages', { params: fresh ? { fresh: 1 } : {} });
export const getQaAgents        = (pageId)   => api.get(`/qa/pages/${pageId}/agents`);
export const startQaRun         = (data)     => api.post('/qa/runs', data);
export const getQaRuns          = ()         => api.get('/qa/runs');
export const getQaRun           = (id)       => api.get(`/qa/runs/${id}`);
export const deleteQaRun        = (id)       => api.delete(`/qa/runs/${id}`);
export const getQaConversations = (params)   => api.get('/qa/conversations', { params });
export const getQaConversation  = (id)       => api.get(`/qa/conversations/${id}`);
export const getQaStats         = (params)   => api.get('/qa/stats', { params });
export const getQaAgentProfile  = (name, params) => api.get(`/qa/agents/${encodeURIComponent(name)}/profile`, { params });
export const getQaWorkload      = (pageId, params) => api.get(`/qa/pages/${pageId}/workload`, { params });
export const getQaAgentScorecard = (name, params) => api.get(`/qa/agents/${encodeURIComponent(name)}/scorecard`, { params });
export const getQaRatings       = (params)   => api.get('/qa/ratings', { params });
export const getQaAgentMap      = ()         => api.get('/qa/agent-map');
export const saveQaAgentMap     = (data)     => api.put('/qa/agent-map', data);
export const getAciWeights      = ()         => api.get('/qa/settings/aci-weights');
export const getMyQaOverview    = (params)   => api.get('/qa/my/overview', { params });
export const getMyQaConversation = (id)      => api.get(`/qa/my/conversations/${id}`);
export const saveAciWeights     = (weights)  => api.put('/qa/settings/aci-weights', { weights });

// Config (dropdown options) APIs
export const getConfig           = ()         => api.get('/config');
export const addConfigOption     = (data)     => api.post('/config', data);
export const updateConfigOption  = (id, data) => api.put(`/config/${id}`, data);
export const deleteConfigOption  = (id)       => api.delete(`/config/${id}`);
export const reorderConfigOptions = (data)    => api.post('/config/reorder', data);

export default api;
