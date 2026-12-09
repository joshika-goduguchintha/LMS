import { useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../services/api';
import HCaptcha from '../../components/HCaptcha';
import { FiUser, FiMail, FiLock, FiPhone, FiBook, FiEye, FiEyeOff, FiCheckCircle } from 'react-icons/fi';

export default function Register() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'student',
    phone: '',
    department: '',
    studentId: '',
    facultyId: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [otpVerified, setOtpVerified] = useState(false);
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleCaptcha = useCallback((token) => setCaptchaToken(token), []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSendOtp = async () => {
    if (!formData.email) {
      setError('Please enter your email address first to receive an OTP.');
      return;
    }
    setError('');
    setOtpLoading(true);
    try {
      await api.sendOtp({ email: formData.email });
      setOtpSent(true);
      setSuccess('Verification code sent to your email!');
    } catch (err) {
      setError(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp) {
      setError('Please enter the OTP sent to your email.');
      return;
    }
    setError('');
    setOtpLoading(true);
    try {
      await api.verifyOtp({ email: formData.email, token: otp });
      setOtpVerified(true);
      setSuccess('Email verified successfully! You can now complete registration.');
    } catch (err) {
      setError(err.message || 'Invalid or expired OTP code.');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    if (!otpVerified) {
      setError('Please click "Verify" and enter the 6-digit email OTP before registering.');
      return;
    }

    if (!captchaToken) {
      setError('Please complete the CAPTCHA verification');
      return;
    }

    setLoading(true);
    try {
      await api.register({
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        role: formData.role,
        phone: formData.phone,
        department: formData.department,
        studentId: formData.studentId,
        facultyId: formData.facultyId,
        captchaToken,
      });

      setSuccess('Registration successful! Redirecting to login...');
      setTimeout(() => navigate('/login'), 2000);
    } catch (err) {
      setError(err.message || 'Registration failed. Please check your information.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div style={{ marginBottom: 40 }}>
          <div style={{ fontSize: 64, marginBottom: 20 }}>📖</div>
          <h1>Join Our<br />Library System</h1>
          <p>Get access to thousands of books, journals, research papers, and digital catalogs instantly.</p>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-card" style={{ maxWidth: 540 }}>
          <h2>Create an account</h2>
          <p className="auth-subtitle">Register with your institutional credentials</p>

          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <div style={{ position: 'relative' }}>
                <FiUser style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                <input
                  name="fullName"
                  type="text"
                  className="form-input"
                  placeholder="e.g. John Doe"
                  value={formData.fullName}
                  onChange={handleChange}
                  required
                  style={{ paddingLeft: 40 }}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Role</label>
              <select
                name="role"
                className="form-select"
                value={formData.role}
                onChange={handleChange}
                required
              >
                <option value="student">Student</option>
                <option value="faculty">Faculty Member</option>
                <option value="admin">Librarian / Admin</option>
              </select>
            </div>

            {formData.role === 'student' && (
              <div className="grid grid-2" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Student ID</label>
                  <input
                    name="studentId"
                    type="text"
                    className="form-input"
                    placeholder="e.g. STU-2026-001"
                    value={formData.studentId}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <input
                    name="department"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Computer Science"
                    value={formData.department}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
            )}

            {formData.role === 'faculty' && (
              <div className="grid grid-2" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Faculty ID</label>
                  <input
                    name="facultyId"
                    type="text"
                    className="form-input"
                    placeholder="e.g. FAC-2026-001"
                    value={formData.facultyId}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <input
                    name="department"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Electrical Eng."
                    value={formData.department}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Email Address</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <FiMail style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                  <input
                    name="email"
                    type="email"
                    className="form-input"
                    placeholder="your.email@institution.edu"
                    value={formData.email}
                    onChange={handleChange}
                    required
                    style={{ paddingLeft: 40 }}
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  className="btn btn-secondary"
                  disabled={otpLoading || otpVerified}
                >
                  {otpVerified ? <FiCheckCircle style={{ color: 'var(--success-color)' }} /> : (otpSent ? 'Resend' : 'Verify')}
                </button>
              </div>
            </div>

            {otpSent && !otpVerified && (
              <div className="form-group" style={{ background: 'var(--gray-50)', padding: 12, borderRadius: 8 }}>
                <label className="form-label">Enter 6-digit Email OTP</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    maxLength={6}
                  />
                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    className="btn btn-primary"
                    disabled={otpLoading || !otp}
                  >
                    Confirm OTP
                  </button>
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Phone Number (Optional)</label>
              <div style={{ position: 'relative' }}>
                <FiPhone style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                <input
                  name="phone"
                  type="tel"
                  className="form-input"
                  placeholder="+1 (555) 000-0000"
                  value={formData.phone}
                  onChange={handleChange}
                  style={{ paddingLeft: 40 }}
                />
              </div>
            </div>

            <div className="grid grid-2" style={{ gap: 16 }}>
              <div className="form-group">
                <label className="form-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <FiLock style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    style={{ paddingLeft: 40 }}
                  />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Confirm Password</label>
                <div style={{ position: 'relative' }}>
                  <FiLock style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                  <input
                    name="confirmPassword"
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    placeholder="••••••••"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    required
                    style={{ paddingLeft: 40 }}
                  />
                </div>
              </div>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={() => setShowPassword(!showPassword)}
                />
                Show password characters
              </label>
            </div>

            <HCaptcha onVerify={handleCaptcha} />

            <button
              id="register-submit"
              type="submit"
              className="btn btn-primary btn-lg"
              disabled={loading}
              style={{ width: '100%', marginTop: 8 }}
            >
              {loading ? (
                <>
                  <div className="spinner spinner-sm" style={{ borderTopColor: 'white' }} /> Creating account...
                </>
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <p style={{ textAlign: 'center', marginTop: 24, fontSize: 14, color: 'var(--gray-500)' }}>
            Already have an account? <Link to="/login" className="auth-link">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
