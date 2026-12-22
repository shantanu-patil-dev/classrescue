import type {
  AuditEntry,
  DashboardData,
  Disruption,
  InstitutionSettings,
  NotificationItem,
  ParsedDisruption,
  RecoveryPlan,
  ResourceIntelligenceData,
  SimulationResponse,
  TimetableData,
  ValidationResult,
  VersionSummary,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore json parse error
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  getHealth: () =>
    request<{ status: string; aiMode: string; timetableValid: boolean; conflictCount: number; currentVersion: string }>(
      '/api/health'
    ),

  getDashboard: () => request<DashboardData>('/api/dashboard'),

  getTimetable: () => request<TimetableData>('/api/timetable'),

  validateTimetable: () => request<ValidationResult>('/api/validate', { method: 'POST' }),

  analyzeDisruption: (payload: {
    message: string;
    activeDate?: string;
    activeDay?: string;
    simulate?: boolean;
    clarificationAnswers?: Record<string, string>;
  }) =>
    request<{ needsClarification: boolean; parsed: ParsedDisruption; recoveryPlan: RecoveryPlan | null }>(
      '/api/disruptions/analyze',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  approveRecovery: (payload: { recoveryId: string; strategyId: string; coordinatorName?: string }) =>
    request<{
      recovery: RecoveryPlan;
      version: VersionSummary;
      notifications: NotificationItem[];
      validation: ValidationResult;
    }>('/api/recoveries/approve', { method: 'POST', body: JSON.stringify(payload) }),

  rejectRecovery: (payload: { recoveryId: string; reason?: string }) =>
    request<{ recovery: RecoveryPlan }>('/api/recoveries/reject', { method: 'POST', body: JSON.stringify(payload) }),

  getRecoveries: () => request<RecoveryPlan[]>('/api/recoveries'),

  runSimulation: (payload: { prompts: string[]; activeDate?: string; activeDay?: string }) =>
    request<SimulationResponse>('/api/simulate', { method: 'POST', body: JSON.stringify(payload) }),

  getResources: () => request<ResourceIntelligenceData>('/api/resources'),

  getNotifications: () => request<NotificationItem[]>('/api/notifications'),

  markNotificationExported: (id: string) =>
    request<NotificationItem>(`/api/notifications/${id}/exported`, { method: 'POST' }),

  getHistory: () =>
    request<{ auditLog: AuditEntry[]; disruptions: Disruption[]; versions: VersionSummary[] }>('/api/history'),

  undoLast: () =>
    request<{ restoredVersion: VersionSummary; validation: ValidationResult }>('/api/history/undo', {
      method: 'POST',
    }),

  restoreVersion: (versionId: string) =>
    request<{ restoredVersion: VersionSummary; validation: ValidationResult }>('/api/history/restore', {
      method: 'POST',
      body: JSON.stringify({ versionId }),
    }),

  getSettings: () =>
    request<{ settings: InstitutionSettings; aiMode: string; geminiModel: string }>('/api/settings'),

  updateSettings: (settings: InstitutionSettings) =>
    request<{ settings: InstitutionSettings }>('/api/settings', { method: 'PUT', body: JSON.stringify(settings) }),

  resetDemoData: () =>
    request<{ status: string; currentVersion: string; validation: ValidationResult }>('/api/reset', {
      method: 'POST',
    }),
};
