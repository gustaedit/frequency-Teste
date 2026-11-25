/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { AreaId, Habit, OneTimeTask } from '@/src/types';
import { AREAS } from '@/src/data/defaultRoutine';

interface NewTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialKind?: 'onetime' | 'habit';
  editingTask?: OneTimeTask | null;
  editingHabit?: Habit | null;
  onCreateOneTimeTask: (payload: {
    title: string;
    areaId: AreaId;
    durationMinutes?: number;
    dueLabel?: string;
  }) => void;
  onUpdateOneTimeTask: (
    taskId: string,
    payload: {
      title: string;
      areaId: AreaId;
      durationMinutes?: number;
      dueLabel?: string;
    }
  ) => void;
  onCreateDailyHabit: (payload: {
    title: string;
    areaId: AreaId;
    durationMinutes?: number;
  }) => void;
  onUpdateDailyHabit: (
    habitId: string,
    payload: {
      title: string;
      areaId: AreaId;
      durationMinutes?: number;
    }
  ) => void;
}

export default function NewTaskModal({
  isOpen,
  onClose,
  initialKind = 'onetime',
  editingTask,
  editingHabit,
  onCreateOneTimeTask,
  onUpdateOneTimeTask,
  onCreateDailyHabit,
  onUpdateDailyHabit,
}: NewTaskModalProps) {
  const isEditing = Boolean(editingTask || editingHabit);

  const [kind, setKind] = useState<'onetime' | 'habit'>(initialKind);
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState<AreaId>('rotina');
  const [duration, setDuration] = useState('');
  const [dueLabel, setDueLabel] = useState('Hoje');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setKind('onetime');
      setTitle(editingTask.title);
      setAreaId(editingTask.areaId);
      setDuration(editingTask.durationMinutes ? String(editingTask.durationMinutes) : '');
      setDueLabel(editingTask.dueLabel || '');
    } else if (editingHabit) {
      setKind('habit');
      setTitle(editingHabit.title);
      setAreaId(editingHabit.areaId);
      setDuration(editingHabit.durationMinutes ? String(editingHabit.durationMinutes) : '');
      setDueLabel('');
    } else {
      setKind(initialKind);
      setTitle('');
      setAreaId('rotina');
      setDuration('');
      setDueLabel('Hoje');
    }
  }, [isOpen, initialKind, editingTask, editingHabit]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const mins = parseInt(duration, 10);
    const durationMinutes = !isNaN(mins) && mins > 0 ? mins : undefined;

    if (editingTask) {
      onUpdateOneTimeTask(editingTask.id, {
        title: title.trim(),
        areaId,
        durationMinutes,
        dueLabel: dueLabel.trim() || undefined,
      });
    } else if (editingHabit) {
      onUpdateDailyHabit(editingHabit.id, {
        title: title.trim(),
        areaId,
        durationMinutes,
      });
    } else if (kind === 'onetime') {
      onCreateOneTimeTask({
        title: title.trim(),
        areaId,
        durationMinutes,
        dueLabel: dueLabel.trim() || undefined,
      });
    } else {
      onCreateDailyHabit({
        title: title.trim(),
        areaId,
        durationMinutes,
      });
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-task-modal-title"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#121418] border border-white/[0.1] rounded-2xl p-5 sm:p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 id="new-task-modal-title" className="text-lg font-semibold text-white">
            {editingTask
              ? 'Editar Tarefa Pontual'
              : editingHabit
                ? 'Editar Hábito Diário'
                : 'Adicionar à Rotina'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!isEditing && (
          <div className="grid grid-cols-2 gap-1 p-1 bg-white/[0.04] border border-white/[0.06] rounded-xl mb-5">
            <button
              type="button"
              onClick={() => setKind('onetime')}
              className={cn(
                'py-2 rounded-lg text-xs font-semibold transition-colors',
                kind === 'onetime' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              )}
            >
              Tarefa Pontual
            </button>
            <button
              type="button"
              onClick={() => setKind('habit')}
              className={cn(
                'py-2 rounded-lg text-xs font-semibold transition-colors',
                kind === 'habit' ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              )}
            >
              Hábito Diário
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs text-zinc-400">Título</span>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === 'onetime'
                  ? 'Ex: Finalizar lista de Cálculo II'
                  : 'Ex: Revisar flashcards de vocabulário'
              }
              className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400">Área</span>
              <select
                value={areaId}
                onChange={(e) => setAreaId(e.target.value as AreaId)}
                className="w-full h-10 px-3 bg-[#171A20] border border-white/[0.08] rounded-xl text-sm text-white focus:outline-none focus:border-white/25"
              >
                {Object.values(AREAS).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400">Duração (min, opc.)</span>
              <input
                type="number"
                min={1}
                max={300}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Ex: 50"
                className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              />
            </label>
          </div>

          {kind === 'onetime' && (
            <label className="block space-y-1.5">
              <span className="text-xs text-zinc-400">Quando fazer</span>
              <input
                type="text"
                value={dueLabel}
                onChange={(e) => setDueLabel(e.target.value)}
                placeholder="Ex: Hoje, Qui–Sáb, Domingo"
                className="w-full h-10 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              />
            </label>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="h-10 px-5 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors"
            >
              {isEditing ? 'Salvar alterações' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
