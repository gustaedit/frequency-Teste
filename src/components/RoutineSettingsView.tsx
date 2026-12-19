/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Trash2, Plus, RotateCcw, Download, Pencil } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { AiGeneratedRoutine, AppState, AreaId, Habit, RoutineSettings } from '@/src/types';
import { AREAS } from '@/src/data/defaultRoutine';
import RoutineTemplatesSection from './RoutineTemplatesSection';

interface RoutineSettingsViewProps {
  state: AppState;
  onUpdateSettings: (patch: Partial<RoutineSettings>) => void;
  onAddHabit: (habit: Omit<Habit, 'id' | 'order'>) => void;
  onUpdateHabit: (habitId: string, patch: { title: string; areaId: AreaId; durationMinutes?: number }) => void;
  onRemoveHabit: (id: string) => void;
  onRenameGymSplit: (index: number, newName: string) => void;
  onOpenWorkoutSplit: (index: number) => void;
  onResetAllData: () => void;
  onApplyRoutineTemplate: (routine: AiGeneratedRoutine, strategy: 'replace' | 'merge') => void;
}

export default function RoutineSettingsView({
  state,
  onUpdateSettings,
  onAddHabit,
  onUpdateHabit,
  onRemoveHabit,
  onRenameGymSplit,
  onOpenWorkoutSplit,
  onResetAllData,
  onApplyRoutineTemplate,
}: RoutineSettingsViewProps) {
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [newHabitArea, setNewHabitArea] = useState<AreaId>('rotina');
  const [newHabitDuration, setNewHabitDuration] = useState<string>('');
  const [newGymSplit, setNewGymSplit] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // Inline habit edit state
  const [editingHabitId, setEditingHabitId] = useState<string | null>(null);
  const [editHabitTitle, setEditHabitTitle] = useState('');
  const [editHabitArea, setEditHabitArea] = useState<AreaId>('rotina');
  const [editHabitDuration, setEditHabitDuration] = useState('');

  // Inline gym split rename state
  const [editingSplitIdx, setEditingSplitIdx] = useState<number | null>(null);
  const [editSplitName, setEditSplitName] = useState('');

  const handleCreateHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHabitTitle.trim()) return;
    const mins = parseInt(newHabitDuration, 10);
    onAddHabit({
      title: newHabitTitle.trim(),
      areaId: newHabitArea,
      durationMinutes: !isNaN(mins) && mins > 0 ? mins : undefined,
    });
    setNewHabitTitle('');
    setNewHabitDuration('');
  };

  const startEditHabit = (habit: Habit) => {
    setEditingHabitId(habit.id);
    setEditHabitTitle(habit.title);
    setEditHabitArea(habit.areaId);
    setEditHabitDuration(habit.durationMinutes ? String(habit.durationMinutes) : '');
  };

  const handleSaveHabitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHabitId || !editHabitTitle.trim()) return;
    const mins = parseInt(editHabitDuration, 10);
    onUpdateHabit(editingHabitId, {
      title: editHabitTitle.trim(),
      areaId: editHabitArea,
      durationMinutes: !isNaN(mins) && mins > 0 ? mins : undefined,
    });
    setEditingHabitId(null);
  };

  const handleAddGymSplit = (e: React.FormEvent) => {
    e.preventDefault();
    const splitName = newGymSplit.trim();
    if (!splitName) return;
    const existingPlan = state.settings.workoutPlans?.[splitName];
    onUpdateSettings({
      gymCycle: [...state.settings.gymCycle, splitName],
      workoutPlans: {
        ...(state.settings.workoutPlans || {}),
        ...(existingPlan
          ? {}
          : {
              [splitName]: {
                id: `wp-${Date.now()}`,
                name: splitName,
                focus: 'Treino personalizado na academia do prédio',
                estimatedMinutes: 50,
                exercises: [],
              },
            }),
      },
    });
    setNewGymSplit('');
  };

  const handleSaveSplitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSplitIdx === null || !editSplitName.trim()) return;
    onRenameGymSplit(editingSplitIdx, editSplitName.trim());
    setEditingSplitIdx(null);
  };

  const handleRemoveGymSplit = (index: number) => {
    const nextCycle = state.settings.gymCycle.filter((_, i) => i !== index);
    onUpdateSettings({
      gymCycle: nextCycle,
      gymCycleIndex: nextCycle.length > 0 ? state.settings.gymCycleIndex % nextCycle.length : 0,
    });
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `frequency-rotina-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Rotinas prontas (exemplos + extra) */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 lg:p-8">
        <RoutineTemplatesSection onApplyTemplate={onApplyRoutineTemplate} />
      </section>

      {/* Ritmo Base */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 lg:p-8 space-y-6">
        <div>
          <h2 className="text-lg font-semibold text-white">Ritmo Base</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Ajuste os horários e durações padrão dos seus blocos diários
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Horário de acordar</span>
            <input
              type="time"
              value={state.settings.wakeUpTarget}
              onChange={(e) => onUpdateSettings({ wakeUpTarget: e.target.value })}
              className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono text-white focus:outline-none focus:border-white/25"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Inglês diário (min)</span>
            <input
              type="number"
              min={10}
              max={180}
              value={state.settings.englishMinutes}
              onChange={(e) =>
                onUpdateSettings({ englishMinutes: Math.max(10, Number(e.target.value) || 50) })
              }
              className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono tabular-nums text-white focus:outline-none focus:border-white/25"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Bloco da manhã (min)</span>
            <input
              type="number"
              min={30}
              max={240}
              value={state.settings.morningBlockMinutes}
              onChange={(e) =>
                onUpdateSettings({ morningBlockMinutes: Math.max(30, Number(e.target.value) || 100) })
              }
              className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono tabular-nums text-white focus:outline-none focus:border-white/25"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Bloco da tarde (min)</span>
            <input
              type="number"
              min={60}
              max={300}
              value={state.settings.afternoonBlockMinutes}
              onChange={(e) =>
                onUpdateSettings({ afternoonBlockMinutes: Math.max(60, Number(e.target.value) || 180) })
              }
              className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono tabular-nums text-white focus:outline-none focus:border-white/25"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-xs text-zinc-400">Foco geral da semana</span>
          <textarea
            rows={2}
            value={state.settings.weeklyGoalsNote}
            onChange={(e) => onUpdateSettings({ weeklyGoalsNote: e.target.value })}
            className="w-full p-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
            placeholder="Descreva sua prioridade principal para esta semana..."
          />
        </label>
      </section>

      {/* Hábitos Recorrentes (Duplicar Todo Dia) */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 lg:p-8 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white">Hábitos do Dia (Duplicar Todo Dia)</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Esta lista reinicia automaticamente a cada novo dia preservando seu histórico anterior
          </p>
        </div>

        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {state.habits.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500">
              Nenhum hábito diário cadastrado ainda. Adicione o primeiro abaixo.
            </div>
          ) : (
            state.habits.map((habit) => {
            const area = AREAS[habit.areaId];
            const isEditing = editingHabitId === habit.id;

            if (isEditing) {
              return (
                <form
                  key={habit.id}
                  onSubmit={handleSaveHabitEdit}
                  className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                >
                  <input
                    type="text"
                    required
                    autoFocus
                    value={editHabitTitle}
                    onChange={(e) => setEditHabitTitle(e.target.value)}
                    className="sm:col-span-5 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-sm text-white focus:outline-none focus:border-white/30"
                  />
                  <select
                    value={editHabitArea}
                    onChange={(e) => setEditHabitArea(e.target.value as AreaId)}
                    className="sm:col-span-3 h-9 px-3 bg-[#171A20] border border-white/[0.12] rounded-lg text-sm text-white focus:outline-none focus:border-white/30"
                  >
                    {Object.values(AREAS).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={300}
                    value={editHabitDuration}
                    onChange={(e) => setEditHabitDuration(e.target.value)}
                    placeholder="Min"
                    className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-sm font-mono text-white focus:outline-none focus:border-white/30"
                  />
                  <div className="sm:col-span-2 flex gap-1.5 justify-end">
                    <button
                      type="submit"
                      className="h-9 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200 transition-colors"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingHabitId(null)}
                      className="h-9 px-2 text-xs text-zinc-400 hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div key={habit.id} className="py-3 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{habit.title}</div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
                    <span className={area.accentText}>{area.name}</span>
                    {habit.durationMinutes ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{habit.durationMinutes} min</span>
                      </>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditHabit(habit)}
                    aria-label={`Editar ${habit.title}`}
                    className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveHabit(habit.id)}
                    aria-label={`Remover ${habit.title}`}
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>

        <form onSubmit={handleCreateHabit} className="pt-4 border-t border-white/[0.06] grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            value={newHabitTitle}
            onChange={(e) => setNewHabitTitle(e.target.value)}
            placeholder="Novo hábito diário (ex: Ler 20 páginas)"
            className="sm:col-span-6 h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
          <select
            value={newHabitArea}
            onChange={(e) => setNewHabitArea(e.target.value as AreaId)}
            className="sm:col-span-2 h-10 px-3 bg-[#171A20] border border-white/[0.08] rounded-xl text-sm text-white focus:outline-none focus:border-white/25"
          >
            {Object.values(AREAS).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={300}
            value={newHabitDuration}
            onChange={(e) => setNewHabitDuration(e.target.value)}
            placeholder="Min (opc.)"
            className="sm:col-span-2 h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
          <button
            type="submit"
            className="sm:col-span-2 h-10 px-4 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar</span>
          </button>
        </form>
      </section>

      {/* Ciclo de Treino */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 lg:p-8 space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-white">Ciclo de Treino</h2>
          <p className="text-xs text-zinc-400 mt-1">
            Avança automaticamente quando você conclui o treino do dia · Edite o nome ou os exercícios de cada etapa
          </p>
        </div>

        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
          {state.settings.gymCycle.length === 0 ? (
            <div className="py-6 text-center text-xs text-zinc-500">
              Nenhuma etapa de treino cadastrada. Adicione a primeira abaixo.
            </div>
          ) : (
            state.settings.gymCycle.map((split, idx) => {
            const isCurrent = idx === state.settings.gymCycleIndex % state.settings.gymCycle.length;
            const exerciseCount = state.settings.workoutPlans?.[split]?.exercises.length ?? 0;

            if (editingSplitIdx === idx) {
              return (
                <form
                  key={`${split}-${idx}`}
                  onSubmit={handleSaveSplitRename}
                  className="py-3 flex items-center gap-2.5"
                >
                  <span className="font-mono tabular-nums text-xs text-zinc-500">0{idx + 1}</span>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={editSplitName}
                    onChange={(e) => setEditSplitName(e.target.value)}
                    className="flex-1 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-sm text-white focus:outline-none focus:border-white/30"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200"
                  >
                    Salvar
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSplitIdx(null)}
                    className="h-9 px-2.5 text-xs text-zinc-400 hover:text-white"
                  >
                    Cancelar
                  </button>
                </form>
              );
            }

            return (
              <div key={`${split}-${idx}`} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ gymCycleIndex: idx })}
                  className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-left min-w-0 flex-1"
                >
                  <span className="font-mono tabular-nums text-xs text-zinc-500">0{idx + 1}</span>
                  <span className={cn('text-sm font-medium truncate', isCurrent ? 'text-emerald-400' : 'text-zinc-200')}>
                    {split}
                  </span>
                  <span className="text-xs text-zinc-500 font-mono shrink-0">
                    {exerciseCount} exerc.
                  </span>
                  {isCurrent && <span className="text-xs text-emerald-400 shrink-0">· Próximo</span>}
                </button>
                <div className="flex items-center justify-end gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenWorkoutSplit(idx)}
                    className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-zinc-200 transition-colors"
                  >
                    Ver / editar exercícios
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSplitIdx(idx);
                      setEditSplitName(split);
                    }}
                    aria-label={`Renomear ${split}`}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveGymSplit(idx)}
                    aria-label={`Remover ${split}`}
                    className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
          )}
        </div>

        <form onSubmit={handleAddGymSplit} className="flex flex-col sm:flex-row gap-2.5 sm:gap-3 pt-2">
          <input
            type="text"
            value={newGymSplit}
            onChange={(e) => setNewGymSplit(e.target.value)}
            placeholder="Adicionar etapa ao ciclo (ex: Full Body / Mobilidade)"
            className="flex-1 h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
          />
          <button
            type="submit"
            className="h-10 px-4 bg-white/[0.08] text-white border border-white/[0.1] rounded-xl text-xs font-semibold hover:bg-white/[0.14] transition-colors whitespace-nowrap"
          >
            Adicionar etapa
          </button>
        </form>
      </section>

      {/* Backup & Reset */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-white">Dados Locais</h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Salvos automaticamente neste navegador. Exporte um backup em JSON quando desejar.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportJson}
            className="h-10 px-4 bg-white/[0.06] border border-white/[0.1] rounded-xl text-xs font-medium text-white hover:bg-white/[0.12] transition-colors inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar JSON</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="h-10 px-4 border border-white/[0.1] rounded-xl text-xs font-medium text-zinc-400 hover:text-red-400 hover:border-red-400/30 transition-colors inline-flex items-center gap-2 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Zerar dados</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetAllData();
                  setConfirmReset(false);
                }}
                className="h-10 px-4 bg-red-500/20 border border-red-500/40 rounded-xl text-xs font-semibold text-red-300 hover:bg-red-500/30 transition-colors whitespace-nowrap"
              >
                Confirmar limpeza
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-10 px-3 text-xs text-zinc-400 hover:text-white"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
