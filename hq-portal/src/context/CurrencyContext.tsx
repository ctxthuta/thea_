import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/apiClient';
import { convertCurrencyAmount, formatMoney, getTodayIso, parseDecimal } from '@/lib/format';
import { useAuth } from '@/context/AuthContext';
import type {
  CurrencyCode,
  CurrencyConfigDTO,
  CursorPage,
  ExchangeRateDTO,
} from '@/types/hq';

interface CurrencyContextValue {
  displayCurrency: CurrencyCode;
  setDisplayCurrency: (currency: CurrencyCode) => void;
  baseCurrency: CurrencyCode;
  acyCurrency: CurrencyCode;
  fiscalYearStartMonth: number;
  activeRate: ExchangeRateDTO | null;
  thbToMmkRate: number;
  fxHistory: ExchangeRateDTO[];
  fxStatus: 'fresh' | 'stale' | 'missing';
  refreshFx: () => Promise<void>;
  convertToDisplay: (amount: string | number, fromCurrency: CurrencyCode) => number;
  formatInDisplay: (
    amount: string | number,
    fromCurrency: CurrencyCode,
    options?: { compact?: boolean; decimals?: number }
  ) => string;
}

const CurrencyContext = createContext<CurrencyContextValue | null>(null);
const DISPLAY_CURRENCY_KEY = 'thea-hq-display-currency';

function readInitialDisplayCurrency(): CurrencyCode {
  try {
    const saved = localStorage.getItem(DISPLAY_CURRENCY_KEY);
    if (saved === 'MMK' || saved === 'THB') {
      return saved;
    }
  } catch {
    return 'THB';
  }
  return 'THB';
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [displayCurrency, setDisplayCurrencyState] = useState<CurrencyCode>(
    readInitialDisplayCurrency
  );
  const [baseCurrency, setBaseCurrency] = useState<CurrencyCode>('THB');
  const [fiscalYearStartMonth, setFiscalYearStartMonth] = useState<number>(1);
  const [fxHistory, setFxHistory] = useState<ExchangeRateDTO[]>([]);

  const setDisplayCurrency = (currency: CurrencyCode) => {
    setDisplayCurrencyState(currency);
    try {
      localStorage.setItem(DISPLAY_CURRENCY_KEY, currency);
    } catch {
      // Ignore storage errors
    }
  };

  const refreshFx = useCallback(async () => {
    if (!user) return;
    try {
      const fxPage = await apiRequest<CursorPage<ExchangeRateDTO>>(
        '/api/v1/accounting/fx-rates?limit=30'
      );
      setFxHistory(fxPage.items || []);
    } catch {
      // Role may not have accounting read permission
    }

    try {
      const cfg = await apiRequest<CurrencyConfigDTO>('/api/v1/accounting/currencies');
      if (cfg.lcyCurrency === 'MMK' || cfg.lcyCurrency === 'THB') {
        setBaseCurrency(cfg.lcyCurrency);
      }
      if (cfg.fiscalYearStartMonth >= 1 && cfg.fiscalYearStartMonth <= 12) {
        setFiscalYearStartMonth(cfg.fiscalYearStartMonth);
      }
    } catch {
      // Role may not have accounting read permission
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void refreshFx();
    } else {
      setFxHistory([]);
    }
  }, [user, refreshFx]);

  const thbToMmkEntry =
    fxHistory.find((r) => r.fromCurrency === 'THB' && r.toCurrency === 'MMK') ||
    fxHistory[0] ||
    null;

  let thbToMmkRate = 135;
  if (thbToMmkEntry) {
    const raw = parseDecimal(thbToMmkEntry.rate);
    if (raw > 0) {
      thbToMmkRate =
        thbToMmkEntry.fromCurrency === 'THB' && thbToMmkEntry.toCurrency === 'MMK'
          ? raw
          : 1 / raw;
    }
  }

  let fxStatus: 'fresh' | 'stale' | 'missing' = 'missing';
  if (thbToMmkEntry) {
    const today = getTodayIso();
    fxStatus = thbToMmkEntry.date >= today ? 'fresh' : 'stale';
  }

  const convertToDisplay = useCallback(
    (amount: string | number, fromCurrency: CurrencyCode): number => {
      return convertCurrencyAmount(amount, fromCurrency, displayCurrency, thbToMmkRate);
    },
    [displayCurrency, thbToMmkRate]
  );

  const formatInDisplay = useCallback(
    (
      amount: string | number,
      fromCurrency: CurrencyCode,
      options?: { compact?: boolean; decimals?: number }
    ): string => {
      const converted = convertCurrencyAmount(amount, fromCurrency, displayCurrency, thbToMmkRate);
      return formatMoney(converted, displayCurrency, options);
    },
    [displayCurrency, thbToMmkRate]
  );

  const acyCurrency: CurrencyCode = baseCurrency === 'THB' ? 'MMK' : 'THB';

  return (
    <CurrencyContext.Provider
      value={{
        displayCurrency,
        setDisplayCurrency,
        baseCurrency,
        acyCurrency,
        fiscalYearStartMonth,
        activeRate: thbToMmkEntry,
        thbToMmkRate,
        fxHistory,
        fxStatus,
        refreshFx,
        convertToDisplay,
        formatInDisplay,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency(): CurrencyContextValue {
  const ctx = useContext(CurrencyContext);
  if (!ctx) {
    throw new Error('useCurrency must be used within CurrencyProvider');
  }
  return ctx;
}
