import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../services/api';
import type { User } from '../../types';

const NAV = [
  { to: '/', label: 'Início', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  )},
  { to: '/cards', label: 'Cartões', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/>
    </svg>
  )},
  { to: '/reports', label: 'Relatório', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  )},
  { to: '/calendar', label: 'Calendário', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  )},
  { to: '/settings', label: 'Config', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.07 4.93a10 10 0 010 14.14M4.93 4.93a10 10 0 000 14.14"/>
    </svg>
  )},
];

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [isDark, setIsDark] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark');

  const { data: users } = useQuery<User[]>({
    queryKey: ['users'],
    queryFn: () => api.get('/users').then(r => r.data),
    enabled: !!user,
  });

  const { data: summary } = useQuery<{ byUser: { user: { id: string }; spent: number }[] }>({
    queryKey: ['dashboard-summary-sidebar'],
    queryFn: () => {
      const now = new Date();
      return api.get(`/dashboard/summary?year=${now.getFullYear()}&month=${now.getMonth() + 1}`).then(r => r.data);
    },
    enabled: !!user,
    staleTime: 60000,
  });

  function toggleTheme() {
    const next = isDark ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
    setIsDark(!isDark);
  }

  const totalSpent = (summary?.byUser ?? []).reduce((s, b) => s + b.spent, 0);

  return (
    <nav className="sidenav">
      <div className="sidenav-logo">
        <span className="brand-mark">C</span>
        <span className="brand-name">CASA</span>
      </div>

      {NAV.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.to === '/'}
          className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}
          title={item.label}
        >
          {item.icon}
          <span className="nav-label">{item.label}</span>
        </NavLink>
      ))}

      {/* User spending section */}
      {(users ?? []).length > 0 && (summary?.byUser ?? []).length > 0 && (
        <>
          <div className="nav-section-label">Moradores</div>
          {(users ?? []).map(u => {
            const byUser = summary?.byUser.find(b => b.user.id === u.id);
            const pct = totalSpent > 0 && byUser ? Math.round(byUser.spent / totalSpent * 100) : 0;
            return (
              <div key={u.id} className="nav-item" style={{ cursor: 'default', paddingRight: 8 }}>
                <div style={{ width: 22, height: 22, borderRadius: 999, background: u.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                  {u.name.charAt(0)}
                </div>
                <span className="nav-label" style={{ flex: 1 }}>{u.name}</span>
                <span style={{ fontSize: 11, color: 'var(--text-subtle)', fontFamily: 'var(--font-mono)' }}>{pct}%</span>
              </div>
            );
          })}
        </>
      )}

      <div className="sidenav-bottom">
        <button className="theme-btn" onClick={toggleTheme} title={isDark ? 'Tema claro' : 'Tema escuro'}>
          {isDark ? (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>
              Claro
            </>
          ) : (
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
              Escuro
            </>
          )}
        </button>

        {user && (
          <div
            className="avatar-btn"
            title={`${user.name} — Sair`}
            onClick={() => { logout(); navigate('/login'); }}
          >
            <div className="avatar-dot" style={{ background: user.color || 'var(--brand-500)' }}>
              {user.name.charAt(0).toUpperCase()}
            </div>
            <span>{user.name}</span>
          </div>
        )}
      </div>
    </nav>
  );
}
