import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import {
  FiBook,
  FiRepeat,
  FiAlertTriangle,
  FiUsers,
  FiDollarSign,
  FiPlusCircle,
  FiArrowUpRight,
  FiCheckCircle,
} from 'react-icons/fi';

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    totalBooks: 0,
    activeLoans: 0,
    overdueLoans: 0,
    totalUsers: 0,
    pendingFines: 0,
  });
  const [recentLoans, setRecentLoans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [statsData, loansData] = await Promise.all([
        api.getDashboardStats().catch(() => ({})),
        api.getLoans({ limit: 5, status: 'borrowed' }).catch(() => ({ loans: [] })),
      ]);

      setStats({
        totalBooks: statsData.totalBooks || 0,
        activeLoans: statsData.activeLoans || 0,
        overdueLoans: statsData.overdueLoans || 0,
        totalUsers: statsData.totalUsers || 0,
        pendingFines: statsData.pendingFines || 0,
      });

      setRecentLoans(loansData.loans || []);
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: 'var(--gray-900)' }}>Librarian Dashboard</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Overview of library activities, circulation, and metrics.</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/admin/loans" className="btn btn-primary">
            <FiRepeat /> Issue / Return
          </Link>
          <Link to="/admin/books" className="btn btn-secondary">
            <FiPlusCircle /> Add Book
          </Link>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-4" style={{ gap: 20, marginBottom: 32 }}>
        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: 'var(--primary-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-color)', fontSize: 24 }}>
            <FiBook />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Total Books</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.totalBooks}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#2563eb', fontSize: 24 }}>
            <FiRepeat />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Active Loans</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.activeLoans}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#fef2f2', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#dc2626', fontSize: 24 }}>
            <FiAlertTriangle />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Overdue Loans</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.overdueLoans}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', fontSize: 24 }}>
            <FiDollarSign />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Unpaid Fines</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>${Number(stats.pendingFines).toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* Quick Action Banners & Recent Activity */}
      <div className="grid grid-2" style={{ gap: 24, marginBottom: 32 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h2 style={{ fontSize: 18, fontWeight: 600 }}>Active Borrowers</h2>
            <Link to="/admin/loans" className="auth-link" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
              View all <FiArrowUpRight />
            </Link>
          </div>

          {recentLoans.length === 0 ? (
            <p style={{ color: 'var(--gray-500)', fontSize: 14 }}>No active loans recorded yet.</p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Book</th>
                    <th>Due Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentLoans.map((loan) => {
                    const isOverdue = new Date(loan.due_date) < new Date();
                    return (
                      <tr key={loan.id}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{(loan.borrower || loan.profiles)?.full_name || 'Member'}</div>
                          <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{(loan.borrower || loan.profiles)?.role || 'member'}</div>
                        </td>
                        <td>{(loan.book || loan.books)?.title || 'Unknown Title'}</td>
                        <td>{new Date(loan.due_date).toLocaleDateString()}</td>
                        <td>
                          <span className={`badge ${isOverdue ? 'badge-error' : 'badge-primary'}`}>
                            {isOverdue ? 'Overdue' : 'Active'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Quick Navigation</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Link to="/admin/books" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--gray-50)', borderRadius: 8, color: 'var(--gray-800)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <FiBook style={{ color: 'var(--primary-color)' }} />
                <span style={{ fontWeight: 500, fontSize: 14 }}>Manage Book Catalog & Inventory</span>
              </div>
              <FiArrowUpRight color="var(--gray-400)" />
            </Link>

            <Link to="/admin/users" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--gray-50)', borderRadius: 8, color: 'var(--gray-800)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <FiUsers style={{ color: '#2563eb' }} />
                <span style={{ fontWeight: 500, fontSize: 14 }}>Manage Students & Faculty Accounts</span>
              </div>
              <FiArrowUpRight color="var(--gray-400)" />
            </Link>

            <Link to="/admin/fines" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--gray-50)', borderRadius: 8, color: 'var(--gray-800)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <FiDollarSign style={{ color: '#059669' }} />
                <span style={{ fontWeight: 500, fontSize: 14 }}>Fine Collection & Waiver Approvals</span>
              </div>
              <FiArrowUpRight color="var(--gray-400)" />
            </Link>

            <Link to="/admin/reports" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: 'var(--gray-50)', borderRadius: 8, color: 'var(--gray-800)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <FiCheckCircle style={{ color: '#d97706' }} />
                <span style={{ fontWeight: 500, fontSize: 14 }}>Analytics & CSV/PDF Reports Export</span>
              </div>
              <FiArrowUpRight color="var(--gray-400)" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
