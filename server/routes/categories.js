import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Get all categories
router.get('/', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('categories').select('*').order('name');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// Create category (admin)
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { name, description } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const { data, error } = await supabaseAdmin.from('categories').insert({ name, description }).select().single();
    if (error) {
      if (error.code === '23505') return res.status(400).json({ error: 'Category already exists' });
      throw error;
    }
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create category' });
  }
});

// Update category (admin)
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { name, description } = req.body;
    const { data, error } = await supabaseAdmin.from('categories')
      .update({ name, description }).eq('id', req.params.id).select().single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update category' });
  }
});

// Delete category (admin)
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { error } = await supabaseAdmin.from('categories').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Category deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

export default router;
