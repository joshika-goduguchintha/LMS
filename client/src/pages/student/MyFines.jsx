import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { FiDollarSign, FiCheckCircle, FiCreditCard, FiShield } from 'react-icons/fi';

export default function MyFines() {
  const { profile } = useAuth();
  const isFaculty = profile?.role === 'faculty';
  const [fines, setFines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payingFineId, setPayingFineId] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadFines();
  }, []);

  const loadFines = async () => {
    try {
      setLoading(true);
      const data = await api.getFines();
      setFines(data.fines || []);
    } catch (err) {
      setError(err.message || 'Failed to load fines');
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async (fine) => {
    try {
      setPayingFineId(fine.id);
      await api.payFine({
        fineId: fine.id,
        amount: fine.amount,
        paymentMethod: 'online',
      });
      setSuccess(`Payment of $${fine.amount} processed successfully.`);
      loadFines();
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message || 'Payment processing failed');
    } finally {
      setPayingFineId(null);
    }
  };

  const totalPending = fines
    .filter((f) => f.status === 'pending' || f.status === 'unpaid')
    .reduce((sum, f) => sum + Number(f.amount), 0);

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Fines & Dues</h1>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Review late return penalties and pay fees directly online.</p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {isFaculty && (
        <div className="card" style={{ padding: 16, marginBottom: 20, background: 'linear-gradient(135deg, #eff6ff, #f0fdf4)', border: '1px solid #bfdbfe', display: 'flex', alignItems: 'center', gap: 12 }}>
          <FiShield style={{ fontSize: 24, color: 'var(--primary-color)' }} />
          <span style={{ fontSize: 14, color: 'var(--gray-800)' }}>
            <strong>Faculty Fine Exemption:</strong> Academic faculty accounts are exempt from routine overdue charges.
          </span>
        </div>
      )}

      <div className="card" style={{ padding: 24, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <div style={{ fontSize: 13, color: 'var(--gray-500)', fontWeight: 500 }}>Total Outstanding Balance</div>
          <div style={{ fontSize: 32, fontWeight: 700, color: totalPending > 0 ? 'var(--error-color)' : 'var(--success-color)' }}>
            ${totalPending.toFixed(2)}
          </div>
        </div>
        {totalPending === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--success-color)', fontWeight: 600 }}>
            <FiCheckCircle style={{ fontSize: 20 }} /> Account in good standing
          </div>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--gray-600)', maxWidth: 360 }}>
            You can settle individual fines below using student debit or institutional balance.
          </div>
        )}
      </div>

      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : fines.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiCheckCircle style={{ fontSize: 48, marginBottom: 12, color: 'var(--success-color)' }} />
            <p>You have zero fines on your account!</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Item</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Date Incurred</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Payment</th>
                </tr>
              </thead>
              <tbody>
                {fines.map((f) => {
                  const isPending = f.status === 'pending' || f.status === 'unpaid';
                  const bookTitle = f.loans?.books?.title || f.loan?.book?.title || f.loan?.books?.title || 'Library Resource';
                  return (
                    <tr key={f.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{bookTitle}</div>
                      </td>
                      <td style={{ fontWeight: 700, color: isPending ? 'var(--error-color)' : 'inherit' }}>
                        ${Number(f.amount).toFixed(2)}
                      </td>
                      <td>{f.reason || 'Late return overdue fee'}</td>
                      <td>{new Date(f.created_at).toLocaleDateString()}</td>
                      <td>
                        <span className={`badge ${
                          f.status === 'paid' ? 'badge-success' : f.status === 'waived' ? 'badge-info' : 'badge-error'
                        }`} style={{ textTransform: 'capitalize' }}>
                          {f.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {isPending ? (
                          <button
                            onClick={() => handlePay(f)}
                            className="btn btn-sm btn-primary"
                            disabled={payingFineId === f.id}
                          >
                            <FiCreditCard /> {payingFineId === f.id ? 'Processing...' : 'Pay Online'}
                          </button>
                        ) : (
                          <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Settled</span>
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
