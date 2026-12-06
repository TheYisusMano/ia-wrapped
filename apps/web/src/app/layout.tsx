import type { Metadata } from 'next';
import { Outfit, JetBrains_Mono, Syne, Playfair_Display } from 'next/font/google';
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

export const metadata: Metadata = {
  title: 'AI Wrapped · Tu año construyendo con IA',
  twitter: { card: 'summary_large_image' },
  openGraph: { title: 'Tu año tiene personalidad. AI Wrapped.', description: 'Tus prompts, tus rachas y tus pequeños dramas con la IA. Genera el tuyo.', type: 'website' },
  description:
    'Tu año construyendo con IA. Combina tus equipos, descubre tus rachas y comparte tu Wrapped en X o Stories. Local, open source y sin cuenta.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${outfit.variable} ${jetbrainsMono.variable} ${syne.variable} ${playfair.variable} dark`}>
      <body className="min-h-screen bg-[#0a0a0e] font-sans text-[#f4f4f8] antialiased">
        {children}
      </body>
    </html>
  );
}
