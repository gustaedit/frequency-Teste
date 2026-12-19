/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { format, subDays } from 'date-fns';
import {
  Plus,
  CalendarDays,
  LayoutGrid,
  BarChart3,
  SlidersHorizontal,
  Dumbbell,
  Wand2,
  Download,
  Play,
  Pause,
  Check,
  Undo2,
  X,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  AiGeneratedRoutine,
  AppState,
  AreaId,
  DailyRecord,
  DayMode,
  Habit,
  ModeConfig,
  OneTimeTask,
  RoutineSettings,
  ScheduleBlock,
  WeightLogEntry,
  WorkoutPlan,
} from './types';
import { formatWeightKg, normalizeExerciseKey } from './lib/workoutProgress';
import {
  DEFAULT_SETTINGS,
  MODE_INFO,
  SCHEDULE_BLOCKS,
  createEmptyRecord,
  createInitialAppState,
  getBlocksForMode,
  getDefaultModeForDate,
  loadAppState,
  saveAppState,
} from './data/defaultRoutine';
import TodayView from './components/TodayView';
import WeeklyBlueprintView from './components/WeeklyBlueprintView';
import HistoryInsightsView from './components/HistoryInsightsView';
import RoutineSettingsView from './components/RoutineSettingsView';
import NewTaskModal from './components/NewTaskModal';
import WorkoutDrawer from './components/WorkoutDrawer';
import AiRoutineAssistantModal from './components/AiRoutineAssistantModal';
import { ActiveTimerSession } from './components/FocusTimerPanel';

type NavTab = 'hoje' | 'semana' | 'historico' | 'rotina';

const TIMER_STORAGE_KEY = 'frequency_timer_v1';
const SOUND_STORAGE_KEY = 'frequency_sound_enabled';
const DEFAULT_DOC_TITLE = 'Frequency — Hábitos, Rotina & Foco';

interface PersistedTimerState {
  session: ActiveTimerSession;
  endTimeMs: number | null;
}

