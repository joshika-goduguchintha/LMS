import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import {
  FiBook,
  FiRepeat,
  FiAward,
  FiClock,
  FiArrowUpRight,
  FiCheckCircle,
  FiShield,
} from 'react-icons/fi';

export default function FacultyDashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    activeLoans: 0,
    dueSoon: 0,
    activeReservations: 0,
  });
  const [activeLoans, setActiveLoans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadFacultyData();
  }, []);

  const loadFacultyData = async () => {
    try {
      setLoading(true);
      const [statsData, loansData] = await Promise.all([
        api.getUserStats().catch(() => ({})),
        api.getLoans({ status: 'borrowed' }).catch(() => ({ loans: [] })),
      ]);

      const activeCount = typeof statsData.activeLoans === 'number'
        ? statsData.activeLoans
        : Array.isArray(statsData.activeLoans)
        ? statsData.activeLoans.length
        : (loansData.loans?.length || 0);

      setStats({
        activeLoans: activeCount,
        dueSoon: typeof statsData.dueSoon === 'number' ? statsData.dueSoon : 0,
        activeReservations: typeof statsData.activeReservations === 'number'
          ? statsData.activeReservations
          : (statsData.reservations?.length || 0),
      });

      setActiveLoans(loansData.loans || []);
    } catch (err) {
      console.error('Failed to load faculty data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleRenew = async (loanId) => {
    try {
      await api.renewLoan({ loanId });
      alert('Loan renewed! Return extended by 30 days.');
      loadFacultyData();
    } catch (err) {
      alert(err.message || 'Renewal limit reached');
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
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: 'var(--gray-900)' }}>
            Welcome, Professor {profile?.full_name?.split(' ').pop() || 'Faculty'} 🏛️
          </h1>
          <span className="badge badge-primary">Faculty Privileges</span>
        </div>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>
          {profile?.department ? `${profile.department} Department • ` : ''}
          Faculty ID: {profile?.faculty_id || 'FAC-MEMBER'}
        </p>
      </div>

      {/* Privileges Banner */}
      <div className="card" style={{ padding: 20, marginBottom: 28, background: 'linear-gradient(135deg, #eff6ff, #f0fdf4)', border: '1px solid #bfdbfe' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <FiShield style={{ fontSize: 32, color: 'var(--primary-color)', flexShrink: 0 }} />
          <div>
            <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--gray-900)' }}>Faculty Borrowing Privileges Active</h3>
            <p style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 2 }}>
              Enjoy extended 30-day borrowing periods, high allowance of up to 10 simultaneous books, priority reservation queues, and academic fine exemptions.
            </p>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-3" style={{ gap: 20, marginBottom: 32 }}>
        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: 'var(--primary-50)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-color)', fontSize: 24 }}>
            <FiBook />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Active Research Loans</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.activeLoans} / 10</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#d97706', fontSize: 24 }}>
            <FiClock />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Due Within 7 Days</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--gray-900)', marginTop: 2 }}>{stats.dueSoon}</div>
          </div>
        </div>

        <div className="card" style={{ padding: 20, display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 52, height: 52, borderRadius: 12, background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#059669', fontSize: 24 }}>
            <FiAward />
          </div>
          <div>
            <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Fine Status</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#059669', marginTop: 2 }}>Exempt / Clear</div>
          </div>
        </div>
      </div>

      {/* Faculty Borrowed Books */}
      <div className="card" style={{ padding: 24, marginBottom: 32 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h2 style={{ fontSize: 18, fontWeight: 600 }}>Active Research & Course Materials</h2>
          <Link to="/faculty/books" className="auth-link" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
            Browse Catalog <FiArrowUpRight />
          </Link>
        </div>

        {activeLoans.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiBook style={{ fontSize: 40, marginBottom: 8, color: 'var(--gray-400)' }} />
            <p>You have no research materials currently on loan.</p>
            <Link to="/faculty/books" className="btn btn-primary" style={{ marginTop: 12, display: 'inline-flex' }}>
              Request Books from Catalog
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Checked Out Date</th>
                  <th>Faculty Return Date</th>
                  <th>Renewals Used</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {activeLoans.map((loan) => {
                  const bookInfo = loan.book || loan.books;
                  return (
                    <tr key={loan.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{bookInfo?.title || 'Library Resource'}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{bookInfo?.categories?.name || bookInfo?.category?.name || 'General Collection'}</div>
                      </td>
                      <td>{new Date(loan.issued_date || loan.issue_date || loan.created_at).toLocaleDateString()}</td>
                      <td>{new Date(loan.due_date).toLocaleDateString()}</td>
                      <td>{loan.renewals_used ?? loan.renewal_count ?? 0} / 3</td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          onClick={() => handleRenew(loan.id)}
                          className="btn btn-sm btn-secondary"
                          disabled={(loan.renewals_used ?? loan.renewal_count ?? 0) >= 3}
                        >
                          <FiRepeat /> Extend Loan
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
