import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import type { User, Category, Transaction } from '../types';

const HEX_COLORS = ['#FF6B6B', '#14B8A6', '#8B5CF6', '#F4A742', '#EC4899', '#84CC16'];
const CSS_COLORS = ['var(--user-coral)', 'var(--user-teal)', 'var(--user-violet)', 'var(--user-amber)', 'var(--user-rose)', 'var(--user-lime)'];

function fmt(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}

/* ── Change Password Modal ─────────────────────────────── */
function ChangePasswordModal({ userId, userName, onClose }: { userId: string; userName: string; onClose: () => void }) {
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const mut = useMutation({
    mutationFn: () => api.patch(`/users/${userId}/password`, { currentPassword: form.current, newPassword: form.next }),
    onSuccess: () => setDone(true),
    onError: (e: any) => setError(e.response?.data?.message || 'Erro ao trocar senha'),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.next !== form.confirm) { setError('As senhas não coincidem'); return; }
    if (form.next.length < 6) { setError('A nova senha precisa ter no mínimo 6 caracteres'); return; }
    mut.mutate();
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={e => e.stopPropagation()}>
        <div className="dialog-head">
          <div className="dialog-title">Trocar senha · {userName}</div>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        {done ? (
          <div style={{ textAlign: 'center', padding: '28px 0' }}>
            <div style={{ fontSize: 40, marginBottom: 10 }}>✅</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>Senha alterada!</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 20 }}>Você pode fechar esta janela.</div>
            <button className="btn btn-primary" onClick={onClose}>Fechar</button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            {error && (
              <div style={{ background: 'color-mix(in srgb, var(--danger-500) 10%, transparent)', color: 'var(--danger-500)', border: '1px solid color-mix(in srgb, var(--danger-500) 25%, transparent)', padding: '9px 12px', borderRadius: 8, fontSize: 13, marginBottom: 14 }}>
                {error}
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Senha atual</label>
              <input className="form-input" type="password" required autoFocus value={form.current} onChange={e => setForm({ ...form, current: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Nova senha</label>
              <input className="form-input" type="password" required minLength={6} value={form.next} onChange={e => setForm({ ...form, next: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Confirmar nova senha</label>
              <input className="form-input" type="password" required value={form.confirm} onChange={e => setForm({ ...form, confirm: e.target.value })} />
            </div>
            <div className="row gap-2" style={{ marginTop: 4 }}>
              <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={mut.isPending}>
                {mut.isPending ? <span className="spinner" /> : 'Salvar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ── Delete Account Modal ──────────────────────────────── */
function DeleteModal({ userId, userName, onClose }: { userId: string; userName: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const mut = useMutation({
    mutationFn: () => api.delete(`/users/${userId}`, { data: { password } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      onClose();
    },
    onError: (e: any) => setError(e.response?.data?.message || 'Senha incorreta'),
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    mut.mutate();
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog" onClick={e => e.stopPropagation()}>
        <div className="dialog-head">
          <div className="dialog-title" style={{ color: 'var(--danger-500)' }}>
            <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" style={{ marginRight: 8, verticalAlign: 'middle' }}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/></svg>
            Excluir conta
          </div>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose}>
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </div>

        <div style={{ background: 'color-mix(in srgb, var(--danger-500) 8%, transparent)', border: '1px solid color-mix(in srgb, var(--danger-500) 22%, transparent)', borderRadius: 10, padding: '12px 14px', fontSize: 13, lineHeight: 1.5, marginBottom: 18 }}>
          ⚠️ Esta ação é <strong>irreversível</strong>. Todas as transações, cartões e dados de <strong>{userName}</strong> serão excluídos permanentemente.
        </div>

        <form onSubmit={handleSubmit}>
          {error && (
            <div style={{ color: 'var(--danger-500)', fontSize: 13, marginBottom: 10, fontWeight: 600 }}>{error}</div>
          )}
          <div className="form-group">
            <label className="form-label">Digite sua senha para confirmar</label>
            <input className="form-input" type="password" required autoFocus value={password} onChange={e => setPassword(e.target.value)} placeholder="Senha" />
          </div>
          <div className="row gap-2" style={{ marginTop: 4 }}>
            <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn" style={{ flex: 2, background: 'var(--danger-500)', color: '#fff', border: 'none' }} disabled={mut.isPending}>
              {mut.isPending ? <span className="spinner" /> : 'Excluir conta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── User Card ─────────────────────────────────────────── */
interface UserCardProps {
  user: User;
  onOpenPassword: (userId: string, name: string) => void;
  onOpenDelete: (userId: string, name: string) => void;
}

function UserCard({ user, onOpenPassword, onOpenDelete }: UserCardProps) {
  const qc = useQueryClient();
  const [info, setInfo] = useState({ name: user.name, email: user.email });
  const [limits, setLimits] = useState({
    monthlyIncome: String(user.monthlyIncome || ''),
    monthlyLimit: String(user.monthlyLimit || ''),
    dailyLimit: String(user.dailyLimit || ''),
    alertThresholdPct: String(user.alertThresholdPct || 80),
  });
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setInfo({ name: user.name, email: user.email });
    setLimits({
      monthlyIncome: String(user.monthlyIncome || ''),
      monthlyLimit: String(user.monthlyLimit || ''),
      dailyLimit: String(user.dailyLimit || ''),
      alertThresholdPct: String(user.alertThresholdPct || 80),
    });
  }, [user.id]);

  const updateMut = useMutation({
    mutationFn: (d: any) => api.patch(`/users/${user.id}`, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['users'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  function saveInfo() {
    if (!info.name.trim()) return;
    updateMut.mutate({ name: info.name.trim(), email: info.email.trim() });
  }

  function saveLimits() {
    updateMut.mutate({
      monthlyIncome: Number(limits.monthlyIncome) || 0,
      monthlyLimit: Number(limits.monthlyLimit) || 0,
      dailyLimit: Number(limits.dailyLimit) || 0,
      alertThresholdPct: Number(limits.alertThresholdPct) || 80,
    });
  }

  function setColor(hex: string) {
    updateMut.mutate({ color: hex });
  }

  return (
    <div style={{ flex: 1, minWidth: 0, border: '1px solid var(--border)', borderRadius: 16, background: 'var(--surface)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
      {/* Color bar accent */}
      <div style={{ height: 4, background: user.color || 'var(--brand-500)' }} />

      <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 18, flex: 1 }}>
        {/* Header: avatar + editable info */}
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: user.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, color: '#fff', fontSize: 22, flexShrink: 0, boxShadow: '0 2px 8px rgba(0,0,0,0.18)' }}>
            {(info.name || user.name).charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <input
              style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', borderBottom: '1px solid transparent', fontSize: 15, fontWeight: 700, color: 'var(--text)', padding: '2px 0', marginBottom: 6, outline: 'none', transition: 'border-color 0.15s' }}
              value={info.name}
              onChange={e => setInfo({ ...info, name: e.target.value })}
              onFocus={e => (e.target.style.borderBottomColor = 'var(--brand-500)')}
              onBlur={e => { e.target.style.borderBottomColor = 'transparent'; saveInfo(); }}
              placeholder="Nome"
            />
            <input
              style={{ display: 'block', width: '100%', background: 'transparent', border: 'none', borderBottom: '1px solid transparent', fontSize: 12, color: 'var(--text-muted)', padding: '2px 0', outline: 'none', transition: 'border-color 0.15s' }}
              value={info.email}
              onChange={e => setInfo({ ...info, email: e.target.value })}
              onFocus={e => (e.target.style.borderBottomColor = 'var(--brand-500)')}
              onBlur={e => { e.target.style.borderBottomColor = 'transparent'; saveInfo(); }}
              placeholder="E-mail"
            />
          </div>
          {saved && (
            <span style={{ fontSize: 11, color: 'var(--success-600)', fontWeight: 700, background: 'color-mix(in srgb, var(--success-500) 12%, transparent)', padding: '3px 9px', borderRadius: 20, whiteSpace: 'nowrap', flexShrink: 0 }}>
              ✓ Salvo
            </span>
          )}
        </div>

        {/* Color picker */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>Cor do perfil</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {HEX_COLORS.map((hex, i) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                title={hex}
                style={{ width: 28, height: 28, borderRadius: '50%', background: CSS_COLORS[i], border: user.color === hex ? '3px solid var(--text)' : '3px solid transparent', cursor: 'pointer', padding: 0, outline: 'none', transition: 'transform 0.12s', transform: user.color === hex ? 'scale(1.15)' : 'scale(1)' }}
              />
            ))}
          </div>
        </div>

        <div style={{ height: 1, background: 'var(--border)' }} />

        {/* Financial limits */}
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 10 }}>Limites financeiros</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {([
              { key: 'monthlyIncome', label: 'Renda mensal (R$)' },
              { key: 'monthlyLimit', label: 'Limite mensal (R$)' },
              { key: 'dailyLimit', label: 'Limite diário (R$)' },
              { key: 'alertThresholdPct', label: 'Alerta em (%)' },
            ] as const).map(({ key, label }) => (
              <div className="form-group" key={key} style={{ marginBottom: 0 }}>
                <label className="form-label">{label}</label>
                <input
                  className="form-input"
                  type="number" min="0"
                  step={key === 'alertThresholdPct' ? '1' : '0.01'}
                  max={key === 'alertThresholdPct' ? '100' : undefined}
                  value={limits[key]}
                  onChange={e => setLimits({ ...limits, [key]: e.target.value })}
                  onBlur={saveLimits}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Spacer to push actions to bottom */}
        <div style={{ flex: 1 }} />

        <div style={{ height: 1, background: 'var(--border)' }} />

        {/* Actions */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1, fontSize: 12, gap: 6 }}
            onClick={() => onOpenPassword(user.id, user.name)}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round">
              <rect x="3" y="11" width="18" height="11" rx="2"/>
              <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
            </svg>
            Trocar senha
          </button>
          <button
            type="button"
            className="btn"
            style={{ flex: 1, fontSize: 12, gap: 6, color: 'var(--danger-500)', border: '1px solid color-mix(in srgb, var(--danger-500) 40%, transparent)', background: 'color-mix(in srgb, var(--danger-500) 6%, transparent)' }}
            onClick={() => onOpenDelete(user.id, user.name)}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
              <path d="M10 11v6M14 11v6"/>
            </svg>
            Excluir conta
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Category Row ──────────────────────────────────────── */
function CategoryRow({ category }: { category: Category }) {
  const qc = useQueryClient();
  const [limit, setLimit] = useState(String(category.monthlyLimit || ''));
  const [saved, setSaved] = useState(false);

  const updateMut = useMutation({
    mutationFn: (l: number) => api.patch(`/categories/${category.id}/limit`, { monthlyLimit: l }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    },
  });

  return (
    <div className="settings-row" style={{ gridTemplateColumns: '36px 1fr auto 24px' }}>
      <span style={{ width: 36, height: 36, borderRadius: 10, background: `color-mix(in srgb, ${category.color} 14%, transparent)`, color: category.color, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
        {category.icon}
      </span>
      <div>
        <div className="sr-title">{category.name}</div>
        <div className="sr-sub">
          {Number(category.monthlyLimit) > 0 ? `Limite: ${fmt(Number(category.monthlyLimit))}` : 'Sem limite definido'}
        </div>
      </div>
      <input
        className="form-input"
        type="number" min="0" step="0.01"
        value={limit}
        onChange={e => setLimit(e.target.value)}
        onBlur={() => updateMut.mutate(Number(limit) || 0)}
        placeholder="Sem limite"
        style={{ width: 140, textAlign: 'right' }}
      />
      {saved && <span style={{ color: 'var(--success-600)', fontSize: 16 }}>✓</span>}
    </div>
  );
}

/* ── Main Settings Page ────────────────────────────────── */
export default function Settings() {
  const qc = useQueryClient();
  const { data: users } = useQuery<User[]>({ queryKey: ['users'], queryFn: () => api.get('/users').then(r => r.data) });
  const { data: categories } = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => api.get('/categories').then(r => r.data) });

  const [activeNav, setActiveNav] = useState('perfil');
  const [pwdModal, setPwdModal] = useState<{ userId: string; name: string } | null>(null);
  const [deleteModal, setDeleteModal] = useState<{ userId: string; name: string } | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (localStorage.getItem('theme') ?? 'light') as 'light' | 'dark');
  const [exporting, setExporting] = useState(false);

  function applyTheme(t: 'light' | 'dark') {
    setTheme(t);
    document.documentElement.setAttribute('data-theme', t);
    localStorage.setItem('theme', t);
  }

  async function exportCSV() {
    setExporting(true);
    try {
      const res = await api.get('/transactions', { params: { limit: 10000 } });
      const txs: Transaction[] = res.data.items ?? [];
      const header = ['Data', 'Descrição', 'Categoria', 'Pessoa', 'Cartão', 'Tipo', 'Valor', 'Receita/Gasto'];
      const rows = txs.map(tx => [
        tx.date,
        tx.description,
        tx.category?.name ?? '',
        tx.user?.name ?? '',
        tx.card?.name ?? '',
        tx.type,
        String(tx.amount),
        tx.isIncome ? 'Receita' : 'Gasto',
      ]);
      const csv = [header, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `casa-financas-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }

  const navItems = [
    { id: 'perfil', label: 'Perfil & limites' },
    { id: 'categorias', label: 'Categorias' },
    { id: 'aparencia', label: 'Aparência' },
    { id: 'notificacoes', label: 'Notificações' },
    { id: 'privacidade', label: 'Privacidade & dados' },
  ];

  return (
    <>
      <div className="app-topbar">
        <div className="topbar-left">
          <div className="breadcrumb">CASA · Finanças</div>
          <h1>Configurações</h1>
        </div>
      </div>

      <div className="app-content">
        <div className="settings-grid">
          {/* Nav */}
          <nav className="settings-nav">
            {navItems.map(item => (
              <div key={item.id} className={`settings-nav-item${activeNav === item.id ? ' active' : ''}`} onClick={() => setActiveNav(item.id)}>
                {item.label}
              </div>
            ))}
          </nav>

          {/* Content */}
          <div className="settings-block">
            {activeNav === 'perfil' && (
              <>
                <div className="section-card">
                  <div className="section-card-head">
                    <div>
                      <div className="section-card-title">Moradores</div>
                      <div className="section-card-meta">Edite nome, e-mail, cor e limites individuais. Clique nos campos para editar.</div>
                    </div>
                  </div>
                  <div className="row gap-4" style={{ alignItems: 'stretch' }}>
                    {(users ?? []).map(u => (
                      <UserCard
                        key={u.id}
                        user={u}
                        onOpenPassword={(id, name) => setPwdModal({ userId: id, name })}
                        onOpenDelete={(id, name) => setDeleteModal({ userId: id, name })}
                      />
                    ))}
                  </div>
                </div>

                {(users ?? []).length > 1 && (() => {
                  const totalIncome = (users ?? []).reduce((s, u) => s + Number(u.monthlyIncome || 0), 0);
                  return (
                    <div className="section-card">
                      <div className="section-card-head">
                        <div>
                          <div className="section-card-title">Renda total da casa</div>
                          <div className="section-card-meta">Soma das rendas individuais</div>
                        </div>
                      </div>
                      <div className="num" style={{ fontSize: 28, fontWeight: 500, letterSpacing: '-0.02em' }}>{fmt(totalIncome)}</div>
                    </div>
                  );
                })()}
              </>
            )}

            {activeNav === 'categorias' && (
              <div className="section-card">
                <div className="section-card-head">
                  <div>
                    <div className="section-card-title">Limites por categoria</div>
                    <div className="section-card-meta">Deixe em branco para sem limite. Alertas ao atingir o percentual configurado no perfil.</div>
                  </div>
                </div>
                {(categories ?? []).map(c => <CategoryRow key={c.id} category={c} />)}
                {(categories ?? []).length === 0 && (
                  <div style={{ padding: '32px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                    Nenhuma categoria encontrada
                  </div>
                )}
              </div>
            )}

            {activeNav === 'aparencia' && (
              <div className="section-card">
                <div className="section-card-head">
                  <div>
                    <div className="section-card-title">Aparência</div>
                    <div className="section-card-meta">Personalize como o app aparece para você</div>
                  </div>
                </div>

                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>Tema</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 24 }}>
                  {([
                    { id: 'light', label: 'Claro', desc: 'Fundo branco, texto escuro', bg: '#F9FAFB', fg: '#111827', sub: '#6B7280' },
                    { id: 'dark',  label: 'Escuro', desc: 'Fundo escuro, texto claro', bg: '#0F0F12', fg: '#F9FAFB', sub: '#9CA3AF' },
                  ] as const).map(t => (
                    <button
                      key={t.id}
                      onClick={() => applyTheme(t.id)}
                      style={{ padding: '18px 20px', border: `2px solid ${theme === t.id ? 'var(--brand-500)' : 'var(--border)'}`, borderRadius: 14, background: t.bg, cursor: 'pointer', textAlign: 'left', transition: 'border-color 0.15s', position: 'relative' }}
                    >
                      {/* Mini preview */}
                      <div style={{ display: 'flex', gap: 6, marginBottom: 14 }}>
                        <div style={{ flex: 1, height: 6, borderRadius: 3, background: t.id === 'dark' ? '#2D2D35' : '#E5E7EB' }} />
                        <div style={{ width: 30, height: 6, borderRadius: 3, background: 'var(--brand-500)' }} />
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: t.fg, marginBottom: 3 }}>{t.label}</div>
                      <div style={{ fontSize: 11, color: t.sub }}>{t.desc}</div>
                      {theme === t.id && (
                        <div style={{ position: 'absolute', top: 12, right: 12, width: 20, height: 20, borderRadius: '50%', background: 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <svg viewBox="0 0 12 12" width="10" height="10" fill="none"><path d="M2 6l3 3 5-5" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </div>
                      )}
                    </button>
                  ))}
                </div>

                <div style={{ height: 1, background: 'var(--border)', marginBottom: 20 }} />

                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>Preferências visuais</div>
                {[
                  { label: 'Animações reduzidas', sub: 'Desativa transições e efeitos de fade para melhor performance.' },
                  { label: 'Números com separador de milhar', sub: 'Ex: 1.234,56 em vez de 1234,56.' },
                ].map((item, i) => (
                  <div key={i} className="settings-row">
                    <div>
                      <div className="sr-title">{item.label}</div>
                      <div className="sr-sub">{item.sub}</div>
                    </div>
                    <div className="toggle" />
                  </div>
                ))}
              </div>
            )}

            {activeNav === 'notificacoes' && (
              <div className="section-card">
                <div className="section-card-head">
                  <div>
                    <div className="section-card-title">Notificações</div>
                    <div className="section-card-meta">O que vocês querem saber</div>
                  </div>
                </div>
                {[
                  { label: 'Alerta de limite (80%)', sub: 'Quando uma categoria está prestes a estourar.', on: true },
                  { label: 'Vencimentos a 3 dias', sub: 'Fatura, aluguel, contas recorrentes.', on: true },
                  { label: 'Resumo semanal', sub: 'Domingo às 19h, com o fechamento da semana.', on: true },
                  { label: 'Transações do parceiro', sub: 'Notificar quando o outro morador registra uma despesa.', on: false },
                ].map((item, i) => (
                  <div key={i} className="settings-row">
                    <div>
                      <div className="sr-title">{item.label}</div>
                      <div className="sr-sub">{item.sub}</div>
                    </div>
                    <div className={`toggle${item.on ? ' on' : ''}`} />
                  </div>
                ))}
              </div>
            )}

            {activeNav === 'privacidade' && (
              <>
                <div className="section-card">
                  <div className="section-card-head">
                    <div>
                      <div className="section-card-title">Seus dados</div>
                      <div className="section-card-meta">Armazenamento local, nenhum dado é compartilhado externamente</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 14, padding: '16px 0', borderBottom: '1px solid var(--border)', alignItems: 'flex-start' }}>
                    <div style={{ width: 42, height: 42, borderRadius: 12, background: 'color-mix(in srgb, var(--brand-500) 12%, transparent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>🔒</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Dados 100% locais</div>
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.6 }}>
                        Todas as transações, cartões e configurações ficam salvos no banco de dados desta instalação. Nenhuma informação pessoal ou financeira é enviada para servidores externos ou terceiros.
                      </div>
                    </div>
                  </div>

                  <div style={{ paddingTop: 20 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 12 }}>Exportar</div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                      <button className="btn btn-secondary" style={{ gap: 8 }} onClick={exportCSV} disabled={exporting}>
                        {exporting ? <span className="spinner" /> : (
                          <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                        )}
                        Exportar transações (.CSV)
                      </button>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Inclui todas as transações com categoria, pessoa e cartão</span>
                    </div>
                  </div>
                </div>

                <div className="section-card" style={{ borderColor: 'color-mix(in srgb, var(--danger-500) 30%, var(--border))' }}>
                  <div className="section-card-head">
                    <div>
                      <div className="section-card-title" style={{ color: 'var(--danger-500)' }}>Zona de perigo</div>
                      <div className="section-card-meta">Ações irreversíveis — confirme antes de prosseguir</div>
                    </div>
                  </div>
                  <div className="settings-row">
                    <div>
                      <div className="sr-title">Excluir conta</div>
                      <div className="sr-sub">Remove o usuário e todos os seus dados permanentemente. Não pode ser desfeito.</div>
                    </div>
                    <div className="row gap-2">
                      {(users ?? []).map(u => (
                        <button
                          key={u.id}
                          className="btn btn-sm"
                          style={{ color: 'var(--danger-500)', border: '1px solid color-mix(in srgb, var(--danger-500) 35%, transparent)', background: 'color-mix(in srgb, var(--danger-500) 6%, transparent)', gap: 6, whiteSpace: 'nowrap' }}
                          onClick={() => setDeleteModal({ userId: u.id, name: u.name })}
                        >
                          {u.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      {pwdModal && (
        <ChangePasswordModal
          userId={pwdModal.userId}
          userName={pwdModal.name}
          onClose={() => setPwdModal(null)}
        />
      )}
      {deleteModal && (
        <DeleteModal
          userId={deleteModal.userId}
          userName={deleteModal.name}
          onClose={() => setDeleteModal(null)}
        />
      )}
    </>
  );
}