interface ToastState {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

function formatTabCountdown(totalSecs: number): string {
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

function loadInitialTimer(): PersistedTimerState {
  const fallback: PersistedTimerState = {
    session: {
      sourceId: 'preset-25',
      sourceType: 'preset',
      title: 'Sessão de Foco',
      areaId: 'rotina',
      totalSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      isRunning: false,
    },
    endTimeMs: null,
  };
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as PersistedTimerState;
    if (!parsed?.session || typeof parsed.session.totalSeconds !== 'number') return fallback;
    if (parsed.session.isRunning && typeof parsed.endTimeMs === 'number') {
      const remaining = Math.max(0, Math.ceil((parsed.endTimeMs - Date.now()) / 1000));
      return {
        session: {
          ...parsed.session,
          remainingSeconds: remaining,
          isRunning: remaining > 0,
        },
        endTimeMs: remaining > 0 ? parsed.endTimeMs : null,
      };
    }
    return {
      session: {
        ...parsed.session,
        isRunning: false,
      },
      endTimeMs: null,
    };
  } catch {
    return fallback;
  }
}

function playGentleChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.65);
  } catch {
    // Ignore audio context restrictions
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadAppState());
  const [activeTab, setActiveTab] = useState<NavTab>('hoje');
  const [isNewTaskOpen, setIsNewTaskOpen] = useState(false);
  const [newTaskInitialKind, setNewTaskInitialKind] = useState<'onetime' | 'habit'>('onetime');
  const [editingTask, setEditingTask] = useState<OneTimeTask | null>(null);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);
  const [isWorkoutOpen, setIsWorkoutOpen] = useState(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState(false);
  const { isInstallable, install } = usePWAInstall();

  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const yesterdayStr = format(subDays(today, 1), 'yyyy-MM-dd');
  const todayRecord: DailyRecord = state.recordsByDate[todayStr] || createEmptyRecord(todayStr);
  const yesterdayFocusNote = state.recordsByDate[yesterdayStr]?.tomorrowFocusNote?.trim() || '';
  const activeMode: DayMode = todayRecord.modeOverride || getDefaultModeForDate(today);

  const [initialTimer] = useState<PersistedTimerState>(() => loadInitialTimer());
  const [timerSession, setTimerSession] = useState<ActiveTimerSession>(initialTimer.session);
  const endTimeMsRef = useRef<number | null>(initialTimer.endTimeMs);
  const completingRef = useRef(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(SOUND_STORAGE_KEY);
      return raw === null ? true : raw === 'true';
    } catch {
      return true;
    }
  });

  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const showToast = useCallback(
    (message: string, undoAction?: { label: string; onUndo: () => void }) => {
      if (toastTimeoutRef.current) {
        window.clearTimeout(toastTimeoutRef.current);
      }
      setToast({
        id: Date.now(),
        message,
        undoLabel: undoAction?.label,
        onUndo: undoAction?.onUndo,
      });
      toastTimeoutRef.current = window.setTimeout(() => {
        setToast(null);
      }, undoAction ? 5200 : 3000);
    },
    []
  );

  useEffect(() => {
    saveAppState(state);
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // Ignore storage error
    }
  }, [soundEnabled]);

  useEffect(() => {
    try {
      const payload: PersistedTimerState = {
        session: timerSession,
        endTimeMs: timerSession.isRunning ? endTimeMsRef.current : null,
      };
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage error
    }
  }, [timerSession]);

  // Live countdown in browser tab title
  useEffect(() => {
    if (timerSession.isRunning) {
      document.title = `${formatTabCountdown(timerSession.remainingSeconds)} · ${timerSession.title} — Frequency`;
    } else {
      document.title = DEFAULT_DOC_TITLE;
    }
    return () => {
      if (!timerSession.isRunning) {
        document.title = DEFAULT_DOC_TITLE;
      }
    };
  }, [timerSession.isRunning, timerSession.remainingSeconds, timerSession.title]);

  const updateTodayRecord = useCallback(
    (updater: (current: DailyRecord) => DailyRecord) => {
      setState((prev) => {
        const current = prev.recordsByDate[todayStr] || createEmptyRecord(todayStr);
        return {
          ...prev,
          recordsByDate: {
            ...prev.recordsByDate,
            [todayStr]: updater(current),
          },
        };
      });
    },
    [todayStr]
  );

  const getLinkedBlockIdsForHabit = useCallback(
    (habitId: string, mode: DayMode, settings: RoutineSettings) =>
      getBlocksForMode(mode, settings)
        .filter((b) => b.linkedHabitId === habitId)
        .map((b) => b.id),
    []
  );

  const handleCompleteTimerSession = useCallback(() => {
    if (completingRef.current) return;
    completingRef.current = true;
    endTimeMsRef.current = null;

    const elapsedSeconds = Math.max(0, timerSession.totalSeconds - timerSession.remainingSeconds);
    const loggedMins =
      elapsedSeconds >= 60
        ? Math.round(elapsedSeconds / 60)
        : Math.round(timerSession.totalSeconds / 60);

    if (soundEnabled) {
      playGentleChime();
    }

    setState((prev) => {
      const current = prev.recordsByDate[todayStr] || createEmptyRecord(todayStr);
      const mode = current.modeOverride || getDefaultModeForDate(new Date());
      let nextHabitIds = [...current.completedHabitIds];
      let nextBlockIds = [...current.completedBlockIds];
      let nextTasks = prev.oneTimeTasks;

      if (timerSession.sourceType === 'habit') {
        if (!nextHabitIds.includes(timerSession.sourceId)) {
          nextHabitIds.push(timerSession.sourceId);
        }
        for (const bId of getLinkedBlockIdsForHabit(timerSession.sourceId, mode, prev.settings)) {
          if (!nextBlockIds.includes(bId)) nextBlockIds.push(bId);
        }
      }

      if (timerSession.sourceType === 'block') {
        if (!nextBlockIds.includes(timerSession.sourceId)) {
          nextBlockIds.push(timerSession.sourceId);
        }
        const block = getBlocksForMode(mode, prev.settings).find(
          (b) => b.id === timerSession.sourceId
        );
        if (block?.linkedHabitId && !nextHabitIds.includes(block.linkedHabitId)) {
          nextHabitIds.push(block.linkedHabitId);
        }
      }

      if (timerSession.sourceType === 'task') {
        nextTasks = prev.oneTimeTasks.map((t) =>
          t.id === timerSession.sourceId ? { ...t, completed: true } : t
        );
      }

      return {
        ...prev,
        oneTimeTasks: nextTasks,
        recordsByDate: {
          ...prev.recordsByDate,
          [todayStr]: {
            ...current,
            completedHabitIds: nextHabitIds,
            completedBlockIds: nextBlockIds,
            focusMinutesLogged: current.focusMinutesLogged + loggedMins,
            sessionsDone: current.sessionsDone + 1,
          },
        },
      };
    });

    setTimerSession((prev) => ({
      ...prev,
      isRunning: false,
      remainingSeconds: prev.totalSeconds,
    }));
    showToast(`Sessão concluída · +${loggedMins} min focados`);
    window.setTimeout(() => {
      completingRef.current = false;
    }, 150);
  }, [timerSession, todayStr, getLinkedBlockIdsForHabit, soundEnabled, showToast]);

  // Timestamp-accurate countdown resistant to background tab throttling
  useEffect(() => {
    if (!timerSession.isRunning) return;
    if (endTimeMsRef.current === null) {
      endTimeMsRef.current = Date.now() + timerSession.remainingSeconds * 1000;
    }

    const syncTick = () => {
      const target = endTimeMsRef.current;
      if (target === null) return;
      const nextRemaining = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setTimerSession((prev) => {
        if (!prev.isRunning) return prev;
        if (nextRemaining <= 0) {
          return { ...prev, remainingSeconds: 0, isRunning: false };
        }
        if (prev.remainingSeconds === nextRemaining) return prev;
        return { ...prev, remainingSeconds: nextRemaining };
      });
    };

    const interval = window.setInterval(syncTick, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') syncTick();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [timerSession.isRunning]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (timerSession.remainingSeconds === 0 && !timerSession.isRunning) {
      handleCompleteTimerSession();
    }
  }, [timerSession.remainingSeconds, timerSession.isRunning, handleCompleteTimerSession]);

  const handleTogglePlayTimer = useCallback(() => {
    setTimerSession((prev) => {
      const nextRunning = !prev.isRunning;
      endTimeMsRef.current = nextRunning ? Date.now() + prev.remainingSeconds * 1000 : null;
      return { ...prev, isRunning: nextRunning };
    });
  }, []);

  const handleResetTimer = useCallback(() => {
    endTimeMsRef.current = null;
    setTimerSession((prev) => ({
      ...prev,
      isRunning: false,
      remainingSeconds: prev.totalSeconds,
    }));
  }, []);

  const handleAdjustTimerMinutes = useCallback((deltaMinutes: number) => {
    const deltaSeconds = deltaMinutes * 60;
    setTimerSession((prev) => {
      const nextRemaining = Math.max(60, prev.remainingSeconds + deltaSeconds);
      const nextTotal = Math.max(nextRemaining, prev.totalSeconds + deltaSeconds);
      if (prev.isRunning) {
        endTimeMsRef.current = Date.now() + nextRemaining * 1000;
      }
      return {
        ...prev,
        totalSeconds: nextTotal,
        remainingSeconds: nextRemaining,
      };
    });
  }, []);

  // Keyboard shortcuts: Esc closes modals, Space toggles timer
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isWorkoutOpen) setIsWorkoutOpen(false);
        else if (isAiAssistantOpen) setIsAiAssistantOpen(false);
        else if (isNewTaskOpen) {
          setIsNewTaskOpen(false);
          setEditingTask(null);
          setEditingHabit(null);
        }
        return;
      }

      if (e.code === 'Space' && !isWorkoutOpen && !isAiAssistantOpen && !isNewTaskOpen) {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase();
        if (
          tag === 'input' ||
          tag === 'textarea' ||
          tag === 'select' ||
          tag === 'button' ||
          target?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        handleTogglePlayTimer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWorkoutOpen, isAiAssistantOpen, isNewTaskOpen, handleTogglePlayTimer]);

  const handleStartTimer = (
    sourceId: string,
    sourceType: 'block' | 'habit' | 'task' | 'preset',
    title: string,
    areaId: AreaId,
    minutes: number
  ) => {
    const secs = Math.max(60, minutes * 60);
    const shouldRun = sourceType !== 'preset';
    endTimeMsRef.current = shouldRun ? Date.now() + secs * 1000 : null;
    setTimerSession({
      sourceId,
      sourceType,
      title,
      areaId,
      totalSeconds: secs,
      remainingSeconds: secs,
      isRunning: shouldRun,
    });
    if (activeTab !== 'hoje') {
      setActiveTab('hoje');
    }
  };

  const handleToggleHabit = (habitId: string) => {
    const habit = state.habits.find((h) => h.id === habitId);
    const wasDone = todayRecord.completedHabitIds.includes(habitId);

    setState((prev) => {
      const current = prev.recordsByDate[todayStr] || createEmptyRecord(todayStr);
      const mode = current.modeOverride || getDefaultModeForDate(new Date());
      const linkedBlockIds = getLinkedBlockIdsForHabit(habitId, mode, prev.settings);

      const nextHabitIds = wasDone
        ? current.completedHabitIds.filter((id) => id !== habitId)
        : [...current.completedHabitIds, habitId];

      let nextBlockIds = [...current.completedBlockIds];
      if (wasDone) {
        nextBlockIds = nextBlockIds.filter((id) => !linkedBlockIds.includes(id));
      } else {
        for (const bId of linkedBlockIds) {
          if (!nextBlockIds.includes(bId)) nextBlockIds.push(bId);
        }
      }

      const nextCycleIndex =
        habit?.isGym && !wasDone
          ? (prev.settings.gymCycleIndex + 1) % Math.max(1, prev.settings.gymCycle.length)
          : prev.settings.gymCycleIndex;

      return {
        ...prev,
        settings: {
          ...prev.settings,
          gymCycleIndex: nextCycleIndex,
        },
        recordsByDate: {
          ...prev.recordsByDate,
          [todayStr]: {
            ...current,
            completedHabitIds: nextHabitIds,
            completedBlockIds: nextBlockIds,
            workoutIdUsed:
              habit?.isGym && !wasDone
                ? prev.settings.gymCycle[prev.settings.gymCycleIndex % prev.settings.gymCycle.length]
                : current.workoutIdUsed,
          },
        },
      };
    });
  };

  const handleToggleHabitForDate = (dateStr: string, habitId: string) => {
    if (dateStr === todayStr) {
      handleToggleHabit(habitId);
      return;
    }
    setState((prev) => {
      const current = prev.recordsByDate[dateStr] || createEmptyRecord(dateStr);
      const wasDone = current.completedHabitIds.includes(habitId);
      const nextHabitIds = wasDone
        ? current.completedHabitIds.filter((id) => id !== habitId)
        : [...current.completedHabitIds, habitId];
      return {
        ...prev,
        recordsByDate: {
          ...prev.recordsByDate,
          [dateStr]: {
            ...current,
            completedHabitIds: nextHabitIds,
          },
        },
      };
    });
  };

  const handleDeleteOneTimeTaskWithUndo = (taskId: string) => {
    const target = state.oneTimeTasks.find((t) => t.id === taskId);
    if (!target) return;
    setState((prev) => ({
      ...prev,
      oneTimeTasks: prev.oneTimeTasks.filter((t) => t.id !== taskId),
    }));
    showToast(`"${target.title}" removida`, {
      label: 'Desfazer',
      onUndo: () => {
        setState((prev) => ({
          ...prev,
          oneTimeTasks: prev.oneTimeTasks.some((t) => t.id === target.id)
            ? prev.oneTimeTasks
            : [target, ...prev.oneTimeTasks],
        }));
        setToast(null);
      },
    });
  };

  const handleClearCompletedTasks = () => {
    const removed = state.oneTimeTasks.filter((t) => t.completed);
    if (removed.length === 0) return;
    setState((prev) => ({
      ...prev,
      oneTimeTasks: prev.oneTimeTasks.filter((t) => !t.completed),
    }));
    showToast(
      `${removed.length} ${removed.length === 1 ? 'tarefa concluída removida' : 'tarefas concluídas removidas'}`,
      {
        label: 'Desfazer',
        onUndo: () => {
          setState((prev) => {
            const existingIds = new Set(prev.oneTimeTasks.map((t) => t.id));
            const restored = removed.filter((t) => !existingIds.has(t.id));
            return {
              ...prev,
              oneTimeTasks: [...prev.oneTimeTasks, ...restored],
            };
          });
          setToast(null);
        },
      }
    );
  };

  const handleToggleBlockComplete = (block: ScheduleBlock) => {
    const wasDone = todayRecord.completedBlockIds.includes(block.id);

    setState((prev) => {
      const current = prev.recordsByDate[todayStr] || createEmptyRecord(todayStr);
      const nextBlockIds = wasDone
        ? current.completedBlockIds.filter((id) => id !== block.id)
        : [...current.completedBlockIds, block.id];

      let nextHabitIds = [...current.completedHabitIds];
      if (block.linkedHabitId) {
        if (wasDone) {
          nextHabitIds = nextHabitIds.filter((id) => id !== block.linkedHabitId);
        } else if (!nextHabitIds.includes(block.linkedHabitId)) {
          nextHabitIds.push(block.linkedHabitId);
        }
      }

      const nextCycleIndex =
        block.isFlexible && !wasDone
          ? (prev.settings.gymCycleIndex + 1) % Math.max(1, prev.settings.gymCycle.length)
          : prev.settings.gymCycleIndex;

      return {
        ...prev,
        settings: {
          ...prev.settings,
          gymCycleIndex: nextCycleIndex,
        },
        recordsByDate: {
          ...prev.recordsByDate,
          [todayStr]: {
            ...current,
            completedBlockIds: nextBlockIds,
            completedHabitIds: nextHabitIds,
            workoutIdUsed:
              block.isFlexible && !wasDone
                ? prev.settings.gymCycle[prev.settings.gymCycleIndex % prev.settings.gymCycle.length]
                : current.workoutIdUsed,
          },
        },
      };
    });
  };

  const handleAddScheduleBlock = (
    mode: DayMode,
    payload: Omit<ScheduleBlock, 'id' | 'mode'>
  ) => {
    setState((prev) => {
      const currentByMode = prev.settings.scheduleBlocksByMode || SCHEDULE_BLOCKS;
      const nextBlock: ScheduleBlock = {
        ...payload,
        id: `blk-${Date.now()}`,
        mode,
      };
      return {
        ...prev,
        settings: {
          ...prev.settings,
          scheduleBlocksByMode: {
            ...currentByMode,
            [mode]: [...(currentByMode[mode] || []), nextBlock],
          },
        },
      };
    });
  };

  const handleUpdateScheduleBlock = (
    mode: DayMode,
    blockId: string,
    patch: Partial<ScheduleBlock>
  ) => {
    setState((prev) => {
      const currentByMode = prev.settings.scheduleBlocksByMode || SCHEDULE_BLOCKS;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          scheduleBlocksByMode: {
            ...currentByMode,
            [mode]: (currentByMode[mode] || []).map((b) =>
              b.id === blockId ? { ...b, ...patch } : b
            ),
          },
        },
      };
    });
  };

  const handleDeleteScheduleBlock = (mode: DayMode, blockId: string) => {
    setState((prev) => {
      const currentByMode = prev.settings.scheduleBlocksByMode || SCHEDULE_BLOCKS;
      return {
        ...prev,
        settings: {
          ...prev.settings,
          scheduleBlocksByMode: {
            ...currentByMode,
            [mode]: (currentByMode[mode] || []).filter((b) => b.id !== blockId),
          },
        },
      };
    });
  };

  const handleAdvanceGymCycle = () => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        gymCycleIndex: (prev.settings.gymCycleIndex + 1) % Math.max(1, prev.settings.gymCycle.length),
      },
    }));
  };

  const handleToggleExercise = (exerciseId: string) => {
    updateTodayRecord((curr) => {
      const exists = curr.completedExerciseIds.includes(exerciseId);
      return {
        ...curr,
        completedExerciseIds: exists
          ? curr.completedExerciseIds.filter((id) => id !== exerciseId)
          : [...curr.completedExerciseIds, exerciseId],
      };
    });
  };

  const handleUpdateWorkoutPlan = (planName: string, updatedPlan: WorkoutPlan) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        workoutPlans: {
          ...prev.settings.workoutPlans,
          [planName]: updatedPlan,
        },
      },
    }));
  };

  const handleAddWeightLog = (entry: {
    exerciseName: string;
    weightKg: number;
    reps?: string;
    date: string;
    workoutName?: string;
    note?: string;
    syncPlanName?: string;
    syncExerciseId?: string;
  }) => {
    const cleanName = entry.exerciseName.trim();
    if (!cleanName || !Number.isFinite(entry.weightKg) || entry.weightKg <= 0) return;
    const newEntry: WeightLogEntry = {
      id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      exerciseName: cleanName,
      exerciseKey: normalizeExerciseKey(cleanName),
      weightKg: entry.weightKg,
      reps: entry.reps,
      date: entry.date,
      timestamp: Date.now(),
      workoutName: entry.workoutName,
      note: entry.note,
    };

    setState((prev) => {
      const nextWeightLogs = [...(prev.weightLogs || []), newEntry];
      let nextWorkoutPlans = prev.settings.workoutPlans;

      if (entry.syncPlanName && entry.syncExerciseId && prev.settings.workoutPlans?.[entry.syncPlanName]) {
        const targetPlan = prev.settings.workoutPlans[entry.syncPlanName];
        nextWorkoutPlans = {
          ...prev.settings.workoutPlans,
          [entry.syncPlanName]: {
            ...targetPlan,
            exercises: targetPlan.exercises.map((ex) =>
              ex.id === entry.syncExerciseId
                ? { ...ex, load: formatWeightKg(entry.weightKg) }
                : ex
            ),
          },
        };
      }

      return {
        ...prev,
        weightLogs: nextWeightLogs,
        settings: {
          ...prev.settings,
          workoutPlans: nextWorkoutPlans,
        },
      };
    });
  };

  const handleUpdateWeightLog = (
    id: string,
    patch: Partial<Pick<WeightLogEntry, 'weightKg' | 'reps' | 'date' | 'note'>>
  ) => {
    setState((prev) => ({
      ...prev,
      weightLogs: (prev.weightLogs || []).map((entry) =>
        entry.id === id ? { ...entry, ...patch } : entry
      ),
    }));
  };

  const handleDeleteWeightLog = (id: string) => {
    setState((prev) => ({
      ...prev,
      weightLogs: (prev.weightLogs || []).filter((entry) => entry.id !== id),
    }));
  };

  const handleCompleteWorkoutToday = (planName: string) => {
    const gymHabit = state.habits.find((h) => h.isGym);
    const gymHabitId = gymHabit?.id || 'h-gym';
    const isAlreadyDone = todayRecord.completedHabitIds.includes(gymHabitId);

    setState((prev) => {
      const current = prev.recordsByDate[todayStr] || createEmptyRecord(todayStr);
      const mode = current.modeOverride || getDefaultModeForDate(new Date());
      const gymBlockIds = getLinkedBlockIdsForHabit(gymHabitId, mode, prev.settings);

      const nextHabitIds = current.completedHabitIds.includes(gymHabitId)
        ? current.completedHabitIds
        : [...current.completedHabitIds, gymHabitId];

      const nextBlockIds = [...current.completedBlockIds];
      for (const bId of gymBlockIds) {
        if (!nextBlockIds.includes(bId)) nextBlockIds.push(bId);
      }

      return {
        ...prev,
        settings: {
          ...prev.settings,
          gymCycleIndex: !isAlreadyDone
            ? (prev.settings.gymCycleIndex + 1) % Math.max(1, prev.settings.gymCycle.length)
            : prev.settings.gymCycleIndex,
        },
        recordsByDate: {
          ...prev.recordsByDate,
          [todayStr]: {
            ...current,
            completedHabitIds: nextHabitIds,
            completedBlockIds: nextBlockIds,
            workoutIdUsed: planName,
          },
        },
      };
    });
  };

  const handleApplyAiRoutine = (
    routine: AiGeneratedRoutine,
    strategy: 'replace' | 'merge'
  ) => {
    const ts = Date.now();
    const habitKeyToId: Record<string, string> = {};

    const generatedHabits: Habit[] = routine.habits.map((h, idx) => {
      const id = `ai-h-${ts}-${idx}`;
      habitKeyToId[h.key] = id;
      return {
        id,
        title: h.title,
        areaId: h.areaId,
        durationMinutes: h.durationMinutes && h.durationMinutes > 0 ? h.durationMinutes : undefined,
        isGym: Boolean(h.isGym),
        order: idx + 1,
      };
    });

    const generatedTasks: OneTimeTask[] = routine.oneTimeTasks.map((t, idx) => ({
      id: `ai-ot-${ts}-${idx}`,
      title: t.title,
      areaId: t.areaId,
      durationMinutes: t.durationMinutes && t.durationMinutes > 0 ? t.durationMinutes : undefined,
      dueLabel: t.dueLabel || 'Esta semana',
      completed: false,
      createdAt: new Date().toISOString(),
    }));

    const nextModeConfigs: Record<DayMode, ModeConfig> = { ...MODE_INFO };
    const nextBlocksByMode: Record<DayMode, ScheduleBlock[]> = {
      FACULDADE: [],
      PROJETOS: [],
      RESET: [],
    };

    for (const m of routine.modes) {
      const mId = (['FACULDADE', 'PROJETOS', 'RESET'].includes(m.modeId)
        ? m.modeId
        : 'FACULDADE') as DayMode;
      nextModeConfigs[mId] = {
        label: m.label,
        daysLabel: m.daysLabel,
        summary: m.summary,
      };
      nextBlocksByMode[mId] = m.blocks.map((b, bIdx) => ({
        id: `ai-blk-${mId}-${ts}-${bIdx}`,
        mode: mId,
        periodLabel: b.periodLabel,
        defaultTime: b.defaultTime,
        lateGymTime: b.lateGymTime || undefined,
        title: b.title,
        description: b.description,
        areaId: b.areaId,
        durationMinutes: b.durationMinutes && b.durationMinutes > 0 ? b.durationMinutes : undefined,
        isFlexible: Boolean(b.isFlexible),
        isFreeTime: Boolean(b.isFreeTime),
        linkedHabitId: b.linkedHabitKey ? habitKeyToId[b.linkedHabitKey] : undefined,
      }));
    }

    const generatedWorkoutPlans: Record<string, WorkoutPlan> = {};
    const generatedGymCycle: string[] = [];

    for (const w of routine.workouts) {
      generatedGymCycle.push(w.name);
      generatedWorkoutPlans[w.name] = {
        id: `ai-wp-${ts}-${generatedGymCycle.length}`,
        name: w.name,
        focus: w.focus,
        estimatedMinutes: w.estimatedMinutes || 50,
        exercises: w.exercises.map((ex, eIdx) => ({
          id: `ai-ex-${ts}-${generatedGymCycle.length}-${eIdx}`,
          name: ex.name,
          sets: ex.sets,
          load: ex.load || undefined,
          restSeconds: ex.restSeconds ?? 60,
          notes: ex.notes || undefined,
        })),
      };
    }

    setState((prev) => {
      if (strategy === 'merge') {
        const prevBlocks = prev.settings.scheduleBlocksByMode || SCHEDULE_BLOCKS;
        const mergedBlocks: Record<DayMode, ScheduleBlock[]> = {
          FACULDADE: [...prevBlocks.FACULDADE, ...nextBlocksByMode.FACULDADE],
          PROJETOS: [...prevBlocks.PROJETOS, ...nextBlocksByMode.PROJETOS],
          RESET: [...prevBlocks.RESET, ...nextBlocksByMode.RESET],
        };
        const mergedCycle = Array.from(
          new Set([...prev.settings.gymCycle, ...generatedGymCycle])
        );
        return {
          ...prev,
          habits: [...prev.habits, ...generatedHabits.map((h, i) => ({ ...h, order: prev.habits.length + i + 1 }))],
          oneTimeTasks: [...generatedTasks, ...prev.oneTimeTasks],
          settings: {
            ...prev.settings,
            gymCycle: mergedCycle,
            workoutPlans: {
              ...prev.settings.workoutPlans,
              ...generatedWorkoutPlans,
            },
            scheduleBlocksByMode: mergedBlocks,
          },
        };
      }

      return {
        ...prev,
        habits: generatedHabits,
        oneTimeTasks: generatedTasks,
        settings: {
          ...prev.settings,
          wakeUpTarget: routine.wakeUpTarget || prev.settings.wakeUpTarget,
          englishMinutes: routine.englishMinutes || prev.settings.englishMinutes,
          morningBlockMinutes: routine.morningBlockMinutes || prev.settings.morningBlockMinutes,
          afternoonBlockMinutes: routine.afternoonBlockMinutes || prev.settings.afternoonBlockMinutes,
          weeklyGoalsNote: routine.weeklyGoalsNote || prev.settings.weeklyGoalsNote,
          modeConfigs: nextModeConfigs,
          scheduleBlocksByMode: {
            FACULDADE: nextBlocksByMode.FACULDADE,
            PROJETOS: nextBlocksByMode.PROJETOS,
            RESET: nextBlocksByMode.RESET,
          },
          gymCycle: generatedGymCycle.length > 0 ? generatedGymCycle : prev.settings.gymCycle,
          gymCycleIndex: 0,
          workoutPlans:
            Object.keys(generatedWorkoutPlans).length > 0
              ? generatedWorkoutPlans
              : prev.settings.workoutPlans,
        },
      };
    });

    setActiveTab('hoje');
  };

  const handleCreateOneTimeTask = (payload: {
    title: string;
    areaId: AreaId;
    durationMinutes?: number;
    dueLabel?: string;
  }) => {
    setState((prev) => ({
      ...prev,
      oneTimeTasks: [
        {
          id: `ot-${Date.now()}`,
          title: payload.title,
          areaId: payload.areaId,
          durationMinutes: payload.durationMinutes,
          dueLabel: payload.dueLabel,
          completed: false,
          createdAt: new Date().toISOString(),
        },
        ...prev.oneTimeTasks,
      ],
    }));
  };

  const handleUpdateOneTimeTask = (
    taskId: string,
    payload: {
      title: string;
      areaId: AreaId;
      durationMinutes?: number;
      dueLabel?: string;
    }
  ) => {
    setState((prev) => ({
      ...prev,
      oneTimeTasks: prev.oneTimeTasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              title: payload.title,
              areaId: payload.areaId,
              durationMinutes: payload.durationMinutes,
              dueLabel: payload.dueLabel,
            }
          : t
      ),
    }));
  };

  const handleCreateDailyHabit = (payload: Omit<Habit, 'id' | 'order'>) => {
    setState((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: `h-${Date.now()}`,
          title: payload.title,
          areaId: payload.areaId,
          durationMinutes: payload.durationMinutes,
          order: prev.habits.length + 1,
        },
      ],
    }));
  };

  const handleUpdateDailyHabit = (
    habitId: string,
    payload: {
      title: string;
      areaId: AreaId;
      durationMinutes?: number;
    }
  ) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId
          ? {
              ...h,
              title: payload.title,
              areaId: payload.areaId,
              durationMinutes: payload.durationMinutes,
            }
          : h
      ),
    }));
  };

  const handleRemoveHabit = (habitId: string) => {
    setState((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  };

  const handleAddGymSplit = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setState((prev) => {
      const existing = prev.settings.workoutPlans?.[clean];
      const nextCycle = prev.settings.gymCycle.includes(clean)
        ? prev.settings.gymCycle
        : [...prev.settings.gymCycle, clean];
      const nextIndex = nextCycle.indexOf(clean);
      return {
        ...prev,
        settings: {
          ...prev.settings,
          gymCycle: nextCycle,
          gymCycleIndex: nextIndex >= 0 ? nextIndex : 0,
          workoutPlans: {
            ...(prev.settings.workoutPlans || {}),
            ...(existing
              ? {}
              : {
                  [clean]: {
                    id: `wp-${Date.now()}`,
                    name: clean,
                    focus: 'Treino personalizado',
                    estimatedMinutes: 45,
                    exercises: [],
                  },
                }),
          },
        },
      };
    });
  };

  const handleRenameGymSplit = (index: number, newName: string) => {
    setState((prev) => {
      const oldName = prev.settings.gymCycle[index];
      if (!oldName || oldName === newName) return prev;
      const nextCycle = prev.settings.gymCycle.map((item, i) => (i === index ? newName : item));
      const nextPlans = { ...(prev.settings.workoutPlans || {}) };
      if (nextPlans[oldName]) {
        nextPlans[newName] = { ...nextPlans[oldName], name: newName };
        delete nextPlans[oldName];
      } else {
        nextPlans[newName] = {
          id: `wp-${Date.now()}`,
          name: newName,
          focus: 'Treino personalizado',
          estimatedMinutes: 45,
          exercises: [],
        };
      }
      return {
        ...prev,
        settings: {
          ...prev.settings,
          gymCycle: nextCycle,
          workoutPlans: nextPlans,
        },
      };
    });
  };

  const handleUpdateSettings = (patch: Partial<RoutineSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleResetAllData = () => {
    setState(createInitialAppState());
    setTimerSession({
      sourceId: 'preset-25',
      sourceType: 'preset',
      title: 'Sessão de Foco',
      areaId: 'rotina',
      totalSeconds: 25 * 60,
      remainingSeconds: 25 * 60,
      isRunning: false,
    });
  };

  const navItems: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'hoje', label: 'Hoje', icon: LayoutGrid },
    { id: 'semana', label: 'Semana', icon: CalendarDays },
    { id: 'historico', label: 'Histórico', icon: BarChart3 },
    { id: 'rotina', label: 'Rotina', icon: SlidersHorizontal },
  ];

  const gymHabitId = state.habits.find((h) => h.isGym)?.id || 'h-gym';

  return (
    <div className="min-h-screen bg-[#0A0B0D] text-[#F4F4F5] font-sans">
      {/* Top Bar Contract: [Brand] — [nav links] — [AI Assistant + Primary CTA] */}
      <header className="sticky top-0 z-40 bg-[#0A0B0D]/90 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('hoje')}
            className="text-sm sm:text-base font-semibold tracking-[0.16em] sm:tracking-[0.22em] uppercase text-white whitespace-nowrap shrink-0"
          >
            Frequency
          </button>

          <nav className="hidden md:flex items-center gap-7" aria-label="Navegação principal">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={cn(
                    'text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b',
                    active
                      ? 'text-white border-white'
                      : 'text-zinc-400 border-transparent hover:text-white'
                  )}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setIsWorkoutOpen(true)}
              className="text-sm font-medium text-emerald-400 hover:text-emerald-300 transition-colors whitespace-nowrap shrink-0 py-1 border-b border-transparent inline-flex items-center gap-1.5"
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Treino</span>
            </button>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {isInstallable && (
              <button
                type="button"
                onClick={install}
                title="Instalar aplicativo Frequency"
                aria-label="Instalar App"
                className="h-8 sm:h-9 px-2.5 sm:px-3 bg-white/[0.06] border border-white/[0.12] text-zinc-200 hover:bg-white/[0.12] hover:text-white rounded-xl text-[11px] sm:text-xs font-medium transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Instalar App</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsAiAssistantOpen(true)}
              title="Assistente de rotina com IA"
              aria-label="Abrir assistente de rotina com IA"
              className="h-8 sm:h-9 px-2.5 sm:px-3.5 bg-indigo-500/15 border border-indigo-400/30 text-indigo-200 hover:bg-indigo-500/25 hover:text-white rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Wand2 className="w-3.5 h-3.5 text-indigo-300" />
              <span className="hidden sm:inline">Assistente IA</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewTaskInitialKind('onetime');
                setEditingTask(null);
                setEditingHabit(null);
                setIsNewTaskOpen(true);
              }}
              className="h-8 sm:h-9 px-2.5 sm:px-4 bg-white text-black rounded-xl text-[11px] sm:text-xs font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                <span className="hidden min-[400px]:inline">Nova </span>Tarefa
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 pb-24 md:pb-12 overflow-x-clip">
        {activeTab === 'hoje' && (
          <TodayView
            state={state}
            todayStr={todayStr}
            todayRecord={todayRecord}
            yesterdayFocusNote={yesterdayFocusNote}
            activeMode={activeMode}
            timerSession={timerSession}
            onSetModeOverride={(mode) =>
              updateTodayRecord((curr) => ({ ...curr, modeOverride: mode }))
            }
            onToggleLateGym={() =>
              updateTodayRecord((curr) => ({ ...curr, lateGymMode: !curr.lateGymMode }))
            }
            onToggleMorningLowEnergy={() =>
              updateTodayRecord((curr) => ({ ...curr, morningLowEnergy: !curr.morningLowEnergy }))
            }
            onToggleBlockComplete={handleToggleBlockComplete}
            onToggleBlockPulled={(blockId) =>
              updateTodayRecord((curr) => ({
                ...curr,
                pulledBlockIds: curr.pulledBlockIds.includes(blockId)
                  ? curr.pulledBlockIds.filter((id) => id !== blockId)
                  : [...curr.pulledBlockIds, blockId],
              }))
            }
            onAddScheduleBlock={handleAddScheduleBlock}
            onUpdateScheduleBlock={handleUpdateScheduleBlock}
            onDeleteScheduleBlock={handleDeleteScheduleBlock}
            onToggleHabit={handleToggleHabit}
            onEditHabit={(habit) => {
              setEditingTask(null);
              setEditingHabit(habit);
              setIsNewTaskOpen(true);
            }}
            onRemoveHabit={handleRemoveHabit}
            onToggleOneTimeTask={(taskId) =>
              setState((prev) => ({
                ...prev,
                oneTimeTasks: prev.oneTimeTasks.map((t) =>
                  t.id === taskId ? { ...t, completed: !t.completed } : t
                ),
              }))
            }
            onEditOneTimeTask={(task) => {
              setEditingHabit(null);
              setEditingTask(task);
              setIsNewTaskOpen(true);
            }}
            onDeleteOneTimeTask={handleDeleteOneTimeTaskWithUndo}
            onAdvanceGymCycle={handleAdvanceGymCycle}
            onOpenWorkout={() => setIsWorkoutOpen(true)}
            onUpdateTomorrowNote={(note) =>
              updateTodayRecord((curr) => ({ ...curr, tomorrowFocusNote: note }))
            }
            onStartTimer={handleStartTimer}
            onTogglePlayTimer={handleTogglePlayTimer}
            onResetTimer={handleResetTimer}
            onCompleteTimerSession={handleCompleteTimerSession}
            onOpenNewTaskModal={() => {
              setNewTaskInitialKind('onetime');
              setEditingTask(null);
              setEditingHabit(null);
              setIsNewTaskOpen(true);
            }}
            onOpenNewHabitModal={() => {
              setNewTaskInitialKind('habit');
              setEditingTask(null);
              setEditingHabit(null);
              setIsNewTaskOpen(true);
            }}
            onOpenAiAssistant={() => setIsAiAssistantOpen(true)}
            onNavigateTab={setActiveTab}
            onUpdateLayout={(dashboardLayout) =>
              handleUpdateSettings({ dashboardLayout })
            }
            onApplyRoutineTemplate={handleApplyAiRoutine}
            onQuickCreateTask={handleCreateOneTimeTask}
            onClearCompletedTasks={handleClearCompletedTasks}
            soundEnabled={soundEnabled}
            onToggleSound={() => setSoundEnabled((s) => !s)}
            onAdjustTimerMinutes={handleAdjustTimerMinutes}
          />
        )}

        {activeTab === 'semana' && (
          <WeeklyBlueprintView
            currentMode={activeMode}
            settings={state.settings}
            onApplyModeToToday={(mode) => {
              updateTodayRecord((curr) => ({ ...curr, modeOverride: mode }));
              setActiveTab('hoje');
            }}
            onStartBlockTimer={(blockId, title, areaId, duration) =>
              handleStartTimer(blockId, 'block', title, areaId, duration)
            }
            onOpenWorkout={() => setIsWorkoutOpen(true)}
          />
        )}

        {activeTab === 'historico' && (
          <HistoryInsightsView
            state={state}
            todayStr={todayStr}
            onToggleHabitForDate={handleToggleHabitForDate}
          />
        )}

        {activeTab === 'rotina' && (
          <RoutineSettingsView
            state={state}
            onUpdateSettings={handleUpdateSettings}
            onAddHabit={handleCreateDailyHabit}
            onUpdateHabit={handleUpdateDailyHabit}
            onRemoveHabit={handleRemoveHabit}
            onRenameGymSplit={handleRenameGymSplit}
            onOpenWorkoutSplit={(index) => {
              handleUpdateSettings({ gymCycleIndex: index });
              setIsWorkoutOpen(true);
            }}
            onResetAllData={handleResetAllData}
            onApplyRoutineTemplate={handleApplyAiRoutine}
          />
        )}
      </main>

      {/* Mobile Compact Bottom Navigation */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0A0B0D]/95 backdrop-blur-xl border-t border-white/[0.08] px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around"
        aria-label="Navegação mobile"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={cn(
                'flex-1 min-w-0 flex flex-col items-center justify-center gap-1 px-1 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium transition-colors',
                active ? 'text-white' : 'text-zinc-500 hover:text-zinc-300'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setIsWorkoutOpen(true)}
          className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 px-1 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
        >
          <Dumbbell className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">Treino</span>
        </button>
        <button
          type="button"
          onClick={() => setIsAiAssistantOpen(true)}
          className="flex-1 min-w-0 flex flex-col items-center justify-center gap-1 px-1 py-1.5 rounded-xl text-[10px] sm:text-[11px] font-medium text-indigo-300 hover:text-indigo-200 transition-colors"
        >
          <Wand2 className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">IA</span>
        </button>
      </nav>

      {/* Persistent Floating Mini-Timer Bar when away from Hoje */}
      {activeTab !== 'hoje' &&
        (timerSession.isRunning || timerSession.remainingSeconds < timerSession.totalSeconds) && (
          <div className="fixed left-3 right-3 md:left-auto md:right-6 bottom-[4.75rem] md:bottom-6 z-40 md:w-80 bg-[#171A20]/95 backdrop-blur-xl border border-white/[0.15] rounded-2xl shadow-2xl p-3 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setActiveTab('hoje')}
              className="min-w-0 flex-1 text-left"
              title="Voltar ao relógio de foco"
            >
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                <span className={cn('font-semibold', timerSession.isRunning ? 'text-emerald-400' : 'text-zinc-300')}>
                  {formatTabCountdown(timerSession.remainingSeconds)}
                </span>
                <span className="text-zinc-500">·</span>
                <span className="text-zinc-400 font-sans text-[11px]">
                  {timerSession.isRunning ? 'Em foco' : 'Pausado'}
                </span>
              </div>
              <div className="text-xs font-medium text-white truncate mt-0.5">
                {timerSession.title}
              </div>
            </button>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlayTimer}
                aria-label={timerSession.isRunning ? 'Pausar timer' : 'Retomar timer'}
                className="w-8 h-8 rounded-xl bg-white text-black hover:bg-zinc-200 transition-colors flex items-center justify-center"
              >
                {timerSession.isRunning ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={handleCompleteTimerSession}
                aria-label="Concluir sessão de foco"
                title="Concluir sessão"
                className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.1] text-zinc-200 hover:bg-white/[0.15] transition-colors flex items-center justify-center"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Lightweight Toast / Undo Snackbar */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'fixed left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-[#171A20]/95 backdrop-blur-xl border border-white/[0.15] shadow-2xl text-xs text-white max-w-[calc(100vw-2rem)]',
            activeTab !== 'hoje' &&
              (timerSession.isRunning || timerSession.remainingSeconds < timerSession.totalSeconds)
              ? 'bottom-[9.5rem] md:bottom-24'
              : 'bottom-20 md:bottom-6'
          )}
        >
          <span className="truncate">{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              onClick={toast.onUndo}
              className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0"
            >
              <Undo2 className="w-3 h-3" />
              <span>{toast.undoLabel}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fechar aviso"
            className="p-0.5 text-zinc-500 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <NewTaskModal
        isOpen={isNewTaskOpen}
        onClose={() => {
          setIsNewTaskOpen(false);
          setEditingTask(null);
          setEditingHabit(null);
        }}
        initialKind={newTaskInitialKind}
        editingTask={editingTask}
        editingHabit={editingHabit}
        onCreateOneTimeTask={handleCreateOneTimeTask}
        onUpdateOneTimeTask={handleUpdateOneTimeTask}
        onCreateDailyHabit={handleCreateDailyHabit}
        onUpdateDailyHabit={handleUpdateDailyHabit}
      />

      <WorkoutDrawer
        isOpen={isWorkoutOpen}
        onClose={() => setIsWorkoutOpen(false)}
        gymCycle={state.settings.gymCycle}
        gymCycleIndex={state.settings.gymCycleIndex}
        workoutPlans={state.settings.workoutPlans}
        weightLogs={state.weightLogs || []}
        completedExerciseIds={todayRecord.completedExerciseIds}
        isGymCompletedToday={todayRecord.completedHabitIds.includes(gymHabitId)}
        onSelectCycleIndex={(idx) => handleUpdateSettings({ gymCycleIndex: idx })}
        onAddGymSplit={handleAddGymSplit}
        onToggleExercise={handleToggleExercise}
        onUpdateWorkoutPlan={handleUpdateWorkoutPlan}
        onCompleteWorkoutToday={handleCompleteWorkoutToday}
        onStartWorkoutFocusTimer={(planName, mins) =>
          handleStartTimer(gymHabitId, 'habit', `Treino: ${planName}`, 'academia', mins)
        }
        onAddWeightLog={handleAddWeightLog}
        onUpdateWeightLog={handleUpdateWeightLog}
        onDeleteWeightLog={handleDeleteWeightLog}
      />

      <AiRoutineAssistantModal
        isOpen={isAiAssistantOpen}
        onClose={() => setIsAiAssistantOpen(false)}
        onApplyRoutine={handleApplyAiRoutine}
      />
    </div>
  );
}
