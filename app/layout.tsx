import type { Metadata } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import 'katex/dist/katex.min.css';
import './globals.css';

const sans = DM_Sans({ subsets: ['latin'], variable: '--font-sans' });
const display = Fraunces({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = {
  title: 'AI PDF Reader',
  description: 'Read closely. Ask precisely. Keep the source in view.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${sans.variable} ${display.variable}`}>{children}</body>
    </html>
  );
}
