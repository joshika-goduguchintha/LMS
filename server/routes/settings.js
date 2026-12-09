import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Get all settings
router.get('/', authenticate, async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('system_settings').select('*').order('key');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// Update setting (admin only)
router.put('/:key', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { value } = req.body;
    const { data, error } = await supabaseAdmin.from('system_settings')
      .update({ value: JSON.stringify(value), updated_by: req.user.id, updated_at: new Date().toISOString() })
      .eq('key', req.params.key)
      .select().single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update setting' });
  }
});

export default router;
