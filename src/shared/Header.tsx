import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { InstallButton } from './InstallButton';
import { getLoginEnabled } from './data';
import { isSupabaseConfigured } from './supabaseClient';

const STUDIO_LINKS = [
  { label: 'Overview', to: '/studio' },
  { label: 'Image', to: '/launch' },
  { label: 'Video', to: '/launch' },
  { label: 'Download', to: '/download' },
];

const RESOURCE_LINKS = [
  { label: 'Tutorials', to: '/tutorials' },
  { label: 'News', to: '/news' },
  { label: 'FAQ', to: '/faq' },
  { label: 'Press Kit', to: '/press-kit' },
];

export function ThemeToggle() {
  const [theme, setTheme] = useState<string>(
    () => document.documentElement.dataset.theme || 'dark',
  );
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('artplugin-theme', next);
    } catch {
      /* storage unavailable */
    }
    setTheme(next);
  };
  return (
    <button
      type="button"
      className="icon-cell"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
      title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
    >
      <span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span>
    </button>
  );
}

function Dropdown({
  label,
  links,
  openKey,
  setOpenKey,
  activePaths,
}: {
  label: string;
  links: { label: string; to: string }[];
  openKey: string;
  setOpenKey: (k: string) => void;
  activePaths: string[];
}) {
  const open = openKey === label;
  const { pathname } = useLocation();
  const isActive = activePaths.some((p) => pathname.startsWith(p));
  return (
    <div className="nav-drop">
      <button
        type="button"
        className={'nav-cell nav-drop-btn' + (isActive ? ' is-active' : '') + (open ? ' is-open' : '')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpenKey(open ? '' : label)}
      >
        {label}
        <span className="chev" aria-hidden="true">{open ? '▴' : '▾'}</span>
      </button>
      {open && (
        <div className="drop-panel" role="menu">
          {links.map((l) => (
            <NavLink
              key={l.label}
              to={l.to}
              className="drop-item"
              role="menuitem"
              onClick={() => setOpenKey('')}
            >
              {l.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const [openKey, setOpenKey] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [loginOn, setLoginOn] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const location = useLocation();

  // Public login entry appears only when Supabase is connected AND the
  // admin's database toggle is ON (local mode: never shown).
  useEffect(() => {
    if (isSupabaseConfigured) void getLoginEnabled().then(setLoginOn);
  }, []);

  // Close menus on route change, Escape, or outside click.
  useEffect(() => {
    setOpenKey('');
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenKey('');
        setMenuOpen(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenKey('');
      }
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, []);

  const linkCls = ({ isActive }: { isActive: boolean }) =>
    'nav-cell' + (isActive ? ' is-active' : '');

  return (
    <header className="site-header" ref={headerRef}>
      <Link to="/" className="logo-cell" aria-label="ArtPlugin home">
        <span className="logo-mark" aria-hidden="true">A</span>
        <span className="logo-word">ArtPlugin</span>
      </Link>

      <nav className="main-nav" aria-label="Primary">
        <NavLink to="/" end className={linkCls}>Home</NavLink>
        <Dropdown label="Studio" links={STUDIO_LINKS} openKey={openKey} setOpenKey={setOpenKey} activePaths={['/studio']} />
        <Dropdown label="Resources" links={RESOURCE_LINKS} openKey={openKey} setOpenKey={setOpenKey} activePaths={['/tutorials', '/news', '/faq', '/press-kit']} />
        <NavLink to="/support" className={linkCls}>Support</NavLink>
        <NavLink to="/apps" className={linkCls}>Apps</NavLink>
        <NavLink to="/pricing" className={linkCls}>Pricing</NavLink>
      </nav>

      <div className="header-actions">
        <InstallButton />
        <ThemeToggle />
        {loginOn && (
          <Link to="/launch" className="nav-cell">Log in</Link>
        )}
        <Link to="/launch" className="btn-primary btn-header">Launch App</Link>
        <button
          type="button"
          className="icon-cell menu-btn"
          aria-label="Open main menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span className="burger" aria-hidden="true">
            <span /><span /><span />
          </span>
        </button>
      </div>

      {menuOpen && (
        <nav className="mobile-menu" aria-label="Mobile">
          <NavLink to="/" end onClick={() => setMenuOpen(false)}>Home</NavLink>
          {STUDIO_LINKS.map((l) => (
            <NavLink key={'s-' + l.label} to={l.to} onClick={() => setMenuOpen(false)}>{l.label}</NavLink>
          ))}
          {RESOURCE_LINKS.map((l) => (
            <NavLink key={'r-' + l.label} to={l.to} onClick={() => setMenuOpen(false)}>{l.label}</NavLink>
          ))}
          <NavLink to="/support" onClick={() => setMenuOpen(false)}>Support</NavLink>
          <NavLink to="/apps" onClick={() => setMenuOpen(false)}>Apps</NavLink>
          <NavLink to="/pricing" onClick={() => setMenuOpen(false)}>Pricing</NavLink>
          {loginOn && (
            <NavLink to="/launch" onClick={() => setMenuOpen(false)}>Log in</NavLink>
          )}
          <InstallButton />
          <NavLink to="/launch" className="mobile-launch" onClick={() => setMenuOpen(false)}>Launch App</NavLink>
        </nav>
      )}
    </header>
  );
}
