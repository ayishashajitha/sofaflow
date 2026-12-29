import { useState } from 'react';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(event) {
    event.preventDefault(); setLoading(true); setMessage('');
    try {
      const response = await fetch('/api/auth/token/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: username.trim(), password }) });
      const data = await response.json();
      if (!response.ok) { setMessage('Those details didn’t match an account. Check them and try again.'); return; }
      localStorage.setItem('sofaflow_access', data.access);
      localStorage.setItem('sofaflow_refresh', data.refresh);
      location.href = '/';
    } catch { setMessage('Couldn’t reach SofaFlow. Check that the server is running.'); }
    finally { setLoading(false); }
  }
  return <main className="login-shell"><section className="login-story"><a className="login-brand" href="/"><img className="login-logo-mark" src="/static/orders/images/login-logo-mark.png" alt="" /><span><strong>SofaFlow</strong><small>Furniture business suite</small></span></a><div className="story-copy"><div className="eyebrow">A BETTER WAY TO KEEP THINGS MOVING</div><h1>Great service<br />starts with <em>care.</em></h1><p>Your store workspace for customer relationships, order progress and the small details that make every delivery feel considered.</p></div><img className="login-sofa" src="/static/orders/images/login-sectional.png" alt="Cream L-shaped corner sofa with a plant and warm accent pillows" /><div className="story-foot">SOFAFLOW &nbsp;·&nbsp; FURNITURE BUSINESS SUITE</div></section><section className="login-side"><div className="login-card"><div className="eyebrow"><span className="eyebrow-dot" /> STAFF WORKSPACE</div><h2>Welcome back</h2><p>Sign in with your store account to continue to your dashboard.</p><form onSubmit={submit}><label htmlFor="username">Username</label><input id="username" autoComplete="username" required placeholder="Your username" value={username} onChange={e => setUsername(e.target.value)} /><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" required placeholder="Your password" value={password} onChange={e => setPassword(e.target.value)} /><button type="submit" disabled={loading}>{loading ? 'Signing in…' : <>Sign in to SofaFlow <span>→</span></>}</button></form><div className="login-error" role="status">{message}</div><div className="login-hint">Access is limited to authorised store team accounts. If you need an account, ask your administrator.</div></div></section></main>;
}
