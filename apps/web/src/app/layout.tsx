import type { Metadata } from 'next';
import { Outfit, JetBrains_Mono, Syne, Playfair_Display } from 'next/font/google';
import { LanguageProvider } from '@/components/i18n-provider';
import { pick } from '@/lib/i18n';
import { getServerLocale } from '@/lib/i18n-server';
import './globals.css';
import './editorial.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800', '900'],
  variable: '--font-outfit',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['500', '700', '800'],
  variable: '--font-mono',
});

const syne = Syne({
  subsets: ['latin'],
  weight: ['700', '800'],
  variable: '--font-syne',
});

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['700', '800'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
});

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  const copy = pick(locale, {
    es: {
      title: 'AI Wrapped · Tu año construyendo con IA',
      ogTitle: 'Tu año tiene personalidad. AI Wrapped.',
      ogDescription: 'Tus prompts, tus rachas y tus pequeños dramas con la IA. Genera el tuyo.',
      description:
        'Tu año construyendo con IA. Combina tus equipos, descubre tus rachas y comparte tu Wrapped en X o Stories. Local, open source y sin cuenta.',
    },
    en: {
      title: 'AI Wrapped · Your year building with AI',
      ogTitle: 'Your year has personality. AI Wrapped.',
      ogDescription: 'Your prompts, streaks, and little AI dramas. Generate yours in seconds.',
      description:
        'Your year building with AI. Merge your machines, uncover your streaks, and share your Wrapped on X or Stories. Local, open source, no account needed.',
    },
    pt: {
      title: 'AI Wrapped · Seu ano construindo com IA',
      ogTitle: 'Seu ano tem personalidade. AI Wrapped.',
      ogDescription: 'Seus prompts, sequências e pequenos dramas com a IA. Gere o seu em segundos.',
      description:
        'Seu ano construindo com IA. Combine suas máquinas, descubra suas sequências e compartilhe seu Wrapped no X ou Stories. Local, open source e sem conta.',
    },
  });
  return {
    title: copy.title,
    twitter: { card: 'summary_large_image' },
    openGraph: { title: copy.ogTitle, description: copy.ogDescription, type: 'website' },
    description: copy.description,
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();
  return (
    <html lang={locale} className={`${outfit.variable} ${jetbrainsMono.variable} ${syne.variable} ${playfair.variable} dark`}>
      <body className="min-h-screen bg-[#0a0a0e] font-sans text-[#f4f4f8] antialiased">
        <LanguageProvider initialLocale={locale}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
