'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Github, Sparkles } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { trackEvent } from '@/lib/analytics';
import { pick } from '@/lib/i18n';
import { GITHUB_REPO_URL } from '@/lib/utils';

export function HubShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { locale, setLocale } = useI18n();
  const copy = pick(locale, {
    es: {
      skip: 'Saltar al contenido',
      homeLabel: 'AI Wrapped, inicio',
      navLabel: 'Navegación principal',
      demo: 'Demo',
      howItWorks: 'Cómo funciona',
      githubLabel: 'Código en GitHub',
      createMine: 'Crear el mío',
      langGroupLabel: 'Idioma',
      esLabel: 'Cambiar a español',
      enLabel: 'Switch to English',
      ptLabel: 'Mudar para português',
      tagline: 'Tus logs. Tu historia.',
      meta: 'Open source · Sin cuenta · Hecho para devs',
      footerNavLabel: 'Explorar AI Wrapped',
      community: 'Comunidad',
      compare: 'Comparativa',
      investigate: 'Análisis',
      fork: 'Fork it ↗',
    },
    en: {
      skip: 'Skip to content',
      homeLabel: 'AI Wrapped, home',
      navLabel: 'Main navigation',
      demo: 'Demo',
      howItWorks: 'How it works',
      githubLabel: 'Source on GitHub',
      createMine: 'Create mine',
      langGroupLabel: 'Language',
      esLabel: 'Cambiar a español',
      enLabel: 'Switch to English',
      ptLabel: 'Mudar para português',
      tagline: 'Your logs. Your story.',
      meta: 'Open source · No account · Built for devs',
      footerNavLabel: 'Explore AI Wrapped',
      community: 'Community',
      compare: 'Compare',
      investigate: 'Forensics',
      fork: 'Fork it ↗',
    },
    pt: {
      skip: 'Ir para o conteúdo',
      homeLabel: 'AI Wrapped, início',
      navLabel: 'Navegação principal',
      demo: 'Demo',
      howItWorks: 'Como funciona',
      githubLabel: 'Código no GitHub',
      createMine: 'Criar o meu',
      langGroupLabel: 'Idioma',
      esLabel: 'Cambiar a español',
      enLabel: 'Switch to English',
      ptLabel: 'Mudar para português',
      tagline: 'Seus logs. Sua história.',
      meta: 'Open source · Sem conta · Feito para devs',
      footerNavLabel: 'Explorar AI Wrapped',
      community: 'Comunidade',
      compare: 'Comparativa',
      investigate: 'Análise',
      fork: 'Fork it ↗',
    },
  });

  return <div className="site-shell" data-editorial={pathname === '/repo' || pathname === '/global' ? true : undefined}>
    <a className="skip-link" href="#main">{copy.skip}</a>
    <header className="site-header"><Link className="wordmark" href="/" aria-label={copy.homeLabel}><Sparkles size={20}/> ai<span>wrapped</span><small>26</small></Link>
      <nav aria-label={copy.navLabel}>
        <Link className="rewind-nav-demo" href="/upload?demo=1">{copy.demo}</Link>
        <Link aria-current={pathname === '/repo' ? 'page' : undefined} href="/repo">{copy.howItWorks}</Link>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noreferrer"
          aria-label={copy.githubLabel}
          onClick={() => trackEvent('github_cta_clicked', { locale, placement: 'header' })}
        ><Github size={18}/></a>
        <div className="lang-switch" role="group" aria-label={copy.langGroupLabel}>
          <button
            type="button"
            data-testid="lang-es"
            aria-label={copy.esLabel}
            aria-pressed={locale === 'es'}
            onClick={() => setLocale('es')}
          >ES</button>
          <button
            type="button"
            data-testid="lang-en"
            aria-label={copy.enLabel}
            aria-pressed={locale === 'en'}
            onClick={() => setLocale('en')}
          >EN</button>
          <button
            type="button"
            data-testid="lang-pt"
            aria-label={copy.ptLabel}
            aria-pressed={locale === 'pt'}
            onClick={() => setLocale('pt')}
          >PT</button>
        </div>
        <Link aria-current={pathname === '/upload' ? 'page' : undefined} className="nav-cta" href="/upload">{copy.createMine} <ArrowUpRight size={15}/></Link>
      </nav>
    </header><main id="main" tabIndex={-1} className="site-main">{children}</main>
    <footer className="site-footer"><Link href="/">{copy.tagline}</Link><span>{copy.meta}</span><nav className="footer-nav" aria-label={copy.footerNavLabel}><Link href="/global">{copy.community}</Link><Link href="/party">{copy.compare}</Link><Link href="/investigate">{copy.investigate}</Link></nav><a href={GITHUB_REPO_URL} target="_blank" rel="noreferrer" onClick={() => trackEvent('github_cta_clicked', { locale, placement: 'footer' })}>{copy.fork}</a></footer>
  </div>;
}