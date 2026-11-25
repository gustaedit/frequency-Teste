/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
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
  WorkoutPlan,
} from './types';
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

  const [timerSession, setTimerSession] = useState<ActiveTimerSession>(() => ({
    sourceId: 'preset-25',
    sourceType: 'preset',
    title: 'Sessão de Foco',
    areaId: 'rotina',
    totalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    isRunning: false,
  }));

  useEffect(() => {
    saveAppState(state);
  }, [state]);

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
    const elapsedSeconds = Math.max(0, timerSession.totalSeconds - timerSession.remainingSeconds);
    const loggedMins =
      elapsedSeconds >= 60
        ? Math.round(elapsedSeconds / 60)
        : Math.round(timerSession.totalSeconds / 60);

    playGentleChime();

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
  }, [timerSession, todayStr, getLinkedBlockIdsForHabit]);

  useEffect(() => {
    if (!timerSession.isRunning) return;
    const interval = window.setInterval(() => {
      setTimerSession((prev) => {
        if (!prev.isRunning) return prev;
        if (prev.remainingSeconds <= 1) {
          return { ...prev, remainingSeconds: 0, isRunning: false };
        }
        return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerSession.isRunning]);

  useEffect(() => {
    if (timerSession.remainingSeconds === 0 && !timerSession.isRunning) {
      handleCompleteTimerSession();
    }
  }, [timerSession.remainingSeconds, timerSession.isRunning, handleCompleteTimerSession]);

  const handleStartTimer = (
    sourceId: string,
    sourceType: 'block' | 'habit' | 'task' | 'preset',
    title: string,
    areaId: AreaId,
    minutes: number
  ) => {
    const secs = Math.max(60, minutes * 60);
    setTimerSession({
      sourceId,
      sourceType,
      title,
      areaId,
      totalSeconds: secs,
      remainingSeconds: secs,
      isRunning: sourceType !== 'preset',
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
            onDeleteOneTimeTask={(taskId) =>
              setState((prev) => ({
                ...prev,
                oneTimeTasks: prev.oneTimeTasks.filter((t) => t.id !== taskId),
              }))
            }
            onAdvanceGymCycle={handleAdvanceGymCycle}
            onOpenWorkout={() => setIsWorkoutOpen(true)}
            onUpdateTomorrowNote={(note) =>
              updateTodayRecord((curr) => ({ ...curr, tomorrowFocusNote: note }))
            }
            onStartTimer={handleStartTimer}
            onTogglePlayTimer={() =>
              setTimerSession((prev) => ({ ...prev, isRunning: !prev.isRunning }))
            }
            onResetTimer={() =>
              setTimerSession((prev) => ({
                ...prev,
                isRunning: false,
                remainingSeconds: prev.totalSeconds,
              }))
            }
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
          <HistoryInsightsView state={state} todayStr={todayStr} />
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
      />

      <AiRoutineAssistantModal
        isOpen={isAiAssistantOpen}
        onClose={() => setIsAiAssistantOpen(false)}
        onApplyRoutine={handleApplyAiRoutine}
      />
    </div>
  );
}
