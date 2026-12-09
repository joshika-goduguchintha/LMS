import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiRepeat,
  FiPlus,
  FiSearch,
  FiCheckCircle,
  FiRotateCw,
  FiAlertCircle,
  FiX,
} from 'react-icons/fi';

export default function ManageLoans() {
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('borrowed');
  const [showIssueModal, setShowIssueModal] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Form states for issuing book
  const [users, setUsers] = useState([]);
  const [books, setBooks] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedBookId, setSelectedBookId] = useState('');
  const [dueDate, setDueDate] = useState('');

  useEffect(() => {
    loadLoans();
  }, [statusFilter]);

  const loadLoans = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;

      const data = await api.getLoans(params);
      setLoans(data.loans || []);
    } catch (err) {
      setError(err.message || 'Failed to load loans');
    } finally {
      setLoading(false);
    }
  };

  const openIssueModal = async () => {
    try {
      const [usersData, booksData] = await Promise.all([
        api.getUsers({ status: 'active', limit: 100 }),
        api.getBooks({ limit: 100 }),
      ]);
      setUsers(usersData.users || []);
      setBooks((booksData.books || []).filter((b) => (b.available_copies ?? b.total_copies) > 0));

      const firstUser = usersData.users?.[0];
      const defaultDays = firstUser?.role === 'faculty' ? 30 : 14;
      const defaultDue = new Date();
      defaultDue.setDate(defaultDue.getDate() + defaultDays);
      setDueDate(defaultDue.toISOString().split('T')[0]);

      setSelectedUserId(firstUser?.id || '');
      setSelectedBookId(booksData.books?.[0]?.id || '');
      setShowIssueModal(true);
      setError('');
    } catch (err) {
      setError('Failed to prepare issue form: ' + err.message);
    }
  };

  const handleUserChange = (userId) => {
    setSelectedUserId(userId);
    const u = users.find((x) => x.id === userId);
    const days = u?.role === 'faculty' ? 30 : 14;
    const d = new Date();
    d.setDate(d.getDate() + days);
    setDueDate(d.toISOString().split('T')[0]);
  };

  const handleIssueBook = async (e) => {
    e.preventDefault();
    if (!selectedUserId || !selectedBookId) {
      setError('Please select both a user and an available book');
      return;
    }

    try {
      await api.issueBook({
        userId: selectedUserId,
        bookId: selectedBookId,
        dueDate,
      });
      setSuccess('Book issued successfully');
      setShowIssueModal(false);
      loadLoans();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to issue book');
    }
  };

  const handleReturnBook = async (loanId) => {
    if (!window.confirm('Process return for this book?')) return;
    try {
      const res = await api.returnBook({ loanId });
      if (res.fineAmount > 0) {
        setSuccess(`Book returned! Late fine generated: $${res.fineAmount}`);
      } else {
        setSuccess('Book returned successfully with no fines.');
      }
      loadLoans();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to return book');
    }
  };

  const handleRenewLoan = async (loanId) => {
    try {
      await api.renewLoan({ loanId });
      setSuccess('Loan renewed successfully (14 days added).');
      loadLoans();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to renew loan');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Circulation & Loans</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Issue books, accept returns, and extend loan durations.</p>
        </div>
        <button onClick={openIssueModal} className="btn btn-primary">
          <FiPlus /> Issue Book to Member
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {/* Filter Tabs */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        {['borrowed', 'overdue', 'returned', 'all'].map((st) => (
          <button
            key={st}
            onClick={() => setStatusFilter(st)}
            className={`btn ${statusFilter === st ? 'btn-primary' : 'btn-secondary'}`}
            style={{ textTransform: 'capitalize' }}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : loans.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiRepeat style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No circulation records found in this category.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Borrower</th>
                  <th>Issued Date</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => {
                  const isActive = loan.status === 'borrowed' || loan.status === 'active';
                  const isOverdue = loan.status === 'overdue' || (isActive && new Date(loan.due_date) < new Date());
                  return (
                    <tr key={loan.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>{(loan.book || loan.books)?.title || 'Unknown Title'}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>ISBN: {(loan.book || loan.books)?.isbn || '—'}</div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{(loan.borrower || loan.profiles)?.full_name || 'Member'}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{(loan.borrower || loan.profiles)?.email}</div>
                      </td>
                      <td>{new Date(loan.issued_date || loan.issue_date || loan.created_at).toLocaleDateString()}</td>
                      <td>
                        <span style={{ color: isOverdue ? 'var(--error-color)' : 'inherit', fontWeight: isOverdue ? 600 : 'normal' }}>
                          {new Date(loan.due_date).toLocaleDateString()}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${
                          loan.status === 'returned'
                            ? 'badge-success'
                            : isOverdue
                            ? 'badge-error'
                            : 'badge-primary'
                        }`}>
                          {loan.status === 'returned' ? 'Returned' : isOverdue ? 'Overdue' : 'Active'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {isActive && (
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => handleReturnBook(loan.id)}
                              className="btn btn-sm btn-success"
                              title="Process Return"
                            >
                              <FiCheckCircle /> Return
                            </button>
                            <button
                              onClick={() => handleRenewLoan(loan.id)}
                              className="btn btn-sm btn-secondary"
                              title="Renew (+14 Days)"
                            >
                              <FiRotateCw /> Renew
                            </button>
                          </div>
                        )}
                        {loan.status === 'returned' && (
                          <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>
                            Completed on {loan.return_date || loan.returned_date ? new Date(loan.return_date || loan.returned_date).toLocaleDateString() : '—'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Issue Modal */}
      {showIssueModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="card" style={{ width: '100%', maxWidth: 520, padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Issue Book</h2>
              <button
                onClick={() => setShowIssueModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--gray-500)' }}
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleIssueBook}>
              <div className="form-group">
                <label className="form-label">Select Borrower *</label>
                <select
                  className="form-select"
                  value={selectedUserId}
                  onChange={(e) => handleUserChange(e.target.value)}
                  required
                >
                  <option value="">Choose member...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.role.toUpperCase()}) — {u.email}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Select Available Book *</label>
                <select
                  className="form-select"
                  value={selectedBookId}
                  onChange={(e) => setSelectedBookId(e.target.value)}
                  required
                >
                  <option value="">Choose book...</option>
                  {books.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title} (Copies available: {b.available_copies ?? b.total_copies})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Due Date *</label>
                <input
                  type="date"
                  className="form-input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
                <button
                  type="button"
                  onClick={() => setShowIssueModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Issue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
