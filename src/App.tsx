import { useEffect, useState } from 'react';
import { StorePage } from '@/pages/StorePage';
import { AdminPage } from '@/pages/AdminPage';

function isPasswordRecoveryUrl(): boolean {
  const search = new URLSearchParams(window.location.search);
  const hash = window.location.hash;
  return (
    ['recovery', 'invite'].includes(search.get('type') || '') ||
    search.has('code') ||
    hash.includes('type=recovery') || hash.includes('type=invite')
  );
}

function currentHashRoute(): string {
  if (isPasswordRecoveryUrl()) return '/admin/reset';
  const h = window.location.hash.replace(/^#/, '');
  return h || '/';
}

function App() {
  const [route, setRoute] = useState(currentHashRoute());

  useEffect(() => {
    const onHash = () => {
      setRoute(currentHashRoute());
      window.scrollTo(0, 0);
    };
    const onPopState = () => setRoute(currentHashRoute());

    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const isAdmin = route.startsWith('/admin');

  function go(path: string) {
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#${path}`);
    setRoute(path);
    window.scrollTo(0, 0);
  }

  if (isAdmin) {
    return (
      <AdminPage
        onBackToStore={() => go('/')}
        initialRecovery={route === '/admin/reset'}
      />
    );
  }

  return <StorePage />;
}

export default App;
