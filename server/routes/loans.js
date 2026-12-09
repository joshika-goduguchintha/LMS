import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { createAuditLog } from '../utils/audit.js';

const router = Router();

// Get loans (admin: all, user: own)
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, user_id, userId, page = 1, limit = 50 } = req.query;
    const targetUserId = user_id || userId;
    const isAdmin = req.user.profile.role === 'admin';
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('loans').select(`
      *,
      book:books(id, title, isbn, resource_type, cover_url, categories(name)),
      borrower:profiles!loans_user_id_fkey(id, full_name, email, student_id, faculty_id, role),
      issuer:profiles!loans_issued_by_fkey(id, full_name)
    `, { count: 'exact' });

    if (!isAdmin) {
      query = query.eq('user_id', req.user.id);
    } else if (targetUserId) {
      query = query.eq('user_id', targetUserId);
    }

    if (status) {
      if (status === 'borrowed' || status === 'active') {
        query = query.in('status', ['active', 'borrowed']);
      } else {
        query = query.eq('status', status);
      }
    }

    query = query.order('created_at', { ascending: false })
      .range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const normalizedLoans = (data || []).map((loan) => ({
      ...loan,
      book: loan.book,
      books: loan.book,
      borrower: loan.borrower,
      profiles: loan.borrower,
      issued_date: loan.issue_date || loan.created_at,
      due_date: loan.due_date,
    }));

    res.json({
      loans: normalizedLoans,
      total: count || normalizedLoans.length,
      page: parseInt(page),
      totalPages: Math.ceil((count || normalizedLoans.length) / parseInt(limit)),
    });
  } catch (err) {
    console.error('Loans fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch loans' });
  }
});

// Borrow book (students, faculty, and members)
router.post('/borrow', authenticate, async (req, res) => {
  try {
    const book_id = req.body.bookId || req.body.book_id;
    const user_id = req.user.id;

    if (!book_id) {
      return res.status(400).json({ error: 'Book ID is required' });
    }

    // Get user's profile
    const { data: profile, error: profError } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email, role, max_loan_days, max_books, membership_status')
      .eq('id', user_id)
      .single();

    if (profError || !profile) {
      return res.status(404).json({ error: 'User profile not found' });
    }

    if (profile.membership_status && profile.membership_status !== 'active') {
      return res.status(403).json({ error: 'Your account is currently not active. Please contact library administration.' });
    }

    // Check if book exists and is available
    const { data: book, error: bookError } = await supabaseAdmin
      .from('books')
      .select('id, title, available_copies, total_copies, is_active')
      .eq('id', book_id)
      .single();

    if (bookError || !book) {
      return res.status(404).json({ error: 'Book not found' });
    }

    if (book.is_active === false) {
      return res.status(400).json({ error: 'This title is currently not available for circulation.' });
    }

    const availableCopies = book.available_copies ?? book.total_copies ?? 0;
    if (availableCopies <= 0) {
      return res.status(400).json({ error: 'All copies are currently checked out. You can place a hold reservation instead.' });
    }

    // Check if user already has an active loan for this book
    const { data: existingLoan } = await supabaseAdmin
      .from('loans')
      .select('id')
      .eq('book_id', book_id)
      .eq('user_id', user_id)
      .in('status', ['active', 'borrowed'])
      .maybeSingle();

    if (existingLoan) {
      return res.status(400).json({ error: 'You have already borrowed this book and have not returned it yet.' });
    }

    // Check borrowing limit
    const { count: currentLoans } = await supabaseAdmin
      .from('loans')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', user_id)
      .in('status', ['active', 'borrowed']);

    const isFaculty = profile.role === 'faculty';
    let maxBooksAllowed = profile.max_books;
    if (!maxBooksAllowed) {
      const settingKey = isFaculty ? 'faculty_max_loans' : 'student_max_loans';
      const { data: settingData } = await supabaseAdmin
        .from('system_settings')
        .select('value')
        .eq('key', settingKey)
        .maybeSingle();
      maxBooksAllowed = settingData?.value ? parseInt(settingData.value, 10) : (isFaculty ? 10 : 3);
    }

    if ((currentLoans || 0) >= maxBooksAllowed) {
      return res.status(400).json({
        error: `Borrowing limit reached (${maxBooksAllowed} books). Please return a borrowed book before borrowing another.`
      });
    }

    // Calculate due date
    let loanDays = profile.max_loan_days;
    if (!loanDays) {
      const settingKey = isFaculty ? 'faculty_loan_days' : 'student_loan_days';
      const { data: settingData } = await supabaseAdmin
        .from('system_settings')
        .select('value')
        .eq('key', settingKey)
        .maybeSingle();
      loanDays = settingData?.value ? parseInt(settingData.value, 10) : (isFaculty ? 30 : 14);
    }

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + loanDays);

    let loanId;
    const { data: rpcLoanId, error: rpcError } = await supabaseAdmin.rpc('issue_book', {
      p_book_id: book_id,
      p_user_id: user_id,
      p_issued_by: user_id,
      p_due_date: dueDate.toISOString(),
    });

    if (!rpcError && rpcLoanId) {
      loanId = rpcLoanId;
    } else {
      if (rpcError && (rpcError.message?.includes('limit') || rpcError.message?.includes('No copies') || rpcError.message?.includes('not found'))) {
        return res.status(400).json({ error: rpcError.message });
      }

      // Fallback direct insert
      const { data: directLoan, error: directError } = await supabaseAdmin.from('loans').insert({
        book_id,
        user_id,
        issued_by: user_id,
        due_date: dueDate.toISOString(),
        status: 'active',
      }).select().single();

      if (directError) {
        return res.status(400).json({ error: directError.message });
      }

      loanId = directLoan.id;

      if (book.available_copies > 0) {
        await supabaseAdmin
          .from('books')
          .update({
            available_copies: book.available_copies - 1,
            updated_at: new Date().toISOString(),
          })
          .eq('id', book_id);
      }
    }

    // Fulfill any active reservation
    await supabaseAdmin
      .from('reservations')
      .update({ status: 'fulfilled', updated_at: new Date().toISOString() })
      .eq('book_id', book_id)
      .eq('user_id', user_id)
      .in('status', ['pending', 'ready']);

    // Send in-app notification
    await supabaseAdmin.from('notifications').insert({
      user_id,
      title: 'Book Borrowed Successfully',
      message: `"${book.title}" has been issued to you. Please return by ${dueDate.toLocaleDateString()}.`,
      type: 'info',
    });

    await createAuditLog(user_id, 'book_borrowed', 'loan', loanId, { book_id, due_date: dueDate }, req.ip);

    res.status(201).json({
      message: 'Book borrowed successfully',
      loanId,
      dueDate,
      loanDays,
      title: book.title,
    });
  } catch (err) {
    console.error('Borrow error:', err);
    res.status(500).json({ error: 'Failed to borrow book' });
  }
});

