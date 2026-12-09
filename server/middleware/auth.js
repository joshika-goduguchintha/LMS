import { supabaseAdmin } from '../services/supabase.js';

// Verify JWT and attach user to request
export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization token' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }
    // Fetch profile
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    req.user = { ...user, profile, accessToken: token };
    next();
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(401).json({ error: 'Authentication failed' });
  }
}

// Role-based authorization
export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user?.profile) {
      return res.status(403).json({ error: 'Profile not found' });
    }
    if (!roles.includes(req.user.profile.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// Verify hCaptcha token
export async function verifyCaptcha(req, res, next) {
  const { captchaToken } = req.body;
  if (!captchaToken) {
    return res.status(400).json({ error: 'CAPTCHA verification required' });
  }

  const isTestSecret =
    !process.env.HCAPTCHA_SECRET ||
    process.env.HCAPTCHA_SECRET === '0x0000000000000000000000000000000000000000';

  const isTestOrMockToken =
    captchaToken === 'dev-verified-captcha-token' ||
    captchaToken.startsWith('mock-') ||
    captchaToken.startsWith('10000000-') ||
    captchaToken === 'test-token';

  // In development mode or with test tokens, accept immediately
  if (isTestOrMockToken || (process.env.NODE_ENV !== 'production' && isTestSecret)) {
    console.log('[CAPTCHA] Test/Dev verification passed');
    return next();
  }

  try {
    const response = await fetch('https://hcaptcha.com/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `response=${encodeURIComponent(captchaToken)}&secret=${encodeURIComponent(process.env.HCAPTCHA_SECRET)}`,
    });
    const data = await response.json();
    if (!data.success) {
      if (isTestSecret) {
        console.warn('[CAPTCHA] Test secret used, ignoring remote rejection:', data);
        return next();
      }
      return res.status(400).json({ error: 'CAPTCHA verification failed. Please try again.' });
    }
    next();
  } catch (err) {
    console.error('CAPTCHA error:', err);
    if (isTestSecret || process.env.NODE_ENV !== 'production') {
      console.warn('[CAPTCHA] Remote verification network failure in dev, granting pass.');
      return next();
    }
    return res.status(500).json({ error: 'CAPTCHA verification error' });
  }
}
