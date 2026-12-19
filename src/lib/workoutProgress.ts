/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { WeightLogEntry, WorkoutPlan } from '@/src/types';

export function normalizeExerciseKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parseWeightKg(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(',', '.');
  const match = cleaned.match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

export function formatWeightKg(value: number): string {
  const formatted = Number.isInteger(value)
    ? String(value)
    : value.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${formatted} kg`;
}

export function formatDeltaKg(delta: number): string {
  const rounded = Math.round(delta * 100) / 100;
  if (rounded === 0) return '0 kg';
  const sign = rounded > 0 ? '+' : '-';
  const formatted = Math.abs(rounded).toLocaleString('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${sign}${formatted} kg`;
}

export function formatShortDateBR(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}`;
}

export function formatFullDateBR(dateStr: string): string {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export interface ExerciseProgressStats {
  entriesChronological: WeightLogEntry[];
  entriesNewestFirst: WeightLogEntry[];
  latest: WeightLogEntry | null;
  previous: WeightLogEntry | null;
  first: WeightLogEntry | null;
  pr: WeightLogEntry | null;
  deltaFromPrevious: number | null;
  deltaFromFirst: number | null;
  percentFromFirst: number | null;
  isLatestPR: boolean;
  prIds: Set<string>;
}

export function sortWeightLogsChronological(entries: WeightLogEntry[]): WeightLogEntry[] {
  return [...entries].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.timestamp - b.timestamp;
  });
}

export function getExerciseProgressStats(
  allLogs: WeightLogEntry[],
  exerciseName: string
): ExerciseProgressStats {
  const key = normalizeExerciseKey(exerciseName);
  const filtered = allLogs.filter((entry) => entry.exerciseKey === key);
  const entriesChronological = sortWeightLogsChronological(filtered);
  const entriesNewestFirst = [...entriesChronological].reverse();

  const latest = entriesChronological.length > 0
    ? entriesChronological[entriesChronological.length - 1]
    : null;
  const previous = entriesChronological.length > 1
    ? entriesChronological[entriesChronological.length - 2]
    : null;
  const first = entriesChronological.length > 0 ? entriesChronological[0] : null;

  let pr: WeightLogEntry | null = null;
  let runningMax = -Infinity;
  const prIds = new Set<string>();

  for (const entry of entriesChronological) {
    if (entry.weightKg > runningMax) {
      runningMax = entry.weightKg;
      pr = entry;
      prIds.add(entry.id);
    }
  }

  const deltaFromPrevious = latest && previous
    ? Math.round((latest.weightKg - previous.weightKg) * 100) / 100
    : null;

  const deltaFromFirst = latest && first && entriesChronological.length > 1
    ? Math.round((latest.weightKg - first.weightKg) * 100) / 100
    : null;

  const percentFromFirst =
    deltaFromFirst !== null && first && first.weightKg > 0
      ? Math.round((deltaFromFirst / first.weightKg) * 1000) / 10
      : null;

  const isLatestPR = Boolean(latest && pr && latest.id === pr.id && entriesChronological.length > 1);

  return {
    entriesChronological,
    entriesNewestFirst,
    latest,
    previous,
    first,
    pr,
    deltaFromPrevious,
    deltaFromFirst,
    percentFromFirst,
    isLatestPR,
    prIds,
  };
}

export interface TrackedExerciseOption {
  key: string;
  name: string;
  source: 'plan' | 'log';
  logCount: number;
  latestWeightKg: number | null;
  deltaFromPrevious: number | null;
  workoutNames: string[];
}

export function getTrackedExerciseOptions(
  weightLogs: WeightLogEntry[],
  workoutPlans: Record<string, WorkoutPlan>
): TrackedExerciseOption[] {
  const map = new Map<string, TrackedExerciseOption>();

  for (const [planKey, plan] of Object.entries(workoutPlans || {})) {
    for (const ex of plan.exercises || []) {
      const name = ex.name.trim();
      if (!name) continue;
      const key = normalizeExerciseKey(name);
      const existing = map.get(key);
      if (existing) {
        if (!existing.workoutNames.includes(plan.name || planKey)) {
          existing.workoutNames.push(plan.name || planKey);
        }
      } else {
        map.set(key, {
          key,
          name,
          source: 'plan',
          logCount: 0,
          latestWeightKg: null,
          deltaFromPrevious: null,
          workoutNames: [plan.name || planKey],
        });
      }
    }
  }

  for (const entry of weightLogs) {
    const key = entry.exerciseKey || normalizeExerciseKey(entry.exerciseName);
    if (!key) continue;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        name: entry.exerciseName.trim(),
        source: 'log',
        logCount: 0,
        latestWeightKg: null,
        deltaFromPrevious: null,
        workoutNames: entry.workoutName ? [entry.workoutName] : [],
      });
    } else if (entry.workoutName && !existing.workoutNames.includes(entry.workoutName)) {
      existing.workoutNames.push(entry.workoutName);
    }
  }

  const options = Array.from(map.values()).map((opt) => {
    const stats = getExerciseProgressStats(weightLogs, opt.name);
    return {
      ...opt,
      logCount: stats.entriesChronological.length,
      latestWeightKg: stats.latest?.weightKg ?? null,
      deltaFromPrevious: stats.deltaFromPrevious,
    };
  });

  // Sort: exercises with logs first (by most logs), then plan exercises alphabetically
  return options.sort((a, b) => {
    if (a.logCount > 0 && b.logCount === 0) return -1;
    if (a.logCount === 0 && b.logCount > 0) return 1;
    if (a.logCount !== b.logCount) return b.logCount - a.logCount;
    return a.name.localeCompare(b.name, 'pt-BR');
  });
}
