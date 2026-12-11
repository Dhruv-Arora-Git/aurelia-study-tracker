export type AccentColor = 'radar' | 'teal' | 'amber' | 'gold' | 'violet';
export type ResetMode = 'auto' | 'manual';
export type ReportStatus = 'pending' | 'draft' | 'finalized';
export type NavTab =
  | 'overview'
  | 'focus'
  | 'history'
  | 'analytics'
  | 'achievements'
  | 'settings';

export interface Subject {
  id: string;
  name: string;
  color: string;
  weeklyTargetMinutes: number;
  dailyTargetMinutes: number;
  archived: boolean;
  sortOrder: number;
  createdAt: number;
  updatedAt: number;
}

export interface StudySession {
  id: string;
  subjectId: string;
  studyDate: string; // YYYY-MM-DD using dayBoundaryHour
  startedAt: number; // ms epoch
  endedAt: number; // ms epoch
  durationMs: number; // active focus ms
  notes: string;
  source: 'timer' | 'manual' | 'report-edit';
  createdAt: number;
  updatedAt: number;
}

export interface ActiveTimerState {
  id: 'current';
  subjectId: string;
  studyDate: string;
  status: 'running' | 'paused';
  sessionStartTimestamp: number;
  lastResumedAt: number | null;
  accumulatedMsBeforeResume: number;
  notes: string;
  updatedAt: number;
}

export interface ReportEntry {
  id: string;
  subjectId: string;
  subjectNameSnapshot: string;
  recordedMs: number;
  timerRecordedMs: number;
  notes: string;
  isManual?: boolean;
}

export interface ReportEditLog {
  editedAt: number;
  reason: string;
  previousTotalMs: number;
  newTotalMs: number;
}

export interface MiniTaskTemplate {
  id: string;
  title: string;
  minutes: number;
}

export interface DailyMiniTaskItem {
  id: string;
  title: string;
  minutes: number;
  completed: boolean;
  notes: string;
}

export interface DailyReport {
  studyDate: string; // Primary key YYYY-MM-DD
  status: ReportStatus;
  isSickDay: boolean;
  sickDayReason?: string;
  entries: ReportEntry[];
  miniTasks?: DailyMiniTaskItem[];
  totalRecordedMs: number;
  submittedAt?: number;
  finalizedAt?: number;
  editHistory: ReportEditLog[];
  dayNotes?: string;
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  id: 'default';
  minDailyHours: number;
  targetDailyHours: number;
  weeklyTargetHours: number;
  dayBoundaryHour: number; // 0..12, default 4 (4:00 AM - 3:59 AM)
  resetMode: ResetMode;
  manualCurrentStudyDate: string;
  accentColor: AccentColor;
  notificationsEnabled: boolean;
  backupReminderDays: number;
  lastBackupAt: number | null;
  syncDeviceId: string;
  lastSyncedAt: number | null;
  schemaVersion: number;
  miniTaskTemplates?: MiniTaskTemplate[];
  // Optional legacy fields retained for backward-compatible JSON import/export
  pointsPerHour?: number;
  pointsDailyMinBonus?: number;
  pointsDailyTargetBonus?: number;
  pointsWeeklyTargetBonus?: number;
  maxHealthyDailyHoursCap?: number;
}

export interface AchievementUnlock {
  id: string;
  unlockedAt: number;
  studyDate?: string;
}

export type MilestoneCategory = 'daily' | 'weekly' | 'subject' | 'lifetime';

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  category: MilestoneCategory;
  targetValue: number;
  unit: string;
  icon: string;
  subjectName?: string;
}

export interface QuoteItem {
  text: string;
  author: string;
}

export interface BackupPayloadV1 {
  format: 'aurelia-study-backup';
  version: number;
  exportedAt: number;
  checksum: string;
  data: {
    subjects: Subject[];
    sessions: StudySession[];
    dailyReports: DailyReport[];
    settings: AppSettings;
    achievements: AchievementUnlock[];
  };
}
