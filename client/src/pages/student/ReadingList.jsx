import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { api } from '../../services/api';
import { FiBookmark, FiBook, FiTrash2, FiExternalLink } from 'react-icons/fi';

export default function ReadingList() {
  const { profile } = useAuth();
  const catalogPath = profile?.role === 'faculty' ? '/faculty/books' : '/student/books';

  const [savedBooks, setSavedBooks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lms_reading_list') || '[]');
    } catch {
      return [];
    }
  });

  const removeBook = (id) => {
    const updated = savedBooks.filter((b) => b.id !== id);
    setSavedBooks(updated);
    localStorage.setItem('lms_reading_list', JSON.stringify(updated));
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>My Reading Wishlist</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Save books to study, cite, or borrow later.</p>
        </div>
        <Link to={catalogPath} className="btn btn-primary">
          <FiBook /> Explore Books
        </Link>
      </div>

      {savedBooks.length === 0 ? (
        <div className="card" style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
          <FiBookmark style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
          <p>Your reading wishlist is currently empty.</p>
          <p style={{ fontSize: 13, marginTop: 4 }}>Browse the library catalog to bookmark titles for future reference.</p>
        </div>
      ) : (
        <div className="grid grid-3" style={{ gap: 20 }}>
          {savedBooks.map((book) => (
            <div key={book.id} className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
                <span className="badge badge-info">{book.category || 'General'}</span>
                <button
                  onClick={() => removeBook(book.id)}
                  className="btn btn-sm btn-error"
                  title="Remove from wishlist"
                >
                  <FiTrash2 />
                </button>
              </div>

              <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{book.title}</h3>
              <p style={{ fontSize: 13, color: 'var(--gray-500)', marginBottom: 16 }}>
                ISBN: {book.isbn || '—'}
              </p>

              <div style={{ marginTop: 'auto', borderTop: '1px solid var(--gray-100)', paddingTop: 12 }}>
                <Link to={catalogPath} className="auth-link" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 4 }}>
                  Check status in catalog <FiExternalLink />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
