export type WalletDashboardData = {
  chart: WalletChart;
  allocations: WalletAllocations[];
  savings: WalletSavings;
  planned: WalletPlanned;
  detail: WalletDetail[];
}

export type WalletChart = {
  balance: WalletChartBalance[];
}

export type WalletAllocations = {
  name: string,
  expense: number,
  alloc: number,
}

export type WalletChartBalance = {
  date: number;
  sum: number;
}

export type WalletSavings = {
  dbs: number;
  bca: number;
}

export type WalletPlanned = {
  sgd: number;
  idr: number;
}

export type WalletDetail = {
  id: number;
  date: number;
  name: string;
  category: string;
  currency: string;
  amount: number;
  done: boolean;
  account: string;
}

export type ApplyTemplateResult = {
  inserted: number;
  skipped: number;
}

export type StockSignal =
  | 'time_to_sell'
  | 'consider_sell_or_double_down'
  | 'consider_double_down'
  | 'good_price_to_add'
  | 'near_target'
  | 'hold'
  | 'buy_zone'
  | 'watch'
  | 'no_price';

export type WalletStock = {
  name: string;
  best_price?: number;
  current_price?: number;
  fair_price?: number;
  status: boolean;
  buy_price?: number;
  lot?: number;
  buy_date?: string; // YYYY-MM-DD, first purchase date
  signal?: StockSignal;
  // Owned stock that is missing from the latest EIP edition (set by the import).
  consider_sell?: boolean;
}

export type DashboardPerformance = {
  delta: number;
  percentage: number;
}

export type StockSummary = {
  jkse: DashboardPerformance;
  portfolio: DashboardPerformance;
  positions: Record<string, DashboardPerformance>;
  // Index return over the same holding windows as the portfolio (weighted by position size).
  benchmark?: DashboardPerformance;
}

export type StockProgressPoint = {
  date: string;
  index: number;
  portfolio: number;
}

export type ImportAction = 'update' | 'update_fair' | 'insert' | 'consider_sell' | 'remove'

export type ImportRow = {
  name: string;
  action: ImportAction;
  owned: boolean;
  rating?: string;
  old_best: number;
  new_best: number;
  old_fair: number;
  new_fair: number;
  warning?: string;
}

export type ImportPreview = {
  rows: ImportRow[];
  skipped: number;
}

export type ImportResult = {
  inserted: number;
  updated: number;
  removed: number;
  flagged: number;
}
