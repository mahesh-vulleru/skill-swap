import { api } from './api';

export type AuditCategory = 'settings' | 'user_management' | 'moderation' | 'security' | 'system';

export interface IAuditLogEntry {
  id: string;
  action: string;
  category: AuditCategory;
  actor: {
    id: string;
    name: string;
    email?: string;
    role: string;
  } | null;
  actorName: string;
  actorRole: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  status: string;
  details: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}

export interface AuditLogsResponse {
  success: boolean;
  logs: IAuditLogEntry[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const fetchAuditLogsAdmin = async (params: {
  page?: number;
  limit?: number;
  category?: string;
  search?: string;
} = {}): Promise<AuditLogsResponse> => {
  const { data } = await api.get<AuditLogsResponse>('/admin/audit-logs', { params });
  return data;
};
