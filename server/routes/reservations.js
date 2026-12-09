import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// Get reservations
router.get('/', authenticate, async (req, res) => {
  try {
    const isAdmin = req.user.profile.role === 'admin';
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('reservations').select(`
      *,
      book:books(id, title, isbn, cover_url, available_copies),
      user:profiles!reservations_user_id_fkey(id, full_name, email, student_id, faculty_id)
    `, { count: 'exact' });

    if (!isAdmin) query = query.eq('user_id', req.user.id);
    if (status) query = query.eq('status', status);

    query = query.order('created_at', { ascending: false }).range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const normalized = (data || []).map((r) => ({
      ...r,
      book: r.book,
      books: r.book,
      user: r.user,
      profiles: r.user,
    }));

    res.json({
      reservations: normalized,
      total: count || normalized.length,
      page: parseInt(page),
      totalPages: Math.ceil((count || normalized.length) / parseInt(limit)),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reservations' });
  }
});

// Create reservation
router.post('/', authenticate, async (req, res) => {
  try {
    const book_id = req.body.bookId || req.body.book_id;
    if (!book_id) return res.status(400).json({ error: 'Book ID required' });

    // Check if book exists
    const { data: book } = await supabaseAdmin.from('books').select('title, available_copies').eq('id', book_id).single();
    if (!book) return res.status(404).json({ error: 'Book not found' });
    if (book.available_copies > 0) {
      return res.status(400).json({ error: 'Book is currently available — no reservation needed' });
    }

    // Check for existing reservation
    const { data: existing } = await supabaseAdmin.from('reservations')
      .select('id').eq('book_id', book_id).eq('user_id', req.user.id)
      .in('status', ['pending', 'ready']).maybeSingle();
    if (existing) return res.status(400).json({ error: 'You already have an active reservation for this book' });

    // Get queue position
    const { count } = await supabaseAdmin.from('reservations')
      .select('*', { count: 'exact', head: true })
      .eq('book_id', book_id).in('status', ['pending', 'ready']);

    const { data: reservation, error } = await supabaseAdmin.from('reservations').insert({
      book_id, user_id: req.user.id, queue_position: (count || 0) + 1,
    }).select().single();

    if (error) throw error;

    await supabaseAdmin.from('notifications').insert({
      user_id: req.user.id,
      title: 'Reservation Created',
      message: `You are #${(count || 0) + 1} in the queue for "${book.title}"`,
      type: 'reservation',
    });

    res.status(201).json(reservation);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create reservation' });
  }
});

// Cancel reservation
router.post('/:id/cancel', authenticate, async (req, res) => {
  try {
    const { data: reservation } = await supabaseAdmin.from('reservations')
      .select('*').eq('id', req.params.id).single();
    if (!reservation) return res.status(404).json({ error: 'Reservation not found' });

    const isAdmin = req.user.profile.role === 'admin';
    if (!isAdmin && reservation.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await supabaseAdmin.from('reservations').update({
      status: 'cancelled', updated_at: new Date().toISOString(),
    }).eq('id', req.params.id);

    res.json({ message: 'Reservation cancelled' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to cancel reservation' });
  }
});

export default router;
