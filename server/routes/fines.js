import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { createAuditLog } from '../utils/audit.js';

const router = Router();

// Get fines
router.get('/', authenticate, async (req, res) => {
  try {
    const isAdmin = req.user.profile.role === 'admin';
    const { status, user_id, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('fines').select(`
      *,
      loan:loans(id, book_id, issue_date, due_date, return_date, book:books(id, title)),
      user:profiles!fines_user_id_fkey(id, full_name, email, student_id, faculty_id)
    `, { count: 'exact' });

    if (!isAdmin) query = query.eq('user_id', req.user.id);
    else if (user_id) query = query.eq('user_id', user_id);

    if (status) {
      if (status === 'pending' || status === 'unpaid') {
        query = query.in('status', ['unpaid', 'pending', 'partial']);
      } else {
        query = query.eq('status', status);
      }
    }

    query = query.order('created_at', { ascending: false }).range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const normalizedFines = (data || []).map((f) => ({
      ...f,
      user: f.user,
      profiles: f.user,
      loan: f.loan ? { ...f.loan, books: f.loan.book } : null,
      loans: f.loan ? { ...f.loan, books: f.loan.book } : null,
      status: f.status === 'unpaid' ? 'pending' : f.status,
    }));

    res.json({
      fines: normalizedFines,
      total: count || normalizedFines.length,
      page: parseInt(page),
      totalPages: Math.ceil((count || normalizedFines.length) / parseInt(limit)),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch fines' });
  }
});

// Record payment (admin or student/faculty paying own fine online)
router.post('/pay', authenticate, async (req, res) => {
  try {
    const fine_id = req.body.fineId || req.body.fine_id;
    const amount = req.body.amount;
    const payment_method = req.body.paymentMethod || req.body.payment_method || 'cash';
    const transaction_ref = req.body.transactionRef || req.body.transaction_ref;

    if (!fine_id || !amount) return res.status(400).json({ error: 'Fine ID and amount required' });

    const { data: fine } = await supabaseAdmin.from('fines').select('*').eq('id', fine_id).single();
    if (!fine) return res.status(404).json({ error: 'Fine not found' });

    const isAdmin = req.user.profile.role === 'admin';
    if (!isAdmin && fine.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    if (fine.status === 'paid' || fine.status === 'waived') {
      return res.status(400).json({ error: 'Fine already settled' });
    }

    const payAmount = parseFloat(amount);
    const newPaid = parseFloat(fine.paid_amount || 0) + payAmount;
    const remaining = parseFloat(fine.amount) - newPaid;

    // Create payment record
    await supabaseAdmin.from('payments').insert({
      fine_id,
      user_id: fine.user_id,
      amount: payAmount,
      payment_method,
      received_by: req.user.id,
      transaction_ref: transaction_ref || `TXN-${Date.now()}`,
    });

    // Update fine status
    await supabaseAdmin.from('fines').update({
      paid_amount: newPaid,
      status: remaining <= 0 ? 'paid' : 'partial',
      updated_at: new Date().toISOString(),
    }).eq('id', fine_id);

    await createAuditLog(req.user.id, 'payment_recorded', 'fine', fine_id, { amount: payAmount, payment_method }, req.ip);
    res.json({ message: 'Payment recorded', remaining: Math.max(0, remaining) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to record payment' });
  }
});

// Waive fine (admin)
router.post('/waive', authenticate, authorize('admin'), async (req, res) => {
  try {
    const fine_id = req.body.fineId || req.body.fine_id;
    const notes = req.body.reason || req.body.notes;
    if (!fine_id) return res.status(400).json({ error: 'Fine ID required' });

    await supabaseAdmin.from('fines').update({
      status: 'waived',
      waived_by: req.user.id,
      notes: notes || 'Administrative waiver',
      updated_at: new Date().toISOString(),
    }).eq('id', fine_id);

    await createAuditLog(req.user.id, 'fine_waived', 'fine', fine_id, { notes }, req.ip);
    res.json({ message: 'Fine waived successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to waive fine' });
  }
});

// Adjust fine (admin)
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { amount, notes } = req.body;
    if (amount === undefined) return res.status(400).json({ error: 'Amount required' });

    const { data, error } = await supabaseAdmin.from('fines').update({
      amount: parseFloat(amount), notes,
      updated_at: new Date().toISOString(),
    }).eq('id', req.params.id).select().single();

    if (error) throw error;
    await createAuditLog(req.user.id, 'fine_adjusted', 'fine', req.params.id, { amount, notes }, req.ip);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to adjust fine' });
  }
});

// Get payments for a fine
router.get('/:id/payments', authenticate, async (req, res) => {
  try {
    const { data } = await supabaseAdmin.from('payments').select(`
      *, receiver:profiles!payments_received_by_fkey(full_name)
    `).eq('fine_id', req.params.id).order('created_at', { ascending: false });
    res.json(data || []);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch payments' });
  }
});

export default router;
