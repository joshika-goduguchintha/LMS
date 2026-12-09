import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { FiClock, FiXCircle, FiBook, FiCheckCircle } from 'react-icons/fi';

export default function MyReservations() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadReservations();
  }, []);

  const loadReservations = async () => {
    try {
      setLoading(true);
      const data = await api.getReservations();
      setReservations(data.reservations || []);
    } catch (err) {
      setError(err.message || 'Failed to load reservations');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this hold reservation?')) return;
    try {
      await api.cancelReservation(id);
      setSuccess('Reservation cancelled successfully');
      loadReservations();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to cancel reservation');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>My Book Reservations</h1>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Monitor your queue position for currently borrowed items.</p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : reservations.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiClock style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>You have no active book reservations.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Reserved On</th>
                  <th>Queue Position</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.books?.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{r.books?.categories?.name}</div>
                    </td>
                    <td>{new Date(r.created_at).toLocaleDateString()}</td>
                    <td>
                      <span className="badge badge-info">#{r.queue_position || 1} in line</span>
                    </td>
                    <td>
                      <span className={`badge ${
                        r.status === 'fulfilled' ? 'badge-success' : r.status === 'pending' ? 'badge-warning' : 'badge-gray'
                      }`} style={{ textTransform: 'capitalize' }}>
                        {r.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {r.status === 'pending' && (
                        <button
                          onClick={() => handleCancel(r.id)}
                          className="btn btn-sm btn-error"
                        >
                          <FiXCircle /> Cancel Hold
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
