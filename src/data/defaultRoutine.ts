/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { format, subDays, getDay } from 'date-fns';
import {
  Area,
  AreaId,
  AppState,
  DailyRecord,
  DashboardLayoutConfig,
  DayMode,
  Habit,
  OneTimeTask,
  RoutineSettings,
  ScheduleBlock,
  TodaySectionId,
  WorkoutPlan,
} from '../types';

export const AREAS: Record<AreaId, Area> = {
  ingles: {
    id: 'ingles',
    name: 'Idiomas',
    accentText: 'text-sky-400',
    accentHex: '#38bdf8',
  },
  faculdade: {
    id: 'faculdade',
    name: 'Estudos',
    accentText: 'text-indigo-400',
    accentHex: '#818cf8',
  },
  projetos: {
    id: 'projetos',
    name: 'Projetos',
    accentText: 'text-amber-400',
    accentHex: '#fbbf24',
  },
  academia: {
    id: 'academia',
    name: 'Saúde & Treino',
    accentText: 'text-emerald-400',
    accentHex: '#34d399',
  },
  rotina: {
    id: 'rotina',
    name: 'Rotina',
    accentText: 'text-zinc-300',
    accentHex: '#d4d4d8',
  },
};

export const MODE_INFO: Record<
  DayMode,
  {
    label: string;
    daysLabel: string;
    summary: string;
    accentClass: string;
  }
> = {
  FACULDADE: {
    label: 'Ciclo A',
    daysLabel: 'Seg – Qua',
    summary: 'Configure seus blocos de horário manualmente ou gere sua rotina com o Assistente IA.',
    accentClass: 'text-indigo-400',
  },
  PROJETOS: {
    label: 'Ciclo B',
    daysLabel: 'Qui – Sáb',
    summary: 'Personalize os blocos de quinta a sábado de acordo com suas metas da semana.',
    accentClass: 'text-amber-400',
  },
  RESET: {
    label: 'Reset & Planejamento',
    daysLabel: 'Domingo',
    summary: 'Dia livre para recuperar energia e planejar a próxima semana.',
    accentClass: 'text-emerald-400',
  },
};

export const SCHEDULE_BLOCKS: Record<DayMode, ScheduleBlock[]> = {
  FACULDADE: [],
  PROJETOS: [],
  RESET: [],
};

export const DEFAULT_HABITS: Habit[] = [];

export const DEFAULT_WORKOUT_PLANS: Record<string, WorkoutPlan> = {};

const ALL_TODAY_SECTIONS: TodaySectionId[] = ['summary', 'blocks', 'habits', 'tasks'];

export const DEFAULT_DASHBOARD_LAYOUT: DashboardLayoutConfig = {
  clockPosition: 'right',
  sectionOrder: ['summary', 'blocks', 'habits', 'tasks'],
  hiddenSections: [],
};

export function normalizeDashboardLayout(
  layout?: Partial<DashboardLayoutConfig>
): DashboardLayoutConfig {
  const validClockPositions = ['top', 'bottom', 'right', 'left'];
  const clockPosition =
    layout?.clockPosition && validClockPositions.includes(layout.clockPosition)
      ? layout.clockPosition
      : DEFAULT_DASHBOARD_LAYOUT.clockPosition;

  const incomingOrder = Array.isArray(layout?.sectionOrder) ? layout.sectionOrder : [];
  const filteredOrder = incomingOrder.filter((id): id is TodaySectionId =>
    ALL_TODAY_SECTIONS.includes(id)
  );
  const dedupedOrder = Array.from(new Set(filteredOrder));
  for (const id of ALL_TODAY_SECTIONS) {
    if (!dedupedOrder.includes(id)) {
      dedupedOrder.push(id);
    }
  }

  const incomingHidden = Array.isArray(layout?.hiddenSections) ? layout.hiddenSections : [];
  const hiddenSections = Array.from(
    new Set(incomingHidden.filter((id): id is TodaySectionId => ALL_TODAY_SECTIONS.includes(id)))
  );

  return {
    clockPosition,
    sectionOrder: dedupedOrder,
    hiddenSections,
  };
}

export const DEFAULT_SETTINGS: RoutineSettings = {
  wakeUpTarget: '08:00',
  englishMinutes: 30,
  morningBlockMinutes: 90,
  afternoonBlockMinutes: 120,
  gymCycle: [],
  gymCycleIndex: 0,
  workoutPlans: DEFAULT_WORKOUT_PLANS,
  modeConfigs: MODE_INFO,
  scheduleBlocksByMode: SCHEDULE_BLOCKS,
  weeklyGoalsNote: '',
  dashboardLayout: DEFAULT_DASHBOARD_LAYOUT,
};

