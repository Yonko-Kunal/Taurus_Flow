import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Taurus — Architecture Flowchart',
  description:
    'Minimalist infinite-canvas flowchart editor compiling Taurus role-based information architecture and user flows with browser local storage.',
  openGraph: {
    title: 'Taurus — Architecture Flowchart',
    description:
      'Minimalist infinite-canvas flowchart editor compiling Taurus role-based information architecture and user flows with browser local storage.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Taurus — Architecture Flowchart',
    description:
      'Minimalist infinite-canvas flowchart editor compiling Taurus role-based information architecture and user flows with browser local storage.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="font-sans bg-[#FFFFFF] text-[#3E3E3E] antialiased selection:bg-[#3E3E3E] selection:text-[#FFFFFF] overflow-hidden"
      >
        {children}
      </body>
    </html>
  );
}