// Issue book (admin only)
router.post('/issue', authenticate, authorize('admin'), async (req, res) => {
  try {
    const book_id = req.body.bookId || req.body.book_id;
    const user_id = req.body.userId || req.body.user_id;
    const specifiedDueDate = req.body.dueDate || req.body.due_date;
    const due_days = req.body.dueDays || req.body.due_days;

    if (!book_id || !user_id) {
      return res.status(400).json({ error: 'Book ID and User ID are required' });
    }

    // Get user's loan days setting
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('max_loan_days, membership_status')
      .eq('id', user_id)
      .single();

    if (!profile) return res.status(404).json({ error: 'User not found' });
    if (profile.membership_status !== 'active') return res.status(400).json({ error: 'User account is not active' });

    let finalDueDate;
    if (specifiedDueDate) {
      finalDueDate = new Date(specifiedDueDate);
    } else {
      const loanDays = due_days || profile.max_loan_days || 14;
      finalDueDate = new Date();
      finalDueDate.setDate(finalDueDate.getDate() + loanDays);
    }

    const { data: loanId, error } = await supabaseAdmin.rpc('issue_book', {
      p_book_id: book_id,
      p_user_id: user_id,
      p_issued_by: req.user.id,
      p_due_date: finalDueDate.toISOString(),
    });

    if (error) {
      // Fallback in case stored procedure is not installed: direct insert
      console.warn('issue_book RPC error, executing fallback direct insert:', error.message);
      const { data: directLoan, error: directError } = await supabaseAdmin.from('loans').insert({
        book_id,
        user_id,
        issued_by: req.user.id,
        due_date: finalDueDate.toISOString(),
        status: 'active',
      }).select().single();

      if (directError) return res.status(400).json({ error: directError.message });

      // Decrement available copies
      const { data: b } = await supabaseAdmin.from('books').select('available_copies').eq('id', book_id).single();
      if (b && b.available_copies > 0) {
        await supabaseAdmin.from('books').update({ available_copies: b.available_copies - 1 }).eq('id', book_id);
      }

      return res.status(201).json({ loanId: directLoan.id, dueDate: finalDueDate });
    }

    // Create notification
    const { data: book } = await supabaseAdmin.from('books').select('title').eq('id', book_id).single();
    await supabaseAdmin.from('notifications').insert({
      user_id,
      title: 'Book Issued',
      message: `"${book?.title || 'Book'}" has been issued to you. Due: ${finalDueDate.toLocaleDateString()}`,
      type: 'info',
    });

    await createAuditLog(req.user.id, 'book_issued', 'loan', loanId, { book_id, user_id }, req.ip);
    res.status(201).json({ loanId, dueDate: finalDueDate });
  } catch (err) {
    console.error('Issue error:', err);
    res.status(500).json({ error: 'Failed to issue book' });
  }
});

