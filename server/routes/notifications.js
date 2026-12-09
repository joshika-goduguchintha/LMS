import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Get notifications
router.get('/', authenticate, async (req, res) => {
  try {
    const { unread_only, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('notifications').select('*', { count: 'exact' })
      .eq('user_id', req.user.id);
    if (unread_only === 'true') query = query.eq('is_read', false);

    query = query.order('created_at', { ascending: false }).range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    // Also get unread count
    const { count: unreadCount } = await supabaseAdmin.from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.user.id).eq('is_read', false);

    res.json({ notifications: data, total: count, unreadCount, page: parseInt(page) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

// Mark as read
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    await supabaseAdmin.from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id).eq('user_id', req.user.id);
    res.json({ message: 'Marked as read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notification' });
  }
});

// Mark all as read
router.put('/read-all', authenticate, async (req, res) => {
  try {
    await supabaseAdmin.from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.id).eq('is_read', false);
    res.json({ message: 'All marked as read' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notifications' });
  }
});

export default router;
