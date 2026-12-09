import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

// Get report data
router.get('/overview', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { from, to } = req.query;
    const fromDate = from || new Date(Date.now() - 30 * 24 * 3600000).toISOString();
    const toDate = to || new Date().toISOString();

    const [
      { data: loans },
      { data: fines },
      { data: returns },
    ] = await Promise.all([
      supabaseAdmin.from('loans').select('id, issue_date, status, book:books(resource_type)')
        .gte('issue_date', fromDate).lte('issue_date', toDate),
      supabaseAdmin.from('fines').select('id, amount, status, reason, created_at')
        .gte('created_at', fromDate).lte('created_at', toDate),
      supabaseAdmin.from('loans').select('id, return_date, status')
        .not('return_date', 'is', null)
        .gte('return_date', fromDate).lte('return_date', toDate),
    ]);

    // Loans by day
    const loansByDay = {};
    loans?.forEach(l => {
      const day = new Date(l.issue_date).toISOString().split('T')[0];
      loansByDay[day] = (loansByDay[day] || 0) + 1;
    });

    // Fines summary
    const finesSummary = {
      total: fines?.reduce((s, f) => s + parseFloat(f.amount), 0) || 0,
      byReason: {},
      byStatus: {},
    };
    fines?.forEach(f => {
      finesSummary.byReason[f.reason] = (finesSummary.byReason[f.reason] || 0) + 1;
      finesSummary.byStatus[f.status] = (finesSummary.byStatus[f.status] || 0) + 1;
    });

    // Query popular books and overdue loans
    const [
      { data: popularData },
      { data: overdueData },
    ] = await Promise.all([
      supabaseAdmin.from('loans').select('book:books(id, title, categories(name))').limit(50),
      supabaseAdmin.from('loans').select(`
        id, due_date, status, book:books(title), borrower:profiles!loans_user_id_fkey(full_name)
      `).in('status', ['overdue', 'active']).lt('due_date', new Date().toISOString()).limit(10),
    ]);

    // Aggregate popular books
    const bookBorrowCounts = {};
    popularData?.forEach(l => {
      if (l.book) {
        const id = l.book.id;
        if (!bookBorrowCounts[id]) {
          bookBorrowCounts[id] = {
            title: l.book.title,
            category: l.book.categories?.name || 'General',
            borrow_count: 0,
          };
        }
        bookBorrowCounts[id].borrow_count += 1;
      }
    });

    const popularBooks = Object.values(bookBorrowCounts)
      .sort((a, b) => b.borrow_count - a.borrow_count)
      .slice(0, 5);

    const overdueLoans = (overdueData || []).map(l => ({
      title: l.book?.title || 'Unknown Title',
      member_name: l.borrower?.full_name || 'Member',
      due_date: l.due_date,
    }));

    res.json({
      period: { from: fromDate, to: toDate },
      totalLoans: loans?.length || 0,
      totalReturns: returns?.length || 0,
      loansByDay,
      finesSummary,
      popularBooks,
      overdueLoans,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to generate report' });
  }
});

// Export CSV
router.get('/export/csv', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { type = 'loans' } = req.query;

    let data;
    if (type === 'loans') {
      const result = await supabaseAdmin.from('loans').select(`
        id, issue_date, due_date, return_date, status, renewals_used,
        book:books(title, isbn), borrower:profiles!loans_user_id_fkey(full_name, email)
      `).order('issue_date', { ascending: false }).limit(1000);
      data = result.data?.map(l => ({
        ID: l.id, Book: l.book?.title, ISBN: l.book?.isbn,
        Borrower: l.borrower?.full_name, Email: l.borrower?.email,
        'Issue Date': l.issue_date, 'Due Date': l.due_date,
        'Return Date': l.return_date || '', Status: l.status, Renewals: l.renewals_used,
      }));
    } else if (type === 'fines') {
      const result = await supabaseAdmin.from('fines').select(`
        id, amount, paid_amount, status, reason, created_at,
        user:profiles!fines_user_id_fkey(full_name, email)
      `).order('created_at', { ascending: false }).limit(1000);
      data = result.data?.map(f => ({
        ID: f.id, User: f.user?.full_name, Email: f.user?.email,
        Amount: f.amount, Paid: f.paid_amount, Status: f.status,
        Reason: f.reason, Date: f.created_at,
      }));
    } else if (type === 'books') {
      const result = await supabaseAdmin.from('books').select(`
        id, title, isbn, resource_type, total_copies, available_copies, publisher, publish_year,
        category:categories(name)
      `).eq('is_active', true).order('title').limit(1000);
      data = result.data?.map(b => ({
        ID: b.id, Title: b.title, ISBN: b.isbn || '', Type: b.resource_type,
        Category: b.category?.name || '', Publisher: b.publisher || '',
        Year: b.publish_year || '', 'Total Copies': b.total_copies, Available: b.available_copies,
      }));
    }

    if (!data?.length) return res.status(404).json({ error: 'No data to export' });

    const { Parser } = await import('json2csv');
    const parser = new Parser();
    const csv = parser.parse(data);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=${type}_report_${Date.now()}.csv`);
    res.send(csv);
  } catch (err) {
    console.error('CSV export error:', err);
    res.status(500).json({ error: 'Failed to export CSV' });
  }
});

// Export PDF
router.get('/export/pdf', authenticate, authorize('admin'), async (req, res) => {
  try {
    const { default: PDFDocument } = await import('pdfkit');
    const { type = 'loans' } = req.query;

    const doc = new PDFDocument({ margin: 50 });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=${type}_report_${Date.now()}.pdf`);
    doc.pipe(res);

    doc.fontSize(20).text('Library Management System', { align: 'center' });
    doc.fontSize(14).text(`${type.charAt(0).toUpperCase() + type.slice(1)} Report`, { align: 'center' });
    doc.fontSize(10).text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.moveDown(2);

    if (type === 'loans') {
      const { data: loans } = await supabaseAdmin.from('loans').select(`
        issue_date, due_date, return_date, status,
        book:books(title), borrower:profiles!loans_user_id_fkey(full_name)
      `).order('issue_date', { ascending: false }).limit(100);

      doc.fontSize(12).text('Loan Records', { underline: true });
      doc.moveDown();
      loans?.forEach((l, i) => {
        doc.fontSize(9).text(
          `${i + 1}. ${l.book?.title || 'N/A'} — ${l.borrower?.full_name || 'N/A'} | ` +
          `Status: ${l.status} | Due: ${new Date(l.due_date).toLocaleDateString()}`
        );
      });
    }

    doc.end();
  } catch (err) {
    console.error('PDF export error:', err);
    res.status(500).json({ error: 'Failed to export PDF' });
  }
});

export default router;
