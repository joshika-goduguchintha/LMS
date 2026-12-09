import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import {
  FiSearch,
  FiBook,
  FiFilter,
  FiBookmark,
  FiCheckCircle,
  FiClock,
  FiX,
  FiInfo,
  FiCheck,
} from 'react-icons/fi';

export default function BrowseBooks() {
  const { profile } = useAuth();
  const isFaculty = profile?.role === 'faculty';
  const myLoansPath = isFaculty ? '/faculty/loans' : '/student/loans';

  const [books, setBooks] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);
  const [reserving, setReserving] = useState(false);
  const [borrowing, setBorrowing] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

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
      setError(err.message || 'Failed to fetch catalog');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    loadBooks();
  };

  const handleBorrow = async (bookId) => {
    try {
      setBorrowing(true);
      setError('');
      setMessage('');
      const res = await api.borrowBook({ bookId });
      const dueFormatted = res.dueDate ? new Date(res.dueDate).toLocaleDateString() : '';
      const loanDaysText = res.loanDays ? `${res.loanDays} days` : (isFaculty ? '30 days' : '14 days');

      setMessage(`"${selectedBook?.title || 'Book'}" borrowed successfully! Return deadline: ${dueFormatted} (${loanDaysText}).`);

      // Update book copies locally in the catalog state
      setBooks((prevBooks) =>
        prevBooks.map((b) =>
          b.id === bookId
            ? { ...b, available_copies: Math.max(0, (b.available_copies ?? b.total_copies) - 1) }
            : b
        )
      );

      // Close the modal after a short delay
      setTimeout(() => {
        setSelectedBook(null);
      }, 1000);

      setTimeout(() => setMessage(''), 8000);
    } catch (err) {
      setError(err.message || 'Failed to borrow book');
    } finally {
      setBorrowing(false);
    }
  };

  const handleReserve = async (bookId) => {
    try {
      setReserving(true);
      setError('');
      await api.createReservation({ bookId });
      setMessage('Book reservation placed successfully! We will notify you when it becomes available.');
      setSelectedBook(null);
      setTimeout(() => setMessage(''), 5000);
    } catch (err) {
      setError(err.message || 'Failed to place reservation');
    } finally {
      setReserving(false);
    }
  };

  const handleSaveToWishlist = (book) => {
    try {
      const current = JSON.parse(localStorage.getItem('lms_reading_list') || '[]');
      if (!current.some((b) => b.id === book.id)) {
        current.push({
          id: book.id,
          title: book.title,
          isbn: book.isbn,
          category: book.categories?.name || book.category?.name || 'General',
        });
        localStorage.setItem('lms_reading_list', JSON.stringify(current));
        setMessage(`"${book.title}" added to your Reading Wishlist!`);
      } else {
        setMessage(`"${book.title}" is already in your Reading Wishlist.`);
      }
      setTimeout(() => setMessage(''), 4000);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700 }}>Library Catalog</h1>
        <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>
          Browse books, check real-time availability, borrow books instantly, or place reservations.
        </p>
      </div>

      {message && (
        <div className="alert alert-success" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <span>{message}</span>
          <Link
            to={myLoansPath}
            className="btn btn-sm btn-primary"
            style={{ padding: '4px 12px', fontSize: 13, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            View in My Loans →
          </Link>
        </div>
      )}
      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* Filter and Search Bar */}
      <div className="card" style={{ padding: 16, marginBottom: 28 }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <FiSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search by title, subject, ISBN, or author..."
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
              <option value="">All Subjects / Genres</option>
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

      {/* Book Grid */}
      {loading ? (
        <div className="loading-container">
          <div className="spinner"></div>
        </div>
      ) : books.length === 0 ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
          <FiBook style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
          <p>No books match your search criteria. Try a different keyword or category.</p>
        </div>
      ) : (
        <div className="grid grid-3" style={{ gap: 24 }}>
          {books.map((book) => {
            const available = book.available_copies ?? book.total_copies;
            const isAvailable = available > 0;

            return (
              <div
                key={book.id}
                className="card"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  transition: 'transform 0.2s, box-shadow 0.2s',
                  cursor: 'pointer',
                }}
                onClick={() => setSelectedBook(book)}
              >
                <div style={{ height: 140, background: 'linear-gradient(135deg, var(--primary-100), var(--primary-50))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <FiBook style={{ fontSize: 52, color: 'var(--primary-color)', opacity: 0.8 }} />
                </div>

                <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                    <span className="badge badge-info">{book.categories?.name || book.category?.name || 'General'}</span>
                    <span className={`badge ${isAvailable ? 'badge-success' : 'badge-error'}`}>
                      {isAvailable ? `${available} Available` : 'Reserved'}
                    </span>
                  </div>

                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--gray-900)', marginBottom: 6, lineHeight: 1.3 }}>
                    {book.title}
                  </h3>

                  <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 12 }}>
                    {book.publisher ? `${book.publisher} • ` : ''}
                    {book.publication_year || 'Recent edition'}
                  </p>

                  <p style={{ fontSize: 13, color: 'var(--gray-600)', lineClamp: 2, WebkitLineClamp: 2, display: '-webkit-box', WebkitBoxOrient: 'vertical', overflow: 'hidden', marginBottom: 16, flex: 1 }}>
                    {book.description || 'No summary available for this title.'}
                  </p>

                  <div style={{ borderTop: '1px solid var(--gray-100)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, color: 'var(--gray-500)' }}>
                    <span>Shelf: {book.shelf_location || 'General'}</span>
                    <span style={{ color: 'var(--primary-color)', fontWeight: 600 }}>
                      {isAvailable ? 'Select & Borrow →' : 'View Details →'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Book Detail Modal */}
      {selectedBook && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="card" style={{ width: '100%', maxWidth: 540, padding: 28, position: 'relative' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
              <div>
                <span className="badge badge-info" style={{ marginBottom: 8 }}>
                  {selectedBook.categories?.name || selectedBook.category?.name || 'Catalog'}
                </span>
                <h2 style={{ fontSize: 20, fontWeight: 700, color: 'var(--gray-900)' }}>
                  {selectedBook.title}
                </h2>
              </div>
              <button
                onClick={() => setSelectedBook(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--gray-500)' }}
              >
                <FiX />
              </button>
            </div>

            <div style={{ background: 'var(--gray-50)', padding: 16, borderRadius: 8, marginBottom: 16 }}>
              <div className="grid grid-2" style={{ gap: 10, fontSize: 13 }}>
                <div><strong>ISBN:</strong> {selectedBook.isbn || 'N/A'}</div>
                <div><strong>Publisher:</strong> {selectedBook.publisher || 'N/A'}</div>
                <div><strong>Year:</strong> {selectedBook.publication_year || 'N/A'}</div>
                <div><strong>Shelf Location:</strong> {selectedBook.shelf_location || 'General Stacks'}</div>
                <div>
                  <strong>Availability:</strong>{' '}
                  <span style={{ fontWeight: 600, color: (selectedBook.available_copies ?? selectedBook.total_copies) > 0 ? 'var(--success-color)' : 'var(--error-color)' }}>
                    {selectedBook.available_copies ?? selectedBook.total_copies} of {selectedBook.total_copies} copies
                  </span>
                </div>
                <div>
                  <strong>Borrow Duration:</strong>{' '}
                  <span style={{ fontWeight: 600, color: 'var(--primary-color)' }}>
                    {isFaculty ? '30 Days (Faculty Privilege)' : '14 Days'}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: 20 }}>
              <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 6 }}>Synopsis</h4>
              <p style={{ fontSize: 14, color: 'var(--gray-600)', lineHeight: 1.6 }}>
                {selectedBook.description || 'No detailed description provided.'}
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => handleSaveToWishlist(selectedBook)}
                className="btn btn-secondary"
              >
                <FiBookmark /> Bookmark
              </button>

              <button onClick={() => setSelectedBook(null)} className="btn btn-secondary">
                Close
              </button>

              {(selectedBook.available_copies ?? selectedBook.total_copies) === 0 ? (
                <button
                  type="button"
                  onClick={() => handleReserve(selectedBook.id)}
                  className="btn btn-primary"
                  disabled={reserving}
                >
                  <FiClock /> {reserving ? 'Reserving...' : 'Place Hold Reservation'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleBorrow(selectedBook.id)}
                  className="btn btn-primary"
                  disabled={borrowing}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                >
                  <FiCheckCircle />
                  {borrowing ? 'Processing Borrow...' : 'Borrow Book'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

