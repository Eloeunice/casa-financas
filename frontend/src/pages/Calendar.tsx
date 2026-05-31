import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import type { Transaction, Card, User, Category } from '../types';

const TX_TYPE_LABELS: Record<string, string> = { debit: 'Débito', credit: 'Crédito', pix: 'PIX', cash: 'Dinheiro' };
const DOW_FULL = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

interface TxForm { amount: string; description: string; date: string; type: string; isIncome: boolean; userId: string; cardId: string; categoryId: string; }
const emptyTxForm = (date: string): TxForm => ({ amount: '', description: '', date, type: 'debit', isIncome: false, userId: '', cardId: '', categoryId: '' });

function fmt(n: number) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n); }
function pad(n: number) { return String(n).padStart(2, '0'); }
function dateKey(y: number, m: number, d: number) { return `${y}-${pad(m)}-${pad(d)}`; }

export default function Calendar() {
  const qc = useQueryClient();
  const today = new Date();
  const todayStr = today.toISOString().split('T')[0];

  const [year, setYear] = useState(today.getFullYear());
  const [month, setMonth] = useState(today.getMonth() + 1);
  const [dayDetailDate, setDayDetailDate] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [form, setForm] = useState<TxForm>(emptyTxForm(todayStr));

  const { data: txs = [] } = useQuery<Transaction[]>({
    queryKey: ['calendar', year, month],
    queryFn: () => api.get(`/transactions/calendar?year=${year}&month=${month}`).then(r => r.data),
  });
  const { data: cards = [] } = useQuery<Card[]>({ queryKey: ['cards'], queryFn: () => api.get('/cards').then(r => r.data) });
  const { data: users = [] } = useQuery<User[]>({ queryKey: ['users'], queryFn: () => api.get('/users').then(r => r.data) });
  const { data: categories = [] } = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => api.get('/categories').then(r => r.data) });

  const mutOpts = {
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calendar', year, month] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary-sidebar'] });
      setShowModal(false);
      setEditing(null);
    },
  };
  const createMut = useMutation({ mutationFn: (d: any) => api.post('/transactions', d), ...mutOpts });
  const updateMut = useMutation({ mutationFn: ({ id, d }: any) => api.patch(`/transactions/${id}`, d), ...mutOpts });
  const deleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/transactions/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['calendar', year, month] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  function openCreate(date: string) {
    setDayDetailDate(null);
    setEditing(null);
    setForm({ ...emptyTxForm(date), userId: users[0]?.id ?? '' });
    setShowModal(true);
  }
  function openEdit(tx: Transaction) {
    setDayDetailDate(null);
    setEditing(tx);
    setForm({ amount: String(tx.amount), description: tx.description, date: tx.date, type: tx.type, isIncome: tx.isIncome, userId: tx.userId, cardId: tx.cardId ?? '', categoryId: tx.categoryId ?? '' });
    setShowModal(true);
  }
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...form, amount: Number(form.amount), cardId: form.cardId || undefined, categoryId: form.categoryId || undefined };
    if (editing) updateMut.mutate({ id: editing.id, d: payload });
    else createMut.mutate(payload);
  }

  function prevMonth() { if (month === 1) { setYear(y => y - 1); setMonth(12); } else setMonth(m => m - 1); }
  function nextMonth() { if (month === 12) { setYear(y => y + 1); setMonth(1); } else setMonth(m => m + 1); }

  const byDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    txs.forEach(t => { if (!map.has(t.date)) map.set(t.date, []); map.get(t.date)!.push(t); });
    return map;
  }, [txs]);

  const cardSpending = useMemo(() => {
    const m: Record<string, number> = {};
    for (const tx of txs) { if (tx.cardId && !tx.isIncome) m[tx.cardId] = (m[tx.cardId] ?? 0) + Number(tx.amount); }
    return m;
  }, [txs]);

  const creditCards = cards.filter(c => c.type === 'credit' && c.billingDay);
  function daysUntilDue(billingDay: number) {
    const due = new Date(today.getFullYear(), today.getMonth(), billingDay);
    if (due < today) due.setMonth(due.getMonth() + 1);
    return Math.ceil((due.getTime() - today.getTime()) / 86400000);
  }
  function getDueBadge(days: number) {
    if (days === 0) return { cls: 'today', label: 'Hoje' };
    if (days <= 5) return { cls: 'soon', label: `${days}d` };
    return { cls: 'ok', label: `${days}d` };
  }

  // Month totals
  const monthIncome = txs.filter(t => t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
  const monthExpense = txs.filter(t => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0);

  // Grid
  const firstDow = new Date(year, month - 1, 1).getDay();
  const daysInMonth = new Date(year, month, 0).getDate();
  const trailingCells = (7 - ((firstDow + daysInMonth) % 7)) % 7;

  // Day detail modal data
  const detailTxs = dayDetailDate ? (byDate.get(dayDetailDate) ?? []) : [];
  const detailDayNum = dayDetailDate ? parseInt(dayDetailDate.split('-')[2]) : 0;
  const detailDueCards = creditCards.filter(c => c.billingDay === detailDayNum);
  const detailLabel = dayDetailDate
    ? new Date(dayDetailDate + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })
    : '';

  return (
    <>
      <div className="app-topbar">
        <div className="topbar-left">
          <div className="breadcrumb">CASA · Finanças</div>
          <h1>Calendário</h1>
        </div>
        <div className="topbar-right">
          <button className="btn btn-secondary btn-sm" onClick={() => { setYear(today.getFullYear()); setMonth(today.getMonth() + 1); }}>Hoje</button>
          <button className="btn btn-secondary btn-icon btn-sm" onClick={prevMonth} title="Mês anterior">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button className="btn btn-secondary btn-icon btn-sm" onClick={nextMonth} title="Próximo mês">
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="m9 18 6-6-6-6" /></svg>
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => openCreate(todayStr)}>
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Lançar
          </button>
        </div>
      </div>

      <div className="app-content">
        {/* Month heading + summary */}
        <div className="row items-center justify-between" style={{ marginBottom: 4 }}>
          <div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 26, fontWeight: 700, letterSpacing: '-0.02em', textTransform: 'capitalize' }}>
              {MONTH_NAMES[month - 1]} {year}
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 3 }}>
              {txs.length} transação{txs.length !== 1 ? 'ões' : ''} · {fmt(monthExpense)} em despesas · {fmt(monthIncome)} em receitas
            </div>
          </div>
          <div className="row gap-4" style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            <div className="row items-center gap-2">
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--success-500)', display: 'inline-block' }} />
              Receita
            </div>
            <div className="row items-center gap-2">
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--danger-500)', display: 'inline-block' }} />
              Despesa
            </div>
            <div className="row items-center gap-2">
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--warning-500)', display: 'inline-block' }} />
              Vencimento
            </div>
          </div>
        </div>

        {/* Full-width calendar grid */}
        <div className="cal-full">
          {DOW_FULL.map(d => <div key={d} className="cal-full-head">{d}</div>)}

          {/* Leading empty cells */}
          {Array.from({ length: firstDow }).map((_, i) => (
            <div key={`lead-${i}`} className="cal-full-day dim" />
          ))}

          {/* Day cells */}
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const day = idx + 1;
            const k = dateKey(year, month, day);
            const isToday = k === todayStr;
            const dayTxs = byDate.get(k) ?? [];
            const dueCds = creditCards.filter(c => c.billingDay === day);
            const allEvCount = dueCds.length + dayTxs.length;
            const maxShow = 3;

            return (
              <div key={k} className={`cal-full-day${isToday ? ' today' : ''}`} onClick={() => setDayDetailDate(k)}>
                {/* Day number */}
                <div style={{ marginBottom: 5 }}>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 22, height: 22, borderRadius: '50%',
                    background: isToday ? 'var(--brand-500)' : 'transparent',
                    color: isToday ? '#fff' : 'var(--text-muted)',
                    fontSize: 11, fontWeight: 700,
                  }}>{day}</span>
                </div>

                {/* Vencimento chips */}
                {dueCds.slice(0, 1).map(c => (
                  <div key={c.id} className="cal-event" style={{ background: 'color-mix(in srgb, var(--warning-500) 18%, transparent)', color: 'var(--warning-600)' }}>
                    <span style={{ fontSize: 9, flexShrink: 0 }}>💳</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{c.name}</span>
                  </div>
                ))}

                {/* Transaction chips */}
                {dayTxs.slice(0, maxShow - Math.min(dueCds.length, 1)).map(tx => {
                  const color = tx.isIncome ? 'var(--success-600)' : (tx.category?.color ?? '#8B5CF6');
                  const bg = tx.isIncome ? 'color-mix(in srgb, var(--success-500) 14%, transparent)' : `color-mix(in srgb, ${tx.category?.color ?? '#8B5CF6'} 14%, transparent)`;
                  return (
                    <div key={tx.id} className="cal-event" style={{ background: bg, color }}>
                      <span style={{ fontSize: 9, flexShrink: 0 }}>{tx.category?.icon ?? (tx.isIncome ? '💰' : '•')}</span>
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis' }}>{tx.description}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 9, opacity: 0.8, flexShrink: 0, marginLeft: 2 }}>
                        {tx.isIncome ? '+' : ''}{Math.round(Number(tx.amount))}
                      </span>
                    </div>
                  );
                })}

                {allEvCount > maxShow && (
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', paddingLeft: 2, marginTop: 1 }}>+{allEvCount - maxShow} mais</div>
                )}
              </div>
            );
          })}

          {/* Trailing empty cells */}
          {Array.from({ length: trailingCells }).map((_, i) => (
            <div key={`trail-${i}`} className="cal-full-day dim" />
          ))}
        </div>

        {/* Credit card due dates summary */}
        {creditCards.length > 0 && (
          <div className="section-card">
            <div className="section-card-head">
              <div>
                <div className="section-card-title">Vencimentos de cartão</div>
                <div className="section-card-meta">Próximos 30 dias</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
              {creditCards.slice().sort((a, b) => (a.billingDay ?? 0) - (b.billingDay ?? 0)).map(card => {
                const days = daysUntilDue(card.billingDay!);
                const badge = getDueBadge(days);
                const owner = users.find(u => u.id === card.userId);
                const spent = cardSpending[card.id] ?? 0;
                return (
                  <div key={card.id} className="due-item" style={{ padding: '12px 14px', border: '1px solid var(--border)', borderRadius: 10, background: badge.cls === 'today' ? 'color-mix(in srgb, var(--danger-500) 6%, var(--surface))' : badge.cls === 'soon' ? 'color-mix(in srgb, var(--warning-500) 6%, var(--surface))' : 'var(--surface)' }}>
                    <div className="due-icon">💳</div>
                    <div className="due-info">
                      <div className="due-name">{card.name}</div>
                      <div className="due-sub">{owner?.name} · dia {card.billingDay}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 12, fontFamily: 'var(--font-mono)', fontWeight: 700, color: spent > 0 ? 'var(--danger-500)' : 'var(--text-muted)' }}>{fmt(spent)}</div>
                      <div className={`due-badge ${badge.cls}`} style={{ marginTop: 3 }}>{badge.label}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* ── Day detail modal ── */}
      {dayDetailDate && (
        <div className="overlay" style={{ alignItems: 'center' }} onClick={() => setDayDetailDate(null)}>
          <div className="dialog" style={{ maxWidth: 480, width: '100%' }} onClick={e => e.stopPropagation()}>
            <div className="dialog-head">
              <div className="dialog-title" style={{ textTransform: 'capitalize', fontSize: 15 }}>{detailLabel}</div>
              <div className="row gap-2">
                <button className="btn btn-primary btn-sm" onClick={() => openCreate(dayDetailDate)}>
                  <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                  Lançar
                </button>
                <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setDayDetailDate(null)}>
                  <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>
            </div>

            {/* Vencimentos neste dia */}
            {detailDueCards.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--warning-500)', marginBottom: 8 }}>
                  💳 Vencimento de cartão
                </div>
                {detailDueCards.map(card => {
                  const owner = users.find(u => u.id === card.userId);
                  const days = daysUntilDue(card.billingDay!);
                  return (
                    <div key={card.id} className="cal-commit-row">
                      <div className="cal-commit-icon" style={{ background: 'rgba(234,179,8,0.12)' }}>💳</div>
                      <div className="cal-commit-info">
                        <div className="cal-commit-name">{card.name}</div>
                        <div className="cal-commit-sub">{owner?.name} · {days === 0 ? 'vence hoje' : `em ${days} dias`}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div className="cal-commit-val">{fmt(cardSpending[card.id] ?? 0)}</div>
                        <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>utilizado</div>
                      </div>
                    </div>
                  );
                })}
                {detailTxs.length > 0 && <div style={{ height: 1, background: 'var(--border)', margin: '12px 0' }} />}
              </div>
            )}

            {/* Transactions */}
            {detailTxs.length === 0 && detailDueCards.length === 0 && (
              <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--text-muted)', fontSize: 13 }}>
                Nenhum lançamento neste dia.{' '}
                <span style={{ color: 'var(--brand-500)', cursor: 'pointer', fontWeight: 600 }} onClick={() => openCreate(dayDetailDate)}>Adicionar</span>
              </div>
            )}

            {detailTxs.length > 0 && (
              <>
                <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 8 }}>Lançamentos</div>
                {detailTxs.map(tx => (
                  <div key={tx.id} className="cal-tx-row">
                    <div className="cal-tx-icon" style={{ background: (tx.category?.color ?? '#8B5CF6') + '22', color: tx.category?.color ?? '#8B5CF6' }}>
                      {tx.category?.icon ?? '💰'}
                    </div>
                    <div className="cal-tx-info">
                      <div className="cal-tx-desc">{tx.description}</div>
                      <div className="cal-tx-meta">
                        {tx.user && (
                          <span style={{ width: 13, height: 13, borderRadius: '50%', background: tx.user.color || 'var(--brand-500)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 7, fontWeight: 700, color: '#fff', marginRight: 4 }}>
                            {tx.user.name.charAt(0)}
                          </span>
                        )}
                        {tx.user?.name} · {tx.category?.name ?? 'Sem categoria'}
                      </div>
                    </div>
                    <div className="row items-center gap-2">
                      <div className="cal-tx-val" style={{ color: tx.isIncome ? 'var(--success-600)' : 'var(--danger-500)' }}>
                        {tx.isIncome ? '+' : '–'}{fmt(Number(tx.amount))}
                      </div>
                      <button onClick={() => openEdit(tx)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2, borderRadius: 4, display: 'flex' }} title="Editar">
                        <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button onClick={() => { if (confirm('Remover lançamento?')) deleteMut.mutate(tx.id); }} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger-500)', padding: 2, borderRadius: 4, display: 'flex' }} title="Remover">
                        <svg viewBox="0 0 24 24" width="12" height="12" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
                      </button>
                    </div>
                  </div>
                ))}
                <div style={{ borderTop: '1px solid var(--border)', marginTop: 8, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Total do dia</span>
                  <div className="row gap-3" style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                    {detailTxs.filter(t => t.isIncome).length > 0 && (
                      <span style={{ color: 'var(--success-600)' }}>+{fmt(detailTxs.filter(t => t.isIncome).reduce((s, t) => s + Number(t.amount), 0))}</span>
                    )}
                    {detailTxs.filter(t => !t.isIncome).length > 0 && (
                      <span style={{ color: 'var(--danger-500)' }}>–{fmt(detailTxs.filter(t => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0))}</span>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Create / Edit modal ── */}
      {showModal && (
        <div className="overlay" style={{ alignItems: 'center' }} onClick={() => { setShowModal(false); setEditing(null); }}>
          <div className="dialog" onClick={e => e.stopPropagation()}>
            <div className="dialog-head">
              <div className="dialog-title">{editing ? 'Editar lançamento' : 'Novo lançamento'}</div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={() => { setShowModal(false); setEditing(null); }}>
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="type-toggle">
                <button type="button" className={`type-opt${!form.isIncome ? ' sel-expense' : ''}`} onClick={() => setForm({ ...form, isIncome: false })}>↓ Gasto</button>
                <button type="button" className={`type-opt${form.isIncome ? ' sel-income' : ''}`} onClick={() => setForm({ ...form, isIncome: true })}>↑ Receita</button>
              </div>
              <div className="form-group">
                <input className="form-input form-input-large" type="number" step="0.01" min="0.01" required placeholder="R$ 0,00"
                  value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}
                  style={{ color: form.isIncome ? 'var(--success-600)' : 'var(--danger-500)' }} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label">Descrição</label>
                <input className="form-input" required placeholder="Ex: Supermercado Extra" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Data</label>
                  <input className="form-input" type="date" required value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select className="form-input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                    {Object.entries(TX_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Pessoa</label>
                  <select className="form-input" required value={form.userId} onChange={e => setForm({ ...form, userId: e.target.value, cardId: '' })}>
                    <option value="">Selecionar...</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Categoria</label>
                  <select className="form-input" value={form.categoryId} onChange={e => setForm({ ...form, categoryId: e.target.value })}>
                    <option value="">Sem categoria</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Cartão (opcional)</label>
                <select className="form-input" value={form.cardId} onChange={e => setForm({ ...form, cardId: e.target.value })}>
                  <option value="">Sem cartão / Dinheiro</option>
                  {cards.filter(c => !form.userId || c.userId === form.userId).map(c => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="row gap-2" style={{ marginTop: 4 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={() => { setShowModal(false); setEditing(null); }}>Cancelar</button>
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
