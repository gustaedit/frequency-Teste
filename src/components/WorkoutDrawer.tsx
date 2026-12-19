/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { format } from 'date-fns';
import {
  X,
  Check,
  Dumbbell,
  Plus,
  Trash2,
  Pencil,
  Play,
  Pause,
  Timer,
  RotateCcw,
  TrendingUp,
  Trophy,
  Scale,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { WeightLogEntry, WorkoutExercise, WorkoutPlan } from '@/src/types';
import {
  formatDeltaKg,
  formatWeightKg,
  getExerciseProgressStats,
  parseWeightKg,
} from '@/src/lib/workoutProgress';
import WorkoutProgressPanel from './WorkoutProgressPanel';

interface WorkoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  gymCycle: string[];
  gymCycleIndex: number;
  workoutPlans: Record<string, WorkoutPlan>;
  weightLogs: WeightLogEntry[];
  completedExerciseIds: string[];
  isGymCompletedToday: boolean;
  onSelectCycleIndex: (index: number) => void;
  onAddGymSplit: (name: string) => void;
  onToggleExercise: (exerciseId: string) => void;
  onUpdateWorkoutPlan: (planName: string, updatedPlan: WorkoutPlan) => void;
  onCompleteWorkoutToday: (planName: string) => void;
  onStartWorkoutFocusTimer: (planName: string, minutes: number) => void;
  onAddWeightLog: (entry: {
    exerciseName: string;
    weightKg: number;
    reps?: string;
    date: string;
    workoutName?: string;
    note?: string;
    syncPlanName?: string;
    syncExerciseId?: string;
  }) => void;
  onUpdateWeightLog: (
    id: string,
    patch: Partial<Pick<WeightLogEntry, 'weightKg' | 'reps' | 'date' | 'note'>>
  ) => void;
  onDeleteWeightLog: (id: string) => void;
}

type DrawerTab = 'workout' | 'progress';

