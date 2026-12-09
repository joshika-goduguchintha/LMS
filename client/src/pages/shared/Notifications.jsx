import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiBell,
  FiCheckCircle,
  FiAlertTriangle,
  FiInfo,
  FiCheck,
} from 'react-icons/fi';

export default function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadNotifications();
  }, [unreadOnly]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const params = {};
      if (unreadOnly) params.unread = true;
      const data = await api.getNotifications(params);
      setNotifications(data.notifications || []);
    } catch (err) {
      setError(err.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  };

  const handleMarkRead = async (id) => {
    try {
      await api.markRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      console.error(err);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'overdue':
        return <FiAlertTriangle style={{ color: 'var(--error-color)' }} />;
      case 'available':
        return <FiCheckCircle style={{ color: 'var(--success-color)' }} />;
      default:
        return <FiInfo style={{ color: 'var(--primary-color)' }} />;
    }
  };

  return (
    <div style={{ maxWidth: 760 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Notifications & Alerts</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Due-date reminders, hold notices, and activity updates.</p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button
            onClick={() => setUnreadOnly(!unreadOnly)}
            className={`btn btn-sm ${unreadOnly ? 'btn-primary' : 'btn-secondary'}`}
          >
            {unreadOnly ? 'Show All' : 'Unread Only'}
          </button>
          <button onClick={handleMarkAllRead} className="btn btn-sm btn-secondary">
            <FiCheck /> Mark All Read
          </button>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : notifications.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiBell style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No notifications to display right now.</p>
          </div>
        ) : (
          <div>
            {notifications.map((n) => (
              <div
                key={n.id}
                style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid var(--gray-100)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 16,
                  backgroundColor: n.is_read ? 'transparent' : 'var(--primary-50)',
                }}
              >
                <div style={{ fontSize: 20, marginTop: 2 }}>
                  {getNotificationIcon(n.type)}
                </div>

                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <h4 style={{ fontSize: 15, fontWeight: n.is_read ? 500 : 700, color: 'var(--gray-900)' }}>
                      {n.title}
                    </h4>
                    <span style={{ fontSize: 12, color: 'var(--gray-400)' }}>
                      {new Date(n.created_at).toLocaleString()}
                    </span>
                  </div>

                  <p style={{ fontSize: 13, color: 'var(--gray-600)', lineHeight: 1.4, margin: 0 }}>
                    {n.message}
                  </p>
                </div>

                {!n.is_read && (
                  <button
                    onClick={() => handleMarkRead(n.id)}
                    className="btn btn-sm btn-secondary"
                    title="Mark as read"
                    style={{ flexShrink: 0 }}
                  >
                    <FiCheck />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
