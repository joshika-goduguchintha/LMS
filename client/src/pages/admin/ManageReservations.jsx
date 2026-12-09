import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiUser,
  FiBook,
} from 'react-icons/fi';

export default function ManageReservations() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadReservations();
  }, [statusFilter]);

  const loadReservations = async () => {
    try {
      setLoading(true);
      const params = {};
      if (statusFilter && statusFilter !== 'all') params.status = statusFilter;

      const data = await api.getReservations(params);
      setReservations(data.reservations || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch reservations');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelReservation = async (id) => {
    if (!window.confirm('Are you sure you want to cancel this reservation?')) return;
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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Reservation Holds & Queue</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Manage member waitlists and active holds on borrowed titles.</p>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {/* Status Filter */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
        {['pending', 'fulfilled', 'cancelled', 'expired', 'all'].map((st) => (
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

      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : reservations.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiClock style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No reservations currently on file under this filter.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Book Title</th>
                  <th>Member</th>
                  <th>Queue Position</th>
                  <th>Date Placed</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reservations.map((res) => (
                  <tr key={res.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{res.books?.title || 'Unknown Title'}</div>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>ISBN: {res.books?.isbn || '—'}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{res.profiles?.full_name || 'Member'}</div>
                      <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{res.profiles?.role}</div>
                    </td>
                    <td>
                      <span className="badge badge-info">#{res.queue_position || 1} in queue</span>
                    </td>
                    <td>{new Date(res.created_at).toLocaleDateString()}</td>
                    <td>
                      <span className={`badge ${
                        res.status === 'fulfilled'
                          ? 'badge-success'
                          : res.status === 'pending'
                          ? 'badge-warning'
                          : 'badge-gray'
                      }`} style={{ textTransform: 'capitalize' }}>
                        {res.status}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      {res.status === 'pending' && (
                        <button
                          onClick={() => handleCancelReservation(res.id)}
                          className="btn btn-sm btn-error"
                          title="Cancel Reservation"
                        >
                          <FiXCircle /> Cancel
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
