import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Get audit logs (admin only)
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { action, entity_type, user_id, page = 1, limit = 50 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('audit_logs').select(`
      *, user:profiles!audit_logs_user_id_fkey(full_name, email)
    `, { count: 'exact' });

    if (action) query = query.eq('action', action);
    if (entity_type) query = query.eq('entity_type', entity_type);
    if (user_id) query = query.eq('user_id', user_id);

    query = query.order('created_at', { ascending: false }).range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const normalizedLogs = (data || []).map((l) => ({
      ...l,
      user: l.user,
      profiles: l.user,
    }));

    res.json({ logs: normalizedLogs, total: count, page: parseInt(page), totalPages: Math.ceil(count / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs' });
  }
});

export default router;
