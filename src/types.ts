/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Transaction {
  id: string;
  type: 'income' | 'expense';
  description: string;
  amount: number;
  category: string;
  period: string; // Formato YYYY-MM
  isInstallment?: boolean;
  isRecurring?: boolean;
  installmentsCount?: number;
  recurringEndPeriod?: string;
}

export interface SubscriptionInfo {
  status: 'active' | 'expired' | 'deleted';
  expiresAt: string; // ISO String
  plan: string;
}

export interface AdminUserRegistry {
  id: string;
  name: string;
  email: string;
  expiresAt: string;
  status: string;
  createdAt: string;
}

export interface CategoryLimits {
  [category: string]: number; // Limite monetário mensal
}
