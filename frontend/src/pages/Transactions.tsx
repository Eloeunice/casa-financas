import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import type { Transaction, User, Category, Card, PaginatedResponse } from '../types';

function fmt(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}
function fmtShort(d: string) {
  return new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

const TYPE_LABELS: Record<string, string> = { debit: 'Débito', credit: 'Crédito', pix: 'PIX', cash: 'Dinheiro' };

interface FormState {
  amount: string; description: string; date: string; type: string;
  isIncome: boolean; userId: string; cardId: string; categoryId: string;
}
const emptyForm = (): FormState => ({
  amount: '', description: '', date: new Date().toISOString().split('T')[0],
  type: 'debit', isIncome: false, userId: '', cardId: '', categoryId: '',
});

export default function Transactions() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [filterCat, setFilterCat] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());

  const params = new URLSearchParams({ page: String(page), limit: '40' });
  if (search) params.set('search', search);
  if (filterUser) params.set('userId', filterUser);
  if (filterCat) params.set('categoryId', filterCat);

  const { data, isLoading } = useQuery<PaginatedResponse<Transaction>>({
    queryKey: ['transactions', params.toString()],
    queryFn: () => api.get(`/transactions?${params}`).then(r => r.data),
  });
  const { data: users } = useQuery<User[]>({ queryKey: ['users'], queryFn: () => api.get('/users').then(r => r.data) });
  const { data: categories } = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => api.get('/categories').then(r => r.data) });
  const { data: cards } = useQuery<Card[]>({ queryKey: ['cards'], queryFn: () => api.get('/cards').then(r => r.data) });

  const onSuccess = () => {
    qc.invalidateQueries({ queryKey: ['transactions'] });
    qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    qc.invalidateQueries({ queryKey: ['dashboard-summary-sidebar'] });
    closeModal();
  };
  const createMut = useMutation({ mutationFn: (d: any) => api.post('/transactions', d), onSuccess });
  const updateMut = useMutation({ mutationFn: ({ id, d }: any) => api.patch(`/transactions/${id}`, d), onSuccess });
  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/transactions/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  function openCreate() { setEditing(null); setForm({ ...emptyForm(), userId: users?.[0]?.id ?? '' }); setShowModal(true); }
  function openEdit(tx: Transaction) {
    setEditing(tx);
    setForm({ amount: String(tx.amount), description: tx.description, date: tx.date, type: tx.type, isIncome: tx.isIncome, userId: tx.userId, cardId: tx.cardId ?? '', categoryId: tx.categoryId ?? '' });
    setShowModal(true);
  }
  function closeModal() { setShowModal(false); setEditing(null); }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...form, amount: Number(form.amount), cardId: form.cardId || undefined, categoryId: form.categoryId || undefined };
    if (editing) updateMut.mutate({ id: editing.id, d: payload });
    else createMut.mutate(payload);
  }

  const items = data?.items ?? [];
  const totalPages = Math.ceil((data?.total ?? 0) / 40);
  const monthExpense = items.filter(t => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
  const monthIncome = items.filter(t => t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
  const hasFilters = !!(search || filterUser || filterCat);

  const dateGroups: { date: string; items: Transaction[] }[] = [];
  items.forEach(tx => {
    const last = dateGroups[dateGroups.length - 1];
    if (last && last.date === tx.date) last.items.push(tx);
    else dateGroups.push({ date: tx.date, items: [tx] });
  });

  return (
    <>
      {/* Topbar */}
      <div className="app-topbar">
        <div className="topbar-left">
          <div className="breadcrumb">CASA · Finanças</div>
          <h1>Transações</h1>
        </div>
        <div className="topbar-right">
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Nova
          </button>
        </div>
      </div>

      <div className="app-content">

        {/* ── Barra de filtros ── */}
        <div className="tx-filterbar">
          {/* Busca */}
          <div style={{ position: 'relative', flex: '0 0 220px' }}>
            <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              className="input"
              placeholder="Buscar descrição..."
              value={search}
              style={{ height: 36, fontSize: 13, paddingLeft: 32 }}
              onChange={e => { setSearch(e.target.value); setPage(1); }}
            />
          </div>

          {/* Chips de pessoa */}
          <div className="row items-center gap-2" style={{ flexShrink: 0 }}>
            <span className="tx-filter-label">Pessoa</span>
            <span className={`filter-chip${!filterUser ? ' active' : ''}`} onClick={() => { setFilterUser(''); setPage(1); }}>Todos</span>
            {(users ?? []).map(u => (
              <span key={u.id} className={`filter-chip${filterUser === u.id ? ' active' : ''}`} onClick={() => { setFilterUser(u.id); setPage(1); }}>
                <span className="dot" style={{ background: u.color || 'var(--brand-500)' }} />
                {u.name}
              </span>
            ))}
          </div>

          {/* Select de categoria */}
          <div className="row items-center gap-2" style={{ flexShrink: 0 }}>
            <span className="tx-filter-label">Categoria</span>
            <select
              className="input"
              style={{ height: 36, fontSize: 13, width: 160 }}
              value={filterCat}
              onChange={e => { setFilterCat(e.target.value); setPage(1); }}
            >
              <option value="">Todas</option>
              {(categories ?? []).map(c => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
          </div>

          {/* Limpar */}
          {hasFilters && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setSearch(''); setFilterUser(''); setFilterCat(''); setPage(1); }}>
              Limpar
            </button>
          )}

          {/* Resumo */}
          <div className="row gap-4" style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
            <span>Receitas <span className="num" style={{ color: 'var(--success-600)', fontWeight: 600 }}>{fmt(monthIncome)}</span></span>
            <span>Gastos <span className="num" style={{ color: 'var(--danger-500)', fontWeight: 600 }}>–{fmt(monthExpense)}</span></span>
          </div>
        </div>

        {/* ── Tabela ── */}
        <div className="section-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="row items-center justify-between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>
              {data?.total ?? 0} transações
            </span>
          </div>

          {isLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
          ) : items.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">📋</div>
              <div className="empty-text">Nenhum lançamento</div>
              <div className="empty-sub">Clique em "+ Nova" para adicionar</div>
            </div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table className="tx-table">
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>Categoria</th>
                    <th>Pessoa</th>
                    <th>Cartão</th>
                    <th>Data</th>
                    <th style={{ textAlign: 'right' }}>Valor</th>
                    <th style={{ width: 56 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {dateGroups.map(group => (
                    <React.Fragment key={group.date}>
                      <tr>
                        <td colSpan={7} style={{ padding: 0, borderBottom: 'none' }}>
                          <div style={{ background: 'var(--surface-alt)', padding: '5px 16px', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                            <span>{fmtShort(group.date)}</span>
                            <span style={{ fontFamily: 'var(--font-mono)', textTransform: 'none', letterSpacing: 0 }}>
                              {fmt(group.items.filter(t => t.isIncome).reduce((s, t) => s + Number(t.amount), 0) - group.items.filter(t => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0))}
                            </span>
                          </div>
                        </td>
                      </tr>
                      {group.items.map(tx => {
                        const cat = tx.category;
                        const user = tx.user;
                        return (
                          <tr key={tx.id}>
                            <td>
                              <div className="row items-center gap-3">
                                <span style={{ width: 30, height: 30, borderRadius: 8, background: `color-mix(in srgb, ${cat?.color ?? '#8B5CF6'} 14%, transparent)`, color: cat?.color ?? '#8B5CF6', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 }}>
                                  {cat?.icon ?? '💰'}
                                </span>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>{tx.description}</div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{TYPE_LABELS[tx.type]}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              {cat && (
                                <span className="badge" style={{ background: `color-mix(in srgb, ${cat.color} 14%, transparent)`, color: cat.color, whiteSpace: 'nowrap' }}>{cat.name}</span>
                              )}
                            </td>
                            <td>
                              {user && (
                                <div className="row items-center gap-2">
                                  <div style={{ width: 22, height: 22, borderRadius: 999, background: user.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                                    {user.name?.charAt(0)}
                                  </div>
                                  <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{user.name}</span>
                                </div>
                              )}
                            </td>
                            <td style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                              {tx.card?.name ?? '—'}
                            </td>
                            <td style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>
                              {fmtShort(tx.date)}
                            </td>
                            <td className={`num-cell ${tx.isIncome ? 'in' : 'out'}`} style={{ whiteSpace: 'nowrap' }}>
                              {tx.isIncome ? '+' : '–'}{fmt(Number(tx.amount))}
                            </td>
                            <td>
                              <div className="row gap-1">
                                <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openEdit(tx)} title="Editar">
                                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                </button>
                                <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger-500)' }} onClick={() => { if (confirm('Remover lançamento?')) deleteMut.mutate(tx.id); }} title="Remover">
                                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="row items-center justify-between" style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--text-muted)' }}>
              <span>Página {page} de {totalPages}</span>
              <div className="row gap-2">
                <button className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Anterior</button>
                <button className="btn btn-secondary btn-sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Próxima →</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dialog Modal */}
      {showModal && (
        <div className="overlay" style={{ alignItems: 'center' }} onClick={closeModal}>
          <div className="dialog" onClick={e => e.stopPropagation()}>
            <div className="dialog-head">
              <div className="dialog-title">{editing ? 'Editar lançamento' : 'Nova transação'}</div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={closeModal}>
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="type-toggle">
                <button type="button" className={`type-opt${!form.isIncome ? ' sel-expense' : ''}`} onClick={() => setForm({ ...form, isIncome: false })}>
                  ↓ Gasto
                </button>
                <button type="button" className={`type-opt${form.isIncome ? ' sel-income' : ''}`} onClick={() => setForm({ ...form, isIncome: true })}>
                  ↑ Receita
                </button>
              </div>

              <div className="form-group">
                <input className="form-input form-input-large" type="number" step="0.01" min="0.01" required placeholder="R$ 0,00"
                  value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}
                  style={{ color: form.isIncome ? 'var(--success-600)' : 'var(--danger-500)' }}
                  autoFocus />
              </div>

              <div className="form-group">
                <label className="form-label">Descrição</label>
                <input className="form-input" required placeholder="Ex: Supermercado Extra"
                  value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Data</label>
                  <input className="form-input" type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select className="form-input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                    {Object.entries(TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Pessoa</label>
                  <select className="form-input" required value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value, cardId: '' })}>
                    <option value="">Selecionar...</option>
                    {users?.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Categoria</label>
                  <select className="form-input" value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
                    <option value="">Sem categoria</option>
                    {categories?.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Cartão (opcional)</label>
                <select className="form-input" value={form.cardId} onChange={e => setForm({ ...form, cardId: e.target.value })}>
                  <option value="">Sem cartão / Dinheiro</option>
                  {cards?.filter(c => !form.userId || c.userId === form.userId).map(c => (
                    <option key={c.id} value={c.id}>{c.name} · {c.type}</option>
                  ))}
                </select>
              </div>

              <div className="row gap-2" style={{ marginTop: 4 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={closeModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={createMut.isPending || updateMut.isPending}>
                  {createMut.isPending || updateMut.isPending ? <span className="spinner" /> : editing ? 'Salvar' : 'Adicionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
