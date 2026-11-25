/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  Wand2,
  Loader2,
  Check,
  Trash2,
  ArrowLeft,
  Dumbbell,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { AiGeneratedRoutine, AreaId, DayMode } from '@/src/types';
import { AREAS } from '@/src/data/defaultRoutine';

interface AiRoutineAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyRoutine: (routine: AiGeneratedRoutine, strategy: 'replace' | 'merge') => void;
}

const EXAMPLE_PROMPTS: { label: string; text: string }[] = [
  {
    label: 'Faculdade + Projetos + Inglês',
    text: 'Acordo por volta das 09:00. Quero fazer 50 min de inglês todo dia. De segunda a quarta foco na faculdade (1h40 teoria de manhã e 3h prática à tarde). De quinta a sábado foco 3h à tarde nos meus projetos pessoais e 1h40 de planejamento de manhã. Academia no prédio no meio da tarde ou fim da tarde, com treino Superior A, Inferior, Superior B e Corrida. Domingo é descanso e 25 min à noite para planejar a semana.',
  },
  {
    label: 'Trabalho 9h–18h + Estudos à Noite',
    text: 'Acordo às 07:00, treino às 07:30 antes do trabalho. Trabalho das 09:00 às 18:00. De segunda a quarta estudo programação por 1h30 à noite (19:30–21:00). De quinta a sábado foco em um projeto paralelo e leitura. Inglês 30 min todo dia no almoço. Domingo descanso e revisão semanal.',
  },
  {
    label: 'Concurso / Vestibular Intensivo',
    text: 'Acordo às 08:00. Manhã (09:00–12:30): 3h30 de teoria e leitura. Almoço e caminhada/academia. Tarde (14:30–17:30): segunda a quarta resolvo questões e simulados; quinta a sábado reviso erros e redação. 30 min de inglês antes de dormir. Domingo descanso total e organização.',
  },
];

