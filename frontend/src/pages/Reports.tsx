import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Chart as ChartJS, CategoryScale, LinearScale, ArcElement, Tooltip, Legend, BarElement } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import api from '../services/api';
import type { EvolutionPoint, Transaction } from '../types';

ChartJS.register(CategoryScale, LinearScale, ArcElement, Tooltip, Legend, BarElement);

type Period = 'week' | 'month' | 'year';

function fmt(n: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
}
function fmtK(n: number) {
  if (Math.abs(n) >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `R$ ${(n / 1_000).toFixed(0)}k`;
  return fmt(n);
}
const pad = (n: number) => String(n).padStart(2, '0');

function getPeriodRange(period: Period, offset: number): { start: string; end: string; label: string } {
  const now = new Date();

  if (period === 'week') {
    const dow = now.getDay();
    const monday = new Date(now);
    monday.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1) + offset * 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const fmtD = (d: Date) => `${pad(d.getDate())} ${d.toLocaleDateString('pt-BR', { month: 'short' })}`;
    const yearSuffix = monday.getFullYear() !== now.getFullYear() ? ` ${monday.getFullYear()}` : '';
    return {
      start: toISO(monday),
      end: toISO(sunday),
      label: offset === 0 ? 'Esta semana' : `${fmtD(monday)} – ${fmtD(sunday)}${yearSuffix}`,
    };
  }

  if (period === 'month') {
    const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    return {
      start: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`,
      end: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-31`,
      label: d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
    };
  }

  const year = now.getFullYear() + offset;
  return { start: `${year}-01-01`, end: `${year}-12-31`, label: String(year) };
}

