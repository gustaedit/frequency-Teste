/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  Check,
  Dumbbell,
  Plus,
  Trash2,
  Pencil,
  Play,
  Timer,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { WorkoutExercise, WorkoutPlan } from '@/src/types';

interface WorkoutDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  gymCycle: string[];
  gymCycleIndex: number;
  workoutPlans: Record<string, WorkoutPlan>;
  completedExerciseIds: string[];
  isGymCompletedToday: boolean;
  onSelectCycleIndex: (index: number) => void;
  onAddGymSplit: (name: string) => void;
  onToggleExercise: (exerciseId: string) => void;
  onUpdateWorkoutPlan: (planName: string, updatedPlan: WorkoutPlan) => void;
  onCompleteWorkoutToday: (planName: string) => void;
  onStartWorkoutFocusTimer: (planName: string, minutes: number) => void;
}

export default function WorkoutDrawer({
  isOpen,
  onClose,
  gymCycle,
  gymCycleIndex,
  workoutPlans,
  completedExerciseIds,
  isGymCompletedToday,
  onSelectCycleIndex,
  onAddGymSplit,
  onToggleExercise,
  onUpdateWorkoutPlan,
  onCompleteWorkoutToday,
  onStartWorkoutFocusTimer,
}: WorkoutDrawerProps) {
  const hasSplits = gymCycle.length > 0;
  const safeIndex = hasSplits ? gymCycleIndex % gymCycle.length : 0;
  const currentName = hasSplits ? gymCycle[safeIndex] : '';
  const plan: WorkoutPlan = currentName && workoutPlans[currentName]
    ? workoutPlans[currentName]
    : {
        id: `wp-${currentName || 'empty'}`,
        name: currentName || 'Nenhum treino cadastrado',
        focus: 'Treino personalizado',
        estimatedMinutes: 45,
        exercises: [],
      };

  const [newSplitInput, setNewSplitInput] = useState('');

  // Inline rest timer inside workout drawer
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restRunning, setRestRunning] = useState(false);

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

  // Edit plan metadata
  const [editingPlanMeta, setEditingPlanMeta] = useState(false);
  const [planFocusInput, setPlanFocusInput] = useState(plan.focus);
  const [planMinutesInput, setPlanMinutesInput] = useState(String(plan.estimatedMinutes));

  useEffect(() => {
    setEditingExerciseId(null);
    setEditingPlanMeta(false);
    setPlanFocusInput(plan.focus);
    setPlanMinutesInput(String(plan.estimatedMinutes));
  }, [currentName, plan.focus, plan.estimatedMinutes]);

  useEffect(() => {
    if (!restRunning || restSecondsLeft <= 0) {
      if (restSecondsLeft === 0 && restRunning) {
        setRestRunning(false);
      }
      return;
    }
    const id = window.setInterval(() => {
      setRestSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restRunning, restSecondsLeft]);

  if (!isOpen) return null;

  const doneCount = plan.exercises.filter((ex) => completedExerciseIds.includes(ex.id)).length;
  const totalCount = plan.exercises.length;
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const handleStartRest = (seconds: number) => {
    if (!seconds || seconds <= 0) return;
    setRestSecondsLeft(seconds);
    setRestRunning(true);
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
    setEditingExerciseId(ex.id);
    setEditName(ex.name);
    setEditSets(ex.sets);
    setEditLoad(ex.load || '');
    setEditRest(ex.restSeconds !== undefined ? String(ex.restSeconds) : '60');
    setEditNotes(ex.notes || '');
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
    setNewName('');
    setNewLoad('');
    setShowAddForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="workout-drawer-title"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] bg-[#121418] border border-white/[0.1] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 pb-4 border-b border-white/[0.06] flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium mb-1">
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Treino do Dia</span>
            </div>
            <h2 id="workout-drawer-title" className="text-xl font-semibold text-white truncate">
              {hasSplits ? plan.name : 'Configure seu ciclo de treinos'}
            </h2>

            {hasSplits && (
              editingPlanMeta ? (
                <form onSubmit={handleSavePlanMeta} className="mt-2 flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={planFocusInput}
                    onChange={(e) => setPlanFocusInput(e.target.value)}
                    placeholder="Foco muscular / objetivo"
                    className="flex-1 min-w-[180px] h-8 px-2.5 bg-white/[0.04] border border-white/[0.1] rounded-lg text-xs text-white focus:outline-none focus:border-white/25"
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
                  <span className="font-mono tabular-nums">
                    {doneCount}/{totalCount} exercícios ({progressPct}%)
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

        {!hasSplits ? (
          <div className="p-8 text-center space-y-5">
            <div className="space-y-1.5 max-w-md mx-auto">
              <p className="text-sm font-medium text-white">Nenhum treino cadastrado ainda</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Crie sua primeira divisão de treino abaixo (ou use o Assistente IA para gerar sua rotina completa com treinos).
              </p>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSplitInput.trim()) return;
                onAddGymSplit(newSplitInput.trim());
                setNewSplitInput('');
              }}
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
          </div>
        ) : (
          <>

        {/* Cycle Switcher + Rest Timer Bar */}
        <div className="px-6 py-3.5 bg-white/[0.02] border-b border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
          </div>

          {/* Inline Rest Timer */}
          <div className="flex items-center gap-2 shrink-0">
            <Timer className="w-3.5 h-3.5 text-zinc-400" />
            {restSecondsLeft > 0 ? (
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono tabular-nums font-semibold text-emerald-300">
                  Descanso: {restSecondsLeft}s
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRestRunning(false);
                    setRestSecondsLeft(0);
                  }}
                  aria-label="Zerar descanso"
                  className="p-1 rounded text-zinc-400 hover:text-white"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                {[60, 90, 120].map((secs) => (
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

        {/* Exercise List */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-2">
          {plan.exercises.length === 0 ? (
            <div className="py-10 text-center text-sm text-zinc-400">
              Nenhum exercício cadastrado para este treino ainda.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {plan.exercises.map((ex, idx) => {
                const done = completedExerciseIds.includes(ex.id);
                const isEditingThis = editingExerciseId === ex.id;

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
                  <div
                    key={ex.id}
                    className={cn(
                      'py-3.5 flex items-start justify-between gap-3 transition-opacity',
                      done && 'opacity-55'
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
                        <div className="flex items-center gap-2">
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
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                          <span className="font-mono tabular-nums text-zinc-200">{ex.sets}</span>
                          <span className="text-zinc-600" aria-hidden="true">·</span>
                          <label className="inline-flex items-center gap-1.5">
                            <span className="text-zinc-500">Carga:</span>
                            <input
                              type="text"
                              value={ex.load || ''}
                              onChange={(e) =>
                                handleUpdateExerciseField(ex.id, { load: e.target.value })
                              }
                              placeholder="—"
                              aria-label={`Carga para ${ex.name}`}
                              className="w-24 px-2 py-0.5 bg-white/[0.04] border border-white/[0.08] rounded text-xs font-mono text-zinc-200 focus:outline-none focus:border-white/25"
                            />
                          </label>
                          {ex.restSeconds ? (
                            <>
                              <span className="text-zinc-600" aria-hidden="true">·</span>
                              <button
                                type="button"
                                onClick={() => handleStartRest(ex.restSeconds!)}
                                className="text-zinc-400 hover:text-emerald-300 font-mono transition-colors"
                                title="Iniciar descanso deste exercício"
                              >
                                Descanso {ex.restSeconds}s
                              </button>
                            </>
                          ) : null}
                        </div>

                        {ex.notes && (
                          <p className="text-xs text-zinc-500">{ex.notes}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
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
                className="sm:col-span-3 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              />
              <input
                type="text"
                value={newLoad}
                onChange={(e) => setNewLoad(e.target.value)}
                placeholder="Carga (ex: 20 kg)"
                className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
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
                  className="h-9 px-2.5 text-xs text-zinc-400 hover:text-white"
                >
                  Cancelar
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
