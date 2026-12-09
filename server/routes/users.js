import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { createAuditLog } from '../utils/audit.js';

const router = Router();

// Get all users (admin only)
router.get('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { role, search, status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('profiles').select('*', { count: 'exact' });

    if (role) query = query.eq('role', role);
    if (status) query = query.eq('membership_status', status);
    if (search) {
      query = query.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,student_id.ilike.%${search}%,faculty_id.ilike.%${search}%`);
    }

    query = query.order('created_at', { ascending: false })
      .range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    res.json({ users: data, total: count, page: parseInt(page), totalPages: Math.ceil(count / parseInt(limit)) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// Get user by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    if (req.user.profile.role !== 'admin' && req.user.id !== req.params.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const { data, error } = await supabaseAdmin.from('profiles').select('*').eq('id', req.params.id).single();
    if (error || !data) return res.status(404).json({ error: 'User not found' });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// Update user (admin or self)
router.put('/:id', authenticate, async (req, res) => {
  try {
    const isAdmin = req.user.profile.role === 'admin';
    const isSelf = req.user.id === req.params.id;
    if (!isAdmin && !isSelf) return res.status(403).json({ error: 'Forbidden' });

    const full_name = req.body.full_name || req.body.fullName;
    const phone = req.body.phone;
    const department = req.body.department;
    const avatar_url = req.body.avatar_url || req.body.avatarUrl;

    const updates = { updated_at: new Date().toISOString() };
    if (full_name) updates.full_name = full_name.trim();
    if (phone !== undefined) updates.phone = phone?.trim() || null;
    if (department !== undefined) updates.department = department?.trim() || null;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;

    // Admin-only fields
    if (isAdmin) {
      const role = req.body.role;
      const membership_status = req.body.membership_status || req.body.membershipStatus;
      const max_books = req.body.max_books ?? req.body.maxBooks;
      const max_loan_days = req.body.max_loan_days ?? req.body.maxLoanDays;
      const max_renewals = req.body.max_renewals ?? req.body.maxRenewals;
      const fine_exempt = req.body.fine_exempt ?? req.body.fineExempt;
      const student_id = req.body.student_id || req.body.studentId;
      const faculty_id = req.body.faculty_id || req.body.facultyId;

      if (role) updates.role = role;
      if (membership_status) updates.membership_status = membership_status;
      if (max_books !== undefined) updates.max_books = max_books;
      if (max_loan_days !== undefined) updates.max_loan_days = max_loan_days;
      if (max_renewals !== undefined) updates.max_renewals = max_renewals;
      if (fine_exempt !== undefined) updates.fine_exempt = fine_exempt;
      if (student_id !== undefined) updates.student_id = student_id?.trim() || null;
      if (faculty_id !== undefined) updates.faculty_id = faculty_id?.trim() || null;
    }

    const { data, error } = await supabaseAdmin.from('profiles')
      .update(updates).eq('id', req.params.id).select().single();
    if (error) throw error;

    await createAuditLog(req.user.id, 'user_updated', 'user', req.params.id, updates, req.ip);
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// Delete user (admin only, soft delete by suspension)
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { count } = await supabaseAdmin.from('loans')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', req.params.id).eq('status', 'active');

    if (count > 0) {
      return res.status(400).json({ error: 'Cannot delete user with active loans. Suspend instead.' });
    }

    await supabaseAdmin.from('profiles')
      .update({ membership_status: 'suspended', updated_at: new Date().toISOString() })
      .eq('id', req.params.id);

    await createAuditLog(req.user.id, 'user_suspended', 'user', req.params.id, {}, req.ip);
    res.json({ message: 'User suspended successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Admin: create user account
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const email = req.body.email;
    const password = req.body.password;
    const fullName = req.body.fullName || req.body.full_name;
    const role = req.body.role || 'student';
    const phone = req.body.phone;
    const department = req.body.department;
    const studentId = req.body.studentId || req.body.student_id;
    const facultyId = req.body.facultyId || req.body.faculty_id;

    if (!email || !password || !fullName || !role) {
      return res.status(400).json({ error: 'Required fields missing' });
    }

    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, role },
    });
    if (error) return res.status(400).json({ error: error.message });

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

    await createAuditLog(req.user.id, 'user_created_by_admin', 'user', data.user.id, { email, role }, req.ip);
    res.status(201).json({ message: 'User created', userId: data.user.id });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create user' });
  }
});

export default router;
