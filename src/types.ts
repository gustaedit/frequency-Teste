/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type DayMode = 'FACULDADE' | 'PROJETOS' | 'RESET';

export type AreaId = 'ingles' | 'faculdade' | 'projetos' | 'academia' | 'rotina';

export interface Area {
  id: AreaId;
  name: string;
  accentText: string;
  accentHex: string;
}

export interface ScheduleBlock {
  id: string;
  mode: DayMode;
  periodLabel: string; // e.g., "Manhã", "Meio da tarde", "Tarde", "Noite"
  defaultTime: string; // e.g., "10:00 – 12:30"
  lateGymTime?: string; // Alternate time when "Treinar no fim da tarde" is active
  title: string;
  description: string;
  areaId: AreaId;
  durationMinutes?: number; // If timed focus is supported
  isFlexible?: boolean;
  isFreeTime?: boolean;
  linkedHabitId?: string; // Syncs completion between block and daily habit
}

export interface Habit {
  id: string;
  title: string;
  areaId: AreaId;
  durationMinutes?: number;
  isGym?: boolean;
  order: number;
}

export interface OneTimeTask {
  id: string;
  title: string;
  areaId: AreaId;
  durationMinutes?: number;
  completed: boolean;
  dueLabel?: string;
  createdAt: string;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: string; // e.g., "4x 8–10"
  load?: string; // e.g., "22 kg" or "Peso corporal"
  restSeconds?: number;
  notes?: string;
}

export interface WorkoutPlan {
  id: string;
  name: string; // Matches gymCycle entry name
  focus: string; // Short summary e.g., "Peito, Ombro Anterior e Tríceps"
  estimatedMinutes: number;
  exercises: WorkoutExercise[];
}

export interface WeightLogEntry {
  id: string;
  exerciseName: string;
  exerciseKey: string;
  weightKg: number;
  reps?: string; // e.g., "4x10" or "8 reps"
  date: string; // YYYY-MM-DD
  timestamp: number;
  workoutName?: string;
  note?: string;
}

export interface DailyRecord {
  date: string; // YYYY-MM-DD
  completedHabitIds: string[];
  completedBlockIds: string[];
  pulledBlockIds: string[]; // Blocks paused/shifted due to "Manhã rendeu menos"
  completedExerciseIds: string[]; // Exercises checked off in today's workout
  workoutIdUsed?: string; // Which workout plan was active/completed on this day
  lateGymMode: boolean; // "Preferir treinar no fim da tarde"
  morningLowEnergy: boolean; // "Dia rendeu menos de manhã"
  focusMinutesLogged: number;
  sessionsDone: number;
  tomorrowFocusNote: string;
  modeOverride?: DayMode;
}

export interface ModeConfig {
  label: string;
  daysLabel: string;
  summary: string;
}

export type ClockPosition = 'top' | 'bottom' | 'right' | 'left';

export type TodaySectionId = 'summary' | 'blocks' | 'habits' | 'tasks';

export interface DashboardLayoutConfig {
  clockPosition: ClockPosition;
  sectionOrder: TodaySectionId[];
  hiddenSections: TodaySectionId[];
}

export interface RoutineSettings {
  wakeUpTarget: string;
  englishMinutes: number;
  morningBlockMinutes: number;
  afternoonBlockMinutes: number;
  gymCycle: string[];
  gymCycleIndex: number;
  workoutPlans: Record<string, WorkoutPlan>; // Keyed by workout name or plan id
  modeConfigs?: Record<DayMode, ModeConfig>;
  scheduleBlocksByMode?: Record<DayMode, ScheduleBlock[]>;
  weeklyGoalsNote: string;
  dashboardLayout?: DashboardLayoutConfig;
}

export interface AiGeneratedRoutine {
  wakeUpTarget: string;
  englishMinutes: number;
  morningBlockMinutes: number;
  afternoonBlockMinutes: number;
  weeklyGoalsNote: string;
  modes: {
    modeId: DayMode;
    label: string;
    daysLabel: string;
    summary: string;
    blocks: {
      periodLabel: string;
      defaultTime: string;
      lateGymTime?: string;
      title: string;
      description: string;
      areaId: AreaId;
      durationMinutes?: number;
      isFlexible?: boolean;
      isFreeTime?: boolean;
      linkedHabitKey?: string;
    }[];
  }[];
  habits: {
    key: string;
    title: string;
    areaId: AreaId;
    durationMinutes?: number;
    isGym?: boolean;
  }[];
  oneTimeTasks: {
    title: string;
    areaId: AreaId;
    durationMinutes?: number;
    dueLabel?: string;
  }[];
  workouts: {
    name: string;
    focus: string;
    estimatedMinutes: number;
    exercises: {
      name: string;
      sets: string;
      load?: string;
      restSeconds?: number;
      notes?: string;
    }[];
  }[];
}

export interface AppState {
  habits: Habit[];
  oneTimeTasks: OneTimeTask[];
  recordsByDate: Record<string, DailyRecord>;
  settings: RoutineSettings;
  weightLogs?: WeightLogEntry[];
}