export default function Reports() {
  const [period, setPeriod] = useState<Period>('month');
  const [offset, setOffset] = useState(0);

  function changePeriod(p: Period) { setPeriod(p); setOffset(0); }

  const { start, end, label } = getPeriodRange(period, offset);

  const { data: txData, isLoading } = useQuery<{ items: Transaction[]; total: number }>({
    queryKey: ['transactions', 'reports', start, end],
    queryFn: () => api.get('/transactions', { params: { startDate: start, endDate: end, limit: 2000 } }).then(r => r.data),
  });

  const { data: evolution } = useQuery<EvolutionPoint[]>({
    queryKey: ['evolution'],
    queryFn: () => api.get('/dashboard/evolution?months=6').then(r => r.data),
  });

  // ── Derived aggregations ──────────────────────────────────────────────────

  const { totalIncome, totalExpense, catRanking, userBreakdown, maxSingleTx } = useMemo(() => {
    const txs = txData?.items ?? [];
    let totalIncome = 0;
    let totalExpense = 0;
    let maxSingleTx: Transaction | null = null;
    const catMap = new Map<string, { category: any; total: number }>();
    const userMap = new Map<string, { user: any; income: number; expense: number; cats: Map<string, { category: any; total: number }> }>();

    for (const tx of txs) {
      const amt = Number(tx.amount);
      if (tx.isIncome) totalIncome += amt;
      else {
        totalExpense += amt;
        if (!maxSingleTx || amt > Number(maxSingleTx.amount)) maxSingleTx = tx;
      }

      if (tx.user) {
        if (!userMap.has(tx.userId)) userMap.set(tx.userId, { user: tx.user, income: 0, expense: 0, cats: new Map() });
        const u = userMap.get(tx.userId)!;
        if (tx.isIncome) u.income += amt;
        else {
          u.expense += amt;
          if (tx.category && tx.categoryId) {
            const prev = u.cats.get(tx.categoryId);
            u.cats.set(tx.categoryId, { category: tx.category, total: (prev?.total ?? 0) + amt });
          }
        }
      }

      if (!tx.isIncome && tx.category && tx.categoryId) {
        const prev = catMap.get(tx.categoryId);
        catMap.set(tx.categoryId, { category: tx.category, total: (prev?.total ?? 0) + amt });
      }
    }

    const catRanking = Array.from(catMap.values()).sort((a, b) => b.total - a.total);
    const userBreakdown = Array.from(userMap.values()).map(u => ({
      ...u,
      topCats: Array.from(u.cats.values()).sort((a, b) => b.total - a.total).slice(0, 5),
    }));

    return { totalIncome, totalExpense, catRanking, userBreakdown, maxSingleTx };
  }, [txData]);

  const balance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.round(balance / totalIncome * 100) : 0;
  const topCat = catRanking[0];

  const numDays = Math.max(1, Math.ceil((new Date(end + 'T23:59:59').getTime() - new Date(start + 'T00:00:00').getTime()) / 86400000));
  const avgExpensePerDay = totalExpense / numDays;
  const avgIncomePerDay = totalIncome / numDays;

  const evoPoints = (evolution ?? []).map(e => ({
    label: e.label,
    income: e.byUser.reduce((s, u) => s + Number(u.income), 0),
    expense: e.byUser.reduce((s, u) => s + Number(u.expense), 0),
  }));
  const maxV = Math.max(...evoPoints.flatMap(e => [e.income, e.expense]), 1);

  return (
    <>
      <div className="app-topbar">
        <div className="topbar-left">
          <div className="breadcrumb">CASA · Finanças</div>
          <h1>Relatórios</h1>
        </div>
      </div>

      <div className="app-content">

        {/* ── Seletor de período ── */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 20px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 14, marginBottom: 4 }}>
          {/* Tipo de período */}
          <div style={{ display: 'flex', gap: 3, background: 'var(--surface-alt)', padding: 3, borderRadius: 10 }}>
            {(['week', 'month', 'year'] as Period[]).map(p => (
              <button
                key={p}
                onClick={() => changePeriod(p)}
                style={{
                  padding: '6px 18px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600, transition: 'all 0.15s',
                  background: period === p ? 'var(--brand-500)' : 'transparent',
                  color: period === p ? '#fff' : 'var(--text-muted)',
                }}
              >
                {p === 'week' ? 'Semana' : p === 'month' ? 'Mês' : 'Ano'}
              </button>
            ))}
          </div>

          {/* Navegação ← período → */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
            <button
              onClick={() => setOffset(o => o - 1)}
              style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)', background: 'var(--surface-alt)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: 'var(--text)', flexShrink: 0 }}
            >
              ‹
            </button>
            <span style={{ fontSize: 14, fontWeight: 600, minWidth: 200, textAlign: 'center', letterSpacing: '-0.01em', textTransform: offset === 0 && period === 'week' ? 'none' : 'capitalize' }}>
              {label}
            </span>
            <button
              onClick={() => setOffset(o => o + 1)}
              disabled={offset >= 0}
              style={{ width: 32, height: 32, borderRadius: 8, border: '1px solid var(--border)', background: offset >= 0 ? 'var(--surface-alt)' : 'var(--surface-alt)', cursor: offset >= 0 ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, color: offset >= 0 ? 'var(--text-muted)' : 'var(--text)', flexShrink: 0, opacity: offset >= 0 ? 0.4 : 1 }}
            >
              ›
            </button>
          </div>
        </div>

        {isLoading && <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><div className="spinner" /></div>}

        {/* ── KPIs ── */}
        <div className="row gap-4">
          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Receitas</div>
            <div className="metric-value" style={{ color: 'var(--success-600)' }}>{fmtK(totalIncome)}</div>
            <span className="metric-delta up">
              {(txData?.items ?? []).filter(t => t.isIncome).length} entradas · {fmtK(avgIncomePerDay)}/dia
            </span>
          </div>
          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Gastos</div>
            <div className="metric-value" style={{ color: 'var(--danger-500)' }}>{fmtK(totalExpense)}</div>
            <span className="metric-delta flat">
              {(txData?.items ?? []).filter(t => !t.isIncome).length} saídas · {fmtK(avgExpensePerDay)}/dia
            </span>
          </div>
          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Saldo do período</div>
            <div className="metric-value" style={{ color: balance >= 0 ? 'var(--success-600)' : 'var(--danger-500)' }}>{fmtK(balance)}</div>
            <span className={`metric-delta ${balance >= 0 ? 'up' : 'flat'}`}>{balance >= 0 ? 'no azul' : 'no vermelho'}</span>
          </div>
          <div className="metric" style={{ flex: 1 }}>
            <div className="metric-label">Taxa de poupança</div>
            <div className="metric-value" style={{ color: savingsRate >= 20 ? 'var(--success-600)' : savingsRate >= 0 ? 'var(--text)' : 'var(--danger-500)' }}>
              {savingsRate}%
            </div>
            <span className={`metric-delta ${savingsRate >= 20 ? 'up' : 'flat'}`}>
              {savingsRate >= 20 ? 'acima da meta' : savingsRate >= 10 ? 'meta: 20%' : 'abaixo da meta'}
            </span>
          </div>
          {maxSingleTx && (
            <div className="metric" style={{ flex: 1 }}>
              <div className="metric-label">Maior gasto</div>
              <div className="metric-value" style={{ color: 'var(--danger-500)' }}>{fmtK(Number(maxSingleTx.amount))}</div>
              <span className="metric-delta flat" style={{ maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                {maxSingleTx.description}
              </span>
            </div>
          )}
        </div>

        {/* ── Categoria campeã ── */}
        {topCat && (
          <div className="section-card" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${topCat.category.color} 18%, var(--surface)), var(--surface))`, borderLeft: `3px solid ${topCat.category.color}` }}>
            <div className="row items-center gap-4">
              <div style={{ width: 56, height: 56, borderRadius: 16, background: `color-mix(in srgb, ${topCat.category.color} 20%, transparent)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28, flexShrink: 0 }}>
                {topCat.category.icon}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 4 }}>
                  Categoria mais gasta · {label}
                </div>
                <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>{topCat.category.name}</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="num" style={{ fontSize: 26, fontWeight: 700, color: topCat.category.color }}>{fmt(topCat.total)}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                  {totalExpense > 0 ? Math.round(topCat.total / totalExpense * 100) : 0}% dos gastos
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Categorias por pessoa ── */}
        {userBreakdown.length > 0 && (
          <div className="section-card">
            <div className="section-card-head">
              <div>
                <div className="section-card-title">Categorias por pessoa</div>
                <div className="section-card-meta">{label}</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 28 }}>
              {userBreakdown.map(({ user, income, expense, topCats }) => (
                <div key={user.id} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div className="row items-center gap-3">
                    <div style={{ width: 36, height: 36, borderRadius: '50%', background: user.color || 'var(--brand-500)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, color: '#fff', fontSize: 15, flexShrink: 0 }}>
                      {user.name?.charAt(0)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14 }}>{user.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 1 }}>
                        <span style={{ color: 'var(--danger-500)' }}>–{fmt(expense)}</span>
                        {income > 0 && <span style={{ color: 'var(--success-600)', marginLeft: 8 }}>+{fmt(income)}</span>}
                      </div>
                    </div>
                  </div>
                  {topCats.length === 0 && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Sem gastos no período</div>
                  )}
                  {topCats.map((c, idx) => {
                    const pct = expense > 0 ? Math.round(c.total / expense * 100) : 0;
                    return (
                      <div key={c.category.id} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div className="row items-center justify-between" style={{ fontSize: 12 }}>
                          <div className="row items-center gap-2">
                            <span style={{ fontSize: 15 }}>{c.category.icon}</span>
                            <span style={{ fontWeight: idx === 0 ? 700 : 400 }}>{c.category.name}</span>
                            {idx === 0 && <span style={{ fontSize: 9, background: `color-mix(in srgb, ${c.category.color} 18%, transparent)`, color: c.category.color, padding: '2px 6px', borderRadius: 4, fontWeight: 800, letterSpacing: '0.05em' }}>TOP</span>}
                          </div>
                          <div className="row items-center gap-2" style={{ color: 'var(--text-muted)' }}>
                            <span className="num" style={{ color: 'var(--text)', fontWeight: 500 }}>{fmt(c.total)}</span>
                            <span style={{ minWidth: 28, textAlign: 'right' }}>{pct}%</span>
                          </div>
                        </div>
                        <div style={{ height: 3, borderRadius: 4, background: 'var(--border)' }}>
                          <div style={{ height: '100%', borderRadius: 4, width: `${pct}%`, background: c.category.color, transition: 'width 0.4s ease' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Evolução 6 meses ── */}
        {evoPoints.length > 0 && (
          <div className="section-card">
            <div className="section-card-head">
              <div>
                <div className="section-card-title">Evolução · últimos {evoPoints.length} meses</div>
                <div className="section-card-meta">Receitas vs. despesas</div>
              </div>
              <div className="row gap-4" style={{ fontSize: 12 }}>
                <div className="row items-center gap-2">
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--success-500)', display: 'inline-block' }} /> Receitas
                </div>
                <div className="row items-center gap-2">
                  <span style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--danger-500)', display: 'inline-block' }} /> Despesas
                </div>
              </div>
            </div>
            <div className="bar-chart-6m">
              {evoPoints.map((mo, i) => (
                <div key={i} className="col" style={{ alignItems: 'center', gap: 0, flex: 1 }}>
                  <div className="bars" style={{ display: 'flex', alignItems: 'flex-end', gap: 3, width: '100%' }}>
                    <div className="b-in" style={{ height: (mo.income / maxV * 180) + 'px', flex: 1 }} title={fmt(mo.income)} />
                    <div className="b-out" style={{ height: (mo.expense / maxV * 180) + 'px', flex: 1 }} title={fmt(mo.expense)} />
                  </div>
                  <span className="label" style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 8, fontFamily: 'var(--font-mono)' }}>{mo.label}</span>
                </div>
              ))}
            </div>
            <div className="row justify-between" style={{ marginTop: 16, fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', borderTop: '1px solid var(--border)', paddingTop: 12 }}>
              <span>Saldo total: <span style={{ color: 'var(--text)', fontWeight: 500 }}>{fmt(evoPoints.reduce((s, e) => s + (e.income - e.expense), 0))}</span></span>
              <span>Maior receita: <span style={{ color: 'var(--text)', fontWeight: 500 }}>{fmt(Math.max(...evoPoints.map(e => e.income)))}</span></span>
              <span>Maior gasto: <span style={{ color: 'var(--text)', fontWeight: 500 }}>{fmt(Math.max(...evoPoints.map(e => e.expense)))}</span></span>
            </div>
          </div>
        )}

        {/* ── Ranking geral de categorias ── */}
        {catRanking.length > 0 && (
          <div className="row gap-4">
            <div className="section-card" style={{ flex: 1.1 }}>
              <div className="section-card-head">
                <div>
                  <div className="section-card-title">Distribuição de gastos</div>
                  <div className="section-card-meta">{label}</div>
                </div>
              </div>
              <div className="row gap-6 items-center">
                <div style={{ width: 160, height: 160, flexShrink: 0 }}>
                  <Doughnut
                    data={{
                      labels: catRanking.map(c => c.category.name),
                      datasets: [{ data: catRanking.map(c => c.total), backgroundColor: catRanking.map(c => c.category.color), borderWidth: 0 }],
                    }}
                    options={{ responsive: true, maintainAspectRatio: true, plugins: { legend: { display: false } }, cutout: '64%' }}
                  />
                </div>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {catRanking.slice(0, 6).map((c, i) => (
                    <div key={i} className="row items-center justify-between" style={{ fontSize: 13 }}>
                      <div className="row items-center gap-2">
                        <span className="swatch-mini" style={{ background: c.category.color }} />
                        {c.category.name}
                      </div>
                      <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                        <span style={{ color: 'var(--text)', fontWeight: 500 }}>{fmt(c.total)}</span>
                        {' · '}{totalExpense > 0 ? Math.round(c.total / totalExpense * 100) : 0}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="section-card" style={{ flex: 1 }}>
              <div className="section-card-head">
                <div>
                  <div className="section-card-title">Ranking de categorias</div>
                  <div className="section-card-meta">Maiores gastos</div>
                </div>
              </div>
              <div>
                {catRanking.map((c, i) => {
                  const pct = totalExpense > 0 ? Math.round(c.total / totalExpense * 100) : 0;
                  return (
                    <div key={c.category.id} className="ranking-row">
                      <span className="rank">#{i + 1}</span>
                      <div className="row items-center gap-2">
                        <span>{c.category.icon}</span>
                        <span className="name">{c.category.name}</span>
                      </div>
                      <div className="bar-mini">
                        <span style={{ width: pct + '%', background: c.category.color }} />
                      </div>
                      <span className="val">{fmt(c.total)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {!isLoading && (txData?.items ?? []).length === 0 && (
          <div className="empty">
            <div className="empty-icon">📊</div>
            <div className="empty-text">Sem dados para {label}</div>
            <div className="empty-sub">Adicione transações para ver os relatórios</div>
          </div>
        )}
      </div>
    </>
  );
}
