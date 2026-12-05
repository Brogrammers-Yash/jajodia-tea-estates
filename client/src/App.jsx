import { useEffect, useState } from 'react';
import { clearToken, getToken } from './api.js';
import Brand from './components/Brand.jsx';
import Login from './components/Login.jsx';
import { StoreProvider, useStore } from './store.jsx';
import Machines from './pages/Machines.jsx';
import Medicines from './pages/Medicines.jsx';
import Register from './pages/Register.jsx';
import Reports from './pages/Reports.jsx';

const PAGES = [
  { id: 'register', label: 'Register', Page: Register },
  { id: 'machines', label: 'Machines', Page: Machines },
  { id: 'medicines', label: 'Medicines', Page: Medicines },
  { id: 'reports', label: 'Reports', Page: Reports },
];

function useHashPage() {
  const read = () => {
    const h = window.location.hash.replace('#', '');
    return PAGES.some((p) => p.id === h) ? h : 'register';
  };
  const [page, setPage] = useState(read);
  useEffect(() => {
    const onChange = () => { setPage(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return page;
}

function Shell({ onSignOut }) {
  const { model, loadError, reload, toast } = useStore();
  const page = useHashPage();
  const current = PAGES.find((p) => p.id === page);

  return (
    <>
      <header className="site">
        <div className="wrap bar">
          <Brand />
          <nav className="nav" aria-label="Sections">
            {PAGES.map((p) => (
              <a key={p.id} href={`#${p.id}`} aria-current={p.id === page ? 'page' : 'false'}>{p.label}</a>
            ))}
            <button type="button" className="signout" onClick={onSignOut}>Sign out</button>
          </nav>
        </div>
      </header>
      <div className="wrap">
        <main>
          {loadError && (
            <div className="sample">
              <span>Could not load the data: {loadError}</span>
              <button className="btn" type="button" onClick={reload}>Try again</button>
            </div>
          )}
          {!model && !loadError && <p className="lead">Loading...</p>}
          {model && <current.Page />}
        </main>
      </div>
      <div className={`toast${toast ? ' show' : ''}`} role="status" aria-live="polite">{toast}</div>
    </>
  );
}

export default function App() {
  const [signedIn, setSignedIn] = useState(() => Boolean(getToken()));
  useEffect(() => {
    const out = () => setSignedIn(false);
    window.addEventListener('jajodia-signed-out', out);
    return () => window.removeEventListener('jajodia-signed-out', out);
  }, []);
  if (!signedIn) return <Login onDone={() => setSignedIn(true)} />;
  return (
    <StoreProvider>
      <Shell onSignOut={() => { clearToken(); setSignedIn(false); }} />
    </StoreProvider>
  );
}
