import { useEffect, useMemo, useRef, useState } from 'react';
import { Menu, Moon, Search, Sun, UserRound, X } from 'lucide-react';

export type SearchItem = { id: string; title: string; category: string; description: string; text: string };

export function HeaderTools({ items, base }: { items: SearchItem[]; base: string }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const inputRef = useRef<HTMLInputElement>(null);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return items.slice(0, 8);
    return items.filter((item) => item.text.toLowerCase().includes(needle)).slice(0, 12);
  }, [items, query]);

  useEffect(() => {
    const selected = localStorage.getItem('project-python:theme') === 'light' ? 'light' : 'dark';
    setTheme(selected);
    document.documentElement.dataset.theme = selected;
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((current) => !current);
      }
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    localStorage.setItem('project-python:theme', next);
  };

  return (
    <>
      <nav className="header-tools" aria-label="Header controls">
        <button className="icon-button mobile-nav-button" type="button" aria-label="Open curriculum navigation" onClick={() => {
          if (window.innerWidth > 900) {
            document.documentElement.dataset.sidebarCollapsed = 'false';
            try { localStorage.setItem('project-python:sidebar-collapsed', 'false'); } catch { /* Storage may be unavailable. */ }
          } else document.documentElement.dataset.sidebar = 'open';
        }}><Menu size={25} /></button>
        <button className="icon-button" type="button" aria-label="Search concepts" title="Search concepts (⌘/Ctrl K)" onClick={() => setOpen(true)}><Search size={27} strokeWidth={2} /></button>
        <button className="icon-button" type="button" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title="Toggle theme" onClick={toggleTheme}>{theme === 'dark' ? <Sun size={27} strokeWidth={2} /> : <Moon size={26} strokeWidth={2} />}</button>
        <a className="icon-button" href="https://github.com/VMV09/project-python" target="_blank" rel="noopener noreferrer" aria-label="View project on GitHub" title="GitHub repository"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 19 4.77 5.07 5.07 0 0 0 18.91 1S17.73.65 15 3.09a13.38 13.38 0 0 0-7 0C5.27.65 4.09 1 4.09 1A5.07 5.07 0 0 0 4 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 8 18.13V22" /></svg></a>
        <a className="icon-button profile-button" href={`${base}profile/`} aria-label="Profile or sign in" title="Profile"><UserRound size={25} strokeWidth={2} /></a>
      </nav>
      {open && <div className="search-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
        <section className="search-dialog" role="dialog" aria-modal="true" aria-label="Search concepts">
          <div className="search-input-row"><Search size={22} aria-hidden="true" /><input ref={inputRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search concepts, topics, or code…" aria-label="Search concepts" /><button className="icon-button" type="button" aria-label="Close search" onClick={() => setOpen(false)}><X size={20} /></button></div>
          <div className="search-results" role="list">
            {matches.length ? matches.map((item) => <a role="listitem" key={item.id} href={`${base}concepts/${item.id}/`} className="search-result" onClick={() => setOpen(false)}><span className="search-result-title">{item.title}</span><span className="search-result-meta">{item.category} · {item.description}</span></a>) : <p className="search-empty">No published concepts match your search.</p>}
            {!items.length && <p className="search-empty">Published concepts will appear here as the curriculum grows.</p>}
          </div>
          <div className="search-footer">Search stays in your browser. Press Esc to close.</div>
        </section>
      </div>}
    </>
  );
}
