import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { FiBook, FiRepeat, FiClock, FiAlertCircle } from 'react-icons/fi';

export default function MyLoans() {
  const { profile } = useAuth();
  const isFaculty = profile?.role === 'faculty';
  const maxRenewals = isFaculty ? 3 : 2;
  const [loans, setLoans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('borrowed');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadLoans();
  }, [filter]);

  const loadLoans = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filter !== 'all') params.status = filter;
      const data = await api.getLoans(params);
      setLoans(data.loans || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch loan history');
    } finally {
      setLoading(false);
    }
  };

  const handleRenew = async (loanId) => {
    try {
      await api.renewLoan({ loanId });
      setSuccess('Loan renewed successfully! Return deadline extended by 14 days.');
      loadLoans();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Failed to renew loan. You may have reached renewal limits.');
      setTimeout(() => setError(''), 4000);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>My Borrowed Books</h1>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Track your active checkouts, return deadlines, and borrowing record.</p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        {['borrowed', 'returned', 'all'].map((st) => (
          <button
            key={st}
            onClick={() => setFilter(st)}
            className={`btn ${filter === st ? 'btn-primary' : 'btn-secondary'}`}
            style={{ textTransform: 'capitalize' }}
          >
            {st === 'borrowed' ? 'Active Loans' : st === 'returned' ? 'Past Returns' : 'Full History'}
          </button>
        ))}
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : loans.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiBook style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No book loans matching this status.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Borrowed Date</th>
                  <th>Due Date</th>
                  <th>Renewals</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {loans.map((loan) => {
                  const dueDate = new Date(loan.due_date);
                  const isActive = loan.status === 'borrowed' || loan.status === 'active';
                  const isOverdue = loan.status === 'overdue' || (isActive && dueDate < new Date());

                  return (
                    <tr key={loan.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{(loan.book || loan.books)?.title || 'Library Resource'}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{(loan.book || loan.books)?.categories?.name || (loan.book || loan.books)?.category?.name || 'General Collection'}</div>
                      </td>
                      <td>{new Date(loan.issued_date || loan.issue_date || loan.created_at).toLocaleDateString()}</td>
                      <td>
                        <span style={{ color: isOverdue ? 'var(--error-color)' : 'inherit', fontWeight: isOverdue ? 600 : 'normal' }}>
                          {dueDate.toLocaleDateString()}
                        </span>
                      </td>
                      <td>{loan.renewals_used ?? loan.renewal_count ?? 0} / {maxRenewals}</td>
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
                          <button
                            onClick={() => handleRenew(loan.id)}
                            className="btn btn-sm btn-secondary"
                            disabled={(loan.renewals_used ?? loan.renewal_count ?? 0) >= maxRenewals}
                          >
                            <FiRepeat /> Renew
                          </button>
                        )}
                        {loan.status === 'returned' && (
                          <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>
                            Returned on {loan.return_date || loan.returned_date ? new Date(loan.return_date || loan.returned_date).toLocaleDateString() : '—'}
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
    </div>
  );
}
