import { useEffect, useState } from 'react';
import { StorePage } from '@/pages/StorePage';
import { AdminPage } from '@/pages/AdminPage';

function currentHashRoute(): string {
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
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const isAdmin = route.startsWith('/admin');

  function go(path: string) {
    window.location.hash = path;
  }

  if (isAdmin) {
    return <AdminPage onBackToStore={() => go('/')} />;
  }
  return <StorePage />;
}

export default App;
