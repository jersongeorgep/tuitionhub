'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type CurrencyCode = 'QAR' | 'USD' | 'AED' | 'SAR' | 'GBP' | 'INR';

export interface CurrencyInfo {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rate_from_qar: number;
  flag: string;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: 'QAR', symbol: 'QAR', name: 'Qatari Riyal', rate_from_qar: 1.0, flag: '🇶🇦' },
  { code: 'USD', symbol: '$', name: 'US Dollar', rate_from_qar: 0.2747, flag: '🇺🇸' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', rate_from_qar: 1.008, flag: '🇦🇪' },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', rate_from_qar: 1.03, flag: '🇸🇦' },
  { code: 'GBP', symbol: '£', name: 'British Pound', rate_from_qar: 0.217, flag: '🇬🇧' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', rate_from_qar: 23.0, flag: '🇮🇳' },
];

interface CurrencyContextValue {
  currency: CurrencyInfo;
  currencies: CurrencyInfo[];
  setCurrencyCode: (code: CurrencyCode) => void;
  formatMoney: (amountInQar: number) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);
const STORAGE_KEY = 'school_tutoin_currency';

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [code, setCode] = useState<CurrencyCode>('QAR');

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY) as CurrencyCode | null;
    if (saved && SUPPORTED_CURRENCIES.some((c) => c.code === saved)) {
      setCode(saved);
    }
  }, []);

  const setCurrencyCode = (next: CurrencyCode) => {
    setCode(next);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const currency = SUPPORTED_CURRENCIES.find((c) => c.code === code) || SUPPORTED_CURRENCIES[0];

  const formatMoney = (amountInQar: number) => {
    const converted = Math.round(amountInQar * currency.rate_from_qar);
    const formatted = converted.toLocaleString('en-US');
    if (currency.symbol === '$' || currency.symbol === '£' || currency.symbol === '₹') {
      return `${currency.symbol}${formatted}`;
    }
    return `${currency.symbol} ${formatted}`;
  };

  return (
    <CurrencyContext.Provider
      value={{
        currency,
        currencies: SUPPORTED_CURRENCIES,
        setCurrencyCode,
        formatMoney,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used inside CurrencyProvider');
  }
  return ctx;
}
