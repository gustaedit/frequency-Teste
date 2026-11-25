/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ArrowRight, Clock, Dumbbell, Sparkles } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { DayMode, RoutineSettings } from '@/src/types';
import { AREAS, getModeInfo, getBlocksForMode } from '@/src/data/defaultRoutine';

interface WeeklyBlueprintViewProps {
  currentMode: DayMode;
  settings: RoutineSettings;
  onApplyModeToToday: (mode: DayMode) => void;
  onStartBlockTimer: (blockId: string, title: string, areaId: keyof typeof AREAS, duration: number) => void;
  onOpenWorkout: () => void;
}

const WEEK_DAYS: { short: string; label: string; mode: DayMode }[] = [
  { short: 'Seg', label: 'Segunda', mode: 'FACULDADE' },
  { short: 'Ter', label: 'Terça', mode: 'FACULDADE' },
  { short: 'Qua', label: 'Quarta', mode: 'FACULDADE' },
  { short: 'Qui', label: 'Quinta', mode: 'PROJETOS' },
  { short: 'Sex', label: 'Sexta', mode: 'PROJETOS' },
  { short: 'Sáb', label: 'Sábado', mode: 'PROJETOS' },
  { short: 'Dom', label: 'Domingo', mode: 'RESET' },
];

export default function WeeklyBlueprintView({
  currentMode,
  settings,
  onApplyModeToToday,
  onStartBlockTimer,
  onOpenWorkout,
}: WeeklyBlueprintViewProps) {
  const [previewLateGym, setPreviewLateGym] = useState(false);

  const modes: DayMode[] = ['FACULDADE', 'PROJETOS', 'RESET'];
  const facInfo = getModeInfo('FACULDADE', settings);
  const projInfo = getModeInfo('PROJETOS', settings);

  return (
    <div className="space-y-10">
      {/* Ritmo Base Banner */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 sm:gap-6">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs font-medium text-zinc-400">Ritmo Base</p>
            <h2 className="text-xl sm:text-2xl font-semibold text-white">Quadro da Semana</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">
              Acordar por volta das <span className="font-mono tabular-nums text-white">{settings.wakeUpTarget}</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              {settings.weeklyGoalsNote || 'Defina o foco principal da sua semana em Rotina ou via Assistente IA.'}
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span className="text-indigo-400">{facInfo.daysLabel}: {facInfo.label}</span>
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              <span className="text-amber-400">{projInfo.daysLabel}: {projInfo.label}</span>
            </p>
          </div>

          <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 sm:gap-2 p-1 bg-white/[0.03] border border-white/[0.06] rounded-xl shrink-0 w-full sm:w-auto self-start lg:self-center">
            <button
              type="button"
              onClick={() => setPreviewLateGym(false)}
              className={cn(
                'px-3 sm:px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-center',
                !previewLateGym ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              )}
            >
              Horário Padrão
            </button>
            <button
              type="button"
              onClick={() => setPreviewLateGym(true)}
              className={cn(
                'px-3 sm:px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-center',
                previewLateGym ? 'bg-white text-black' : 'text-zinc-400 hover:text-white'
              )}
            >
              Treinar Fim da Tarde
            </button>
          </div>
        </div>

        {/* 7-day Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mt-6 pt-6 border-t border-white/[0.06]">
          {WEEK_DAYS.map((d) => {
            const info = getModeInfo(d.mode, settings);
            const isCurrentMode = d.mode === currentMode;
            return (
              <button
                key={d.short}
                type="button"
                onClick={() => onApplyModeToToday(d.mode)}
                className={cn(
                  'p-3 rounded-xl border text-left transition-colors last:col-span-2 sm:last:col-span-1',
                  isCurrentMode
                    ? 'bg-white/[0.06] border-white/20'
                    : 'bg-white/[0.02] border-white/[0.05] hover:border-white/[0.12]'
                )}
              >
                <div className="text-xs font-semibold text-white">{d.short}</div>
                <div className={cn('text-xs mt-1 truncate', info.accentClass)}>
                  {info.label}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3 Modes Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {modes.map((mode) => {
          const info = getModeInfo(mode, settings);
          const blocks = getBlocksForMode(mode, settings);
          const isTodayMode = mode === currentMode;

          return (
            <div
              key={mode}
              className={cn(
                'bg-[#121418] border rounded-2xl p-6 flex flex-col justify-between',
                isTodayMode ? 'border-white/20' : 'border-white/[0.07]'
              )}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className={cn('text-xs font-semibold', info.accentClass)}>{info.daysLabel}</span>
                  {isTodayMode && (
                    <span className="text-xs font-medium text-zinc-300">Ativo hoje</span>
                  )}
                </div>

                <h3 className="text-xl font-semibold text-white">{info.label}</h3>
                <p className="text-sm text-zinc-400 mt-1.5 mb-6">{info.summary}</p>

                <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                  {blocks.length === 0 ? (
                    <div className="py-8 text-center text-xs text-zinc-500">
                      Nenhum bloco configurado para este período ainda.
                    </div>
                  ) : (
                    blocks.map((block) => {
                      const area = AREAS[block.areaId];
                      const timeText =
                        previewLateGym && block.lateGymTime ? block.lateGymTime : block.defaultTime;

                      return (
                        <div key={block.id} className="py-4 space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono tabular-nums text-zinc-300">{timeText}</span>
                            <span className={cn('font-medium', area.accentText)}>{area.name}</span>
                          </div>
                          <div className="text-sm font-medium text-white">{block.title}</div>
                          <p className="text-xs text-zinc-400 leading-relaxed">{block.description}</p>
                          {block.isFlexible ? (
                            <button
                              type="button"
                              onClick={onOpenWorkout}
                              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300 hover:text-emerald-200 transition-colors"
                            >
                              <Dumbbell className="w-3.5 h-3.5" />
                              <span>Ver exercícios do treino</span>
                            </button>
                          ) : block.durationMinutes && !block.isFreeTime ? (
                            <button
                              type="button"
                              onClick={() =>
                                onStartBlockTimer(block.id, block.title, block.areaId, block.durationMinutes!)
                              }
                              className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 hover:text-white transition-colors"
                            >
                              <Clock className="w-3.5 h-3.5" />
                              <span>Iniciar foco ({block.durationMinutes} min)</span>
                            </button>
                          ) : null}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onApplyModeToToday(mode)}
                className={cn(
                  'mt-6 w-full h-10 px-4 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-2',
                  isTodayMode
                    ? 'bg-white/[0.08] text-white hover:bg-white/[0.12]'
                    : 'bg-white text-black hover:bg-zinc-200'
                )}
              >
                <span>{isTodayMode ? 'Ver este modo em Hoje' : 'Aplicar este modo hoje'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </section>

      {/* Regras de Ajuste Rápido */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 lg:p-8">
        <h3 className="text-base font-semibold text-white mb-4">Regras de Ajuste Rápido</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/[0.06]">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Dumbbell className="w-4 h-4 text-emerald-400" />
              <span>Horário flexível de treino</span>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Blocos flexíveis com horário alternativo podem ser movidos para o fim da tarde com um clique no painel{' '}
              <span className="text-zinc-200 font-medium">Hoje</span>.
            </p>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Dia rendeu menos de manhã?</span>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Em vez de estender tarefas até tarde da noite, ative o ajuste rápido para puxar o ponto de parada ao próximo bloco útil.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
