import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

interface RouterContextValue {
  pathname: string;
  search: string;
  searchParams: URLSearchParams;
  navigate: (to: string, options?: { replace?: boolean }) => void;
  setQueryParam: (key: string, value: string | null) => void;
}

const RouterContext = createContext<RouterContextValue | null>(null);

function getLocationState() {
  if (typeof window === 'undefined') {
    return { pathname: '/today', search: '' };
  }
  return {
    pathname: window.location.pathname || '/today',
    search: window.location.search || '',
  };
}

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [loc, setLoc] = useState(getLocationState);

  useEffect(() => {
    const onPopState = () => setLoc(getLocationState());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    const url = new URL(to, window.location.origin);
    const nextPath = url.pathname;
    const nextSearch = url.search;
    if (options?.replace) {
      window.history.replaceState({}, '', `${nextPath}${nextSearch}`);
    } else {
      window.history.pushState({}, '', `${nextPath}${nextSearch}`);
    }
    setLoc({ pathname: nextPath, search: nextSearch });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const setQueryParam = useCallback((key: string, value: string | null) => {
    const params = new URLSearchParams(window.location.search);
    if (value === null || value === '') {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    const nextSearch = params.toString() ? `?${params.toString()}` : '';
    const nextPath = window.location.pathname;
    window.history.replaceState({}, '', `${nextPath}${nextSearch}`);
    setLoc({ pathname: nextPath, search: nextSearch });
  }, []);

  const searchParams = useMemo(() => new URLSearchParams(loc.search), [loc.search]);

  const value = useMemo(
    () => ({
      pathname: loc.pathname,
      search: loc.search,
      searchParams,
      navigate,
      setQueryParam,
    }),
    [loc.pathname, loc.search, searchParams, navigate, setQueryParam]
  );

  return <RouterContext.Provider value={value}>{children}</RouterContext.Provider>;
};

export function useRouter() {
  const ctx = useContext(RouterContext);
  if (!ctx) throw new Error('useRouter must be used inside RouterProvider');
  return ctx;
}
