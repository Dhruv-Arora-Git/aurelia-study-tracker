import {
  CURRENT_SCHEMA_VERSION,
  StudyStorageAdapter,
  createDefaultSettings,
  syncAchievementsInCloud,
  withRetry,
} from '../db/database';
import {
  BackupPayloadV1,
  DailyReport,
  StudySession,
  Subject,
} from '../types/models';
import { msToHours } from './dateBoundary';

function computeChecksum(payloadData: unknown): string {
  const str = JSON.stringify(payloadData);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function exportDatabaseToJson(
  adapter: StudyStorageAdapter,
  userId: string,
  now = Date.now()
): Promise<BackupPayloadV1> {
  const all = await adapter.loadAll(userId);
  const data = {
    subjects: all.subjects,
    sessions: all.sessions,
    dailyReports: all.dailyReports,
    settings: all.settings,
    achievements: all.achievements,
  };

  const payload: BackupPayloadV1 = {
    format: 'aurelia-study-backup',
    version: CURRENT_SCHEMA_VERSION,
    exportedAt: now,
    checksum: computeChecksum(data),
    data,
  };

  await withRetry(() =>
    adapter.upsertSettings(userId, { ...all.settings, lastBackupAt: now })
  );
  return payload;
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: BackupPayloadV1;
  summary?: {
    subjectsCount: number;
    sessionsCount: number;
    reportsCount: number;
    exportedAt: number;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: false, error: 'Invalid JSON syntax.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { valid: false, error: 'Backup root must be a JSON object.' };
  }

  const p = parsed as Partial<BackupPayloadV1>;
  if (p.format !== 'aurelia-study-backup') {
    return {
      valid: false,
      error: 'Unrecognized backup format. Expected "aurelia-study-backup".',
    };
  }

  if (typeof p.version !== 'number' || p.version < 1) {
    return { valid: false, error: 'Missing or invalid backup version.' };
  }

  if (!p.data || typeof p.data !== 'object') {
    return { valid: false, error: 'Backup payload is missing data section.' };
  }

  const { subjects, sessions, dailyReports, settings, achievements } = p.data;
  if (
    !Array.isArray(subjects) ||
    !Array.isArray(sessions) ||
    !Array.isArray(dailyReports) ||
    !Array.isArray(achievements) ||
    !settings ||
    typeof settings !== 'object'
  ) {
    return {
      valid: false,
      error: 'Backup data collections are corrupted or incomplete.',
    };
  }

  const expectedChecksum = computeChecksum(p.data);
  if (p.checksum && p.checksum !== expectedChecksum) {
    return {
      valid: false,
      error:
        'Backup checksum mismatch. File may have been modified or corrupted.',
    };
  }

  return {
    valid: true,
    payload: p as BackupPayloadV1,
    summary: {
      subjectsCount: subjects.length,
      sessionsCount: sessions.length,
      reportsCount: dailyReports.length,
      exportedAt: p.exportedAt ?? Date.now(),
    },
  };
}

export interface ImportReport {
  mode: 'merge' | 'replace';
  subjectsAdded: number;
  sessionsAdded: number;
  sessionsSkippedDuplicates: number;
  reportsImported: number;
  reportsSkippedDuplicates: number;
}

/**
 * Restores backup directly into Supabase PostgreSQL with duplicate-import protection.
 */
export async function importDatabaseFromBackup(
  adapter: StudyStorageAdapter,
  userId: string,
  payload: BackupPayloadV1,
  mode: 'merge' | 'replace'
): Promise<ImportReport> {
  const { subjects, sessions, dailyReports, settings, achievements } =
    payload.data;

  if (mode === 'replace') {
    const mergedSettings = {
      ...createDefaultSettings(),
      ...settings,
      id: 'default' as const,
    };

    await withRetry(() =>
      adapter.replaceAllData(userId, {
        subjects,
        sessions,
        activeTimer: undefined,
        dailyReports,
        settings: mergedSettings,
        achievements,
      })
    );

    await syncAchievementsInCloud(
      adapter,
      userId,
      dailyReports,
      subjects,
      mergedSettings,
      achievements
    );

    return {
      mode: 'replace',
      subjectsAdded: subjects.length,
      sessionsAdded: sessions.length,
      sessionsSkippedDuplicates: 0,
      reportsImported: dailyReports.length,
      reportsSkippedDuplicates: 0,
    };
  }

  // Merge mode with duplicate-import protection
  const current = await adapter.loadAll(userId);
  const existingSubjectIds = new Set(current.subjects.map((s) => s.id));
  const newSubjects: Subject[] = [];
  for (const s of subjects) {
    if (!existingSubjectIds.has(s.id)) {
      newSubjects.push(s);
    }
  }

  const sessionIds = new Set(current.sessions.map((s) => s.id));
  const sessionFingerprints = new Set(
    current.sessions.map(
      (s) => `${s.subjectId}|${s.studyDate}|${s.startedAt}|${s.durationMs}`
    )
  );
  const newSessions: StudySession[] = [];
  let sessionsSkippedDuplicates = 0;

  for (const s of sessions) {
    const fp = `${s.subjectId}|${s.studyDate}|${s.startedAt}|${s.durationMs}`;
    if (sessionIds.has(s.id) || sessionFingerprints.has(fp)) {
      sessionsSkippedDuplicates++;
    } else {
      newSessions.push(s);
      sessionIds.add(s.id);
      sessionFingerprints.add(fp);
    }
  }

  const existingReportMap = new Map(
    current.dailyReports.map((r) => [r.studyDate, r])
  );
  const reportsToPut: DailyReport[] = [];
  let reportsSkippedDuplicates = 0;

  for (const r of dailyReports) {
    const cur = existingReportMap.get(r.studyDate);
    if (!cur) {
      reportsToPut.push(r);
    } else if (cur.status !== 'finalized' && r.status === 'finalized') {
      reportsToPut.push(r);
    } else if (
      r.updatedAt > cur.updatedAt &&
      cur.totalRecordedMs === r.totalRecordedMs &&
      cur.status === r.status
    ) {
      reportsSkippedDuplicates++;
    } else if (r.updatedAt > cur.updatedAt) {
      reportsToPut.push(r);
    } else {
      reportsSkippedDuplicates++;
    }
  }

  if (newSubjects.length > 0) {
    await withRetry(() => adapter.upsertSubjects(userId, newSubjects));
  }
  if (newSessions.length > 0) {
    await withRetry(() => adapter.insertSessions(userId, newSessions));
  }
  for (const rep of reportsToPut) {
    await withRetry(() => adapter.upsertDailyReport(userId, rep));
  }

  const combinedSubjects = [...current.subjects, ...newSubjects];
  const combinedReportsMap = new Map(existingReportMap);
  for (const r of reportsToPut) combinedReportsMap.set(r.studyDate, r);
  await syncAchievementsInCloud(
    adapter,
    userId,
    Array.from(combinedReportsMap.values()),
    combinedSubjects,
    current.settings,
    current.achievements
  );

  return {
    mode: 'merge',
    subjectsAdded: newSubjects.length,
    sessionsAdded: newSessions.length,
    sessionsSkippedDuplicates,
    reportsImported: reportsToPut.length,
    reportsSkippedDuplicates,
  };
}

export function generateAnalyticsCsv(
  reports: DailyReport[],
  subjects: Subject[]
): string {
  const sorted = [...reports]
    .filter((r) => r.status === 'finalized')
    .sort((a, b) => a.studyDate.localeCompare(b.studyDate));

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const headers = [
    'Study Date',
    'Status',
    'Sick Day',
    'Total Hours',
    'Total Minutes',
    'Subject Breakdown',
    'Notes',
  ];

  const escapeCsv = (val: string) => {
    const clean = val.replace(/"/g, '""');
    return `"${clean}"`;
  };

  const rows = sorted.map((r) => {
    const breakdown = r.entries
      .map(
        (e) =>
          `${subjectMap.get(e.subjectId) ?? e.subjectNameSnapshot}: ${msToHours(e.recordedMs).toFixed(2)}h`
      )
      .join('; ');
    const notes = r.entries
      .filter((e) => e.notes)
      .map(
        (e) =>
          `${subjectMap.get(e.subjectId) ?? e.subjectNameSnapshot}: ${e.notes}`
      )
      .join(' | ');

    return [
      r.studyDate,
      r.status,
      r.isSickDay ? 'Yes' : 'No',
      msToHours(r.totalRecordedMs).toFixed(2),
      String(Math.round(r.totalRecordedMs / 60000)),
      breakdown,
      notes || r.dayNotes || r.sickDayReason || '',
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
