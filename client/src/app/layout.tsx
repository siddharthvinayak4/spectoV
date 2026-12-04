import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'StateSync Web — Collaborative Dashboard Studio',
  description: 'Websites That Resume Themselves: real-time operational state capture, offline queueing, Lamport conflict resolution, and cross-device recovery.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-zinc-950 text-zinc-100 selection:bg-blue-500/30 selection:text-blue-200">
        {children}
      </body>
    </html>
  );
}
