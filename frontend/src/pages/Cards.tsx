import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import type { Transaction, User, Category, Card, PaginatedResponse } from '../types';

// ─── Card constants ──────────────────────────────────────────────────────────

const CARD_COLORS = [
  { bg: 'linear-gradient(135deg,#3B0764,#6D28D9)', label: 'Violeta' },
  { bg: 'linear-gradient(135deg,#064E3B,#059669)', label: 'Verde' },
  { bg: 'linear-gradient(135deg,#1E1B4B,#4338CA)', label: 'Azul' },
  { bg: 'linear-gradient(135deg,#7F1D1D,#DC2626)', label: 'Vermelho' },
  { bg: 'linear-gradient(135deg,#0C4A6E,#0284C7)', label: 'Céu' },
  { bg: 'linear-gradient(135deg,#1C1917,#57534E)', label: 'Grafite' },
];

const BANK_CLASSES: Record<string, string> = {
  itau: 'cc-itau', nubank: 'cc-nubank', inter: 'cc-inter',
  santander: 'cc-santander', bradesco: 'cc-bradesco', caixa: 'cc-caixa',
  bb: 'cc-bb', c6: 'cc-c6', xp: 'cc-xp', btg: 'cc-btg',
};

const BRAND_KEYWORDS: [string, string][] = [
  ['american express', 'Amex'], ['amex', 'Amex'],
  ['mastercard', 'Mastercard'], ['master', 'Mastercard'],
  ['hipercard', 'Hipercard'], ['hiper', 'Hipercard'],
  ['visa', 'Visa'], ['elo', 'Elo'],
];

function detectBrandFromName(name: string): string {
  const lower = name.toLowerCase();
  for (const [key, brand] of BRAND_KEYWORDS) {
    if (lower.includes(key)) return brand;
  }
  return '';
}

