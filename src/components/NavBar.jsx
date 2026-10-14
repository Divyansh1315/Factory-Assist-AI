import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../context/ThemeContext';

const navItems = [
  { path: '/', label: 'Dashboard', icon: '📊' },
  { path: '/operations', label: 'Operations Center', icon: '🏭' },
  { path: '/documents', label: 'Document Assistant', icon: '📄' },
  { path: '/chat', label: 'AI Copilot', icon: '💬' },
  { path: '/recommendations', label: 'Smart Recommendations', icon: '🎯' },
  { path: '/reports', label: 'Report Generator', icon: '📋' },
];

/**
 * Persistent navigation bar with active state highlighting
 * Displays on all views with FactoryAssist AI branding
 */
export default function NavBar() {
  const { user, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <img src="/factory-icon.svg" alt="FactoryAssist AI" className="brand-logo-img" />
        <div className="brand-text">
          <h1>FactoryAssist AI</h1>
          <span className="brand-subtitle">AI-Powered Manufacturing Intelligence</span>
        </div>
      </div>
      <ul className="navbar-links">
        {navItems.map(item => (
          <li key={item.path}>
            <NavLink
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) => isActive ? 'nav-link active' : 'nav-link'}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>

      {/* Theme Toggle */}
      <button
        className="theme-toggle"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        title={isDark ? 'Light Mode' : 'Night Mode'}
      >
        <span className="theme-toggle-icon">{isDark ? '☀️' : '🌙'}</span>
        <span className="theme-toggle-label">{isDark ? 'Light Mode' : 'Night Mode'}</span>
      </button>

      {/* User info and logout */}
      {user && (
        <div className="navbar-user">
          <div className="user-info">
            <span className="user-avatar">👤</span>
            <div className="user-details">
              <span className="user-name">{user.name}</span>
              <span className="user-role">{user.role}</span>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>
            🚪 Logout
          </button>
        </div>
      )}
    </nav>
  );
}
