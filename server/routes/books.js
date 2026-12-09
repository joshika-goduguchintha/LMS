import { Router } from 'express';
import { supabaseAdmin } from '../services/supabase.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { createAuditLog } from '../utils/audit.js';

const router = Router();

// Get all books (with search, filter, pagination)
router.get('/', async (req, res) => {
  try {
    const { search, category, type, page = 1, limit = 20, sort = 'title', order = 'asc' } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let query = supabaseAdmin.from('books').select(`
      *,
      category:categories(id, name),
      book_authors(author:authors(id, name))
    `, { count: 'exact' }).eq('is_active', true);

    if (search) {
      query = query.or(`title.ilike.%${search}%,isbn.ilike.%${search}%`);
    }
    if (category) query = query.eq('category_id', category);
    if (type) query = query.eq('resource_type', type);

    query = query.order(sort, { ascending: order === 'asc' })
      .range(offset, offset + parseInt(limit) - 1);

    const { data, error, count } = await query;
    if (error) throw error;

    const normalizedBooks = (data || []).map((b) => ({
      ...b,
      category: b.category,
      categories: b.category,
      shelf_location: b.location,
      publication_year: b.publish_year,
    }));

    res.json({
      books: normalizedBooks,
      total: count || normalizedBooks.length,
      page: parseInt(page),
      totalPages: Math.ceil((count || normalizedBooks.length) / parseInt(limit)),
    });
  } catch (err) {
    console.error('Books fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch books' });
  }
});

// Get single book
router.get('/:id', async (req, res) => {
  try {
    const { data, error } = await supabaseAdmin.from('books').select(`
      *,
      category:categories(id, name),
      book_authors(author:authors(id, name))
    `).eq('id', req.params.id).single();

    if (error || !data) return res.status(404).json({ error: 'Book not found' });

    res.json({
      ...data,
      category: data.category,
      categories: data.category,
      shelf_location: data.location,
      publication_year: data.publish_year,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch book' });
  }
});

// Create book (admin only)
router.post('/', authenticate, authorize('admin'), async (req, res) => {
  try {
    const title = req.body.title;
    const isbn = req.body.isbn;
    const resource_type = req.body.resource_type || req.body.resourceType || 'book';
    const category_id = req.body.category_id || req.body.categoryId || null;
    const publisher = req.body.publisher;
    const publish_year = req.body.publish_year || req.body.publicationYear;
    const edition = req.body.edition;
    const description = req.body.description;
    const cover_url = req.body.cover_url || req.body.coverUrl;
    const total_copies = req.body.total_copies ?? req.body.totalCopies ?? 1;
    const location = req.body.location || req.body.shelfLocation;
    const author_ids = req.body.author_ids || req.body.authorIds;

    if (!title) return res.status(400).json({ error: 'Title is required' });

    const copies = parseInt(total_copies) || 1;
    const { data: book, error } = await supabaseAdmin.from('books').insert({
      title,
      isbn: isbn?.trim() || null,
      resource_type,
      category_id: category_id || null,
      publisher: publisher?.trim() || null,
      publish_year: publish_year ? parseInt(publish_year) : null,
      edition: edition || null,
      description: description || null,
      cover_url: cover_url || null,
      total_copies: copies,
      available_copies: copies,
      location: location || null,
    }).select().single();

    if (error) {
      if (error.code === '23505') return res.status(400).json({ error: 'A book with this ISBN already exists' });
      throw error;
    }

    // Link authors
    if (author_ids?.length) {
      await supabaseAdmin.from('book_authors').insert(
        author_ids.map(aid => ({ book_id: book.id, author_id: aid }))
      );
    }

    await createAuditLog(req.user.id, 'book_created', 'book', book.id, { title }, req.ip);
    res.status(201).json(book);
  } catch (err) {
    console.error('Book create error:', err);
    res.status(500).json({ error: 'Failed to create book' });
  }
});

// Update book (admin only)
router.put('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    const title = req.body.title;
    const isbn = req.body.isbn;
    const resource_type = req.body.resource_type || req.body.resourceType;
    const category_id = req.body.category_id || req.body.categoryId;
    const publisher = req.body.publisher;
    const publish_year = req.body.publish_year || req.body.publicationYear;
    const edition = req.body.edition;
    const description = req.body.description;
    const cover_url = req.body.cover_url || req.body.coverUrl;
    const total_copies = req.body.total_copies ?? req.body.totalCopies;
    const location = req.body.location || req.body.shelfLocation;
    const is_active = req.body.is_active ?? req.body.isActive;

    const updates = { updated_at: new Date().toISOString() };
    if (title !== undefined) updates.title = title;
    if (isbn !== undefined) updates.isbn = isbn ? isbn.trim() : null;
    if (resource_type !== undefined) updates.resource_type = resource_type;
    if (category_id !== undefined) updates.category_id = category_id || null;
    if (publisher !== undefined) updates.publisher = publisher;
    if (publish_year !== undefined) updates.publish_year = publish_year ? parseInt(publish_year) : null;
    if (edition !== undefined) updates.edition = edition;
    if (description !== undefined) updates.description = description;
    if (cover_url !== undefined) updates.cover_url = cover_url;
    if (location !== undefined) updates.location = location;
    if (total_copies !== undefined) {
      updates.total_copies = parseInt(total_copies) || 1;
      updates.available_copies = parseInt(total_copies) || 1;
    }
    if (is_active !== undefined) updates.is_active = is_active;

    if (total_copies !== undefined) {
      const { data: current } = await supabaseAdmin.from('books').select('total_copies, available_copies').eq('id', req.params.id).single();
      if (current) {
        const diff = parseInt(total_copies) - current.total_copies;
        updates.total_copies = parseInt(total_copies);
        updates.available_copies = Math.max(0, current.available_copies + diff);
      }
    }

    const { data, error } = await supabaseAdmin.from('books')
      .update(updates)
      .eq('id', req.params.id)
      .select().single();

    if (error) throw error;

    // Update authors
    if (author_ids !== undefined) {
      await supabaseAdmin.from('book_authors').delete().eq('book_id', req.params.id);
      if (author_ids.length) {
        await supabaseAdmin.from('book_authors').insert(
          author_ids.map(aid => ({ book_id: req.params.id, author_id: aid }))
        );
      }
    }

    await createAuditLog(req.user.id, 'book_updated', 'book', req.params.id, updates, req.ip);
    res.json(data);
  } catch (err) {
    console.error('Book update error:', err);
    res.status(500).json({ error: 'Failed to update book' });
  }
});

// Delete book (admin only)
router.delete('/:id', authenticate, authorize('admin'), async (req, res) => {
  try {
    // Check for active loans
    const { count } = await supabaseAdmin.from('loans')
      .select('*', { count: 'exact', head: true })
      .eq('book_id', req.params.id)
      .eq('status', 'active');

    if (count > 0) {
      return res.status(400).json({ error: 'Cannot delete a book with active loans' });
    }

    const { error } = await supabaseAdmin.from('books')
      .update({ is_active: false, updated_at: new Date().toISOString() })
      .eq('id', req.params.id);

    if (error) throw error;

    await createAuditLog(req.user.id, 'book_deleted', 'book', req.params.id, {}, req.ip);
    res.json({ message: 'Book deleted successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete book' });
  }
});

export default router;
