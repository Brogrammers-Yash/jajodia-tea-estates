import { useState } from 'react';
import { api, setToken } from '../api.js';
import Brand from './Brand.jsx';

export default function Login({ onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { token } = await api.login(password);
      setToken(token);
      onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <header className="site">
        <div className="wrap bar"><Brand /></div>
      </header>
      <div className="wrap">
        <form className="form login" onSubmit={submit}>
          <h2>Sign in</h2>
          <p className="lead">Wages and accounts are private. Enter the estate password to continue.</p>
          <div className="field">
            <label htmlFor="pw">Password</label>
            <input id="pw" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && <p className="neg" role="alert">{error}</p>}
          <div className="actions"><button className="btn primary" type="submit" disabled={busy || !password}>{busy ? 'Signing in...' : 'Sign in'}</button></div>
        </form>
      </div>
    </>
  );
}
