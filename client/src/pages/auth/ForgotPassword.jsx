import { useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../services/api';
import HCaptcha from '../../components/HCaptcha';
import { FiMail, FiArrowLeft } from 'react-icons/fi';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [captchaToken, setCaptchaToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleCaptcha = useCallback((token) => setCaptchaToken(token), []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!captchaToken) {
      setError('Please complete the CAPTCHA verification');
      return;
    }

    setLoading(true);
    try {
      await api.forgotPassword({ email, captchaToken });
      setSuccess('A password reset link has been sent to your email address.');
    } catch (err) {
      setError(err.message || 'Failed to send reset link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontSize: 64, marginBottom: 20 }}>🔐</div>
          <h1>Password<br />Recovery</h1>
          <p>Reset your password securely to regain access to your library resources.</p>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-card">
          <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--gray-600)', textDecoration: 'none', marginBottom: 20, fontSize: 14 }}>
            <FiArrowLeft /> Back to login
          </Link>

          <h2>Forgot password?</h2>
          <p className="auth-subtitle">Enter your registered email address and we'll send you a link to reset your password.</p>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div style={{ position: 'relative' }}>
                <FiMail style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                <input
                  type="email"
                  className="form-input"
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{ paddingLeft: 40 }}
                />
              </div>
            </div>

            <HCaptcha onVerify={handleCaptcha} />

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading}
              style={{ width: '100%', marginTop: 8 }}
            >
              {loading ? 'Sending link...' : 'Send Reset Link'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
