'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Github, Sparkles } from 'lucide-react';
import { GITHUB_REPO_URL } from '@/lib/utils';
export function HubShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return <div className="site-shell" data-editorial={pathname === '/repo' || pathname === '/global' ? true : undefined}>
    <a className="skip-link" href="#main">Saltar al contenido</a>
    <header className="site-header"><Link className="wordmark" href="/" aria-label="AI Wrapped, inicio"><Sparkles size={20}/> ai<span>wrapped</span><small>26</small></Link>
      <nav aria-label="Navegación principal"><Link className="rewind-nav-demo" href="/upload?demo=1">Demo</Link><Link aria-current={pathname === '/repo' ? 'page' : undefined} href="/repo">Cómo funciona</Link><a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" aria-label="Código en GitHub"><Github size={18}/></a><Link aria-current={pathname === '/upload' ? 'page' : undefined} className="nav-cta" href="/upload">Crear el mío <ArrowUpRight size={15}/></Link></nav>
    </header><main id="main" tabIndex={-1} className="site-main">{children}</main>
    <footer className="site-footer"><Link href="/">Tus logs. Tu historia.</Link><span>Open source · Sin cuenta · Hecho para devs</span><nav className="footer-nav" aria-label="Explorar AI Wrapped"><Link href="/global">Comunidad</Link><Link href="/party">Comparativa</Link><Link href="/investigate">Análisis</Link></nav><a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer">Fork it ↗</a></footer>
  </div>;
}
