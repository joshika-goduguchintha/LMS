import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiBook,
  FiPlus,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiFilter,
  FiX,
  FiCheck,
} from 'react-icons/fi';

export default function ManageBooks() {
  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingBook, setEditingBook] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    isbn: '',
    categoryId: '',
    totalCopies: 1,
    publisher: '',
    publicationYear: new Date().getFullYear(),
    shelfLocation: '',
    description: '',
  });

  useEffect(() => {
    loadCategories();
    loadBooks();
  }, [selectedCategory]);

  const loadCategories = async () => {
    try {
      const data = await api.getCategories();
      setCategories(data.categories || []);
    } catch (err) {
      console.error(err);
    }
  };

  const loadBooks = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (selectedCategory) params.category = selectedCategory;

      const data = await api.getBooks(params);
      setBooks(data.books || []);
    } catch (err) {
      setError(err.message || 'Failed to fetch books');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadBooks();
  };

  const openCreateModal = () => {
    setEditingBook(null);
    setFormData({
      title: '',
      isbn: '',
      categoryId: categories[0]?.id || '',
      totalCopies: 1,
      publisher: '',
      publicationYear: new Date().getFullYear(),
      shelfLocation: '',
      description: '',
    });
    setShowModal(true);
    setError('');
  };

  const openEditModal = (book) => {
    setEditingBook(book);
    setFormData({
      title: book.title || '',
      isbn: book.isbn || '',
      categoryId: book.category_id || '',
      totalCopies: book.total_copies || 1,
      publisher: book.publisher || '',
      publicationYear: book.publication_year || '',
      shelfLocation: book.shelf_location || '',
      description: book.description || '',
    });
    setShowModal(true);
    setError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingBook) {
        await api.updateBook(editingBook.id, formData);
        setSuccess('Book updated successfully');
      } else {
        await api.createBook(formData);
        setSuccess('Book created successfully');
      }
      setShowModal(false);
      loadBooks();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to save book');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this book?')) return;
    try {
      await api.deleteBook(id);
      setSuccess('Book deleted successfully');
      loadBooks();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete book');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Book Management</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Add, update, and manage cataloged books and inventory.</p>
        </div>
        <button onClick={openCreateModal} className="btn btn-primary">
          <FiPlus /> Add New Book
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: 16, marginBottom: 24 }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <FiSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search by title, ISBN, or author..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: 40 }}
            />
          </div>
          <div style={{ minWidth: 180 }}>
            <select
              className="form-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-secondary">
            <FiFilter /> Filter
          </button>
        </form>
      </div>

      {/* Books Table */}
      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : books.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiBook style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No books found matching your criteria.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Title & Details</th>
                  <th>Category</th>
                  <th>ISBN</th>
                  <th>Shelf Location</th>
                  <th>Availability</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {books.map((book) => {
                  const available = book.available_copies ?? book.total_copies;
                  return (
                    <tr key={book.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>{book.title}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>
                          {book.publisher ? `${book.publisher} • ` : ''}
                          {book.publication_year || ''}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-info">{book.categories?.name || book.category?.name || 'General'}</span>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{book.isbn || '—'}</td>
                      <td>{book.shelf_location || 'General Stacks'}</td>
                      <td>
                        <span className={`badge ${available > 0 ? 'badge-success' : 'badge-error'}`}>
                          {available} / {book.total_copies} Copies
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => openEditModal(book)}
                            className="btn btn-sm btn-secondary"
                            title="Edit Book"
                          >
                            <FiEdit2 />
                          </button>
                          <button
                            onClick={() => handleDelete(book.id)}
                            className="btn btn-sm btn-error"
                            title="Delete Book"
                          >
                            <FiTrash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Dialog for Add / Edit */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="card" style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', overflowY: 'auto', padding: 28, position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingBook ? 'Edit Book Record' : 'Add New Book'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--gray-500)' }}
              >
                <FiX />
              </button>
            </div>

            {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

            <form onSubmit={handleFormSubmit}>
              <div className="form-group">
                <label className="form-label">Book Title *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Introduction to Algorithms"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-2" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">ISBN</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="978-3-16-148410-0"
                    value={formData.isbn}
                    onChange={(e) => setFormData({ ...formData, isbn: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Category</label>
                  <select
                    className="form-select"
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-3" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Total Copies</label>
                  <input
                    type="number"
                    className="form-input"
                    min="1"
                    value={formData.totalCopies}
                    onChange={(e) => setFormData({ ...formData, totalCopies: parseInt(e.target.value) || 1 })}
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Year</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="2024"
                    value={formData.publicationYear}
                    onChange={(e) => setFormData({ ...formData, publicationYear: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Shelf Location</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. A-12"
                    value={formData.shelfLocation}
                    onChange={(e) => setFormData({ ...formData, shelfLocation: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Publisher</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. MIT Press"
                  value={formData.publisher}
                  onChange={(e) => setFormData({ ...formData, publisher: e.target.value })}
                />
              </div>

              <div className="form-group">
                <label className="form-label">Description / Synopsis</label>
                <textarea
                  className="form-textarea"
                  rows="3"
                  placeholder="Brief summary of the book content..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 24 }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  <FiCheck /> {editingBook ? 'Save Changes' : 'Create Book'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
