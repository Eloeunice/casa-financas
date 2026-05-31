export interface User {
  id: string;
  username: string;
  email: string;
  name: string;
  color: string;
  monthlyIncome: number;
  monthlyLimit: number;
  dailyLimit: number;
  alertThresholdPct: number;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  monthlyLimit: number;
  isDefault: boolean;
}

export type CardType = 'credit' | 'debit' | 'account';

export interface Card {
  id: string;
  name: string;
  type: CardType;
  color: string;
  brand: string;
  creditLimit: number;
  active: boolean;
  billingDay?: number | null;
  userId: string;
  user?: User;
}

export type TransactionType = 'debit' | 'credit' | 'pix' | 'cash';

export interface Transaction {
  id: string;
  amount: number;
  description: string;
  date: string;
  type: TransactionType;
  isIncome: boolean;
  userId: string;
  user?: User;
  cardId?: string;
  card?: Card;
  categoryId?: string;
  category?: Category;
  importBatch?: string;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface DashboardSummary {
  totals: { expense: number; income: number; balance: number };
  byUser: {
    user: Partial<User>;
    spent: number;
    income: number;
    limitPct: number;
    isNearLimit: boolean;
    isOverLimit: boolean;
    transactionCount: number;
  }[];
  byCategory: { category: Category; total: number; limitPct: number; isNearLimit: boolean }[];
  alerts: { type: string; severity: string; message: string }[];
  recentTransactions: Transaction[];
}

export interface EvolutionPoint {
  year: number;
  month: number;
  label: string;
  byUser: { userId: string; expense: string; income: string }[];
}

export interface AuthResponse {
  access_token: string;
  user: User;
}
