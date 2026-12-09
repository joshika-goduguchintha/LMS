const API_URL = import.meta.env.VITE_API_URL || '/api';

async function request(endpoint, options = {}) {
  const token = localStorage.getItem('access_token');
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
  
  if (res.status === 401) {
    if (!endpoint.startsWith('/auth/login') && !endpoint.startsWith('/auth/register')) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      if (!['/login', '/register', '/forgot-password', '/reset-password'].includes(window.location.pathname)) {
        window.location.href = '/login';
      }
    }
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Authentication failed');
  }

  // Handle blob responses (CSV, PDF)
  const contentType = res.headers.get('content-type');
  if (contentType?.includes('text/csv') || contentType?.includes('application/pdf')) {
    if (!res.ok) throw new Error('Export failed');
    return res.blob();
  }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Auth
  login: (body) => request('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  register: (body) => request('/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  sendOtp: (body) => request('/auth/send-otp', { method: 'POST', body: JSON.stringify(body) }),
  verifyOtp: (body) => request('/auth/verify-otp', { method: 'POST', body: JSON.stringify(body) }),
  changePassword: (body) => request('/auth/change-password', { method: 'POST', body: JSON.stringify(body) }),
  forgotPassword: (body) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify(body) }),
  resetPassword: (body) => request('/auth/reset-password', { method: 'POST', body: JSON.stringify(body) }),
  getMe: () => request('/auth/me'),

  // Books
  getBooks: (params) => request(`/books?${new URLSearchParams(params)}`),
  getBook: (id) => request(`/books/${id}`),
  createBook: (body) => request('/books', { method: 'POST', body: JSON.stringify(body) }),
  updateBook: (id, body) => request(`/books/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteBook: (id) => request(`/books/${id}`, { method: 'DELETE' }),

  // Users
  getUsers: (params) => request(`/users?${new URLSearchParams(params)}`),
  getUser: (id) => request(`/users/${id}`),
  createUser: (body) => request('/users', { method: 'POST', body: JSON.stringify(body) }),
  updateUser: (id, body) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  // Loans
  getLoans: (params) => request(`/loans?${new URLSearchParams(params)}`),
  borrowBook: (body) => request('/loans/borrow', { method: 'POST', body: JSON.stringify(body) }),
  issueBook: (body) => request('/loans/issue', { method: 'POST', body: JSON.stringify(body) }),
  returnBook: (body) => request('/loans/return', { method: 'POST', body: JSON.stringify(body) }),
  renewLoan: (body) => request('/loans/renew', { method: 'POST', body: JSON.stringify(body) }),
  getDashboardStats: () => request('/loans/stats/dashboard'),
  getUserStats: () => request('/loans/stats/user'),

  // Fines
  getFines: (params) => request(`/fines?${new URLSearchParams(params)}`),
  payFine: (body) => request('/fines/pay', { method: 'POST', body: JSON.stringify(body) }),
  waiveFine: (body) => request('/fines/waive', { method: 'POST', body: JSON.stringify(body) }),
  adjustFine: (id, body) => request(`/fines/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  getPayments: (fineId) => request(`/fines/${fineId}/payments`),

  // Reservations
  getReservations: (params) => request(`/reservations?${new URLSearchParams(params)}`),
  createReservation: (body) => request('/reservations', { method: 'POST', body: JSON.stringify(body) }),
  cancelReservation: (id) => request(`/reservations/${id}/cancel`, { method: 'POST' }),

  // Notifications
  getNotifications: (params) => request(`/notifications?${new URLSearchParams(params)}`),
  markRead: (id) => request(`/notifications/${id}/read`, { method: 'PUT' }),
  markAllRead: () => request('/notifications/read-all', { method: 'PUT' }),

  // Settings
  getSettings: () => request('/settings'),
  updateSetting: (key, value) => request(`/settings/${key}`, { method: 'PUT', body: JSON.stringify({ value }) }),

  // Reports
  getReportOverview: (params) => request(`/reports/overview?${new URLSearchParams(params || {})}`),
  exportCSV: (type) => request(`/reports/export/csv?type=${type}`),
  exportPDF: (type) => request(`/reports/export/pdf?type=${type}`),

  // Audit
  getAuditLogs: (params) => request(`/audit?${new URLSearchParams(params)}`),

  // Categories
  getCategories: () => request('/categories'),
  createCategory: (body) => request('/categories', { method: 'POST', body: JSON.stringify(body) }),
  updateCategory: (id, body) => request(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteCategory: (id) => request(`/categories/${id}`, { method: 'DELETE' }),

  // Authors
  getAuthors: (params) => request(`/authors?${new URLSearchParams(params || {})}`),
  createAuthor: (body) => request('/authors', { method: 'POST', body: JSON.stringify(body) }),
  updateAuthor: (id, body) => request(`/authors/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAuthor: (id) => request(`/authors/${id}`, { method: 'DELETE' }),
};