// Return book (admin only)
router.post('/return', authenticate, authorize('admin'), async (req, res) => {
  try {
    const loan_id = req.body.loanId || req.body.loan_id;
    const returnStatus = req.body.status || req.body.returnStatus || 'returned';
    const notes = req.body.notes;

    if (!loan_id) return res.status(400).json({ error: 'Loan ID is required' });

    const { error } = await supabaseAdmin.rpc('return_book', {
      p_loan_id: loan_id,
      p_status: returnStatus,
      p_notes: notes || null,
    });

    if (error) {
      console.warn('return_book RPC error, executing fallback direct return:', error.message);
      // Fallback direct return update
      await supabaseAdmin.from('loans').update({
        status: returnStatus,
        return_date: new Date().toISOString(),
        notes: notes || null,
        updated_at: new Date().toISOString(),
      }).eq('id', loan_id);

      const { data: directLoan } = await supabaseAdmin.from('loans').select('book_id').eq('id', loan_id).single();
      if (directLoan && returnStatus !== 'lost') {
        const { data: b } = await supabaseAdmin.from('books').select('available_copies, total_copies').eq('id', directLoan.book_id).single();
        if (b && b.available_copies < b.total_copies) {
          await supabaseAdmin.from('books').update({ available_copies: b.available_copies + 1 }).eq('id', directLoan.book_id);
        }
      }
    }

    // Get loan details for notification and fine calculation
    const { data: loan } = await supabaseAdmin.from('loans').select(`
      *, book:books(title, id)
    `).eq('id', loan_id).single();

    let fineGenerated = 0;
    if (loan) {
      // Check if user is fine exempt (e.g. faculty)
      const { data: borrowerProfile } = await supabaseAdmin
        .from('profiles')
        .select('fine_exempt, role')
        .eq('id', loan.user_id)
        .single();

      const isExempt = borrowerProfile?.fine_exempt || borrowerProfile?.role === 'faculty';

      // Calculate overdue fine if applicable and borrower is not exempt
      if (!isExempt && new Date(loan.due_date) < new Date() && returnStatus === 'returned') {
        const diffMs = new Date() - new Date(loan.due_date);
        const daysOverdue = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
        fineGenerated = daysOverdue * 1.0;

        await supabaseAdmin.from('fines').insert({
          loan_id,
          user_id: loan.user_id,
          amount: fineGenerated,
          reason: 'overdue',
          status: 'unpaid',
        });
      }

      // Notification
      await supabaseAdmin.from('notifications').insert({
        user_id: loan.user_id,
        title: returnStatus === 'returned' ? 'Book Returned' : `Book Marked as ${returnStatus}`,
        message: `"${loan.book?.title || 'Book'}" has been ${returnStatus}.`,
        type: returnStatus === 'returned' ? 'success' : 'warning',
      });
    }

    await createAuditLog(req.user.id, 'book_returned', 'loan', loan_id, { status: returnStatus }, req.ip);
    res.json({ message: 'Book returned successfully', fineAmount: fineGenerated });
  } catch (err) {
    console.error('Return error:', err);
    res.status(500).json({ error: 'Failed to return book' });
  }
});