export const DEFAULT_ONE_TIME_TASKS: OneTimeTask[] = [];

export function getModeInfo(mode: DayMode, settings: RoutineSettings) {
  const custom = settings.modeConfigs?.[mode];
  return {
    ...MODE_INFO[mode],
    ...(custom || {}),
  };
}

export function getBlocksForMode(mode: DayMode, settings: RoutineSettings): ScheduleBlock[] {
  return settings.scheduleBlocksByMode?.[mode] || SCHEDULE_BLOCKS[mode];
}

export function getWorkoutPlanForName(name: string, settings: RoutineSettings): WorkoutPlan {
  const existing = settings.workoutPlans?.[name];
  if (existing) return existing;
  return {
    id: `wp-${name.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    name,
    focus: 'Treino personalizado',
    estimatedMinutes: 45,
    exercises: [],
  };
}

export function getDefaultModeForDate(date: Date): DayMode {
  const day = getDay(date); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  if (day === 0) return 'RESET';
  if (day >= 1 && day <= 3) return 'FACULDADE';
  return 'PROJETOS';
}

export function createEmptyRecord(dateStr: string): DailyRecord {
  return {
    date: dateStr,
    completedHabitIds: [],
    completedBlockIds: [],
    pulledBlockIds: [],
    completedExerciseIds: [],
    lateGymMode: false,
    morningLowEnergy: false,
    focusMinutesLogged: 0,
    sessionsDone: 0,
    tomorrowFocusNote: '',
  };
}

export function calculateDayScore(record: DailyRecord | undefined, totalHabits: number): number {
  if (!record) return 0;
  if (totalHabits === 0) {
    if (record.completedBlockIds.length === 0) return 0;
    return Math.min(1, record.completedBlockIds.length * 0.25);
  }
  const habitRatio = record.completedHabitIds.length / totalHabits;
  const blockBonus = Math.min(record.completedBlockIds.length * 0.08, 0.25);
  return Math.min(1, Math.max(0, habitRatio * 0.85 + blockBonus));
}

export function calculateStreak(recordsByDate: Record<string, DailyRecord>, totalHabits: number): number {
  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const todayScore = calculateDayScore(recordsByDate[todayStr], totalHabits);

  let streak = 0;
  const offset = todayScore >= 0.3 ? 0 : 1;

  for (let i = offset; i < 365; i++) {
    const dStr = format(subDays(today, i), 'yyyy-MM-dd');
    const score = calculateDayScore(recordsByDate[dStr], totalHabits);
    if (score >= 0.3) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

const STORAGE_KEY = 'frequency_rotina_v3_clean';

export function createInitialAppState(): AppState {
  return {
    habits: [],
    oneTimeTasks: [],
    recordsByDate: {},
    settings: {
      ...DEFAULT_SETTINGS,
      gymCycle: [],
      workoutPlans: {},
      modeConfigs: { ...MODE_INFO },
      scheduleBlocksByMode: {
        FACULDADE: [],
        PROJETOS: [],
        RESET: [],
      },
      dashboardLayout: {
        ...DEFAULT_DASHBOARD_LAYOUT,
        sectionOrder: [...DEFAULT_DASHBOARD_LAYOUT.sectionOrder],
        hiddenSections: [...DEFAULT_DASHBOARD_LAYOUT.hiddenSections],
      },
    },
    weightLogs: [],
  };
}

export function loadAppState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.habits) && parsed.recordsByDate && parsed.settings) {
        const hydratedSettings: RoutineSettings = {
          ...DEFAULT_SETTINGS,
          ...parsed.settings,
          workoutPlans: {
            ...(parsed.settings.workoutPlans || {}),
          },
          modeConfigs: {
            ...MODE_INFO,
            ...(parsed.settings.modeConfigs || {}),
          },
          scheduleBlocksByMode: {
            ...SCHEDULE_BLOCKS,
            ...(parsed.settings.scheduleBlocksByMode || {}),
          },
          dashboardLayout: normalizeDashboardLayout(parsed.settings.dashboardLayout),
        };
        const hydratedRecords: Record<string, DailyRecord> = {};
        for (const [k, rec] of Object.entries(parsed.recordsByDate)) {
          hydratedRecords[k] = {
            ...createEmptyRecord(k),
            ...rec,
          };
        }
        return {
          ...parsed,
          settings: hydratedSettings,
          recordsByDate: hydratedRecords,
          weightLogs: Array.isArray(parsed.weightLogs) ? parsed.weightLogs : [],
        };
      }
    }
  } catch {
    // Fallback to clean initial state
  }

  return createInitialAppState();
}

export function saveAppState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}
