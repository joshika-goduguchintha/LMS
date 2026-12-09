import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { search } = req.query;
    let query = supabaseAdmin.from('authors').select('*').order('name');
    if (search) query = query.ilike('name', `%${search}%`);
    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch authors' });
  }
});

router.post('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { name, bio } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const { data, error } = await supabaseAdmin.from('authors').insert({ name, bio }).select().single();
    if (error) throw error;
    res.status(201).json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create author' });
  }
});

router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { name, bio } = req.body;
    const { data, error } = await supabaseAdmin.from('authors')
      .update({ name, bio }).eq('id', req.params.id).select().single();
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update author' });
  }
});

router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { error } = await supabaseAdmin.from('authors').delete().eq('id', req.params.id);
    if (error) throw error;
    res.json({ message: 'Author deleted' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete author' });
  }
});

export default router;
