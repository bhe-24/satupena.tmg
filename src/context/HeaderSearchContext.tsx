"use client";

import * as React from "react";

export interface HeaderSearchConfig {
  placeholder: string;
  ariaLabel?: string;
}

interface SearchSession extends HeaderSearchConfig {
  ownerId: string;
  query: string;
  open: boolean;
}

interface RegisterOptions extends HeaderSearchConfig {
  autoOpen?: boolean;
}

interface HeaderSearchContextValue {
  config: HeaderSearchConfig | null;
  query: string;
  open: boolean;
  setQuery: (q: string) => void;
  setOpen: (v: boolean) => void;
  register: (ownerId: string, opts: RegisterOptions) => void;
  unregister: (ownerId: string) => void;
}

const HeaderSearchContext = React.createContext<HeaderSearchContextValue>({
  config: null,
  query: "",
  open: false,
  setQuery: () => {},
  setOpen: () => {},
  register: () => {},
  unregister: () => {},
});

/**
 * Provider tanpa usePathname() agar tidak memblokir prerendering Next.js 16
 * pada route dinamis (mis. /perpustakaan/[bookId], /anggota/[memberId]).
 * State digabung dalam satu objek atomik SearchSession agar tidak ada side-effect
 * di dalam state updater.
 */
export function HeaderSearchProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = React.useState<SearchSession | null>(null);

  const register = React.useCallback((ownerId: string, opts: RegisterOptions) => {
    setSession((prev) => {
      if (prev?.ownerId === ownerId) {
        return {
          ...prev,
          placeholder: opts.placeholder,
          ariaLabel: opts.ariaLabel,
          open: opts.autoOpen ? true : prev.open,
        };
      }
      return {
        ownerId,
        placeholder: opts.placeholder,
        ariaLabel: opts.ariaLabel,
        query: "",
        open: Boolean(opts.autoOpen),
      };
    });
  }, []);

  const unregister = React.useCallback((ownerId: string) => {
    setSession((prev) => (prev?.ownerId === ownerId ? null : prev));
  }, []);

  const setQuery = React.useCallback((nextQuery: string) => {
    setSession((prev) => (prev ? { ...prev, query: nextQuery } : prev));
  }, []);

  const setOpen = React.useCallback((nextOpen: boolean) => {
    setSession((prev) =>
      prev
        ? {
            ...prev,
            open: nextOpen,
            query: nextOpen ? prev.query : "",
          }
        : prev
    );
  }, []);

  const activeConfig = React.useMemo(
    () =>
      session
        ? {
            placeholder: session.placeholder,
            ariaLabel: session.ariaLabel,
          }
        : null,
    [session]
  );

  const value = React.useMemo(
    () => ({
      config: activeConfig,
      query: session?.query ?? "",
      open: Boolean(session?.open),
      setQuery,
      setOpen,
      register,
      unregister,
    }),
    [activeConfig, session?.query, session?.open, setQuery, setOpen, register, unregister]
  );

  return (
    <HeaderSearchContext.Provider value={value}>
      {children}
    </HeaderSearchContext.Provider>
  );
}

export function useHeaderSearchContext() {
  return React.useContext(HeaderSearchContext);
}

export function useHeaderSearch(options: {
  placeholder: string;
  ariaLabel?: string;
  autoOpenFromUrl?: boolean;
}): [string, (q: string) => void] {
  const ownerId = React.useId();
  const { query, setQuery, register, unregister } = useHeaderSearchContext();
  const { placeholder, ariaLabel, autoOpenFromUrl } = options;

  // Efek 1: sinkronkan konfigurasi pencarian tanpa mereset query jika ownerId sama (mis. ganti tab)
  React.useEffect(() => {
    const autoOpen =
      Boolean(autoOpenFromUrl) &&
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("cari") === "1";
    register(ownerId, { placeholder, ariaLabel, autoOpen });
  }, [ownerId, placeholder, ariaLabel, autoOpenFromUrl, register]);

  // Efek 2: bersihkan sesi hanya saat halaman unmount
  React.useEffect(() => {
    return () => {
      unregister(ownerId);
    };
  }, [ownerId, unregister]);

  return [query, setQuery];
}