// Renew loan
router.post('/renew', authenticate, async (req, res) => {
  try {
    const loan_id = req.body.loanId || req.body.loan_id;
    if (!loan_id) return res.status(400).json({ error: 'Loan ID is required' });

    const { data: loan } = await supabaseAdmin.from('loans').select(`
      *, borrower:profiles!loans_user_id_fkey(max_renewals, max_loan_days)
    `).eq('id', loan_id).single();

    if (!loan) return res.status(404).json({ error: 'Loan not found' });

    // Only the borrower or admin can renew
    const isAdmin = req.user.profile.role === 'admin';
    if (!isAdmin && loan.user_id !== req.user.id) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    if (loan.status !== 'active' && loan.status !== 'overdue' && loan.status !== 'borrowed') {
      return res.status(400).json({ error: 'Only active loans can be renewed' });
    }

    const maxRenewals = loan.borrower?.max_renewals || 2;
    if ((loan.renewals_used || 0) >= maxRenewals) {
      return res.status(400).json({ error: `Maximum renewals (${maxRenewals}) reached` });
    }

    const loanDays = loan.borrower?.max_loan_days || 14;
    const newDueDate = new Date();
    newDueDate.setDate(newDueDate.getDate() + loanDays);

    await supabaseAdmin.from('loans').update({
      due_date: newDueDate.toISOString(),
      renewals_used: (loan.renewals_used || 0) + 1,
      status: 'active',
      updated_at: new Date().toISOString(),
    }).eq('id', loan_id);

    await createAuditLog(req.user.id, 'loan_renewed', 'loan', loan_id, { newDueDate }, req.ip);
    res.json({ message: 'Loan renewed successfully', newDueDate });
  } catch (err) {
    console.error('Renew error:', err);
    res.status(500).json({ error: 'Failed to renew loan' });
  }
});

// Dashboard stats (admin)
router.get('/stats/dashboard', authenticate, authorize('admin'), async (req, res) => {
  try {
    try { await supabaseAdmin.rpc('calculate_overdue_fines'); } catch {}

    const [
      { count: totalBooks },
      { count: totalUsers },
      { count: activeLoans },
      { count: overdueLoans },
      { count: pendingReservations },
      { data: unpaidFinesData },
      { data: recentLoans },
      { data: booksByType },
    ] = await Promise.all([
      supabaseAdmin.from('books').select('*', { count: 'exact', head: true }).eq('is_active', true),
      supabaseAdmin.from('profiles').select('*', { count: 'exact', head: true }),
      supabaseAdmin.from('loans').select('*', { count: 'exact', head: true }).in('status', ['active', 'borrowed']),
      supabaseAdmin.from('loans').select('*', { count: 'exact', head: true }).eq('status', 'overdue'),
      supabaseAdmin.from('reservations').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
      supabaseAdmin.from('fines').select('amount').in('status', ['unpaid', 'partial']),
      supabaseAdmin.from('loans').select(`
        *, book:books(title), borrower:profiles!loans_user_id_fkey(full_name, email, role)
      `).order('created_at', { ascending: false }).limit(10),
      supabaseAdmin.from('books').select('resource_type').eq('is_active', true),
    ]);

    const unpaidFinesTotal = unpaidFinesData?.reduce((sum, f) => sum + parseFloat(f.amount || 0), 0) || 0;

    res.json({
      totalBooks: totalBooks || 0,
      totalUsers: totalUsers || 0,
      activeLoans: activeLoans || 0,
      overdueLoans: overdueLoans || 0,
      pendingReservations: pendingReservations || 0,
      pendingFines: unpaidFinesTotal,
      unpaidFinesTotal,
      recentLoans: recentLoans || [],
    });
  } catch (err) {
    console.error('Dashboard stats error:', err);
    res.status(500).json({ error: 'Failed to fetch dashboard stats' });
  }
});

// User dashboard stats
router.get('/stats/user', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;

    const [
      { data: activeLoans },
      { data: overdueLoans },
      { data: unpaidFines },
      { data: reservations },
    ] = await Promise.all([
      supabaseAdmin.from('loans').select(`*, book:books(id, title, cover_url)`).eq('user_id', userId).in('status', ['active', 'borrowed']),
      supabaseAdmin.from('loans').select(`*, book:books(id, title, cover_url)`).eq('user_id', userId).eq('status', 'overdue'),
      supabaseAdmin.from('fines').select('*').eq('user_id', userId).in('status', ['unpaid', 'partial']),
      supabaseAdmin.from('reservations').select(`*, book:books(id, title)`).eq('user_id', userId).in('status', ['pending', 'ready']),
    ]);

    const totalFines = unpaidFines?.reduce((sum, f) => sum + parseFloat(f.amount || 0) - parseFloat(f.paid_amount || 0), 0) || 0;

    res.json({
      activeLoans: activeLoans?.length || 0,
      activeLoansList: activeLoans || [],
      dueSoon: overdueLoans?.length || 0,
      pendingFines: totalFines,
      totalFinesOwed: totalFines,
      activeReservations: reservations?.length || 0,
      reservationsList: reservations || [],
    });
  } catch (err) {
    console.error('User stats error:', err);
    res.status(500).json({ error: 'Failed to fetch user stats' });
  }
});

export default router;