function BrandLogo({ brand }: { brand: string }) {
  const b = (brand ?? '').toLowerCase();
  if (b.includes('visa')) return (
    <svg viewBox="0 0 60 20" width="44" height="15" aria-label="Visa">
      <text x="0" y="17" fontFamily="Arial Black, sans-serif" fontStyle="italic" fontWeight="900" fontSize="20" fill="#fff" letterSpacing="-1">VISA</text>
    </svg>
  );
  if (b.includes('master')) return (
    <svg viewBox="0 0 38 24" width="38" height="24" aria-label="Mastercard">
      <circle cx="14" cy="12" r="12" fill="#EB001B" opacity="0.9" />
      <circle cx="24" cy="12" r="12" fill="#F79E1B" opacity="0.9" />
      <path d="M19 5.27a12 12 0 0 1 0 13.46A12 12 0 0 1 19 5.27z" fill="#FF5F00" opacity="0.9" />
    </svg>
  );
  if (b.includes('elo')) return (
    <svg viewBox="0 0 48 20" width="40" height="16" aria-label="Elo">
      <rect width="48" height="20" rx="3" fill="#FFD700" opacity="0.1"/>
      <text x="4" y="15" fontFamily="Arial Black, sans-serif" fontWeight="900" fontSize="14" fill="#FFD700" letterSpacing="1">elo</text>
    </svg>
  );
  if (b.includes('amex')) return (
    <svg viewBox="0 0 60 18" width="46" height="14" aria-label="Amex">
      <text x="0" y="14" fontFamily="Arial Black, sans-serif" fontWeight="900" fontSize="12" fill="#fff" letterSpacing="0.5">AMEX</text>
    </svg>
  );
  if (b.includes('hiper')) return (
    <svg viewBox="0 0 72 18" width="56" height="14" aria-label="Hipercard">
      <text x="0" y="14" fontFamily="Arial Black, sans-serif" fontWeight="900" fontSize="12" fill="#FF1A1A" letterSpacing="0.3">HIPER</text>
    </svg>
  );
  if (brand) return <span style={{ fontSize: 10, fontWeight: 700, opacity: 0.85, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{brand}</span>;
  return null;
}

const CARD_TYPE_LABELS: Record<string, string> = { credit: 'Crédito', debit: 'Débito', account: 'Conta' };
const TX_TYPE_LABELS: Record<string, string> = { debit: 'Débito', credit: 'Crédito', pix: 'PIX', cash: 'Dinheiro' };

function fmt(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}
function fmtShort(d: string) {
  return new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

// ─── Card form ───────────────────────────────────────────────────────────────

interface CardFormState { name: string; type: string; gradient: string; brand: string; creditLimit: string; billingDay: string; active: boolean; }
const emptyCardForm = (): CardFormState => ({ name: '', type: 'credit', gradient: CARD_COLORS[0].bg, brand: '', creditLimit: '', billingDay: '', active: true });

function detectBankClass(card: Card): string {
  const nameLower = card.name?.toLowerCase() ?? '';
  const brandLower = card.brand?.toLowerCase() ?? '';
  for (const [key, cls] of Object.entries(BANK_CLASSES)) {
    if (nameLower.includes(key) || brandLower.includes(key)) return cls;
  }
  return '';
}

// ─── Transaction form ────────────────────────────────────────────────────────

interface TxFormState { amount: string; description: string; date: string; type: string; isIncome: boolean; userId: string; cardId: string; categoryId: string; }
const emptyTxForm = (): TxFormState => ({ amount: '', description: '', date: new Date().toISOString().split('T')[0], type: 'debit', isIncome: false, userId: '', cardId: '', categoryId: '' });

// ─── Component ───────────────────────────────────────────────────────────────

export default function Cards() {
  const qc = useQueryClient();

  // Card modal state
  const [showCardModal, setShowCardModal] = useState(false);
  const [cardEditing, setCardEditing] = useState<Card | null>(null);
  const [cardForm, setCardForm] = useState<CardFormState>(emptyCardForm());
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  // Transaction list state
  const [txPage, setTxPage] = useState(1);
  const [txSearch, setTxSearch] = useState('');
  const [txFilterUser, setTxFilterUser] = useState('');
  const [txFilterCat, setTxFilterCat] = useState('');
  const [showTxModal, setShowTxModal] = useState(false);
  const [txEditing, setTxEditing] = useState<Transaction | null>(null);
  const [txForm, setTxForm] = useState<TxFormState>(emptyTxForm());

  // ── Queries ──────────────────────────────────────────────────────────────

  const { data: cards, isLoading } = useQuery<Card[]>({ queryKey: ['cards'], queryFn: () => api.get('/cards').then(r => r.data) });
  const { data: users } = useQuery<User[]>({ queryKey: ['users'], queryFn: () => api.get('/users').then(r => r.data) });
  const { data: categories } = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => api.get('/categories').then(r => r.data) });

  const now = new Date();
  const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const monthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-31`;
  const { data: monthTxData } = useQuery({
    queryKey: ['transactions', 'card-usage', monthStart],
    queryFn: () => api.get('/transactions', { params: { startDate: monthStart, endDate: monthEnd, limit: 1000 } }).then(r => r.data),
  });
  const cardUsage = useMemo(() => {
    const m: Record<string, number> = {};
    for (const tx of (monthTxData?.items ?? [])) {
      if (tx.cardId && !tx.isIncome) m[tx.cardId] = (m[tx.cardId] ?? 0) + Number(tx.amount);
    }
    return m;
  }, [monthTxData]);

  const { data: cardTxData } = useQuery({
    queryKey: ['transactions', 'by-card', selectedCardId],
    queryFn: () => api.get('/transactions', { params: { cardId: selectedCardId, limit: 100 } }).then(r => r.data),
    enabled: !!selectedCardId,
  });

  const txParams = new URLSearchParams({ page: String(txPage), limit: '40' });
  if (txSearch) txParams.set('search', txSearch);
  if (txFilterUser) txParams.set('userId', txFilterUser);
  if (txFilterCat) txParams.set('categoryId', txFilterCat);
  const { data: txData, isLoading: txLoading } = useQuery<PaginatedResponse<Transaction>>({
    queryKey: ['transactions', txParams.toString()],
    queryFn: () => api.get(`/transactions?${txParams}`).then(r => r.data),
  });

  // ── Mutations – cards ─────────────────────────────────────────────────────

  const cardOnSuccess = () => { qc.invalidateQueries({ queryKey: ['cards'] }); closeCardModal(); };
  const cardCreateMut = useMutation({ mutationFn: (d: any) => api.post('/cards', d), onSuccess: cardOnSuccess });
  const cardUpdateMut = useMutation({ mutationFn: ({ id, d }: any) => api.patch(`/cards/${id}`, d), onSuccess: cardOnSuccess });
  const cardDeleteMut = useMutation({ mutationFn: (id: string) => api.delete(`/cards/${id}`), onSuccess: () => qc.invalidateQueries({ queryKey: ['cards'] }) });

  // ── Mutations – transactions ──────────────────────────────────────────────

  const txOnSuccess = () => {
    qc.invalidateQueries({ queryKey: ['transactions'] });
    qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    qc.invalidateQueries({ queryKey: ['dashboard-summary-sidebar'] });
    closeTxModal();
  };
  const txCreateMut = useMutation({ mutationFn: (d: any) => api.post('/transactions', d), onSuccess: txOnSuccess });
  const txUpdateMut = useMutation({ mutationFn: ({ id, d }: any) => api.patch(`/transactions/${id}`, d), onSuccess: txOnSuccess });
  const txDeleteMut = useMutation({
    mutationFn: (id: string) => api.delete(`/transactions/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['dashboard-summary'] });
    },
  });

  // ── Card handlers ─────────────────────────────────────────────────────────

  function openCardCreate() { setCardEditing(null); setCardForm(emptyCardForm()); setShowCardModal(true); }
  function openCardEdit(c: Card) {
    setCardEditing(c);
    setCardForm({ name: c.name, type: c.type, gradient: c.color, brand: c.brand || '', creditLimit: String(c.creditLimit || ''), billingDay: String(c.billingDay || ''), active: c.active });
    setShowCardModal(true);
  }
  function closeCardModal() { setShowCardModal(false); setCardEditing(null); }
  function handleCardSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...cardForm, color: cardForm.gradient, creditLimit: cardForm.creditLimit ? Number(cardForm.creditLimit) : 0, billingDay: cardForm.billingDay ? Number(cardForm.billingDay) : null };
    if (cardEditing) cardUpdateMut.mutate({ id: cardEditing.id, d: payload });
    else cardCreateMut.mutate(payload);
  }

  // ── Transaction handlers ──────────────────────────────────────────────────

  function openTxCreate() { setTxEditing(null); setTxForm({ ...emptyTxForm(), userId: users?.[0]?.id ?? '' }); setShowTxModal(true); }
  function openTxEdit(tx: Transaction) {
    setTxEditing(tx);
    setTxForm({ amount: String(tx.amount), description: tx.description, date: tx.date, type: tx.type, isIncome: tx.isIncome, userId: tx.userId, cardId: tx.cardId ?? '', categoryId: tx.categoryId ?? '' });
    setShowTxModal(true);
  }
  function closeTxModal() { setShowTxModal(false); setTxEditing(null); }
  function handleTxSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { ...txForm, amount: Number(txForm.amount), cardId: txForm.cardId || undefined, categoryId: txForm.categoryId || undefined };
    if (txEditing) txUpdateMut.mutate({ id: txEditing.id, d: payload });
    else txCreateMut.mutate(payload);
  }

  // ── Computed ──────────────────────────────────────────────────────────────

  const getUser = (uid: string) => users?.find(u => u.id === uid);
  const txItems = txData?.items ?? [];
  const txTotalPages = Math.ceil((txData?.total ?? 0) / 40);
  const txHasFilters = !!(txSearch || txFilterUser || txFilterCat);
  const txMonthExpense = txItems.filter(t => !t.isIncome).reduce((s, t) => s + Number(t.amount), 0);
  const txMonthIncome = txItems.filter(t => t.isIncome).reduce((s, t) => s + Number(t.amount), 0);

  const dateGroups: { date: string; items: Transaction[] }[] = [];
  txItems.forEach(tx => {
    const last = dateGroups[dateGroups.length - 1];
    if (last && last.date === tx.date) last.items.push(tx);
    else dateGroups.push({ date: tx.date, items: [tx] });
  });

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <>
      <div className="app-topbar">
        <div className="topbar-left">
          <div className="breadcrumb">CASA · Finanças</div>
          <h1>Cartões & Extrato</h1>
        </div>
        <div className="topbar-right">
          <button className="btn btn-secondary btn-sm" onClick={openTxCreate}>
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Nova transação
          </button>
          <button className="btn btn-primary btn-sm" onClick={openCardCreate}>
            <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            Novo cartão
          </button>
        </div>
      </div>

      <div className="app-content">
        {isLoading && <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>}

        {/* ── Cards grid ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px,1fr))', gap: 16 }}>
          {(cards ?? []).map((card, i) => {
            const owner = getUser(card.userId);
            const bankClass = detectBankClass(card);
            const gradient = card.color?.startsWith('linear') ? card.color : CARD_COLORS[i % CARD_COLORS.length].bg;
            const used = cardUsage[card.id] ?? 0;
            const limit = Number(card.creditLimit) || 0;
            const usePct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
            const isSelected = selectedCardId === card.id;
            const barColor = usePct > 85 ? 'var(--danger-500)' : usePct > 60 ? 'var(--warning-500)' : 'rgba(255,255,255,0.85)';
            return (
              <div key={card.id} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div
                  className={`cc-card fade-up${bankClass ? ' ' + bankClass : ''}`}
                  style={{ ...(bankClass ? {} : { background: gradient }), cursor: 'pointer', outline: isSelected ? '2px solid var(--brand-400)' : 'none', outlineOffset: 2 }}
                  onClick={() => setSelectedCardId(isSelected ? null : card.id)}
                >
                  <div className="cc-pattern" />
                  <div className="cc-row" style={{ alignItems: 'center' }}>
                    {card.brand ? <BrandLogo brand={card.brand} /> : <span className="cc-bank">{CARD_TYPE_LABELS[card.type]}</span>}
                    <span className="cc-chip" />
                  </div>
                  <div className="cc-num">•••• •••• •••• ••••</div>
                  <div className="cc-row" style={{ alignItems: 'flex-end' }}>
                    <div>
                      <div className="cc-name">{card.name}</div>
                      {!card.active && <div style={{ fontSize: 10, opacity: 0.5, marginTop: 2 }}>Inativo</div>}
                    </div>
                    {owner && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <div style={{ width: 20, height: 20, borderRadius: '50%', background: owner.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, fontWeight: 700, color: '#fff' }}>
                          {owner.name.charAt(0)}
                        </div>
                        <span style={{ fontSize: 10, opacity: 0.75 }}>{owner.name}</span>
                      </div>
                    )}
                  </div>
                  {card.type === 'credit' && limit > 0 && (
                    <div style={{ marginTop: 10 }}>
                      <div style={{ height: 3, borderRadius: 4, background: 'rgba(255,255,255,0.2)', marginBottom: 6 }}>
                        <div style={{ height: '100%', borderRadius: 4, width: `${usePct}%`, background: barColor, transition: 'width 0.4s ease' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, opacity: 0.7 }}>
                        <span>{fmt(used)} usados</span>
                        <span>{fmt(limit - used)} disponível</span>
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-secondary btn-sm" style={{ flex: 1 }} onClick={() => openCardEdit(card)}>Editar</button>
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger-500)' }} onClick={() => { if (confirm('Remover cartão?')) cardDeleteMut.mutate(card.id); }}>Remover</button>
                </div>
              </div>
            );
          })}

          {(cards ?? []).length === 0 && !isLoading && (
            <div className="empty" style={{ gridColumn: '1/-1' }}>
              <div className="empty-icon">💳</div>
              <div className="empty-text">Nenhum cartão ainda</div>
              <div className="empty-sub">Adicione seu cartão de crédito ou débito</div>
            </div>
          )}
        </div>

        {/* ── Invoice panel ── */}
        {selectedCardId && (() => {
          const card = (cards ?? []).find(c => c.id === selectedCardId);
          const txs: Transaction[] = cardTxData?.items ?? [];
          const owner = getUser(card?.userId ?? '');

          const expenses = txs.filter(t => !t.isIncome);
          const totalFatura = expenses.reduce((s, t) => s + Number(t.amount), 0);
          const limit = Number(card?.creditLimit) || 0;
          const used = cardUsage[card?.id ?? ''] ?? 0;
          const available = limit > 0 ? limit - used : 0;
          const usePct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
          const barColor = usePct > 85 ? 'var(--danger-500)' : usePct > 60 ? 'var(--warning-500)' : 'var(--brand-500)';

          const catTotals: Record<string, { name: string; icon: string; color: string; total: number }> = {};
          for (const tx of expenses) {
            if (tx.category) {
              const cid = tx.category.id;
              if (!catTotals[cid]) catTotals[cid] = { name: tx.category.name, icon: tx.category.icon || '', color: tx.category.color || '#8B5CF6', total: 0 };
              catTotals[cid].total += Number(tx.amount);
            }
          }
          const topCat = Object.values(catTotals).sort((a, b) => b.total - a.total)[0];

          let dueLabel = '—';
          let dueSub = '';
          if (card?.billingDay) {
            const today2 = new Date();
            const due = new Date(today2.getFullYear(), today2.getMonth(), card.billingDay);
            if (due < today2) due.setMonth(due.getMonth() + 1);
            const days = Math.ceil((due.getTime() - today2.getTime()) / 86400000);
            dueLabel = `dia ${card.billingDay}`;
            dueSub = days === 0 ? 'hoje' : `em ${days}d`;
          }

          const groups: { date: string; items: Transaction[] }[] = [];
          for (const tx of txs) {
            const last = groups[groups.length - 1];
            if (last && last.date === tx.date) last.items.push(tx);
            else groups.push({ date: tx.date, items: [tx] });
          }

          const monthName = new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

          const kpis = [
            { label: 'Total fatura', value: fmt(totalFatura), color: 'var(--danger-500)', sub: `${expenses.length} lançamento${expenses.length !== 1 ? 's' : ''}` },
            ...(limit > 0 ? [{ label: 'Disponível', value: fmt(available), color: available < limit * 0.15 ? 'var(--danger-500)' : 'var(--success-600)', sub: `de ${fmt(limit)}` }] : []),
            ...(card?.billingDay ? [{ label: 'Vencimento', value: dueLabel, color: 'var(--text)', sub: dueSub }] : []),
            ...(topCat ? [{ label: 'Maior gasto', value: `${topCat.icon} ${topCat.name}`, color: topCat.color, sub: fmt(topCat.total) }] : []),
          ];

          return (
            <div className="section-card fade-up" style={{ padding: 0, overflow: 'hidden' }}>
              {/* Header */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{card?.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, textTransform: 'capitalize' }}>
                    Fatura de {monthName}{owner ? ` · ${owner.name}` : ''}
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setSelectedCardId(null)}>
                  <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                  Fechar
                </button>
              </div>

              {/* KPI strip */}
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${kpis.length}, 1fr)`, borderBottom: '1px solid var(--border)' }}>
                {kpis.map((kpi, i) => (
                  <div key={i} style={{ padding: '14px 18px', borderRight: i < kpis.length - 1 ? '1px solid var(--border)' : 'none' }}>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 6 }}>{kpi.label}</div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: 17, fontWeight: 700, color: kpi.color }}>{kpi.value}</div>
                    {kpi.sub && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{kpi.sub}</div>}
                  </div>
                ))}
              </div>

              {/* Usage bar */}
              {limit > 0 && (
                <div style={{ padding: '10px 20px', background: 'var(--surface-alt)', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap', fontWeight: 600 }}>Limite usado</span>
                  <div style={{ flex: 1, height: 7, borderRadius: 4, background: 'var(--border)' }}>
                    <div style={{ height: '100%', borderRadius: 4, width: `${usePct}%`, background: barColor, transition: 'width 0.5s ease' }} />
                  </div>
                  <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 700, color: barColor, whiteSpace: 'nowrap' }}>{usePct.toFixed(0)}%</span>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{fmt(used)} / {fmt(limit)}</span>
                </div>
              )}

              {/* Transactions */}
              {!cardTxData ? (
                <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}><div className="spinner" /></div>
              ) : txs.length === 0 ? (
                <div className="empty"><div className="empty-icon">📋</div><div className="empty-text">Nenhuma transação neste cartão</div></div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table className="tx-table">
                    <thead>
                      <tr>
                        <th>Descrição</th>
                        <th>Categoria</th>
                        <th>Pessoa</th>
                        <th>Data</th>
                        <th style={{ textAlign: 'right' }}>Valor</th>
                        <th style={{ width: 56 }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {groups.map(group => (
                        <React.Fragment key={group.date}>
                          <tr>
                            <td colSpan={6} style={{ padding: 0, borderBottom: 'none' }}>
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
                            const txUser = tx.user;
                            return (
                              <tr key={tx.id}>
                                <td>
                                  <div className="row items-center gap-3">
                                    <span style={{ width: 30, height: 30, borderRadius: 8, background: `color-mix(in srgb, ${cat?.color ?? '#8B5CF6'} 14%, transparent)`, color: cat?.color ?? '#8B5CF6', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 }}>
                                      {cat?.icon ?? '💰'}
                                    </span>
                                    <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 260 }}>{tx.description}</div>
                                  </div>
                                </td>
                                <td>
                                  {cat && <span className="badge" style={{ background: `color-mix(in srgb, ${cat.color} 14%, transparent)`, color: cat.color, whiteSpace: 'nowrap' }}>{cat.name}</span>}
                                </td>
                                <td>
                                  {txUser && (
                                    <div className="row items-center gap-2">
                                      <div style={{ width: 22, height: 22, borderRadius: 999, background: txUser.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0 }}>{txUser.name?.charAt(0)}</div>
                                      <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{txUser.name}</span>
                                    </div>
                                  )}
                                </td>
                                <td style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap' }}>{fmtShort(tx.date)}</td>
                                <td className={`num-cell ${tx.isIncome ? 'in' : 'out'}`} style={{ whiteSpace: 'nowrap' }}>
                                  {tx.isIncome ? '+' : '–'}{fmt(Number(tx.amount))}
                                </td>
                                <td>
                                  <div className="row gap-1">
                                    <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openTxEdit(tx)} title="Editar">
                                      <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                    </button>
                                    <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger-500)' }} onClick={() => { if (confirm('Remover lançamento?')) txDeleteMut.mutate(tx.id); }} title="Remover">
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
            </div>
          );
        })()}

        {/* ── Vencimentos ── */}
        {(cards ?? []).filter(c => c.type === 'credit' && c.billingDay).length > 0 && (
          <div className="section-card">
            <div className="section-card-head">
              <div>
                <div className="section-card-title">Vencimentos</div>
                <div className="section-card-meta">Próximos 30 dias</div>
              </div>
            </div>
            <div className="col gap-3">
              {(cards ?? [])
                .filter(c => c.type === 'credit' && c.billingDay)
                .sort((a, b) => (a.billingDay ?? 0) - (b.billingDay ?? 0))
                .map(card => {
                  const today = new Date();
                  const due = new Date(today.getFullYear(), today.getMonth(), card.billingDay!);
                  if (due < today) due.setMonth(due.getMonth() + 1);
                  const days = Math.ceil((due.getTime() - today.getTime()) / 86400000);
                  const urgent = days <= 5;
                  const owner = getUser(card.userId);
                  return (
                    <div key={card.id} style={{ padding: 14, border: '1px solid var(--border)', borderRadius: 12, background: urgent ? 'color-mix(in srgb, var(--warning-500) 8%, var(--surface))' : 'var(--surface)' }}>
                      <div className="row items-center gap-3">
                        <div style={{ width: 32, height: 32, borderRadius: 8, background: 'var(--surface-alt)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
                          💳
                        </div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{card.name}</div>
                          <div style={{ fontSize: 11, color: urgent ? 'var(--warning-600)' : 'var(--text-muted)', fontWeight: urgent ? 600 : 400, marginTop: 2 }}>
                            {owner?.name ? `${owner.name} · ` : ''}dia {card.billingDay} · {days === 0 ? 'hoje' : `em ${days} dias`}
                          </div>
                        </div>
                        {Number(card.creditLimit) > 0 && (
                          <span className="num" style={{ fontSize: 14, fontWeight: 500 }}>
                            {fmt(Number(card.creditLimit))}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* ── Extrato Geral ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, marginBottom: 4 }}>
          <div style={{ height: 1, flex: 1, background: 'var(--border)' }} />
          <span style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>Extrato</span>
          <div style={{ height: 1, flex: 1, background: 'var(--border)' }} />
        </div>

        {/* Filter bar */}
        <div className="tx-filterbar">
          <div style={{ position: 'relative', flex: '0 0 220px' }}>
            <svg style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round">
              <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
            </svg>
            <input
              className="input"
              placeholder="Buscar descrição..."
              value={txSearch}
              style={{ height: 36, fontSize: 13, paddingLeft: 32 }}
              onChange={e => { setTxSearch(e.target.value); setTxPage(1); }}
            />
          </div>

          <div className="row items-center gap-2" style={{ flexShrink: 0 }}>
            <span className="tx-filter-label">Pessoa</span>
            <span className={`filter-chip${!txFilterUser ? ' active' : ''}`} onClick={() => { setTxFilterUser(''); setTxPage(1); }}>Todos</span>
            {(users ?? []).map(u => (
              <span key={u.id} className={`filter-chip${txFilterUser === u.id ? ' active' : ''}`} onClick={() => { setTxFilterUser(u.id); setTxPage(1); }}>
                <span className="dot" style={{ background: u.color || 'var(--brand-500)' }} />
                {u.name}
              </span>
            ))}
          </div>

          <div className="row items-center gap-2" style={{ flexShrink: 0 }}>
            <span className="tx-filter-label">Categoria</span>
            <select
              className="input"
              style={{ height: 36, fontSize: 13, width: 160 }}
              value={txFilterCat}
              onChange={e => { setTxFilterCat(e.target.value); setTxPage(1); }}
            >
              <option value="">Todas</option>
              {(categories ?? []).map(c => (
                <option key={c.id} value={c.id}>{c.icon} {c.name}</option>
              ))}
            </select>
          </div>

          {txHasFilters && (
            <button className="btn btn-ghost btn-sm" onClick={() => { setTxSearch(''); setTxFilterUser(''); setTxFilterCat(''); setTxPage(1); }}>
              Limpar
            </button>
          )}

          <div className="row gap-4" style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text-muted)' }}>
            <span>Receitas <span className="num" style={{ color: 'var(--success-600)', fontWeight: 600 }}>{fmt(txMonthIncome)}</span></span>
            <span>Gastos <span className="num" style={{ color: 'var(--danger-500)', fontWeight: 600 }}>–{fmt(txMonthExpense)}</span></span>
          </div>
        </div>

        {/* Transaction table */}
        <div className="section-card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="row items-center justify-between" style={{ padding: '14px 20px', borderBottom: '1px solid var(--border)' }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>{txData?.total ?? 0} transações</span>
          </div>

          {txLoading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>
          ) : txItems.length === 0 ? (
            <div className="empty">
              <div className="empty-icon">📋</div>
              <div className="empty-text">Nenhum lançamento</div>
              <div className="empty-sub">Clique em "+ Nova transação" para adicionar</div>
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
                        const txUser = tx.user;
                        return (
                          <tr key={tx.id}>
                            <td>
                              <div className="row items-center gap-3">
                                <span style={{ width: 30, height: 30, borderRadius: 8, background: `color-mix(in srgb, ${cat?.color ?? '#8B5CF6'} 14%, transparent)`, color: cat?.color ?? '#8B5CF6', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 }}>
                                  {cat?.icon ?? '💰'}
                                </span>
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 200 }}>{tx.description}</div>
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>{TX_TYPE_LABELS[tx.type]}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              {cat && (
                                <span className="badge" style={{ background: `color-mix(in srgb, ${cat.color} 14%, transparent)`, color: cat.color, whiteSpace: 'nowrap' }}>{cat.name}</span>
                              )}
                            </td>
                            <td>
                              {txUser && (
                                <div className="row items-center gap-2">
                                  <div style={{ width: 22, height: 22, borderRadius: 999, background: txUser.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                                    {txUser.name?.charAt(0)}
                                  </div>
                                  <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{txUser.name}</span>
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
                                <button className="btn btn-ghost btn-icon btn-sm" onClick={() => openTxEdit(tx)} title="Editar">
                                  <svg viewBox="0 0 24 24" width="13" height="13" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                                </button>
                                <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger-500)' }} onClick={() => { if (confirm('Remover lançamento?')) txDeleteMut.mutate(tx.id); }} title="Remover">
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

          {txTotalPages > 1 && (
            <div className="row items-center justify-between" style={{ padding: '12px 20px', borderTop: '1px solid var(--border)', fontSize: 12, color: 'var(--text-muted)' }}>
              <span>Página {txPage} de {txTotalPages}</span>
              <div className="row gap-2">
                <button className="btn btn-ghost btn-sm" disabled={txPage <= 1} onClick={() => setTxPage(p => p - 1)}>← Anterior</button>
                <button className="btn btn-secondary btn-sm" disabled={txPage >= txTotalPages} onClick={() => setTxPage(p => p + 1)}>Próxima →</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Modal: Cartão ── */}
      {showCardModal && (
        <div className="overlay" style={{ alignItems: 'center' }} onClick={closeCardModal}>
          <div className="dialog" onClick={e => e.stopPropagation()}>
            <div className="dialog-head">
              <span className="dialog-title">{cardEditing ? 'Editar cartão' : 'Novo cartão'}</span>
              <button className="btn btn-ghost btn-sm" style={{ padding: '4px 8px' }} onClick={closeCardModal}>
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2.2" fill="none" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="cc-card" style={{ background: cardForm.gradient, marginBottom: 24, minHeight: 140 }}>
              <div className="cc-pattern" />
              <div className="cc-row" style={{ alignItems: 'center' }}>
                {cardForm.brand ? <BrandLogo brand={cardForm.brand} /> : <span className="cc-bank">{CARD_TYPE_LABELS[cardForm.type] || 'Tipo'}</span>}
                <span className="cc-chip" />
              </div>
              <div className="cc-num">•••• •••• •••• ••••</div>
              <div className="cc-row">
                <div className="cc-name">{cardForm.name || 'Nome do cartão'}</div>
              </div>
            </div>

            <form onSubmit={handleCardSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Nome</label>
                  <input className="form-input" required placeholder="Ex: Nubank Visa" value={cardForm.name} onChange={e => {
                    const name = e.target.value;
                    const detected = detectBrandFromName(name);
                    setCardForm(prev => ({ ...prev, name, brand: detected || prev.brand }));
                  }} />
                </div>
                <div className="form-group">
                  <label className="form-label">Bandeira</label>
                  <input className="form-input" placeholder="Visa, Master..." value={cardForm.brand} onChange={e => setCardForm({ ...cardForm, brand: e.target.value })} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select className="form-input" value={cardForm.type} onChange={e => setCardForm({ ...cardForm, type: e.target.value })}>
                    {Object.entries(CARD_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                {cardForm.type === 'credit' && (
                  <div className="form-group">
                    <label className="form-label">Limite (R$)</label>
                    <input className="form-input" type="number" min="0" step="0.01" placeholder="0,00" value={cardForm.creditLimit} onChange={e => setCardForm({ ...cardForm, creditLimit: e.target.value })} />
                  </div>
                )}
              </div>

              {cardForm.type === 'credit' && (
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">Dia de vencimento</label>
                    <input className="form-input" type="number" min="1" max="31" placeholder="Ex: 15" value={cardForm.billingDay} onChange={e => setCardForm({ ...cardForm, billingDay: e.target.value })} />
                  </div>
                  <div className="form-group" />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">Cor do cartão</label>
                <div className="color-dots">
                  {CARD_COLORS.map(({ bg, label }) => (
                    <div key={bg} className={`color-dot${cardForm.gradient === bg ? ' sel' : ''}`} style={{ background: bg }} title={label} onClick={() => setCardForm({ ...cardForm, gradient: bg })} />
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={closeCardModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={cardCreateMut.isPending || cardUpdateMut.isPending}>
                  {cardCreateMut.isPending || cardUpdateMut.isPending ? <span className="spinner" /> : cardEditing ? 'Salvar' : 'Criar cartão'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal: Transação ── */}
      {showTxModal && (
        <div className="overlay" style={{ alignItems: 'center' }} onClick={closeTxModal}>
          <div className="dialog" onClick={e => e.stopPropagation()}>
            <div className="dialog-head">
              <div className="dialog-title">{txEditing ? 'Editar lançamento' : 'Nova transação'}</div>
              <button className="btn btn-ghost btn-icon btn-sm" onClick={closeTxModal}>
                <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12"/></svg>
              </button>
            </div>

            <form onSubmit={handleTxSubmit}>
              <div className="type-toggle">
                <button type="button" className={`type-opt${!txForm.isIncome ? ' sel-expense' : ''}`} onClick={() => setTxForm({ ...txForm, isIncome: false })}>↓ Gasto</button>
                <button type="button" className={`type-opt${txForm.isIncome ? ' sel-income' : ''}`} onClick={() => setTxForm({ ...txForm, isIncome: true })}>↑ Receita</button>
              </div>

              <div className="form-group">
                <input className="form-input form-input-large" type="number" step="0.01" min="0.01" required placeholder="R$ 0,00"
                  value={txForm.amount} onChange={e => setTxForm({ ...txForm, amount: e.target.value })}
                  style={{ color: txForm.isIncome ? 'var(--success-600)' : 'var(--danger-500)' }}
                  autoFocus />
              </div>

              <div className="form-group">
                <label className="form-label">Descrição</label>
                <input className="form-input" required placeholder="Ex: Supermercado Extra"
                  value={txForm.description} onChange={e => setTxForm({ ...txForm, description: e.target.value })} />
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Data</label>
                  <input className="form-input" type="date" required value={txForm.date} onChange={e => setTxForm({ ...txForm, date: e.target.value })} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo</label>
                  <select className="form-input" value={txForm.type} onChange={e => setTxForm({ ...txForm, type: e.target.value })}>
                    {Object.entries(TX_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Pessoa</label>
                  <select className="form-input" required value={txForm.userId} onChange={e => setTxForm({ ...txForm, userId: e.target.value, cardId: '' })}>
                    <option value="">Selecionar...</option>
                    {users?.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Categoria</label>
                  <select className="form-input" value={txForm.categoryId} onChange={e => setTxForm({ ...txForm, categoryId: e.target.value })}>
                    <option value="">Sem categoria</option>
                    {categories?.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Cartão (opcional)</label>
                <select className="form-input" value={txForm.cardId} onChange={e => setTxForm({ ...txForm, cardId: e.target.value })}>
                  <option value="">Sem cartão / Dinheiro</option>
                  {cards?.filter(c => !txForm.userId || c.userId === txForm.userId).map(c => (
                    <option key={c.id} value={c.id}>{c.name} · {CARD_TYPE_LABELS[c.type]}</option>
                  ))}
                </select>
              </div>

              <div className="row gap-2" style={{ marginTop: 4 }}>
                <button type="button" className="btn btn-ghost" style={{ flex: 1 }} onClick={closeTxModal}>Cancelar</button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }} disabled={txCreateMut.isPending || txUpdateMut.isPending}>
                  {txCreateMut.isPending || txUpdateMut.isPending ? <span className="spinner" /> : txEditing ? 'Salvar' : 'Adicionar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
