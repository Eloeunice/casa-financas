import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import api from '../services/api';
import type { DashboardSummary, User, Category, Card, Transaction } from '../types';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { useAuth } from '../contexts/AuthContext';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);
ChartJS.defaults.color = '#6B7280';

function fmt(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}
function fmtDate(d: string) {
  return new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' });
}
function groupByDate(txs: Transaction[]) {
  const map = new Map<string, Transaction[]>();
  txs.forEach(t => { if (!map.has(t.date)) map.set(t.date, []); map.get(t.date)!.push(t); });
  return map;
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

function AnimatedMoney({ value, size = 36 }: { value: number; size?: number }) {
  const v = useAnimatedNumber(value);
  return (
    <span className="num" style={{ fontSize: size, fontWeight: 500, letterSpacing: '-0.025em', lineHeight: 1 }}>
      {fmt(v)}
    </span>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user: authUser } = useAuth();
  const now = new Date();

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());

  const { data: summary, isLoading } = useQuery<DashboardSummary>({
    queryKey: ['dashboard-summary', now.getFullYear(), now.getMonth() + 1],
    queryFn: () => api.get(`/dashboard/summary?year=${now.getFullYear()}&month=${now.getMonth() + 1}`).then(r => r.data),
  });
  const { data: users } = useQuery<User[]>({ queryKey: ['users'], queryFn: () => api.get('/users').then(r => r.data) });
  const { data: categories } = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => api.get('/categories').then(r => r.data) });
  const { data: cards } = useQuery<Card[]>({ queryKey: ['cards'], queryFn: () => api.get('/cards').then(r => r.data) });
  const { data: dailyRaw } = useQuery<{ date: string; userId: string; total: string }[]>({
    queryKey: ['daily-totals'],
    queryFn: () => api.get('/transactions/daily-totals?days=14').then(r => r.data),
  });

  const createMut = useMutation({
    mutationFn: (d: any) => api.post('/transactions', d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary-sidebar'] });
      closeModal();
    },
  });

  function openCreate() { setForm({ ...emptyForm(), userId: users?.[0]?.id ?? '' }); setShowModal(true); }
  function closeModal() { setShowModal(false); setForm(emptyForm()); }
  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    createMut.mutate({ ...form, amount: Number(form.amount), cardId: form.cardId || undefined, categoryId: form.categoryId || undefined });
  }

  const balance = summary?.totals.balance ?? 0;
  const expense = summary?.totals.expense ?? 0;
  const income  = summary?.totals.income ?? 0;
  const grouped = groupByDate(summary?.recentTransactions ?? []);
  const sortedDates = [...grouped.keys()].sort((a, b) => b.localeCompare(a));
  const totalUsers = (summary?.byUser ?? []).reduce((s, b) => s + b.spent, 0);

  // 14-day bar chart
  const days14: string[] = [];
  const d = new Date(); d.setDate(d.getDate() - 13);
  for (let i = 0; i < 14; i++) { days14.push(d.toISOString().split('T')[0]); d.setDate(d.getDate() + 1); }

  const barDatasets = (users ?? []).map(u => ({
    label: u.name,
    data: days14.map(day => { const row = dailyRaw?.find(r => r.date === day && r.userId === u.id); return row ? Number(row.total) : 0; }),
    backgroundColor: u.color || '#1E3FB5',
    borderRadius: 3,
    stack: 's',
  }));

  // Compute all alerts (API + synthetic)
  const allAlerts = useMemo(() => {
    const result: { cls: string; icon: string; title: string; body?: string }[] = [];

    // API alerts (limit-based)
    (summary?.alerts ?? []).forEach(a => {
      result.push({
        cls: a.severity === 'danger' ? 'danger' : 'warning',
        icon: a.severity === 'danger' ? '🚨' : '⚠️',
        title: a.message,
      });
    });

    // Upcoming credit card due dates (≤ 5 days)
    const creditCards = (cards ?? []).filter(c => c.type === 'credit' && c.billingDay);
    const upcoming = creditCards.filter(c => {
      const due = new Date(now.getFullYear(), now.getMonth(), c.billingDay!);
      if (due < now) due.setMonth(due.getMonth() + 1);
      const days = Math.ceil((due.getTime() - now.getTime()) / 86400000);
      return days <= 5 && days >= 0;
    });
    if (upcoming.length > 0) {
      result.push({
        cls: 'info',
        icon: '📅',
        title: `${upcoming.length} ${upcoming.length === 1 ? 'fatura vence' : 'faturas vencem'} nos próximos 5 dias`,
        body: upcoming.map(c => `${c.name} · dia ${c.billingDay}`).join(' · '),
      });
    }

    // Savings achievement
    if (income > 0) {
      const pct = Math.round((income - expense) / income * 100);
      if (pct >= 30) {
        result.push({
          cls: 'success',
          icon: '✅',
          title: `Ótima taxa de investimento — ${pct}% da renda poupada.`,
          body: 'Vocês estão acima da meta recomendada de 30%. Segue assim!',
        });
      }
    }

    return result;
  }, [summary, cards, income, expense]);

  // Greeting
  const dayLabel = now.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  const monthLabel = now.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  const firstName = authUser?.name?.split(' ')[0] ?? 'você';

  if (isLoading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh' }}>
      <div className="spinner" style={{ width: 36, height: 36 }} />
    </div>
  );

  return (
    <>
      <div className="app-topbar">
        <div className="topbar-left">
          <div className="breadcrumb">CASA · Finanças</div>
          <h1>Visão da casa</h1>
        </div>
        <div className="topbar-right">
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Nova transação
          </button>
        </div>
      </div>

      <div className="app-content">
        {/* ── Greeting ── */}
        <div className="row items-center justify-between" style={{ marginBottom: 4 }}>
          <div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', textTransform: 'capitalize' }}>{dayLabel}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 4 }}>
              Oi, {firstName} 👋
            </div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', textTransform: 'capitalize', fontFamily: 'var(--font-mono)' }}>
            {monthLabel}
          </div>
        </div>

        {/* ── Top row: balance + 3 metrics ── */}
        <div className="row gap-4 dash-top">
          <div className="balance-card" style={{ flex: 1.4, padding: 20, minWidth: 240 }}>
            <div className="balance-card-label">Saldo da casa</div>
            <div className="balance-card-value">
              <AnimatedMoney value={balance} />
            </div>
            <div className="balance-card-meta" style={{ gap: 8 }}>
              {/* Stacked user avatars */}
              <span style={{ display: 'inline-flex' }}>
                {(users ?? []).map((u, i) => (
                  <span key={u.id} style={{
                    width: 20, height: 20, borderRadius: '50%',
                    background: u.color || 'var(--brand-500)',
                    color: '#fff', fontSize: 9, fontWeight: 700,
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    marginLeft: i > 0 ? -6 : 0,
                    border: '2px solid var(--brand-600)',
                    flexShrink: 0,
                  }}>
                    {u.name.charAt(0)}
                  </span>
                ))}
              </span>
              <span style={{ textTransform: 'capitalize' }}>
                {(users ?? []).map(u => u.name.split(' ')[0]).join(' & ')} · {monthLabel}
              </span>
            </div>
          </div>

          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Receitas · mês</div>
            <div className="metric-value" style={{ color: 'var(--success-600)' }}>+{fmt(income)}</div>
            <span className="metric-delta up">mês atual</span>
          </div>

          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Despesas · mês</div>
            <div className="metric-value">{fmt(expense)}</div>
            <span className="metric-delta down">total gasto</span>
          </div>

          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Sobra prevista</div>
            <div className="metric-value" style={{ color: balance >= 0 ? 'var(--success-600)' : 'var(--danger-500)' }}>
              {fmt(balance)}
            </div>
            <span className="metric-delta flat">resultado do mês</span>
          </div>
        </div>

        {/* ── Middle: chart + person split ── */}
        <div className="row gap-4 dash-mid">
          <div className="section-card" style={{ flex: 2 }}>
            <div className="section-card-head">
              <div>
                <div className="section-card-title">Gastos · últimos 14 dias</div>
                <div className="section-card-meta">Quanto saiu por dia</div>
              </div>
            </div>
            <div style={{ height: 150 }}>
              <Bar
                data={{ labels: days14.map((day, i) => i === 13 ? 'hoje' : day.slice(5).replace('-', '/')), datasets: barDatasets }}
                options={{
                  responsive: true, maintainAspectRatio: false,
                  plugins: {
                    legend: { display: true, position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, padding: 12 } },
                    tooltip: { callbacks: { label: ctx => ` ${ctx.dataset.label}: ${fmt(ctx.parsed.y ?? 0)}`, title: items => `Dia ${items[0].label}` } },
                  },
                  scales: {
                    x: { grid: { display: false }, border: { display: false }, ticks: { font: { size: 10 }, color: '#6B7280', maxRotation: 0 } },
                    y: {
                      grid: { color: 'rgba(100,114,128,0.08)' }, border: { display: false }, min: 0, suggestedMax: 100,
                      ticks: {
                        font: { size: 10 }, color: '#6B7280', maxTicksLimit: 4, precision: 0,
                        callback: (value: number | string) => {
                          const n = Math.round(typeof value === 'number' ? value : 0);
                          if (n === 0) return 'R$ 0';
                          if (n >= 1000) return `R$ ${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k`;
                          return `R$ ${n}`;
                        },
                      },
                    },
                  },
                }}
              />
            </div>
          </div>

          {(summary?.byUser ?? []).length > 0 && (
            <div className="section-card" style={{ flex: 1 }}>
              <div className="section-card-head">
                <div>
                  <div className="section-card-title">Quem gastou mais</div>
                  <div className="section-card-meta">Divisão do mês</div>
                </div>
              </div>
              <div className="num" style={{ fontSize: 22, fontWeight: 500 }}>{fmt(totalUsers)}</div>
              <div className="split-bar" style={{ height: 10, marginTop: 12 }}>
                {summary!.byUser.map(({ user, spent }) => (
                  <span key={user.id} style={{ width: `${totalUsers > 0 ? Math.round(spent / totalUsers * 100) : 0}%`, background: user.color || 'var(--brand-500)', display: 'block', height: '100%' }} />
                ))}
              </div>
              <div className="col gap-3" style={{ marginTop: 14 }}>
                {summary!.byUser.map(({ user, spent, limitPct, isOverLimit, isNearLimit }) => (
                  <div key={user.id}>
                    <div className="row items-center justify-between" style={{ marginBottom: 5 }}>
                      <div className="row items-center gap-2">
                        <div style={{ width: 20, height: 20, borderRadius: '50%', background: user.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                          {user.name?.charAt(0)}
                        </div>
                        <span style={{ fontSize: 13 }}>{user.name}</span>
                      </div>
                      <div className="row items-center gap-2">
                        <span className="num" style={{ fontSize: 12 }}>{fmt(spent)}</span>
                        <span style={{ fontSize: 11, color: isOverLimit ? 'var(--danger-500)' : isNearLimit ? '#F59E0B' : 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{limitPct}%</span>
                      </div>
                    </div>
                    <div style={{ height: 4, background: 'var(--border)', borderRadius: 999 }}>
                      <div style={{ height: '100%', width: `${Math.min(limitPct, 100)}%`, background: isOverLimit ? 'var(--danger-500)' : isNearLimit ? '#F59E0B' : (user.color || 'var(--brand-500)'), borderRadius: 999, transition: 'width 0.6s ease' }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Lower: alerts + recent transactions ── */}
        <div className="row gap-4" style={{ alignItems: 'flex-start' }}>
          {/* Alerts column — only shown if there are alerts */}
          {allAlerts.length > 0 && (
            <div className="col gap-3" style={{ flex: '0 0 300px' }}>
              {allAlerts.map((a, i) => (
                <div key={i} className={`alert alert-${a.cls}`}>
                  <span className="alert-icon">{a.icon}</span>
                  <div>
                    <div className="alert-title">{a.title}</div>
                    {a.body && <div className="alert-body">{a.body}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Recent transactions */}
          <div className="section-card" style={{ flex: 1, minWidth: 0 }}>
            <div className="section-card-head">
              <div>
                <div className="section-card-title">Últimos lançamentos</div>
                <div className="section-card-meta">Hoje e dias anteriores</div>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/cards')}>Ver todos →</button>
            </div>

            {sortedDates.length === 0 ? (
              <div className="empty">
                <div className="empty-icon">📋</div>
                <div className="empty-text">Nenhum lançamento ainda</div>
                <div className="empty-sub">Clique em "Nova transação" para começar</div>
              </div>
            ) : (
              <div className="extrato">
                {sortedDates.map(date => (
                  <div className="extrato-date-group" key={date}>
                    <div className="extrato-date-header">{fmtDate(date)}</div>
                    {grouped.get(date)!.map(tx => (
                      <div className="extrato-item" key={tx.id}>
                        <div className="extrato-icon" style={{ background: (tx.category?.color ?? '#8B5CF6') + '22', color: tx.category?.color ?? '#8B5CF6' }}>
                          {tx.category?.icon ?? '💰'}
                        </div>
                        <div className="extrato-info">
                          <div className="extrato-desc">{tx.description}</div>
                          <div className="extrato-cat" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {tx.user && (
                              <span style={{ width: 14, height: 14, borderRadius: '50%', background: tx.user.color || 'var(--brand-500)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 7, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                                {tx.user.name.charAt(0)}
                              </span>
                            )}
                            {tx.user?.name}{tx.category ? ` · ${tx.category.name}` : ''}{tx.card ? ` · ${tx.card.name}` : ''}
                          </div>
                        </div>
                        <div className="extrato-amount">
                          <div className={`extrato-value ${tx.isIncome ? 'income' : 'expense'}`}>
                            {tx.isIncome ? '+' : '–'}{fmt(Number(tx.amount))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Modal nova transação ── */}
      {showModal && (
        <div className="overlay" style={{ alignItems: 'center' }} onClick={closeModal}>
          <div className="dialog" onClick={e => e.stopPropagation()}>
            <div className="dialog-head">
              <div className="dialog-title">Nova transação</div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={closeModal}>
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="type-toggle" style={{ marginBottom: 20 }}>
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
              <div className="row gap-2" style={{ marginTop: 8 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={closeModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={createMut.isPending}>
                  {createMut.isPending ? <span className="spinner" /> : 'Adicionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
