import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiDollarSign,
  FiCheck,
  FiSlash,
  FiEdit,
  FiX,
  FiAlertCircle,
} from 'react-icons/fi';

export default function ManageFines() {
  const [fines, setFines] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [selectedFine, setSelectedFine] = useState(null);
  const [showPayModal, setShowPayModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadFines();
  }, [statusFilter]);

  const loadFines = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;

      const data = await api.getFines(params);
      setFines(data.fines || []);
    } catch (err) {
      setError(err.message || 'Failed to load fines');
    } finally {
      setLoading(false);
    }
  };

  const handlePayClick = (fine) => {
    setSelectedFine(fine);
    setPaymentMethod('cash');
    setShowPayModal(true);
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!selectedFine) return;
    try {
      await api.payFine({
        fineId: selectedFine.id,
        amount: selectedFine.amount,
        paymentMethod,
      });
      setSuccess(`Payment of $${selectedFine.amount} recorded successfully`);
      setShowPayModal(false);
      loadFines();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Payment processing failed');
    }
  };

  const handleWaiveFine = async (fineId) => {
    const reason = window.prompt('Enter reason for waiving this fine (optional):', 'Administrative waiver / Faculty exemption');
    if (reason === null) return;

    try {
      await api.waiveFine({ fineId, reason });
      setSuccess('Fine waived successfully');
      loadFines();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to waive fine');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Fines & Penalties</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Manage overdue charges, record fee payments, or waive fees.</p>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        {['pending', 'paid', 'waived', 'all'].map((st) => (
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

      {/* Fines Table */}
      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : fines.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiDollarSign style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No fine records found under this filter.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Book</th>
                  <th>Amount</th>
                  <th>Reason</th>
                  <th>Date Issued</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {fines.map((fine) => {
                  const isPending = fine.status === 'pending' || fine.status === 'unpaid';
                  const userInfo = fine.profiles || fine.user;
                  const bookTitle = fine.loans?.books?.title || fine.loan?.book?.title || fine.loan?.books?.title || 'Library Item';
                  return (
                    <tr key={fine.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{userInfo?.full_name || 'Member'}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{userInfo?.email}</div>
                      </td>
                      <td>{bookTitle}</td>
                      <td style={{ fontWeight: 700, color: isPending ? 'var(--error-color)' : 'inherit' }}>
                        ${Number(fine.amount).toFixed(2)}
                      </td>
                      <td>{fine.reason || 'Overdue return'}</td>
                      <td>{new Date(fine.created_at).toLocaleDateString()}</td>
                      <td>
                        <span className={`badge ${
                          fine.status === 'paid' ? 'badge-success' : fine.status === 'waived' ? 'badge-info' : 'badge-error'
                        }`} style={{ textTransform: 'capitalize' }}>
                          {fine.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {isPending && (
                          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => handlePayClick(fine)}
                              className="btn btn-sm btn-success"
                              title="Collect Payment"
                            >
                              <FiCheck /> Pay
                            </button>
                            <button
                              onClick={() => handleWaiveFine(fine.id)}
                              className="btn btn-sm btn-secondary"
                              title="Waive Fine"
                            >
                              <FiSlash /> Waive
                            </button>
                          </div>
                        )}
                        {!isPending && (
                          <span style={{ fontSize: 13, color: 'var(--gray-500)' }}>Processed</span>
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

      {/* Payment Modal */}
      {showPayModal && selectedFine && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="card" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>Record Fine Payment</h2>
              <button
                onClick={() => setShowPayModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--gray-500)' }}
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment}>
              <div style={{ background: 'var(--gray-50)', padding: 16, borderRadius: 8, marginBottom: 20 }}>
                <div style={{ fontSize: 13, color: 'var(--gray-600)' }}>Member: <strong>{selectedFine.profiles?.full_name}</strong></div>
                <div style={{ fontSize: 13, color: 'var(--gray-600)', marginTop: 4 }}>Total Due: <strong style={{ fontSize: 18, color: 'var(--error-color)' }}>${Number(selectedFine.amount).toFixed(2)}</strong></div>
              </div>

              <div className="form-group">
                <label className="form-label">Payment Method</label>
                <select
                  className="form-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option value="cash">Cash</option>
                  <option value="card">Credit / Debit Card</option>
                  <option value="online">Online Transfer / Institutional Portal</option>
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
