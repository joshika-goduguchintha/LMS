import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { FiUsers, FiPlus, FiEdit2, FiTrash2, FiX, FiCheck } from 'react-icons/fi';

export default function ManageAuthors() {
  const [authors, setAuthors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editingAuthor, setEditingAuthor] = useState(null);
  const [name, setName] = useState('');
  const [biography, setBiography] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    loadAuthors();
  }, []);

  const loadAuthors = async () => {
    try {
      setLoading(true);
      const data = await api.getAuthors();
      setAuthors(data.authors || []);
    } catch (err) {
      setError(err.message || 'Failed to load authors');
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setEditingAuthor(null);
    setName('');
    setBiography('');
    setShowModal(true);
    setError('');
  };

  const openEditModal = (author) => {
    setEditingAuthor(author);
    setName(author.name || '');
    setBiography(author.biography || '');
    setShowModal(true);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      if (editingAuthor) {
        await api.updateAuthor(editingAuthor.id, { name, biography });
        setSuccess('Author profile updated');
      } else {
        await api.createAuthor({ name, biography });
        setSuccess('Author created successfully');
      }
      setShowModal(false);
      loadAuthors();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Operation failed');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this author record?')) return;
    try {
      await api.deleteAuthor(id);
      setSuccess('Author deleted');
      loadAuthors();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete author');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Authors Catalog</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Manage cataloged authors and their bibliographic profiles.</p>
        </div>
        <button onClick={openCreateModal} className="btn btn-primary">
          <FiPlus /> New Author
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : authors.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiUsers style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No authors registered in the catalog.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Author Name</th>
                  <th>Biography</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {authors.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>{a.name}</div>
                    </td>
                    <td style={{ color: 'var(--gray-600)', fontSize: 14 }}>{a.biography || '—'}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <button
                          onClick={() => openEditModal(a)}
                          className="btn btn-sm btn-secondary"
                          title="Edit"
                        >
                          <FiEdit2 />
                        </button>
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="btn btn-sm btn-error"
                          title="Delete"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showModal && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div className="card" style={{ width: '100%', maxWidth: 460, padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingAuthor ? 'Edit Author Profile' : 'Add Author'}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 20, color: 'var(--gray-500)' }}
              >
                <FiX />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Thomas H. Cormen"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Biography</label>
                <textarea
                  className="form-textarea"
                  rows="3"
                  placeholder="Author details or background..."
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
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
                  <FiCheck /> {editingAuthor ? 'Save Changes' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
