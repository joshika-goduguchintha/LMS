import { useState, useEffect, useRef } from 'react';
import { Outlet, NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { FiHome, FiBook, FiUsers, FiRepeat, FiDollarSign, FiBookmark, FiSettings, FiFileText, FiGrid, FiTag, FiUser, FiLogOut, FiBell, FiMenu, FiX, FiChevronLeft, FiChevronRight, FiList, FiActivity, FiBarChart2 } from 'react-icons/fi';

const adminNav = [
  { section: 'Overview' },
  { to: '/admin', icon: FiHome, label: 'Dashboard', end: true },
  { section: 'Management' },
  { to: '/admin/books', icon: FiBook, label: 'Books & Resources' },
  { to: '/admin/users', icon: FiUsers, label: 'Users' },
  { to: '/admin/categories', icon: FiTag, label: 'Categories' },
  { to: '/admin/authors', icon: FiUser, label: 'Authors' },
  { section: 'Transactions' },
  { to: '/admin/loans', icon: FiRepeat, label: 'Loans' },
  { to: '/admin/fines', icon: FiDollarSign, label: 'Fines' },
  { to: '/admin/reservations', icon: FiBookmark, label: 'Reservations' },
  { section: 'System' },
  { to: '/admin/reports', icon: FiBarChart2, label: 'Reports' },
  { to: '/admin/audit', icon: FiActivity, label: 'Audit Logs' },
  { to: '/admin/settings', icon: FiSettings, label: 'Settings' },
];

const studentNav = [
  { section: 'Overview' },
  { to: '/student', icon: FiHome, label: 'Dashboard', end: true },
  { section: 'Library' },
  { to: '/student/books', icon: FiBook, label: 'Browse Books' },
  { to: '/student/loans', icon: FiRepeat, label: 'My Loans' },
  { to: '/student/fines', icon: FiDollarSign, label: 'My Fines' },
  { to: '/student/reservations', icon: FiBookmark, label: 'Reservations' },
  { to: '/student/reading-list', icon: FiList, label: 'Reading List' },
];

const facultyNav = [
  { section: 'Overview' },
  { to: '/faculty', icon: FiHome, label: 'Dashboard', end: true },
  { section: 'Library' },
  { to: '/faculty/books', icon: FiBook, label: 'Browse Resources' },
  { to: '/faculty/loans', icon: FiRepeat, label: 'My Loans' },
  { to: '/faculty/fines', icon: FiDollarSign, label: 'My Fines' },
  { to: '/faculty/reservations', icon: FiBookmark, label: 'Reservations' },
  { to: '/faculty/reading-list', icon: FiList, label: 'Reading List' },
];

export default function DashboardLayout() {
  const { profile, logout } = useAuth();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const dropdownRef = useRef(null);

  const navItems = profile?.role === 'admin' ? adminNav
    : profile?.role === 'faculty' ? facultyNav : studentNav;

  const basePath = `/${profile?.role || 'student'}`;

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function loadNotifications() {
    try {
      const data = await api.getNotifications({ limit: 10 });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // silently fail
    }
  }

  async function handleMarkRead(id) {
    try {
      await api.markRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {
      // silently fail
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
    } catch {
      // silently fail
    }
  }

  const getPageTitle = () => {
    const segments = location.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (!last || last === profile?.role) return 'Dashboard';
    return last.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  };

  const initials = profile?.full_name
    ?.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';

  return (
    <div className="app-layout">
      {/* Mobile overlay */}
      <div className={`mobile-overlay ${mobileOpen ? 'active' : ''}`} onClick={() => setMobileOpen(false)} />

      {/* Sidebar */}
      <aside className={`sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">📚</div>
          {!collapsed && <span className="sidebar-title">LMS</span>}
          <button className="sidebar-toggle" onClick={() => { setCollapsed(!collapsed); setMobileOpen(false); }}>
            {collapsed ? <FiChevronRight /> : <FiChevronLeft />}
          </button>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item, i) => {
            if (item.section) {
              return <div key={i} className="nav-section-label">{item.section}</div>;
            }
            return (
              <NavLink key={item.to} to={item.to} end={item.end}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <span className="nav-icon"><item.icon /></span>
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button className="nav-item" onClick={logout} style={{ width: '100%' }}>
            <span className="nav-icon"><FiLogOut /></span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className={`main-content ${collapsed ? 'sidebar-collapsed' : ''}`}>
        {/* Header */}
        <header className={`app-header ${collapsed ? 'sidebar-collapsed' : ''}`}>
          <div className="header-left">
            <button className="mobile-menu-btn" onClick={() => setMobileOpen(true)}>
              <FiMenu />
            </button>
            <h1 className="page-title">{getPageTitle()}</h1>
          </div>

          <div className="header-right">
            {/* Notifications */}
            <button className="notification-btn" onClick={() => setShowNotifications(!showNotifications)}>
              <FiBell />
              {unreadCount > 0 && <span className="notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>

            {/* Profile dropdown */}
            <div className="profile-menu" ref={dropdownRef} onClick={() => setShowDropdown(!showDropdown)}>
              <div className="profile-avatar">{initials}</div>
              <div className="profile-info">
                <div className="profile-name">{profile?.full_name}</div>
                <div className="profile-role">{profile?.role}</div>
              </div>

              {showDropdown && (
                <div className="dropdown-menu">
                  <NavLink to={`${basePath}/profile`} className="dropdown-item" onClick={() => setShowDropdown(false)}>
                    <FiUser /> Profile
                  </NavLink>
                  <NavLink to={`${basePath}/notifications`} className="dropdown-item" onClick={() => setShowDropdown(false)}>
                    <FiBell /> Notifications
                  </NavLink>
                  <button className="dropdown-item danger" onClick={() => { setShowDropdown(false); logout(); }}>
                    <FiLogOut /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Notification Panel */}
        {showNotifications && (
          <div className="notification-panel">
            <div className="notification-panel-header">
              <h3 style={{ fontSize: 16, fontWeight: 700 }}>Notifications</h3>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-sm btn-ghost" onClick={handleMarkAllRead}>Mark all read</button>
                <button className="btn btn-sm btn-ghost" onClick={() => setShowNotifications(false)}><FiX /></button>
              </div>
            </div>
            <div className="notification-list">
              {notifications.length === 0 ? (
                <div className="empty-state" style={{ padding: 40 }}>
                  <FiBell style={{ fontSize: 32, marginBottom: 12 }} />
                  <p>No notifications yet</p>
                </div>
              ) : (
                notifications.map(n => (
                  <div key={n.id} className={`notification-item ${!n.is_read ? 'unread' : ''}`}
                    onClick={() => handleMarkRead(n.id)}>
                    <div className="notification-item-title">{n.title}</div>
                    <div className="notification-item-msg">{n.message}</div>
                    <div className="notification-item-time">{new Date(n.created_at).toLocaleString()}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Page content */}
        <div className="page-container">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
