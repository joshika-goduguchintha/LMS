import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { FiSettings, FiSave, FiCheckCircle } from 'react-icons/fi';

export default function SystemSettings() {
  const [settings, setSettings] = useState({
    fine_per_day: '1.00',
    student_max_loans: '3',
    faculty_max_loans: '10',
    student_loan_days: '14',
    faculty_loan_days: '30',
    max_renewals: '2',
    reservation_expiry_hours: '48',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await api.getSettings();
      if (data.settings) {
        const mapped = {};
        data.settings.forEach((s) => {
          mapped[s.key] = s.value;
        });
        setSettings((prev) => ({ ...prev, ...mapped }));
      }
    } catch (err) {
      setError(err.message || 'Failed to load system settings');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const updates = Object.entries(settings).map(([key, val]) =>
        api.updateSetting(key, val)
      );
      await Promise.all(updates);
      setSuccess('All settings updated successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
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
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>System Configuration</h1>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Configure borrowing policies, overdue fines, and reservation rules.</p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      <form onSubmit={handleUpdate} style={{ maxWidth: 680 }}>
        {/* Circulation Settings */}
        <div className="card" style={{ padding: 24, marginBottom: 20 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: 'var(--primary-color)' }}>
            Circulation & Loan Limits
          </h2>

          <div className="grid grid-2" style={{ gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Student Loan Duration (Days)</label>
              <input
                type="number"
                className="form-input"
                value={settings.student_loan_days}
                onChange={(e) => setSettings({ ...settings, student_loan_days: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Student Max Allowed Books</label>
              <input
                type="number"
                className="form-input"
                value={settings.student_max_loans}
                onChange={(e) => setSettings({ ...settings, student_max_loans: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Faculty Loan Duration (Days)</label>
              <input
                type="number"
                className="form-input"
                value={settings.faculty_loan_days}
                onChange={(e) => setSettings({ ...settings, faculty_loan_days: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Faculty Max Allowed Books</label>
              <input
                type="number"
                className="form-input"
                value={settings.faculty_max_loans}
                onChange={(e) => setSettings({ ...settings, faculty_max_loans: e.target.value })}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Maximum Allowed Renewals</label>
              <input
                type="number"
                className="form-input"
                value={settings.max_renewals}
                onChange={(e) => setSettings({ ...settings, max_renewals: e.target.value })}
                required
              />
            </div>
          </div>
        </div>

        {/* Fines and Hold Settings */}
        <div className="card" style={{ padding: 24, marginBottom: 24 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 16, color: 'var(--primary-color)' }}>
            Fines & Holds
          </h2>

          <div className="grid grid-2" style={{ gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Late Fine Per Day ($)</label>
              <input
                type="number"
                step="0.25"
                className="form-input"
                value={settings.fine_per_day}
                onChange={(e) => setSettings({ ...settings, fine_per_day: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Hold Expiry Time (Hours)</label>
              <input
                type="number"
                className="form-input"
                value={settings.reservation_expiry_hours}
                onChange={(e) => setSettings({ ...settings, reservation_expiry_hours: e.target.value })}
                required
              />
            </div>
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-lg" disabled={saving}>
          <FiSave /> {saving ? 'Saving Changes...' : 'Save Configuration'}
        </button>
      </form>
    </div>
  );
}
