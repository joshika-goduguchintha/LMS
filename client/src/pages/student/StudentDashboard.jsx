import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import {
  FiBook,
  FiRepeat,
  FiDollarSign,
  FiClock,
  FiArrowUpRight,
  FiAlertTriangle,
  FiCheckCircle,
} from 'react-icons/fi';

export default function StudentDashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    activeLoans: 0,
    dueSoon: 0,
    pendingFines: 0,
    activeReservations: 0,
  });
  const [activeLoans, setActiveLoans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStudentData();
  }, []);

  const loadStudentData = async () => {
    try {
      setLoading(true);
      const [statsData, loansData] = await Promise.all([
        api.getUserStats().catch(() => ({})),
        api.getLoans({ status: 'borrowed' }).catch(() => ({ loans: [] })),
      ]);

      setStats({
        activeLoans: statsData.activeLoans || 0,
        dueSoon: statsData.dueSoon || 0,
        pendingFines: statsData.pendingFines || 0,
        activeReservations: statsData.activeReservations || 0,
      });

      setActiveLoans(loansData.loans || []);
    } catch (err) {
      console.error('Failed to load student data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRenew = async (loanId) => {
    try {
      await api.renewLoan({ loanId });
      alert('Loan renewed for 14 days!');
      loadStudentData();
    } catch (err) {
      alert(err.message || 'Renewal not eligible');
    }
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: 'var(--gray-900)' }}>
          Welcome back, {profile?.full_name?.split(' ')[0] || 'Student'}! 🎓
        </h1>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>
          {profile?.department ? `${profile.department} • ` : ''}
          Student ID: {profile?.student_id || 'STU-MEMBER'}
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-4" style={{ gap: 20, marginBottom: 32 }}>
        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: 'var(--primary-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-color)', fontSize: 24 }}>
            <FiBook />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Currently Borrowed</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.activeLoans} / 3</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706', fontSize: 24 }}>
            <FiAlertTriangle />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Due Soon / Overdue</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.dueSoon}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', fontSize: 24 }}>
            <FiDollarSign />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Outstanding Fines</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>${Number(stats.pendingFines).toFixed(2)}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', fontSize: 24 }}>
            <FiClock />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Active Holds</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.activeReservations}</div>
          </div>
        </div>
      </div>

      {/* Current Books */}
      <div className="card" style={{ padding: 24, marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Currently Borrowed Books</h2>
          <Link to="/student/loans" className="auth-link" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
            View Full History <FiArrowUpRight />
          </Link>
        </div>

        {activeLoans.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiBook style={{ fontSize: 40, marginBottom: 8, color: 'var(--gray-400)' }} />
            <p>You have no books currently checked out.</p>
            <Link to="/student/books" className="btn btn-primary" style={{ marginTop: 12, display: 'inline-flex' }}>
              Explore Library Catalog
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Issued Date</th>
                  <th>Due Date</th>
                  <th>Days Left</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activeLoans.map((loan) => {
                  const dueDate = new Date(loan.due_date);
                  const now = new Date();
                  const diffDays = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
                  const isOverdue = diffDays < 0;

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
                      <td>
                        <span className={`badge ${isOverdue ? 'badge-error' : diffDays <= 3 ? 'badge-warning' : 'badge-success'}`}>
                          {isOverdue ? `${Math.abs(diffDays)} days overdue` : `${diffDays} days remaining`}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          onClick={() => handleRenew(loan.id)}
                          className="btn btn-sm btn-secondary"
                        >
                          <FiRepeat /> Renew
                        </button>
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
