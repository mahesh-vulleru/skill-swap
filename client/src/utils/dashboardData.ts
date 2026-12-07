import { IExchangeRequest, IMatchResult, ISession, IUser } from '../types';

export interface CreditSummary {
  balance: number;
  totalEarned: number;
  totalSpent: number;
  reputationScore: number;
}

export interface SessionsSummary {
  preview: ISession[];
  total: number;
}

export interface ExchangesSummary {
  active: IExchangeRequest[];
  totalActive: number;
}

/** Normalize upcoming sessions response and preserve total count beyond the 3-item preview. */
export function parseSessionsSummary(data: any): SessionsSummary {
  const sessionsList: ISession[] = Array.isArray(data?.sessions) ? data.sessions : [];
  const total = typeof data?.count === 'number' ? data.count : sessionsList.length;
  return {
    preview: sessionsList.slice(0, 3),
    total,
  };
}

/** Normalize recommended matches response to at most 4 dashboard cards. */
export function parseMatchesSummary(data: any): IMatchResult[] {
  const matchesList: IMatchResult[] = Array.isArray(data?.matches) ? data.matches : [];
  return matchesList.slice(0, 4);
}

/** Normalize credit balance response with safe numeric defaults. */
export function parseCreditSummary(data: any): CreditSummary {
  return {
    balance: typeof data?.balance === 'number' ? data.balance : 0,
    totalEarned: typeof data?.totalEarned === 'number' ? data.totalEarned : 0,
    totalSpent: typeof data?.totalSpent === 'number' ? data.totalSpent : 0,
    reputationScore: typeof data?.reputationScore === 'number' ? data.reputationScore : 100,
  };
}

/** Filter exchange requests to active workflow states and cap dashboard preview at 3. */
export function parseExchangesSummary(data: any): ExchangesSummary {
  const exchangesList: IExchangeRequest[] = Array.isArray(data?.exchanges) ? data.exchanges : [];
  const activeList = exchangesList.filter(
    (ex) => ex.status === 'pending' || ex.status === 'accepted'
  );
  return {
    active: activeList.slice(0, 3),
    totalActive: activeList.length,
  };
}

/** Format user-facing error message for any dashboard sections that failed to load. */
export function formatDashboardLoadError(failedSections: string[]): string | null {
  if (failedSections.length === 0) return null;
  return `Could not load ${failedSections.join(', ')}. Please try again.`;
}

/** Prefer live /credits/balance metrics when available, falling back to AuthContext user fields. */
export function resolveDisplayStats(
  creditSummary: CreditSummary | null,
  user: Pick<IUser, 'credits' | 'reputationScore'> | null | undefined
): { credits: number; reputationScore: number } {
  return {
    credits: creditSummary?.balance ?? user?.credits ?? 0,
    reputationScore: creditSummary?.reputationScore ?? user?.reputationScore ?? 100,
  };
}
