import { useState, useEffect } from 'react';
import { api } from '../../services/api';
import {
  FiUsers,
  FiUserPlus,
  FiSearch,
  FiEdit,
  FiTrash2,
  FiLock,
  FiUnlock,
  FiX,
  FiCheck,
} from 'react-icons/fi';

export default function ManageUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    role: 'student',
    department: '',
    studentId: '',
    facultyId: '',
    phone: '',
    membershipStatus: 'active',
  });

  useEffect(() => {
    loadUsers();
  }, [roleFilter, statusFilter]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const params = {};
      if (search) params.search = search;
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;

      const data = await api.getUsers(params);
      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadUsers();
  };

  const openCreateModal = () => {
    setEditingUser(null);
    setFormData({
      email: '',
      password: '',
      fullName: '',
      role: 'student',
      department: '',
      studentId: '',
      facultyId: '',
      phone: '',
      membershipStatus: 'active',
    });
    setShowModal(true);
    setError('');
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      email: user.email || '',
      password: '',
      fullName: user.full_name || '',
      role: user.role || 'student',
      department: user.department || '',
      studentId: user.student_id || '',
      facultyId: user.faculty_id || '',
      phone: user.phone || '',
      membershipStatus: user.membership_status || 'active',
    });
    setShowModal(true);
    setError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');

    try {
      if (editingUser) {
        await api.updateUser(editingUser.id, {
          fullName: formData.fullName,
          department: formData.department,
          phone: formData.phone,
          membershipStatus: formData.membershipStatus,
          role: formData.role,
          studentId: formData.studentId,
          facultyId: formData.facultyId,
        });
        setSuccess('User updated successfully');
      } else {
        if (!formData.password || formData.password.length < 8) {
          setError('Password must be at least 8 characters');
          return;
        }
        await api.createUser(formData);
        setSuccess('User created successfully');
      }
      setShowModal(false);
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Operation failed');
    }
  };

  const toggleStatus = async (user) => {
    const newStatus = user.membership_status === 'suspended' ? 'active' : 'suspended';
    try {
      await api.updateUser(user.id, { membershipStatus: newStatus });
      setSuccess(`User status changed to ${newStatus}`);
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to change user status');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this user? This cannot be undone.')) return;
    try {
      await api.deleteUser(id);
      setSuccess('User deleted successfully');
      loadUsers();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to delete user');
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>User Management</h1>
          <p style={{ color: 'var(--gray-500)', marginTop: 4 }}>Manage student, faculty, and administrative accounts.</p>
        </div>
        <button onClick={openCreateModal} className="btn btn-primary">
          <FiUserPlus /> Add New Member
        </button>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}
      {success && <div className="alert alert-success" style={{ marginBottom: 16 }}>{success}</div>}

      {/* Filters */}
      <div className="card" style={{ padding: 16, marginBottom: 24 }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <FiSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search by name, email, or institutional ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingLeft: 40 }}
            />
          </div>
          <div style={{ minWidth: 150 }}>
            <select
              className="form-select"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="">All Roles</option>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div style={{ minWidth: 150 }}>
            <select
              className="form-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>
          <button type="submit" className="btn btn-secondary">
            Search
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div className="card">
        {loading ? (
          <div className="loading-container">
            <div className="spinner"></div>
          </div>
        ) : users.length === 0 ? (
          <div style={{ padding: 48, textAlign: 'center', color: 'var(--gray-500)' }}>
            <FiUsers style={{ fontSize: 48, marginBottom: 12, color: 'var(--gray-400)' }} />
            <p>No user accounts found matching your search.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Member Name</th>
                  <th>Role</th>
                  <th>Institutional ID</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isSuspended = u.membership_status === 'suspended';
                  const roleBadge = {
                    admin: 'badge-primary',
                    faculty: 'badge-info',
                    student: 'badge-gray',
                  }[u.role] || 'badge-gray';

                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>{u.full_name || 'Unnamed'}</div>
                        <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>{u.email}</div>
                      </td>
                      <td>
                        <span className={`badge ${roleBadge}`} style={{ textTransform: 'capitalize' }}>
                          {u.role}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: 13 }}>
                        {u.student_id || u.faculty_id || '—'}
                      </td>
                      <td>{u.department || '—'}</td>
                      <td>
                        <span className={`badge ${isSuspended ? 'badge-error' : 'badge-success'}`}>
                          {u.membership_status || 'active'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                          <button
                            onClick={() => toggleStatus(u)}
                            className={`btn btn-sm ${isSuspended ? 'btn-success' : 'btn-warning'}`}
                            title={isSuspended ? 'Activate Member' : 'Suspend Member'}
                          >
                            {isSuspended ? <FiUnlock /> : <FiLock />}
                          </button>
                          <button
                            onClick={() => openEditModal(u)}
                            className="btn btn-sm btn-secondary"
                            title="Edit Member"
                          >
                            <FiEdit />
                          </button>
                          <button
                            onClick={() => handleDelete(u.id)}
                            className="btn btn-sm btn-error"
                            title="Delete User"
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
          <div className="card" style={{ width: '100%', maxWidth: 540, maxHeight: '90vh', overflowY: 'auto', padding: 28 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700 }}>
                {editingUser ? 'Edit Member Profile' : 'Register New Member'}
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
                <label className="form-label">Full Name *</label>
                <input
                  type="text"
                  className="form-input"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  required
                />
              </div>

              {!editingUser && (
                <>
                  <div className="form-group">
                    <label className="form-label">Email Address *</label>
                    <input
                      type="email"
                      className="form-input"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Temporary Password *</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Min. 8 characters"
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      required
                    />
                  </div>
                </>
              )}

              <div className="grid grid-2" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Role</label>
                  <select
                    className="form-select"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Status</label>
                  <select
                    className="form-select"
                    value={formData.membershipStatus}
                    onChange={(e) => setFormData({ ...formData, membershipStatus: e.target.value })}
                  >
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-2" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">
                    {formData.role === 'faculty' ? 'Faculty ID' : 'Student ID'}
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.role === 'faculty' ? formData.facultyId : formData.studentId}
                    onChange={(e) => {
                      if (formData.role === 'faculty') {
                        setFormData({ ...formData, facultyId: e.target.value });
                      } else {
                        setFormData({ ...formData, studentId: e.target.value });
                      }
                    }}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Department</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Phone Number</label>
                <input
                  type="tel"
                  className="form-input"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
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
                  <FiCheck /> {editingUser ? 'Save Changes' : 'Create User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