export default function WorkoutDrawer({
  isOpen,
  onClose,
  gymCycle,
  gymCycleIndex,
  workoutPlans,
  weightLogs,
  completedExerciseIds,
  isGymCompletedToday,
  onSelectCycleIndex,
  onAddGymSplit,
  onToggleExercise,
  onUpdateWorkoutPlan,
  onCompleteWorkoutToday,
  onStartWorkoutFocusTimer,
  onAddWeightLog,
  onUpdateWeightLog,
  onDeleteWeightLog,
}: WorkoutDrawerProps) {
  const hasSplits = gymCycle.length > 0;
  const safeIndex = hasSplits ? gymCycleIndex % gymCycle.length : 0;
  const currentName = hasSplits ? gymCycle[safeIndex] : '';
  const plan: WorkoutPlan =
    currentName && workoutPlans[currentName]
      ? workoutPlans[currentName]
      : {
          id: `wp-${currentName || 'empty'}`,
          name: currentName || 'Nenhum treino cadastrado',
          focus: 'Treino personalizado',
          estimatedMinutes: 45,
          exercises: [],
        };

  const [activeTab, setActiveTab] = useState<DrawerTab>('workout');
  const [selectedProgressExercise, setSelectedProgressExercise] = useState<string>('');

  const [newSplitInput, setNewSplitInput] = useState('');
  const [showAddSplitInline, setShowAddSplitInline] = useState(false);

  // Enhanced inline rest timer
  const [restDuration, setRestDuration] = useState<number>(0);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restRunning, setRestRunning] = useState(false);
  const [restFinished, setRestFinished] = useState(false);

  // Add new exercise form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSets, setNewSets] = useState('3x 10–12');
  const [newLoad, setNewLoad] = useState('');
  const [newRest, setNewRest] = useState('60');

  // Edit existing exercise inline
  const [editingExerciseId, setEditingExerciseId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editSets, setEditSets] = useState('');
  const [editLoad, setEditLoad] = useState('');
  const [editRest, setEditRest] = useState('60');
  const [editNotes, setEditNotes] = useState('');

  // Quick weight log inline per exercise
  const [loggingExerciseId, setLoggingExerciseId] = useState<string | null>(null);
  const [quickWeight, setQuickWeight] = useState('');
  const [quickReps, setQuickReps] = useState('');
  const [quickNote, setQuickNote] = useState('');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [recentlySavedExerciseId, setRecentlySavedExerciseId] = useState<string | null>(null);

  // Edit plan metadata
  const [editingPlanMeta, setEditingPlanMeta] = useState(false);
  const [planFocusInput, setPlanFocusInput] = useState(plan.focus);
  const [planMinutesInput, setPlanMinutesInput] = useState(String(plan.estimatedMinutes));

  useEffect(() => {
    setEditingExerciseId(null);
    setLoggingExerciseId(null);
    setEditingPlanMeta(false);
    setPlanFocusInput(plan.focus);
    setPlanMinutesInput(String(plan.estimatedMinutes));
  }, [currentName, plan.focus, plan.estimatedMinutes]);

  useEffect(() => {
    if (!restRunning) return;
    if (restSecondsLeft <= 0) {
      setRestRunning(false);
      setRestFinished(true);
      const t = window.setTimeout(() => setRestFinished(false), 3200);
      return () => window.clearTimeout(t);
    }
    const id = window.setInterval(() => {
      setRestSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restSecondsLeft]);

  const exerciseStatsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getExerciseProgressStats>>();
    for (const ex of plan.exercises) {
      map.set(ex.id, getExerciseProgressStats(weightLogs, ex.name));
    }
    return map;
  }, [plan.exercises, weightLogs]);

  if (!isOpen) return null;

  const doneCount = plan.exercises.filter((ex) => completedExerciseIds.includes(ex.id)).length;
  const totalCount = plan.exercises.length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const restPct =
    restDuration > 0 ? Math.max(0, Math.min(100, Math.round((restSecondsLeft / restDuration) * 100))) : 0;

  const formatRestTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`;
  };

  const handleStartRest = (seconds: number) => {
    if (!seconds || seconds <= 0) return;
    setRestFinished(false);
    setRestDuration(seconds);
    setRestSecondsLeft(seconds);
    setRestRunning(true);
  };

  const handleAdjustRest = (delta: number) => {
    setRestSecondsLeft((prev) => {
      const next = Math.max(0, prev + delta);
      if (next > restDuration) setRestDuration(next);
      if (next === 0) setRestRunning(false);
      return next;
    });
  };

  const handleResetRest = () => {
    setRestRunning(false);
    setRestFinished(false);
    setRestSecondsLeft(0);
    setRestDuration(0);
  };

  const handleUpdateExerciseField = (
    exerciseId: string,
    patch: Partial<WorkoutExercise>
  ) => {
    const nextExercises = plan.exercises.map((ex) =>
      ex.id === exerciseId ? { ...ex, ...patch } : ex
    );
    onUpdateWorkoutPlan(currentName, { ...plan, exercises: nextExercises });
  };

  const startEditingExercise = (ex: WorkoutExercise) => {
    setLoggingExerciseId(null);
    setEditingExerciseId(ex.id);
    setEditName(ex.name);
    setEditSets(ex.sets);
    setEditLoad(ex.load || '');
    setEditRest(ex.restSeconds !== undefined ? String(ex.restSeconds) : '60');
    setEditNotes(ex.notes || '');
  };

  const openQuickLog = (ex: WorkoutExercise) => {
    if (loggingExerciseId === ex.id) {
      setLoggingExerciseId(null);
      return;
    }
    setEditingExerciseId(null);
    setQuickError(null);
    const exStats = exerciseStatsMap.get(ex.id);
    const fallbackWeight = parseWeightKg(ex.load);
    const prefill = exStats?.latest?.weightKg ?? fallbackWeight;
    setQuickWeight(
      prefill !== null
        ? Number.isInteger(prefill)
          ? String(prefill)
          : prefill.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
        : ''
    );
    setQuickReps(exStats?.latest?.reps || ex.sets || '');
    setQuickNote('');
    setLoggingExerciseId(ex.id);
  };

  const handleSaveQuickWeight = (e: React.FormEvent, ex: WorkoutExercise) => {
    e.preventDefault();
    setQuickError(null);
    const parsedKg = parseWeightKg(quickWeight);
    if (parsedKg === null) {
      setQuickError('Informe um peso válido em kg.');
      return;
    }
    onAddWeightLog({
      exerciseName: ex.name,
      weightKg: parsedKg,
      reps: quickReps.trim() || undefined,
      date: format(new Date(), 'yyyy-MM-dd'),
      workoutName: currentName || undefined,
      note: quickNote.trim() || undefined,
      syncPlanName: currentName || undefined,
      syncExerciseId: ex.id,
    });
    setLoggingExerciseId(null);
    setRecentlySavedExerciseId(ex.id);
    window.setTimeout(() => {
      setRecentlySavedExerciseId((curr) => (curr === ex.id ? null : curr));
    }, 1800);
  };

  const handleOpenProgressForExercise = (name: string) => {
    setSelectedProgressExercise(name);
    setActiveTab('progress');
  };

  const handleSaveExerciseEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExerciseId || !editName.trim()) return;
    const restVal = parseInt(editRest, 10);
    handleUpdateExerciseField(editingExerciseId, {
      name: editName.trim(),
      sets: editSets.trim() || '3x 10',
      load: editLoad.trim() || undefined,
      restSeconds: !isNaN(restVal) && restVal >= 0 ? restVal : 60,
      notes: editNotes.trim() || undefined,
    });
    setEditingExerciseId(null);
  };

  const handleSavePlanMeta = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = parseInt(planMinutesInput, 10);
    onUpdateWorkoutPlan(currentName, {
      ...plan,
      focus: planFocusInput.trim() || plan.focus,
      estimatedMinutes: !isNaN(mins) && mins > 0 ? mins : plan.estimatedMinutes,
    });
    setEditingPlanMeta(false);
  };

  const handleRemoveExercise = (exerciseId: string) => {
    const nextExercises = plan.exercises.filter((ex) => ex.id !== exerciseId);
    onUpdateWorkoutPlan(currentName, { ...plan, exercises: nextExercises });
    if (editingExerciseId === exerciseId) setEditingExerciseId(null);
    if (loggingExerciseId === exerciseId) setLoggingExerciseId(null);
  };

  const handleAddExercise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const restVal = parseInt(newRest, 10);
    const created: WorkoutExercise = {
      id: `ex-${Date.now()}`,
      name: newName.trim(),
      sets: newSets.trim() || '3x 10',
      load: newLoad.trim() || undefined,
      restSeconds: !isNaN(restVal) && restVal > 0 ? restVal : 60,
    };
    onUpdateWorkoutPlan(currentName, {
      ...plan,
      exercises: [...plan.exercises, created],
    });
    const parsedInitialKg = parseWeightKg(newLoad);
    if (parsedInitialKg !== null) {
      onAddWeightLog({
        exerciseName: created.name,
        weightKg: parsedInitialKg,
        reps: created.sets || undefined,
        date: format(new Date(), 'yyyy-MM-dd'),
        workoutName: currentName || undefined,
        note: 'Carga inicial',
      });
    }
    setNewName('');
    setNewLoad('');
    setShowAddForm(false);
  };

  const handleCreateSplitSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newSplitInput.trim();
    if (!clean) return;
    onAddGymSplit(clean);
    setNewSplitInput('');
    setShowAddSplitInline(false);
  };

  const uniqueLoggedExercisesCount = new Set(weightLogs.map((l) => l.exerciseKey)).size;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-drawer-title"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] bg-[#121418] border border-white/[0.1] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 pb-3 border-b border-white/[0.06] space-y-3">
          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium mb-1">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>{activeTab === 'workout' ? 'Treino do Dia' : 'Progresso de Cargas'}</span>
              </div>
              <h2 id="workout-drawer-title" className="text-xl font-semibold text-white truncate">
                {activeTab === 'progress'
                  ? 'Anotações de peso & evolução'
                  : hasSplits
                    ? plan.name
                    : 'Configure seu ciclo de treinos'}
              </h2>

              {activeTab === 'workout' && hasSplits && (
                editingPlanMeta ? (
                  <form onSubmit={handleSavePlanMeta} className="mt-2 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={planFocusInput}
                      onChange={(e) => setPlanFocusInput(e.target.value)}
                      placeholder="Foco muscular / objetivo"
                      className="flex-1 min-w-[160px] h-8 px-2.5 bg-white/[0.04] border border-white/[0.1] rounded-lg text-xs text-white focus:outline-none focus:border-white/25"
                    />
                    <input
                      type="number"
                      min={10}
                      max={180}
                      value={planMinutesInput}
                      onChange={(e) => setPlanMinutesInput(e.target.value)}
                      className="w-20 h-8 px-2.5 bg-white/[0.04] border border-white/[0.1] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/25"
                    />
                    <button
                      type="submit"
                      className="h-8 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPlanMeta(false)}
                      className="h-8 px-2 text-xs text-zinc-400 hover:text-white"
                    >
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mt-1">
                    <span>{plan.focus}</span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{plan.estimatedMinutes} min</span>
                    <span className="text-zinc-600" aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-zinc-300">
                      {doneCount}/{totalCount} ({progressPct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingPlanMeta(true)}
                      aria-label="Editar foco e duração do treino"
                      className="p-1 rounded text-zinc-500 hover:text-white transition-colors"
                      title="Editar foco e duração"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )
              )}

              {activeTab === 'progress' && (
                <p className="text-xs text-zinc-400 mt-1">
                  {uniqueLoggedExercisesCount === 0
                    ? 'Registre os pesos usados para visualizar sua evolução e recordes.'
                    : `${uniqueLoggedExercisesCount} ${
                        uniqueLoggedExercisesCount === 1
                          ? 'exercício acompanhado'
                          : 'exercícios acompanhados'
                      } · ${weightLogs.length} ${
                        weightLogs.length === 1 ? 'registro salvo' : 'registros salvos'
                      }`}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar treino"
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Drawer Tabs */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.06] w-full sm:w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('workout')}
              className={cn(
                'flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap',
                activeTab === 'workout'
                  ? 'bg-white text-black font-semibold'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Treino</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('progress')}
              className={cn(
                'flex-1 sm:flex-none px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap',
                activeTab === 'progress'
                  ? 'bg-white text-black font-semibold'
                  : 'text-zinc-400 hover:text-white'
              )}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Cargas & Progresso</span>
              {weightLogs.length > 0 && (
                <span
                  className={cn(
                    'font-mono tabular-nums text-[10px] px-1.5 py-0.5 rounded',
                    activeTab === 'progress'
                      ? 'bg-black/10 text-black'
                      : 'bg-emerald-500/15 text-emerald-300'
                  )}
                >
                  {weightLogs.length}
                </span>
              )}
            </button>
          </div>

          {/* Workout Checklist Progress Bar */}
          {activeTab === 'workout' && hasSplits && totalCount > 0 && (
            <div className="w-full h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-400 transition-all duration-300 rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>

        {/* Tab Content */}
        {activeTab === 'progress' ? (
          <WorkoutProgressPanel
            weightLogs={weightLogs}
            workoutPlans={workoutPlans}
            selectedExerciseName={selectedProgressExercise}
            onSelectExerciseName={setSelectedProgressExercise}
            defaultWorkoutName={currentName || undefined}
            onAddWeightLog={(entry) => onAddWeightLog(entry)}
            onUpdateWeightLog={onUpdateWeightLog}
            onDeleteWeightLog={onDeleteWeightLog}
          />
        ) : !hasSplits ? (
          <div className="p-6 sm:p-8 text-center space-y-5 flex-1 overflow-y-auto">
            <div className="space-y-1.5 max-w-md mx-auto">
              <p className="text-sm font-medium text-white">Nenhum treino cadastrado ainda</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Crie sua primeira divisão de treino abaixo (ou use o Assistente IA para gerar sua rotina completa com treinos).
              </p>
            </div>
            <form
              onSubmit={handleCreateSplitSubmit}
              className="flex flex-col sm:flex-row gap-2.5 max-w-md mx-auto"
            >
              <input
                type="text"
                required
                autoFocus
                value={newSplitInput}
                onChange={(e) => setNewSplitInput(e.target.value)}
                placeholder="Ex: Treino A (Superior) ou Corrida"
                className="flex-1 h-10 px-3.5 bg-white/[0.04] border border-white/[0.1] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              />
              <button
                type="submit"
                className="h-10 px-4 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Criar treino</span>
              </button>
            </form>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('progress')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Ou vá direto para Cargas & Progresso</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Cycle Switcher + Rest Timer Bar */}
            <div className="px-4 sm:px-6 py-3 bg-white/[0.02] border-b border-white/[0.06] space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide">
                  {gymCycle.map((splitName, idx) => {
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={`${splitName}-${idx}`}
                        type="button"
                        onClick={() => onSelectCycleIndex(idx)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                          active
                            ? 'bg-white text-black font-semibold'
                            : 'bg-white/[0.04] text-zinc-400 hover:text-white'
                        )}
                      >
                        {splitName.split(' (')[0]}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setShowAddSplitInline((v) => !v)}
                    aria-label="Adicionar divisão de treino"
                    title="Nova divisão de treino"
                    className="p-1.5 rounded-lg bg-white/[0.04] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Inline Rest Timer */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <Timer
                    className={cn(
                      'w-3.5 h-3.5',
                      restFinished ? 'text-emerald-400' : restRunning ? 'text-emerald-300' : 'text-zinc-400'
                    )}
                  />
                  {restSecondsLeft > 0 || restFinished ? (
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'text-xs font-mono tabular-nums font-semibold min-w-[54px]',
                          restFinished ? 'text-emerald-400' : 'text-emerald-300'
                        )}
                      >
                        {restFinished ? 'Pronto!' : formatRestTime(restSecondsLeft)}
                      </span>
                      {!restFinished && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAdjustRest(-15)}
                            className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-mono text-zinc-300"
                            title="Subtrair 15 segundos"
                          >
                            -15
                          </button>
                          <button
                            type="button"
                            onClick={() => handleAdjustRest(15)}
                            className="px-1.5 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[10px] font-mono text-zinc-300"
                            title="Adicionar 15 segundos"
                          >
                            +15
                          </button>
                          <button
                            type="button"
                            onClick={() => setRestRunning((r) => !r)}
                            aria-label={restRunning ? 'Pausar descanso' : 'Retomar descanso'}
                            className="p-1 rounded bg-white/[0.06] text-zinc-200 hover:bg-white/[0.12]"
                          >
                            {restRunning ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleResetRest}
                        aria-label="Zerar descanso"
                        className="p-1 rounded text-zinc-400 hover:text-white"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      {[60, 90, 120, 180].map((secs) => (
                        <button
                          key={secs}
                          type="button"
                          onClick={() => handleStartRest(secs)}
                          className="px-2 py-1 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-zinc-300 transition-colors"
                        >
                          {secs}s
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Optional Add Split Inline Form */}
              {showAddSplitInline && (
                <form onSubmit={handleCreateSplitSubmit} className="flex gap-2">
                  <input
                    type="text"
                    autoFocus
                    required
                    value={newSplitInput}
                    onChange={(e) => setNewSplitInput(e.target.value)}
                    placeholder="Nome da divisão (ex: Treino B - Inferior)"
                    className="flex-1 h-8 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                  />
                  <button
                    type="submit"
                    className="h-8 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200"
                  >
                    Criar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddSplitInline(false);
                      setNewSplitInput('');
                    }}
                    className="h-8 px-2 text-xs text-zinc-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                </form>
              )}

              {/* Rest timer progress bar */}
              {restDuration > 0 && restSecondsLeft > 0 && (
                <div className="w-full h-1 bg-white/[0.06] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400/80 transition-all duration-700 rounded-full"
                    style={{ width: `${restPct}%` }}
                  />
                </div>
              )}
            </div>

            {/* Exercise List */}
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 space-y-2">
              {plan.exercises.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm text-zinc-400">
                    Nenhum exercício cadastrado para este treino ainda.
                  </p>
                  <p className="text-xs text-zinc-500">
                    Adicione exercícios abaixo para marcar séries e acompanhar a evolução de carga.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/[0.06]">
                  {plan.exercises.map((ex, idx) => {
                    const done = completedExerciseIds.includes(ex.id);
                    const isEditingThis = editingExerciseId === ex.id;
                    const isLoggingThis = loggingExerciseId === ex.id;
                    const exStats = exerciseStatsMap.get(ex.id);
                    const justSaved = recentlySavedExerciseId === ex.id;

                    if (isEditingThis) {
                      return (
                        <form
                          key={ex.id}
                          onSubmit={handleSaveExerciseEdit}
                          className="py-3.5 space-y-2.5"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                            <input
                              type="text"
                              required
                              autoFocus
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              placeholder="Nome do exercício"
                              className="sm:col-span-6 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs text-white focus:outline-none focus:border-white/30"
                            />
                            <input
                              type="text"
                              value={editSets}
                              onChange={(e) => setEditSets(e.target.value)}
                              placeholder="Séries (ex: 4x 8–10)"
                              className="sm:col-span-3 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/30"
                            />
                            <input
                              type="text"
                              value={editLoad}
                              onChange={(e) => setEditLoad(e.target.value)}
                              placeholder="Carga (ex: 22 kg)"
                              className="sm:col-span-3 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/30"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              value={editNotes}
                              onChange={(e) => setEditNotes(e.target.value)}
                              placeholder="Observação opcional (ex: Controlar descida)"
                              className="sm:col-span-7 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs text-white focus:outline-none focus:border-white/30"
                            />
                            <input
                              type="number"
                              min={0}
                              max={300}
                              value={editRest}
                              onChange={(e) => setEditRest(e.target.value)}
                              placeholder="Descanso (s)"
                              className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/30"
                            />
                            <div className="sm:col-span-3 flex gap-1.5 justify-end">
                              <button
                                type="submit"
                                className="h-9 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200 transition-colors"
                              >
                                Salvar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingExerciseId(null)}
                                className="h-9 px-2.5 text-xs text-zinc-400 hover:text-white"
                              >
                                Cancelar
                              </button>
                            </div>
                          </div>
                        </form>
                      );
                    }

                    return (
                      <div key={ex.id} className="py-3.5 space-y-2.5">
                        <div
                          className={cn(
                            'flex items-start justify-between gap-2.5 transition-opacity',
                            done && !isLoggingThis && 'opacity-60'
                          )}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onToggleExercise(ex.id)}
                              aria-label={done ? `Desmarcar ${ex.name}` : `Concluir ${ex.name}`}
                              className={cn(
                                'w-6 h-6 mt-0.5 rounded-lg border flex items-center justify-center transition-colors shrink-0',
                                done
                                  ? 'bg-emerald-400 border-emerald-400 text-black'
                                  : 'border-white/20 hover:border-white/40 text-transparent'
                              )}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>

                            <div className="min-w-0 flex-1 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono tabular-nums text-xs text-zinc-500">
                                  {String(idx + 1).padStart(2, '0')}
                                </span>
                                <span
                                  className={cn(
                                    'text-sm font-medium',
                                    done ? 'line-through text-zinc-400' : 'text-white'
                                  )}
                                >
                                  {ex.name}
                                </span>
                                {exStats?.isLatestPR && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                                    <Trophy className="w-2.5 h-2.5" />
                                    PR
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-zinc-400">
                                <span className="font-mono tabular-nums text-zinc-200">
                                  {ex.sets}
                                </span>

                                <span className="text-zinc-600" aria-hidden="true">·</span>

                                <button
                                  type="button"
                                  onClick={() => openQuickLog(ex)}
                                  className={cn(
                                    'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[11px] font-mono tabular-nums transition-colors',
                                    justSaved
                                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                      : isLoggingThis
                                        ? 'bg-white text-black border-white font-semibold'
                                        : 'bg-white/[0.04] border-white/[0.08] text-zinc-200 hover:bg-white/[0.08] hover:border-white/[0.16]'
                                  )}
                                  title="Registrar peso deste exercício"
                                >
                                  <Scale className="w-3 h-3 shrink-0" />
                                  <span>
                                    {justSaved
                                      ? 'Salvo!'
                                      : exStats?.latest
                                        ? formatWeightKg(exStats.latest.weightKg)
                                        : ex.load || 'Anotar peso'}
                                  </span>
                                </button>

                                {exStats?.deltaFromPrevious !== null && exStats?.deltaFromPrevious !== undefined && (
                                  <span
                                    className={cn(
                                      'text-[11px] font-mono tabular-nums',
                                      exStats.deltaFromPrevious > 0
                                        ? 'text-emerald-400'
                                        : exStats.deltaFromPrevious < 0
                                          ? 'text-amber-400'
                                          : 'text-zinc-500'
                                    )}
                                  >
                                    {formatDeltaKg(exStats.deltaFromPrevious)}
                                  </span>
                                )}

                                {ex.restSeconds ? (
                                  <>
                                    <span className="text-zinc-600" aria-hidden="true">·</span>
                                    <button
                                      type="button"
                                      onClick={() => handleStartRest(ex.restSeconds!)}
                                      className="text-zinc-400 hover:text-emerald-300 font-mono transition-colors"
                                      title="Iniciar descanso deste exercício"
                                    >
                                      Desc. {ex.restSeconds}s
                                    </button>
                                  </>
                                ) : null}
                              </div>

                              {ex.notes && (
                                <p className="text-xs text-zinc-500">{ex.notes}</p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenProgressForExercise(ex.name)}
                              aria-label={`Ver progresso de ${ex.name}`}
                              title="Ver gráfico de evolução"
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-emerald-400 hover:bg-white/[0.04] transition-colors"
                            >
                              <TrendingUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditingExercise(ex)}
                              aria-label={`Editar ${ex.name}`}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveExercise(ex.id)}
                              aria-label={`Remover ${ex.name}`}
                              className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Quick Inline Weight Log Form */}
                        {isLoggingThis && (
                          <form
                            onSubmit={(e) => handleSaveQuickWeight(e, ex)}
                            className="ml-0 sm:ml-9 bg-white/[0.03] border border-emerald-500/20 rounded-xl p-3 space-y-2"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="text-emerald-300 font-medium">
                                Anotar carga de hoje
                              </span>
                              {exStats?.pr && (
                                <span className="font-mono text-zinc-400">
                                  PR: {formatWeightKg(exStats.pr.weightKg)}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
                              <input
                                type="text"
                                inputMode="decimal"
                                required
                                autoFocus
                                value={quickWeight}
                                onChange={(e) => {
                                  setQuickWeight(e.target.value);
                                  if (quickError) setQuickError(null);
                                }}
                                placeholder="Peso (kg)"
                                className="sm:col-span-3 h-8 px-2.5 bg-black/30 border border-white/[0.12] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400/50"
                              />
                              <input
                                type="text"
                                value={quickReps}
                                onChange={(e) => setQuickReps(e.target.value)}
                                placeholder="Séries / Reps"
                                className="sm:col-span-3 h-8 px-2.5 bg-black/30 border border-white/[0.12] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                              />
                              <input
                                type="text"
                                value={quickNote}
                                onChange={(e) => setQuickNote(e.target.value)}
                                placeholder="Nota (opcional)"
                                className="col-span-2 sm:col-span-4 h-8 px-2.5 bg-black/30 border border-white/[0.12] rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                              />
                              <button
                                type="submit"
                                className="col-span-2 sm:col-span-2 h-8 px-3 bg-emerald-400 text-black rounded-lg text-xs font-semibold hover:bg-emerald-300 transition-colors"
                              >
                                Salvar
                              </button>
                            </div>
                            {quickError && <p className="text-[11px] text-red-400">{quickError}</p>}
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Add Exercise Form */}
              {showAddForm ? (
                <form
                  onSubmit={handleAddExercise}
                  className="mt-4 pt-4 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-12 gap-2.5"
                >
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Nome do exercício"
                    className="sm:col-span-5 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                  />
                  <input
                    type="text"
                    value={newSets}
                    onChange={(e) => setNewSets(e.target.value)}
                    placeholder="Séries (ex: 3x 10)"
                    className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                  />
                  <input
                    type="text"
                    value={newLoad}
                    onChange={(e) => setNewLoad(e.target.value)}
                    placeholder="Peso (ex: 20 kg)"
                    className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                  />
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={newRest}
                    onChange={(e) => setNewRest(e.target.value)}
                    placeholder="Desc. (s)"
                    className="sm:col-span-1 h-9 px-2 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                  />
                  <div className="sm:col-span-2 flex gap-1.5">
                    <button
                      type="submit"
                      className="flex-1 h-9 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200 transition-colors"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddForm(false)}
                      className="h-9 px-2 text-xs text-zinc-400 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAddForm(true)}
                  className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white py-2 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar exercício a este treino</span>
                </button>
              )}
            </div>

            {/* Footer Actions */}
            <div className="p-4 sm:p-5 bg-white/[0.02] border-t border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  onStartWorkoutFocusTimer(plan.name, plan.estimatedMinutes);
                  onClose();
                }}
                className="w-full sm:w-auto h-10 px-4 bg-white/[0.06] border border-white/[0.1] rounded-xl text-xs font-medium text-white hover:bg-white/[0.12] transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>Iniciar timer ({plan.estimatedMinutes} min)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onCompleteWorkoutToday(plan.name);
                  onClose();
                }}
                className={cn(
                  'w-full sm:w-auto h-10 px-5 rounded-xl text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap',
                  isGymCompletedToday
                    ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                    : 'bg-white text-black hover:bg-zinc-200'
                )}
              >
                <Check className="w-4 h-4" />
                <span>
                  {isGymCompletedToday
                    ? 'Treino marcado como concluído hoje'
                    : 'Concluir treino e sincronizar dia'}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
