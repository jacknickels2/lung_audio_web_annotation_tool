import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate, Link } from 'react-router-dom';
import { LogOut, Stethoscope, Shield } from 'lucide-react';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <nav style={styles.nav}>
      <div style={styles.left}>
        <Stethoscope size={22} color="var(--accent-blue)" />
        <Link to="/projects" style={styles.brand}>Lung Audio Annotation</Link>
        {user.role === 'admin' && (
          <>
            <Link to="/projects" style={styles.link}>Projects</Link>
            <Link to="/admin" style={styles.link}>
              <Shield size={14} /> Admin
            </Link>
          </>
        )}
      </div>
      <div style={styles.right}>
        <span style={styles.username}>
          {user.display_name}
          <span style={styles.roleBadge}>{user.role}</span>
        </span>
        <button onClick={handleLogout} className="btn btn-secondary btn-sm">
          <LogOut size={14} /> Logout
        </button>
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '10px 24px',
    background: 'var(--bg-secondary)',
    borderBottom: '1px solid var(--border-color)',
    height: '56px',
  },
  left: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  brand: {
    fontWeight: 700,
    fontSize: '1rem',
    color: 'var(--text-primary)',
    textDecoration: 'none',
    marginRight: '12px',
  },
  link: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    color: 'var(--text-secondary)',
    fontSize: '0.875rem',
    textDecoration: 'none',
    padding: '4px 10px',
    borderRadius: 'var(--radius-sm)',
    transition: 'all 0.15s ease',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px',
  },
  username: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.875rem',
    color: 'var(--text-secondary)',
  },
  roleBadge: {
    padding: '1px 8px',
    borderRadius: '20px',
    fontSize: '0.7rem',
    fontWeight: 600,
    textTransform: 'uppercase',
    background: 'rgba(79,140,255,0.15)',
    color: 'var(--accent-blue)',
  },
};