export default function AiRoutineAssistantModal({
  isOpen,
  onClose,
  onApplyRoutine,
}: AiRoutineAssistantModalProps) {
  const [description, setDescription] = useState('');
  const [strategy, setStrategy] = useState<'replace' | 'merge'>('replace');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [draft, setDraft] = useState<AiGeneratedRoutine | null>(null);
  const [previewModeTab, setPreviewModeTab] = useState<DayMode>('FACULDADE');

  if (!isOpen) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);

    try {
      const response = await fetch('/api/routine-ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: description.trim() }),
      });

      const rawBody = await response.text();
      let data: { routine?: AiGeneratedRoutine; error?: string } | null = null;
      try {
        data = rawBody ? (JSON.parse(rawBody) as { routine?: AiGeneratedRoutine; error?: string }) : null;
      } catch {
        data = null;
      }

      if (!response.ok || !data?.routine) {
        if (!data && (response.status === 401 || response.status === 403 || response.redirected)) {
          setErrorMsg(
            'Acesso ao servidor bloqueado neste dispositivo. Abra pelo link compartilhado (Shared App URL) ou faça login na mesma conta.'
          );
        } else if (!data && response.status === 404) {
          setErrorMsg(
            'Rota /api/routine-ai não encontrada. O app precisa rodar com o servidor Node (npm start), não apenas como site estático.'
          );
        } else {
          setErrorMsg(data?.error || `Não foi possível gerar sua rotina agora (erro ${response.status}).`);
        }
        return;
      }

      setDraft(data.routine);
      setPreviewModeTab('FACULDADE');
    } catch {
      setErrorMsg('Erro de conexão com o servidor ao chamar a IA.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateModeLabel = (modeId: DayMode, label: string) => {
    if (!draft) return;
    setDraft({
      ...draft,
      modes: draft.modes.map((m) => (m.modeId === modeId ? { ...m, label } : m)),
    });
  };

  const handleUpdateBlock = (
    modeId: DayMode,
    blockIdx: number,
    patch: Partial<AiGeneratedRoutine['modes'][number]['blocks'][number]>
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      modes: draft.modes.map((m) =>
        m.modeId === modeId
          ? {
              ...m,
              blocks: m.blocks.map((b, i) => (i === blockIdx ? { ...b, ...patch } : b)),
            }
          : m
      ),
    });
  };

  const handleRemoveBlock = (modeId: DayMode, blockIdx: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      modes: draft.modes.map((m) =>
        m.modeId === modeId
          ? { ...m, blocks: m.blocks.filter((_, i) => i !== blockIdx) }
          : m
      ),
    });
  };

  const handleUpdateHabit = (
    habitIdx: number,
    patch: Partial<AiGeneratedRoutine['habits'][number]>
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      habits: draft.habits.map((h, i) => (i === habitIdx ? { ...h, ...patch } : h)),
    });
  };

  const handleRemoveHabit = (habitIdx: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      habits: draft.habits.filter((_, i) => i !== habitIdx),
    });
  };

  const handleUpdateTask = (
    taskIdx: number,
    patch: Partial<AiGeneratedRoutine['oneTimeTasks'][number]>
  ) => {
    if (!draft) return;
    setDraft({
      ...draft,
      oneTimeTasks: draft.oneTimeTasks.map((t, i) => (i === taskIdx ? { ...t, ...patch } : t)),
    });
  };

  const handleRemoveTask = (taskIdx: number) => {
    if (!draft) return;
    setDraft({
      ...draft,
      oneTimeTasks: draft.oneTimeTasks.filter((_, i) => i !== taskIdx),
    });
  };

  const activeDraftMode = draft?.modes.find((m) => m.modeId === previewModeTab) || draft?.modes[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-routine-title"
    >
      <div className="w-full max-w-3xl max-h-[92dvh] bg-[#121418] border border-white/[0.1] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-6 pb-4 border-b border-white/[0.06] flex items-start justify-between gap-3 sm:gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium mb-1">
              <Wand2 className="w-3.5 h-3.5" />
              <span>Assistente de Rotina com IA</span>
            </div>
            <h2 id="ai-routine-title" className="text-xl font-semibold text-white">
              {draft ? 'Revise e ajuste antes de aplicar' : 'Descreva sua rotina ideal'}
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              {draft
                ? 'Você pode editar títulos, horários e remover itens agora — e continuar editando tudo no app depois.'
                : 'Conte seus horários, dias da semana, estudos, trabalho, projetos e treinos. A IA estrutura tudo direto no app.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar assistente"
            className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {!draft ? (
          <form onSubmit={handleGenerate} className="flex-1 overflow-y-auto p-6 space-y-5">
            <div>
              <span className="text-xs text-zinc-400 block mb-2">Exemplos rápidos para começar</span>
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_PROMPTS.map((ex) => (
                  <button
                    key={ex.label}
                    type="button"
                    onClick={() => setDescription(ex.text)}
                    className="px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-200 transition-colors"
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-2">
              <span className="text-xs font-medium text-zinc-300">Sua descrição da rotina</span>
              <textarea
                rows={6}
                required
                autoFocus
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Acordo às 08:30, faço 45 min de inglês pela manhã. De segunda a quarta estudo faculdade das 10h às 17h com academia no meio da tarde. De quinta a sábado foco 3h em projetos pessoais..."
                className="w-full p-4 bg-white/[0.04] border border-white/[0.1] rounded-xl text-sm text-white placeholder:text-zinc-500 leading-relaxed focus:outline-none focus:border-white/25"
              />
            </label>

            <div className="space-y-2">
              <span className="text-xs text-zinc-400 block">Como aplicar no app</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setStrategy('replace')}
                  className={cn(
                    'p-3.5 rounded-xl border text-left transition-colors',
                    strategy === 'replace'
                      ? 'bg-white/[0.08] border-white/25 text-white'
                      : 'bg-white/[0.02] border-white/[0.06] text-zinc-400 hover:border-white/15'
                  )}
                >
                  <div className="text-xs font-semibold">Substituir rotina atual</div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    Atualiza blocos, hábitos e treinos mantendo seu histórico passado.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setStrategy('merge')}
                  className={cn(
                    'p-3.5 rounded-xl border text-left transition-colors',
                    strategy === 'merge'
                      ? 'bg-white/[0.08] border-white/25 text-white'
                      : 'bg-white/[0.02] border-white/[0.06] text-zinc-400 hover:border-white/15'
                  )}
                >
                  <div className="text-xs font-semibold">Mesclar com rotina atual</div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    Mantém seus hábitos e tarefas atuais e adiciona os itens gerados.
                  </div>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                {errorMsg}
              </div>
            )}

            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-4 rounded-xl text-xs font-medium text-zinc-400 hover:text-white transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isLoading || !description.trim()}
                className="h-10 px-5 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Gerando estrutura...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>Gerar rotina com IA</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Ritmo Base */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-white/[0.06]">
                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">Acordar</span>
                  <input
                    type="time"
                    value={draft.wakeUpTarget}
                    onChange={(e) => setDraft({ ...draft, wakeUpTarget: e.target.value })}
                    className="w-full h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                  />
                </label>
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs text-zinc-400">Resumo da Semana</span>
                  <input
                    type="text"
                    value={draft.weeklyGoalsNote}
                    onChange={(e) => setDraft({ ...draft, weeklyGoalsNote: e.target.value })}
                    className="w-full h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white"
                  />
                </label>
              </div>

              {/* Modos & Blocos */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-white">Blocos da Semana</h3>
                  <div className="flex items-center gap-1 p-1 bg-white/[0.03] border border-white/[0.06] rounded-xl max-w-full overflow-x-auto scrollbar-hide">
                    {draft.modes.map((m) => (
                      <button
                        key={m.modeId}
                        type="button"
                        onClick={() => setPreviewModeTab(m.modeId)}
                        className={cn(
                          'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                          previewModeTab === m.modeId
                            ? 'bg-white text-black font-semibold'
                            : 'text-zinc-400 hover:text-white'
                        )}
                      >
                        {m.daysLabel}
                      </button>
                    ))}
                  </div>
                </div>

                {activeDraftMode && (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={activeDraftMode.label}
                      onChange={(e) => handleUpdateModeLabel(activeDraftMode.modeId, e.target.value)}
                      className="w-full h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-semibold text-white"
                    />
                    <div className="divide-y divide-white/[0.06] border border-white/[0.06] rounded-xl px-4">
                      {activeDraftMode.blocks.map((block, bIdx) => (
                        <div key={`${block.title}-${bIdx}`} className="py-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <input
                            type="text"
                            value={block.defaultTime}
                            onChange={(e) =>
                              handleUpdateBlock(activeDraftMode.modeId, bIdx, {
                                defaultTime: e.target.value,
                              })
                            }
                            className="sm:col-span-3 h-8 px-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-zinc-200"
                          />
                          <input
                            type="text"
                            value={block.title}
                            onChange={(e) =>
                              handleUpdateBlock(activeDraftMode.modeId, bIdx, {
                                title: e.target.value,
                              })
                            }
                            className="sm:col-span-5 h-8 px-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white"
                          />
                          <select
                            value={block.areaId}
                            onChange={(e) =>
                              handleUpdateBlock(activeDraftMode.modeId, bIdx, {
                                areaId: e.target.value as AreaId,
                              })
                            }
                            className="sm:col-span-3 h-8 px-2 bg-[#171A20] border border-white/[0.08] rounded-lg text-xs text-zinc-200"
                          >
                            {Object.values(AREAS).map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.name}
                              </option>
                            ))}
                          </select>
                          <div className="sm:col-span-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleRemoveBlock(activeDraftMode.modeId, bIdx)}
                              aria-label={`Remover bloco ${block.title}`}
                              className="p-1.5 rounded text-zinc-500 hover:text-red-400"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Hábitos do Dia */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-white">
                  Hábitos do Dia ({draft.habits.length})
                </h3>
                <div className="divide-y divide-white/[0.06] border border-white/[0.06] rounded-xl px-4">
                  {draft.habits.map((h, idx) => (
                    <div key={`${h.key}-${idx}`} className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={h.title}
                        onChange={(e) => handleUpdateHabit(idx, { title: e.target.value })}
                        className="sm:col-span-7 h-8 px-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white"
                      />
                      <select
                        value={h.areaId}
                        onChange={(e) => handleUpdateHabit(idx, { areaId: e.target.value as AreaId })}
                        className="sm:col-span-2 h-8 px-2 bg-[#171A20] border border-white/[0.08] rounded-lg text-xs text-zinc-200"
                      >
                        {Object.values(AREAS).map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={h.durationMinutes || ''}
                        onChange={(e) =>
                          handleUpdateHabit(idx, {
                            durationMinutes: parseInt(e.target.value, 10) || undefined,
                          })
                        }
                        placeholder="Min"
                        className="sm:col-span-2 h-8 px-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-zinc-200"
                      />
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleRemoveHabit(idx)}
                          aria-label={`Remover hábito ${h.title}`}
                          className="p-1.5 rounded text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tarefas Pontuais */}
              {draft.oneTimeTasks.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-white">
                    Tarefas Iniciais ({draft.oneTimeTasks.length})
                  </h3>
                  <div className="divide-y divide-white/[0.06] border border-white/[0.06] rounded-xl px-4">
                    {draft.oneTimeTasks.map((t, idx) => (
                      <div key={`${t.title}-${idx}`} className="py-2.5 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={t.title}
                          onChange={(e) => handleUpdateTask(idx, { title: e.target.value })}
                          className="sm:col-span-8 h-8 px-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white"
                        />
                        <input
                          type="text"
                          value={t.dueLabel || ''}
                          onChange={(e) => handleUpdateTask(idx, { dueLabel: e.target.value })}
                          placeholder="Quando"
                          className="sm:col-span-3 h-8 px-2.5 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-zinc-200"
                        />
                        <div className="sm:col-span-1 flex justify-end">
                          <button
                            type="button"
                            onClick={() => handleRemoveTask(idx)}
                            aria-label={`Remover tarefa ${t.title}`}
                            className="p-1.5 rounded text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Treinos Gerados */}
              {draft.workouts.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-white">
                    Treinos Gerados ({draft.workouts.length})
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {draft.workouts.map((w, idx) => (
                      <div
                        key={`${w.name}-${idx}`}
                        className="p-3.5 rounded-xl bg-white/[0.03] border border-white/[0.06] space-y-1"
                      >
                        <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                          <Dumbbell className="w-3.5 h-3.5" />
                          <span className="truncate">{w.name}</span>
                        </div>
                        <div className="text-xs text-zinc-400">
                          {w.exercises.length} exercícios · {w.estimatedMinutes} min
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="p-4 sm:p-5 bg-white/[0.02] border-t border-white/[0.06] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="w-full sm:w-auto h-10 px-4 rounded-xl border border-white/[0.1] text-xs font-medium text-zinc-300 hover:text-white hover:border-white/25 transition-colors inline-flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Voltar e ajustar texto</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onApplyRoutine(draft, strategy);
                  setDraft(null);
                  setDescription('');
                  onClose();
                }}
                className="w-full sm:w-auto h-10 px-5 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" />
                <span>
                  {strategy === 'replace' ? 'Aplicar rotina no app' : 'Mesclar com rotina atual'}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
