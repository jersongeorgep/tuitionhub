import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/context/AuthContext';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { Navbar } from '@/components/Navbar';
import { BottomNav } from '@/components/BottomNav';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'School Tutoin Qatar — International AI Textbooks & School Management SaaS',
  description:
    'Built for Qatar & International Schools (Cambridge, IB, British, Qatar MOEHE, CBSE Intl). Multi-currency QAR/USD/AED/GBP/INR, Arabic & English interactive textbooks, and Multi-Tenant School ERP.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f0f2f5] text-slate-900 flex flex-col font-sans pb-16 md:pb-0">
        <CurrencyProvider>
          <AuthProvider>
            <Suspense fallback={<header className="h-16 border-b border-slate-200 bg-white" />}>
              <Navbar />
            </Suspense>
            <main className="flex-1">{children}</main>
            <Suspense fallback={null}>
              <BottomNav />
            </Suspense>
          </AuthProvider>
        </CurrencyProvider>
      </body>
    </html>
  );
}
