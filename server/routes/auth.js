import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { verifyCaptcha } from '../middleware/auth.js';
import { createAuditLog } from '../utils/audit.js';
import { sendVerificationOtp } from '../services/email.js';

const router = Router();

// In-memory store for OTP verification codes
const otpStore = new Map();

// Register
router.post('/register', verifyCaptcha, async (req, res) => {
  try {
    const { email, password, fullName, role, phone, department, studentId, facultyId } = req.body;

    if (!email || !password || !fullName || !role) {
      return res.status(400).json({ error: 'Email, password, full name, and role are required' });
    }
    if (!['student', 'faculty', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role },
    });

    if (error) {
      console.error('Registration createUser error:', error.message);
      if (error.message.includes('Database error creating new user')) {
        return res.status(400).json({
          error:
            'Database trigger error in Supabase auth.users. Please run this in your Supabase SQL editor: DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;',
        });
      }
      return res.status(400).json({ error: error.message });
    }

    // Upsert profile with complete initial data and role-specific privileges
    const isFaculty = role === 'faculty';
    await supabaseAdmin.from('profiles').upsert({
      id: data.user.id,
      email: email.toLowerCase().trim(),
      full_name: fullName.trim(),
      role,
      phone: phone?.trim() || null,
      department: department?.trim() || null,
      student_id: studentId?.trim() || null,
      faculty_id: facultyId?.trim() || null,
      must_change_password: true,
      membership_status: 'active',
      max_books: isFaculty ? 10 : 3,
      max_loan_days: isFaculty ? 30 : 14,
      max_renewals: isFaculty ? 3 : 2,
      fine_exempt: isFaculty,
      updated_at: new Date().toISOString(),
    });

    await createAuditLog(null, 'user_registered', 'user', data.user.id, { email, role }, req.ip);

    res.status(201).json({ message: 'Account created successfully', userId: data.user.id });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login
router.post('/login', verifyCaptcha, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });
    if (error) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Fetch profile
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    if (profile?.membership_status === 'suspended') {
      return res.status(403).json({ error: 'Account suspended. Contact the library.' });
    }

    await createAuditLog(data.user.id, 'user_login', 'user', data.user.id, {}, req.ip);

    res.json({
      user: data.user,
      session: data.session,
      profile,
      mustChangePassword: profile?.must_change_password || false,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Send OTP
router.post('/send-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email address is required' });

    // Generate 6-digit numeric OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

    otpStore.set(email.toLowerCase().trim(), { otp, expiresAt });

    console.log(`\n========================================`);
    console.log(`📩 [OTP VERIFICATION]`);
    console.log(`   To:   ${email}`);
    console.log(`   Code: ${otp}`);
    console.log(`   Time: ${new Date().toLocaleTimeString()}`);
    console.log(`========================================\n`);

    // Send via Nodemailer using configured institutional/Gmail SMTP
    const emailResult = await sendVerificationOtp(email, otp);

    if (emailResult) {
      res.json({ message: 'Verification code sent to your email inbox!' });
    } else {
      res.json({
        message: 'Verification code generated! (Check terminal or email inbox)',
        devHint: process.env.NODE_ENV !== 'production' ? `Code: ${otp}` : undefined,
      });
    }
  } catch (err) {
    console.error('Send OTP error:', err);
    res.status(500).json({ error: 'Failed to send OTP. Please try again.' });
  }
});

// Verify OTP
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, token } = req.body;
    if (!email || !token) {
      return res.status(400).json({ error: 'Email and OTP token are required' });
    }

    const emailKey = email.toLowerCase().trim();
    const record = otpStore.get(emailKey);

    if (!record) {
      return res.status(400).json({ error: 'No OTP requested for this email or OTP has expired' });
    }

    if (Date.now() > record.expiresAt) {
      otpStore.delete(emailKey);
      return res.status(400).json({ error: 'OTP has expired. Please request a new code' });
    }

    if (record.otp !== token.toString().trim()) {
      return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
    }

    // Success: consume OTP so it cannot be reused
    otpStore.delete(emailKey);

    // Look up profile if this user already exists
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('email', emailKey)
      .maybeSingle();

    res.json({
      success: true,
      message: 'Email successfully verified!',
      profile: profile || null,
    });
  } catch (err) {
    console.error('OTP verification error:', err);
    res.status(500).json({ error: 'OTP verification failed' });
  }
});

// Change password
router.post('/change-password', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing authorization' });
    }
    const token = authHeader.split(' ')[1];
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) return res.status(401).json({ error: 'Invalid token' });

    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      password: newPassword,
    });
    if (error) return res.status(400).json({ error: error.message });

    // Clear must_change_password flag
    await supabaseAdmin.from('profiles').update({
      must_change_password: false,
      updated_at: new Date().toISOString(),
    }).eq('id', user.id);

    await createAuditLog(user.id, 'password_changed', 'user', user.id, {}, req.ip);

    res.json({ message: 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Password change failed' });
  }
});

// Forgot password
router.post('/forgot-password', verifyCaptcha, async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const { error } = await supabaseAdmin.auth.resetPasswordForEmail(email, {
      redirectTo: `${req.headers.origin || 'http://localhost:5173'}/reset-password`,
    });
    if (error) return res.status(400).json({ error: error.message });

    res.json({ message: 'Password reset link sent to your email' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send reset link' });
  }
});

// Reset password (with token from email link)
router.post('/reset-password', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const bodyToken = req.body?.token || req.body?.accessToken;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.split(' ')[1] : bodyToken;
    if (!token) return res.status(401).json({ error: 'Missing authorization' });
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
    if (authError || !user) return res.status(401).json({ error: 'Invalid or expired reset token' });

    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      password: newPassword,
    });
    if (error) return res.status(400).json({ error: error.message });

    await supabaseAdmin.from('profiles').update({
      must_change_password: false,
      updated_at: new Date().toISOString(),
    }).eq('id', user.id);

    await createAuditLog(user.id, 'password_reset', 'user', user.id, {}, req.ip);

    res.json({ message: 'Password reset successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Password reset failed' });
  }
});

// Get current user profile
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Missing authorization' });
    }
    const token = authHeader.split(' ')[1];
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !user) return res.status(401).json({ error: 'Invalid token' });

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    res.json({ user, profile });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

export default router;
