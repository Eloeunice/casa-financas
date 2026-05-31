import { useState, FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin, type CredentialResponse } from '@react-oauth/google';
import { useAuth } from '../contexts/AuthContext';

export default function Login() {
  const { login, register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'login') {
        await login(email, password);
      } else {
        await register(email, name, password);
      }
      navigate('/');
    } catch (err: any) {
      if (!err?.response) {
        setError('Servidor offline. Verifique se o backend está rodando.');
      } else {
        setError(err.response.data?.message || 'E-mail ou senha incorretos');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-split">
      {/* ── Left: brand / hero ── */}
      <div className="login-side">
        <div className="login-tag">
          <span className="brand-mark">C</span>
          <span>CASA</span>
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 12, opacity: 0.75, fontFamily: 'var(--font-mono)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 24 }}>
            Finanças a dois
          </div>
          <h1 className="login-hero">
            Onde dois<br />viram <em>um saldo</em>.
          </h1>
          <p className="login-sub">
            A primeira ferramenta de organização financeira que entende que vocês moram juntos — mas têm cartões, contas e ritmos diferentes.
          </p>

          {/* Demo preview card */}
          <div style={{ marginTop: 36, background: 'rgba(255,255,255,0.10)', border: '1px solid rgba(255,255,255,0.18)', borderRadius: 16, padding: '16px 18px', backdropFilter: 'blur(8px)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              {/* Stacked avatars */}
              <span style={{ display: 'inline-flex' }}>
                {[{ i: 'M', c: '#FF6B6B' }, { i: 'A', c: '#14B8A6' }].map((u, idx) => (
                  <span key={idx} style={{ width: 32, height: 32, borderRadius: '50%', background: u.c, color: '#fff', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', marginLeft: idx > 0 ? -10 : 0, border: '2px solid rgba(255,255,255,0.3)' }}>{u.i}</span>
                ))}
              </span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#fff' }}>Marina &amp; Antônio</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 2 }}>4 contas vinculadas</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 600, color: '#fff' }}>R$ 8.412</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 2 }}>saldo da casa</div>
              </div>
            </div>
            <div style={{ height: 1, background: 'rgba(255,255,255,0.12)', margin: '12px 0' }} />
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { label: 'Receitas', value: '+R$ 12.800', color: '#6EE7B7' },
                { label: 'Gastos', value: '−R$ 4.387', color: '#FCA5A5' },
                { label: 'Investido', value: '66%', color: '#A5B4FC' },
              ].map((s, i) => (
                <div key={i} style={{ flex: 1 }}>
                  <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.55)', fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{s.label}</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: 13, fontWeight: 600, color: s.color, marginTop: 4 }}>{s.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="login-foot">© 2026 CASA · Finanças domésticas</div>
      </div>

      {/* ── Right: form ── */}
      <div className="login-form-side">
        <div className="login-form">
          <div>
            <h2>{tab === 'login' ? 'Entrar na casa' : 'Criar uma casa'}</h2>
            <p className="sub">{tab === 'login' ? 'Bom te ver de novo. Vamos somar?' : 'Configure seu espaço financeiro compartilhado.'}</p>
          </div>

          {/* Tabs */}
          <div className="tabs">
            <button className={`tab-btn${tab === 'login' ? ' active' : ''}`} onClick={() => { setTab('login'); setError(''); }}>
              Entrar
            </button>
            <button className={`tab-btn${tab === 'register' ? ' active' : ''}`} onClick={() => { setTab('register'); setError(''); }}>
              Criar conta
            </button>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {tab === 'register' && (
              <div className="field">
                <label className="field-label">Nome</label>
                <input className="input" type="text" placeholder="Seu nome" value={name} onChange={e => setName(e.target.value)} required autoFocus />
              </div>
            )}

            <div className="field">
              <label className="field-label">E-mail</label>
              <input className="input" type="email" placeholder="voce@email.com" value={email} onChange={e => setEmail(e.target.value)} required autoFocus={tab === 'login'} />
            </div>

            <div className="field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="field-label">Senha</label>
                {tab === 'login' && (
                  <span style={{ fontSize: 12, color: 'var(--brand-500)', cursor: 'pointer', fontWeight: 600 }}>Esqueci a senha</span>
                )}
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  className="input"
                  type={showPwd ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required minLength={4}
                  style={{ paddingRight: 40 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(v => !v)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 2, display: 'flex', alignItems: 'center' }}
                  tabIndex={-1}
                  title={showPwd ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPwd ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round">
                      <path d="M17.94 17.94A10.07 10.07 0 0112 20c-7 0-11-8-11-8a18.45 18.45 0 015.06-5.94"/>
                      <path d="M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a18.5 18.5 0 01-2.16 3.19"/>
                      <line x1="1" y1="1" x2="23" y2="23"/>
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                      <circle cx="12" cy="12" r="3"/>
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="alert-bar alert-danger">{error}</div>
            )}

            <button className="btn btn-primary btn-lg" type="submit" disabled={loading} style={{ marginTop: 4 }}>
              {loading ? <span className="spinner" /> : tab === 'login' ? 'Entrar' : 'Criar conta'}
            </button>
          </form>

          {/* Google login */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, marginTop: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%' }}>
              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
              <span style={{ fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>ou continue com</span>
              <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
            </div>
            <GoogleLogin
              onSuccess={async (res: CredentialResponse) => {
                if (!res.credential) return;
                setError('');
                setLoading(true);
                try {
                  await loginWithGoogle(res.credential);
                  navigate('/');
                } catch {
                  setError('Falha ao autenticar com Google.');
                } finally {
                  setLoading(false);
                }
              }}
              onError={() => setError('Falha ao autenticar com Google.')}
              theme="filled_blue"
              shape="rectangular"
              size="large"
              width="340"
              text={tab === 'login' ? 'signin_with' : 'signup_with'}
            />
          </div>

          <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
            {tab === 'login' ? (
              <>Ainda não tem uma casa?{' '}<span style={{ color: 'var(--brand-500)', fontWeight: 600, cursor: 'pointer' }} onClick={() => { setTab('register'); setError(''); }}>Crie agora — é grátis</span></>
            ) : (
              <>Já tem uma conta?{' '}<span style={{ color: 'var(--brand-500)', fontWeight: 600, cursor: 'pointer' }} onClick={() => { setTab('login'); setError(''); }}>Entrar</span></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
