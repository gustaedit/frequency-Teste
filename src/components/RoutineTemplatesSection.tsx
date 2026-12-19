/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Check, Clock, Dumbbell, Layers, Sparkles, ArrowRight, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { AiGeneratedRoutine } from '@/src/types';
import { ROUTINE_TEMPLATES, RoutineTemplate } from '@/src/data/routineTemplates';

interface RoutineTemplatesSectionProps {
  onApplyTemplate: (routine: AiGeneratedRoutine, strategy: 'replace' | 'merge') => void;
  compact?: boolean;
}

export default function RoutineTemplatesSection({
  onApplyTemplate,
  compact = false,
}: RoutineTemplatesSectionProps) {
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [appliedName, setAppliedName] = useState<string | null>(null);

  const selectedTemplate: RoutineTemplate | undefined = ROUTINE_TEMPLATES.find(
    (t) => t.id === selectedTemplateId
  );

  const handleApply = (template: RoutineTemplate, strategy: 'replace' | 'merge') => {
    onApplyTemplate(template.routine, strategy);
    setSelectedTemplateId(null);
    setAppliedName(template.name);
    window.setTimeout(() => {
      setAppliedName((curr) => (curr === template.name ? null : curr));
    }, 2600);
  };

  return (
    <div className={cn('space-y-4', compact && 'text-left')}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className={cn('font-semibold text-white', compact ? 'text-sm' : 'text-lg')}>
            Rotinas prontas
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5">
            Escolha um exemplo para começar rápido e edite horários, hábitos e treinos como quiser.
          </p>
        </div>
        {appliedName && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
            <Check className="w-3.5 h-3.5" />
            <span>{appliedName} aplicada!</span>
          </span>
        )}
      </div>

      <div
        className={cn(
          'grid gap-3',
          compact
            ? 'grid-cols-1 sm:grid-cols-2'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        )}
      >
        {ROUTINE_TEMPLATES.map((template) => {
          const isSelected = selectedTemplateId === template.id;
          const blockCount = template.routine.modes[0]?.blocks.length ?? 0;
          const workoutCount = template.routine.workouts.length;

          return (
            <button
              key={template.id}
              type="button"
              onClick={() =>
                setSelectedTemplateId((curr) => (curr === template.id ? null : template.id))
              }
              className={cn(
                'text-left rounded-xl border p-4 transition-colors flex flex-col justify-between gap-3 group',
                template.isExtra
                  ? isSelected
                    ? 'bg-emerald-500/12 border-emerald-400/50'
                    : 'bg-emerald-500/[0.05] border-emerald-500/25 hover:border-emerald-400/45 hover:bg-emerald-500/[0.08]'
                  : isSelected
                    ? 'bg-white/[0.08] border-white/30'
                    : 'bg-white/[0.025] border-white/[0.08] hover:border-white/20 hover:bg-white/[0.05]'
              )}
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-white group-hover:text-white leading-snug">
                    {template.name}
                  </span>
                  {template.isExtra && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-medium text-emerald-300 shrink-0">
                      <Sparkles className="w-2.5 h-2.5" />
                      Extra
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed line-clamp-2">
                  {template.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-[11px] text-zinc-400 font-mono tabular-nums">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-zinc-500" />
                    {template.routine.wakeUpTarget}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-zinc-500" />
                    {blockCount} blocos
                  </span>
                  {workoutCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-emerald-300/90">
                      <Dumbbell className="w-3 h-3" />
                      {workoutCount} treinos
                    </span>
                  )}
                </div>
                <ArrowRight
                  className={cn(
                    'w-3.5 h-3.5 transition-transform',
                    isSelected
                      ? 'text-white translate-x-0.5'
                      : 'text-zinc-500 group-hover:text-zinc-200 group-hover:translate-x-0.5'
                  )}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Inline Preview & Confirmation */}
      {selectedTemplate && (
        <div className="rounded-xl border border-white/[0.12] bg-[#171A20] p-4 sm:p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-semibold text-white">{selectedTemplate.name}</h4>
                {selectedTemplate.isExtra && (
                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    Extra
                  </span>
                )}
              </div>
              <p className="text-xs text-zinc-400">{selectedTemplate.subtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedTemplateId(null)}
              aria-label="Fechar prévia"
              className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-white/[0.025] border border-white/[0.06] rounded-lg p-3 space-y-1.5">
              <div className="text-[11px] font-medium text-zinc-400">
                Exemplo de dia ({selectedTemplate.routine.modes[0]?.label})
              </div>
              <ul className="space-y-1">
                {(selectedTemplate.routine.modes[0]?.blocks || []).map((b, i) => (
                  <li key={i} className="flex items-baseline gap-2 text-zinc-300">
                    <span className="font-mono text-[10px] text-zinc-500 shrink-0 tabular-nums">
                      {b.defaultTime}
                    </span>
                    <span className="truncate">{b.title}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white/[0.025] border border-white/[0.06] rounded-lg p-3 space-y-2">
              <div>
                <div className="text-[11px] font-medium text-zinc-400 mb-1">
                  Hábitos incluídos ({selectedTemplate.routine.habits.length})
                </div>
                <p className="text-zinc-300 leading-relaxed">
                  {selectedTemplate.routine.habits.map((h) => h.title).join(' · ')}
                </p>
              </div>
              {selectedTemplate.routine.workouts.length > 0 && (
                <div className="pt-2 border-t border-white/[0.06]">
                  <div className="text-[11px] font-medium text-emerald-400 mb-1">
                    Ciclo de treinos ({selectedTemplate.routine.workouts.length})
                  </div>
                  <p className="text-zinc-300">
                    {selectedTemplate.routine.workouts.map((w) => w.name).join(' → ')}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-2 pt-1">
            {!compact && (
              <button
                type="button"
                onClick={() => handleApply(selectedTemplate, 'merge')}
                className="h-9 px-3.5 bg-white/[0.06] border border-white/[0.12] rounded-xl text-xs font-medium text-zinc-200 hover:bg-white/[0.12] hover:text-white transition-colors"
              >
                Mesclar com a atual
              </button>
            )}
            <button
              type="button"
              onClick={() => handleApply(selectedTemplate, 'replace')}
              className="h-9 px-4 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Aplicar esta rotina</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
