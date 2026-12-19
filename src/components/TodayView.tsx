/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Check,
  Play,
  Pause,
  Dumbbell,
  ArrowRight,
  Trash2,
  Plus,
  Flame,
  Moon,
  ChevronRight,
  Pencil,
  Wand2,
  LayoutTemplate,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  RotateCcw,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import {
  AiGeneratedRoutine,
  AppState,
  AreaId,
  ClockPosition,
  DailyRecord,
  DashboardLayoutConfig,
  DayMode,
  Habit,
  OneTimeTask,
  ScheduleBlock,
  TodaySectionId,
} from '@/src/types';
import {
  AREAS,
  DEFAULT_DASHBOARD_LAYOUT,
  getModeInfo,
  getBlocksForMode,
  getWorkoutPlanForName,
  calculateDayScore,
  calculateStreak,
  normalizeDashboardLayout,
} from '@/src/data/defaultRoutine';
import Heatmap from './Heatmap';
import FocusTimerPanel, { ActiveTimerSession } from './FocusTimerPanel';
import RoutineTemplatesSection from './RoutineTemplatesSection';

interface TodayViewProps {
  state: AppState;
  todayStr: string;
  todayRecord: DailyRecord;
  yesterdayFocusNote?: string;
  activeMode: DayMode;
  timerSession: ActiveTimerSession;
  onSetModeOverride: (mode: DayMode) => void;
  onToggleLateGym: () => void;
  onToggleMorningLowEnergy: () => void;
  onToggleBlockComplete: (block: ScheduleBlock) => void;
  onToggleBlockPulled: (blockId: string) => void;
  onAddScheduleBlock: (mode: DayMode, block: Omit<ScheduleBlock, 'id' | 'mode'>) => void;
  onUpdateScheduleBlock: (mode: DayMode, blockId: string, patch: Partial<ScheduleBlock>) => void;
  onDeleteScheduleBlock: (mode: DayMode, blockId: string) => void;
  onToggleHabit: (habitId: string) => void;
  onEditHabit: (habit: Habit) => void;
  onRemoveHabit: (habitId: string) => void;
  onToggleOneTimeTask: (taskId: string) => void;
  onEditOneTimeTask: (task: OneTimeTask) => void;
  onDeleteOneTimeTask: (taskId: string) => void;
  onAdvanceGymCycle: () => void;
  onOpenWorkout: () => void;
  onUpdateTomorrowNote: (note: string) => void;
  onStartTimer: (
    sourceId: string,
    sourceType: 'block' | 'habit' | 'task' | 'preset',
    title: string,
    areaId: AreaId,
    minutes: number
  ) => void;
  onTogglePlayTimer: () => void;
  onResetTimer: () => void;
  onCompleteTimerSession: () => void;
  onOpenNewTaskModal: () => void;
  onOpenNewHabitModal: () => void;
  onOpenAiAssistant: () => void;
  onNavigateTab: (tab: 'hoje' | 'semana' | 'historico' | 'rotina') => void;
  onUpdateLayout: (layout: DashboardLayoutConfig) => void;
  onApplyRoutineTemplate: (routine: AiGeneratedRoutine, strategy: 'replace' | 'merge') => void;
  onQuickCreateTask: (payload: {
    title: string;
    areaId: AreaId;
    dueLabel?: string;
  }) => void;
  onClearCompletedTasks: () => void;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onAdjustTimerMinutes: (deltaMinutes: number) => void;
}

const SECTION_META: Record<TodaySectionId, { label: string; description: string }> = {
  summary: {
    label: 'Resumo e Matriz',
    description: 'Sequência de dias, progresso de hoje e gráfico anual',
  },
  blocks: {
    label: 'Blocos do Dia',
    description: 'Seletor de ciclo, ajustes rápidos e horários do dia',
  },
  habits: {
    label: 'Hábitos do Dia',
    description: 'Checklist diário recorrente e foco de amanhã',
  },
  tasks: {
    label: 'Tarefas Pontuais',
    description: 'Demandas avulsas fora dos blocos fixos',
  },
};

const CLOCK_POSITION_OPTIONS: {
  id: ClockPosition;
  label: string;
  hint: string;
}[] = [
  { id: 'top', label: 'Acima', hint: 'Topo em todas as telas' },
  { id: 'bottom', label: 'Abaixo', hint: 'Final em todas as telas' },
  { id: 'left', label: 'Esquerda', hint: 'Lateral esq. no PC' },
  { id: 'right', label: 'Direita', hint: 'Lateral dir. no PC' },
];

function formatMiniCountdown(totalSecs: number): string {
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export default function TodayView({
  state,
  todayStr,
  todayRecord,
  yesterdayFocusNote,
  activeMode,
  timerSession,
  onSetModeOverride,
  onToggleLateGym,
  onToggleMorningLowEnergy,
  onToggleBlockComplete,
  onToggleBlockPulled,
  onAddScheduleBlock,
  onUpdateScheduleBlock,
  onDeleteScheduleBlock,
  onToggleHabit,
  onEditHabit,
  onRemoveHabit,
  onToggleOneTimeTask,
  onEditOneTimeTask,
  onDeleteOneTimeTask,
  onAdvanceGymCycle,
  onOpenWorkout,
  onUpdateTomorrowNote,
  onStartTimer,
  onTogglePlayTimer,
  onResetTimer,
  onCompleteTimerSession,
  onOpenNewTaskModal,
  onOpenNewHabitModal,
  onOpenAiAssistant,
  onNavigateTab,
  onUpdateLayout,
  onApplyRoutineTemplate,
  onQuickCreateTask,
  onClearCompletedTasks,
  soundEnabled,
  onToggleSound,
  onAdjustTimerMinutes,
}: TodayViewProps) {
  const todayDate = new Date();
  const timerAsideRef = useRef<HTMLElement>(null);
  const [isLayoutPanelOpen, setIsLayoutPanelOpen] = useState(false);
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const [quickTaskArea, setQuickTaskArea] = useState<AreaId>('rotina');

  const layout = useMemo(
    () => normalizeDashboardLayout(state.settings.dashboardLayout),
    [state.settings.dashboardLayout]
  );

  const modeInfo = getModeInfo(activeMode, state.settings);
  const streak = useMemo(
    () => calculateStreak(state.recordsByDate, state.habits.length),
    [state.recordsByDate, state.habits.length]
  );

  const todayScorePct = Math.round(
    calculateDayScore(todayRecord, state.habits.length) * 100
  );

  const handleSetClockPosition = (clockPosition: ClockPosition) => {
    onUpdateLayout({
      ...layout,
      clockPosition,
    });
  };

  const handleMoveSection = (sectionId: TodaySectionId, direction: -1 | 1) => {
    const idx = layout.sectionOrder.indexOf(sectionId);
    const targetIdx = idx + direction;
    if (idx === -1 || targetIdx < 0 || targetIdx >= layout.sectionOrder.length) return;
    const nextOrder = [...layout.sectionOrder];
    const [moved] = nextOrder.splice(idx, 1);
    nextOrder.splice(targetIdx, 0, moved);
    onUpdateLayout({
      ...layout,
      sectionOrder: nextOrder,
    });
  };

  const handleToggleSectionVisibility = (sectionId: TodaySectionId) => {
    const isHidden = layout.hiddenSections.includes(sectionId);
    if (!isHidden) {
      const remainingVisible = layout.sectionOrder.filter(
        (id) => id !== sectionId && !layout.hiddenSections.includes(id)
      );
      if (remainingVisible.length === 0) return;
    }
    const nextHidden = isHidden
      ? layout.hiddenSections.filter((id) => id !== sectionId)
      : [...layout.hiddenSections, sectionId];
    onUpdateLayout({
      ...layout,
      hiddenSections: nextHidden,
    });
  };

  const handleResetLayout = () => {
    onUpdateLayout({
      ...DEFAULT_DASHBOARD_LAYOUT,
      sectionOrder: [...DEFAULT_DASHBOARD_LAYOUT.sectionOrder],
      hiddenSections: [...DEFAULT_DASHBOARD_LAYOUT.hiddenSections],
    });
  };

  const triggerActivityTimer = (
    sourceId: string,
    sourceType: 'block' | 'habit' | 'task',
    title: string,
    areaId: AreaId,
    minutes: number
  ) => {
    onStartTimer(sourceId, sourceType, title, areaId, minutes);
    if (layout.clockPosition === 'bottom') return;
    window.requestAnimationFrame(() => {
      const el = timerAsideRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < 64 || rect.bottom > window.innerHeight) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  // Block editing/adding state
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [editBlockTime, setEditBlockTime] = useState('');
  const [editBlockTitle, setEditBlockTitle] = useState('');
  const [editBlockDesc, setEditBlockDesc] = useState('');
  const [editBlockArea, setEditBlockArea] = useState<AreaId>('rotina');
  const [editBlockDuration, setEditBlockDuration] = useState('');

  const [showAddBlock, setShowAddBlock] = useState(false);
  const [newBlockTime, setNewBlockTime] = useState('18:00 – 19:00');
  const [newBlockTitle, setNewBlockTitle] = useState('');
  const [newBlockDesc, setNewBlockDesc] = useState('');
  const [newBlockArea, setNewBlockArea] = useState<AreaId>('projetos');
  const [newBlockDuration, setNewBlockDuration] = useState('60');

  const orderedBlocks = useMemo(() => {
    const base = [...getBlocksForMode(activeMode, state.settings)];
    if (!todayRecord.lateGymMode || activeMode === 'RESET') return base;

    const gymIdx = base.findIndex((b) => b.isFlexible);
    const afternoonIdx = base.findIndex((b) => b.periodLabel.includes('Tarde'));
    if (gymIdx !== -1 && afternoonIdx !== -1 && gymIdx < afternoonIdx) {
      const next = [...base];
      const [gymBlock] = next.splice(gymIdx, 1);
      const updatedAfternoonIdx = next.findIndex((b) => b.periodLabel.includes('Tarde'));
      next.splice(updatedAfternoonIdx + 1, 0, gymBlock);
      return next;
    }
    return base;
  }, [activeMode, todayRecord.lateGymMode, state.settings]);

  const hasGymCycle = state.settings.gymCycle.length > 0;
  const currentGymWorkoutName = hasGymCycle
    ? state.settings.gymCycle[state.settings.gymCycleIndex % state.settings.gymCycle.length]
    : 'Definir treino';

  const currentWorkoutPlan = getWorkoutPlanForName(currentGymWorkoutName, state.settings);
  const exercisesDoneCount = currentWorkoutPlan.exercises.filter((ex) =>
    todayRecord.completedExerciseIds.includes(ex.id)
  ).length;
  const exercisesTotalCount = currentWorkoutPlan.exercises.length;

  const completedHabitsCount = todayRecord.completedHabitIds.length;
  const totalHabitsCount = state.habits.length;
  const hasLateGymBlock = orderedBlocks.some((b) => b.isFlexible && Boolean(b.lateGymTime));
  const isFirstTimeClean =
    orderedBlocks.length === 0 && state.habits.length === 0 && state.oneTimeTasks.length === 0;
  const tomorrowHabit = state.habits.find(
    (h) => h.id === 'h-tomorrow' || h.title.toLowerCase().includes('amanhã')
  );

  const startEditBlock = (block: ScheduleBlock) => {
    setEditingBlockId(block.id);
    setEditBlockTime(block.defaultTime);
    setEditBlockTitle(block.title);
    setEditBlockDesc(block.description);
    setEditBlockArea(block.areaId);
    setEditBlockDuration(block.durationMinutes ? String(block.durationMinutes) : '');
  };

  const handleSaveBlockEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBlockId || !editBlockTitle.trim()) return;
    const mins = parseInt(editBlockDuration, 10);
    onUpdateScheduleBlock(activeMode, editingBlockId, {
      defaultTime: editBlockTime.trim() || 'Flexível',
      title: editBlockTitle.trim(),
      description: editBlockDesc.trim(),
      areaId: editBlockArea,
      durationMinutes: !isNaN(mins) && mins > 0 ? mins : undefined,
    });
    setEditingBlockId(null);
  };

  const handleCreateBlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBlockTitle.trim()) return;
    const mins = parseInt(newBlockDuration, 10);
    onAddScheduleBlock(activeMode, {
      periodLabel: 'Bloco extra',
      defaultTime: newBlockTime.trim() || 'Flexível',
      title: newBlockTitle.trim(),
      description: newBlockDesc.trim() || 'Bloco personalizado adicionado à rotina.',
      areaId: newBlockArea,
      durationMinutes: !isNaN(mins) && mins > 0 ? mins : undefined,
    });
    setNewBlockTitle('');
    setNewBlockDesc('');
    setShowAddBlock(false);
  };

  const visibleSections = layout.sectionOrder.filter(
    (id) => !layout.hiddenSections.includes(id)
  );
  const visibleCount = visibleSections.length;
  const isStackedLayout = layout.clockPosition === 'top' || layout.clockPosition === 'bottom';
  const isDefaultLayout =
    layout.clockPosition === DEFAULT_DASHBOARD_LAYOUT.clockPosition &&
    layout.hiddenSections.length === 0 &&
    layout.sectionOrder.every((id, i) => id === DEFAULT_DASHBOARD_LAYOUT.sectionOrder[i]);

  const renderSection = (sectionId: TodaySectionId) => {
    if (sectionId === 'summary') {
      return (
        <section
          key="summary"
          className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-6 space-y-5"
        >
          <div className="flex flex-col gap-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span className="capitalize">
                  {format(todayDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
                </span>
                <span aria-hidden="true">·</span>
                <span className={cn('font-medium', modeInfo.accentClass)}>
                  {modeInfo.label} ({modeInfo.daysLabel})
                </span>
                <span aria-hidden="true">·</span>
                <span>Acordar ~{state.settings.wakeUpTarget}</span>
              </div>
              <h1 className="text-2xl lg:text-3xl font-semibold text-white tracking-tight text-balance">
                {isFirstTimeClean ? 'Sua rotina começa do zero, no seu ritmo.' : modeInfo.summary}
              </h1>

              {isFirstTimeClean && (
                <div className="pt-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onOpenAiAssistant}
                    className="h-9 px-4 bg-indigo-500/15 border border-indigo-400/30 text-indigo-200 hover:bg-indigo-500/25 hover:text-white rounded-xl text-xs font-semibold transition-colors inline-flex items-center gap-1.5"
                  >
                    <Wand2 className="w-3.5 h-3.5 text-indigo-300" />
                    <span>Gerar rotina com Assistente IA</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenNewHabitModal}
                    className="h-9 px-3.5 bg-white/[0.06] border border-white/[0.1] text-white hover:bg-white/[0.12] rounded-xl text-xs font-medium transition-colors inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Criar primeiro hábito</span>
                  </button>
                </div>
              )}

              {yesterdayFocusNote && (
                <p className="text-xs text-zinc-300 pt-1">
                  <span className="text-zinc-400">Foco definido ontem para hoje:</span>{' '}
                  <span className="text-white font-medium">{yesterdayFocusNote}</span>
                </p>
              )}
            </div>

            {/* Real KPI Strip */}
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 shrink-0">
              <div>
                <div className="flex items-center gap-1.5 text-amber-400">
                  <Flame className="w-4 h-4 fill-current" />
                  <span className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-white">
                    {streak}
                  </span>
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">dias seguidos</div>
              </div>

              <div className="w-px h-8 sm:h-9 bg-white/[0.08]" />

              <div>
                <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-white">
                  {todayScorePct}%
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">hoje concluído</div>
              </div>

              <div className="w-px h-8 sm:h-9 bg-white/[0.08]" />

              <div>
                <div className="text-xl sm:text-2xl font-semibold font-mono tabular-nums text-white">
                  {completedHabitsCount}/{totalHabitsCount}
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">hábitos</div>
              </div>
            </div>
          </div>

          {/* Heatmap Preview */}
          <div className="pt-5 border-t border-white/[0.06]">
            <div className="flex items-center justify-between gap-4 mb-3">
              <span className="text-xs font-medium text-zinc-400">Matriz de Consistência</span>
              <button
                type="button"
                onClick={() => onNavigateTab('historico')}
                className="text-xs text-zinc-400 hover:text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Ver histórico</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <Heatmap
              recordsByDate={state.recordsByDate}
              totalHabits={state.habits.length}
              selectedDate={todayStr}
              weeks={26}
            />
          </div>
        </section>
      );
    }

    if (sectionId === 'blocks') {
      return (
        <div key="blocks" className="space-y-4">
          {/* Toolbar: Mode Switcher + Ajustes Rápidos de Horário */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-1 p-1 bg-[#121418] border border-white/[0.07] rounded-xl self-start max-w-full overflow-x-auto scrollbar-hide">
              {(['FACULDADE', 'PROJETOS', 'RESET'] as DayMode[]).map((mode) => {
                const active = activeMode === mode;
                const info = getModeInfo(mode, state.settings);
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onSetModeOverride(mode)}
                    className={cn(
                      'px-3 sm:px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0',
                      active
                        ? 'bg-white text-black font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    )}
                  >
                    {info.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeMode !== 'RESET' && hasLateGymBlock && (
                <button
                  type="button"
                  onClick={onToggleLateGym}
                  aria-pressed={todayRecord.lateGymMode}
                  className={cn(
                    'h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap',
                    todayRecord.lateGymMode
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#121418] border-white/[0.07] text-zinc-300 hover:border-white/20'
                  )}
                >
                  <Dumbbell className="w-3.5 h-3.5" />
                  <span>Treinar no fim da tarde</span>
                </button>
              )}

              {activeMode !== 'RESET' && orderedBlocks.length > 0 && (
                <button
                  type="button"
                  onClick={onToggleMorningLowEnergy}
                  aria-pressed={todayRecord.morningLowEnergy}
                  className={cn(
                    'h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap',
                    todayRecord.morningLowEnergy
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                      : 'bg-[#121418] border-white/[0.07] text-zinc-300 hover:border-white/20'
                  )}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>Manhã rendeu menos</span>
                </button>
              )}
            </div>
          </div>

          {todayRecord.morningLowEnergy && (
            <div className="bg-[#121418] border border-amber-500/25 rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-zinc-300 leading-relaxed">
                <span className="font-semibold text-amber-300">Ajuste de ritmo ativo:</span> não estenda o estudo ou projeto
                após <span className="font-mono text-white">17:30</span>. Use &ldquo;Puxar ponto de parada&rdquo; no bloco
                que ficou pendente e siga para o próximo bloco útil.
              </p>
            </div>
          )}

          {/* Blocos do Dia */}
          <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-white">Blocos do Dia</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Sincronizados automaticamente com seus hábitos e timer de foco
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono tabular-nums text-zinc-400">
                  {todayRecord.completedBlockIds.length}/{orderedBlocks.length}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddBlock((v) => !v)}
                  className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Bloco</span>
                </button>
              </div>
            </div>

            {showAddBlock && (
              <form
                onSubmit={handleCreateBlock}
                className="mb-4 p-4 rounded-xl bg-white/[0.03] border border-white/[0.08] space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={newBlockTime}
                    onChange={(e) => setNewBlockTime(e.target.value)}
                    placeholder="Horário (ex: 18:00 – 19:00)"
                    className="sm:col-span-4 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                  />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={newBlockTitle}
                    onChange={(e) => setNewBlockTitle(e.target.value)}
                    placeholder="Título do bloco"
                    className="sm:col-span-5 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white"
                  />
                  <select
                    value={newBlockArea}
                    onChange={(e) => setNewBlockArea(e.target.value as AreaId)}
                    className="sm:col-span-3 h-9 px-2.5 bg-[#171A20] border border-white/[0.08] rounded-lg text-xs text-white"
                  >
                    {Object.values(AREAS).map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={newBlockDesc}
                    onChange={(e) => setNewBlockDesc(e.target.value)}
                    placeholder="Descrição rápida (opcional)"
                    className="sm:col-span-7 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs text-white"
                  />
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={newBlockDuration}
                    onChange={(e) => setNewBlockDuration(e.target.value)}
                    placeholder="Min"
                    className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-lg text-xs font-mono text-white"
                  />
                  <div className="sm:col-span-3 flex gap-1.5 justify-end">
                    <button
                      type="submit"
                      className="h-9 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200"
                    >
                      Adicionar
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddBlock(false)}
                      className="h-9 px-2 text-xs text-zinc-400 hover:text-white"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {orderedBlocks.length === 0 ? (
                <div className="py-6 space-y-5">
                  <div className="text-center space-y-2.5">
                    <p className="text-sm text-zinc-400">
                      Nenhum bloco de horário configurado para {modeInfo.label}.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => setShowAddBlock(true)}
                        className="text-xs font-medium text-white underline underline-offset-4 hover:text-zinc-300"
                      >
                        Adicionar bloco manual
                      </button>
                      <span className="text-zinc-600 text-xs" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={onOpenAiAssistant}
                        className="text-xs font-medium text-indigo-300 underline underline-offset-4 hover:text-indigo-200"
                      >
                        Gerar com Assistente IA
                      </button>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-white/[0.06]">
                    <RoutineTemplatesSection
                      onApplyTemplate={onApplyRoutineTemplate}
                      compact
                    />
                  </div>
                </div>
              ) : (
                orderedBlocks.map((block) => {
                const area = AREAS[block.areaId];
                const isCompleted = todayRecord.completedBlockIds.includes(block.id);
                const isPulled = todayRecord.pulledBlockIds.includes(block.id);
                const isActiveInTimer =
                  timerSession.sourceId === block.id ||
                  (block.linkedHabitId && timerSession.sourceId === block.linkedHabitId);
                const displayTime =
                  todayRecord.lateGymMode && block.lateGymTime
                    ? block.lateGymTime
                    : block.defaultTime;

                if (editingBlockId === block.id) {
                  return (
                    <form
                      key={block.id}
                      onSubmit={handleSaveBlockEdit}
                      className="py-4 space-y-2.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input
                          type="text"
                          value={editBlockTime}
                          onChange={(e) => setEditBlockTime(e.target.value)}
                          className="sm:col-span-4 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs font-mono text-white"
                        />
                        <input
                          type="text"
                          required
                          autoFocus
                          value={editBlockTitle}
                          onChange={(e) => setEditBlockTitle(e.target.value)}
                          className="sm:col-span-5 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs text-white"
                        />
                        <select
                          value={editBlockArea}
                          onChange={(e) => setEditBlockArea(e.target.value as AreaId)}
                          className="sm:col-span-3 h-9 px-2.5 bg-[#171A20] border border-white/[0.12] rounded-lg text-xs text-white"
                        >
                          {Object.values(AREAS).map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={editBlockDesc}
                          onChange={(e) => setEditBlockDesc(e.target.value)}
                          className="sm:col-span-7 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs text-white"
                        />
                        <input
                          type="number"
                          min={0}
                          max={300}
                          value={editBlockDuration}
                          onChange={(e) => setEditBlockDuration(e.target.value)}
                          placeholder="Min"
                          className="sm:col-span-2 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs font-mono text-white"
                        />
                        <div className="sm:col-span-3 flex gap-1.5 justify-end">
                          <button
                            type="submit"
                            className="h-9 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingBlockId(null)}
                            className="h-9 px-2 text-xs text-zinc-400 hover:text-white"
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
                    key={block.id}
                    className={cn(
                      'py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 transition-opacity',
                      (isCompleted || isPulled) && 'opacity-55'
                    )}
                  >
                    <div className="min-w-0 w-full flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono tabular-nums text-zinc-300 font-medium">
                          {displayTime}
                        </span>
                        <span className="text-zinc-600" aria-hidden="true">·</span>
                        <span className={cn('font-medium', area.accentText)}>{area.name}</span>
                        <span className="text-zinc-600" aria-hidden="true">·</span>
                        <span className="text-zinc-400">{block.periodLabel}</span>
                        {isActiveInTimer && timerSession.isRunning && (
                          <>
                            <span className="text-zinc-600" aria-hidden="true">·</span>
                            <span className="text-white font-medium">Em foco agora</span>
                          </>
                        )}
                        {isPulled && (
                          <>
                            <span className="text-zinc-600" aria-hidden="true">·</span>
                            <span className="text-amber-300 font-medium">Puxado p/ próximo bloco</span>
                          </>
                        )}
                      </div>

                      {block.isFlexible ? (
                        <button
                          type="button"
                          onClick={onOpenWorkout}
                          className="group text-left block w-full"
                        >
                          <h3
                            className={cn(
                              'text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors inline-flex items-center gap-1.5',
                              isCompleted && 'line-through text-zinc-400'
                            )}
                          >
                            <span>{block.title}</span>
                            <ChevronRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-emerald-300 transition-colors" />
                          </h3>
                        </button>
                      ) : (
                        <h3
                          className={cn(
                            'text-sm font-semibold text-white',
                            isCompleted && 'line-through text-zinc-400'
                          )}
                        >
                          {block.title}
                        </h3>
                      )}

                      <p className="text-xs text-zinc-400 leading-relaxed">{block.description}</p>

                      {block.isFlexible && (
                        <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                          <button
                            type="button"
                            onClick={onOpenWorkout}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 hover:bg-emerald-500/20 transition-colors font-medium"
                          >
                            <Dumbbell className="w-3.5 h-3.5" />
                            <span>
                              Ver exercícios: {currentGymWorkoutName} ({exercisesDoneCount}/{exercisesTotalCount})
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={onAdvanceGymCycle}
                            className="text-zinc-400 hover:text-white underline underline-offset-2 transition-colors"
                          >
                            Trocar treino
                          </button>
                        </div>
                      )}

                      {!isCompleted && todayRecord.morningLowEnergy && !block.isFreeTime && (
                        <div className="pt-1.5 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onToggleBlockPulled(block.id)}
                            className="text-xs text-amber-300 hover:text-amber-200 transition-colors"
                          >
                            {isPulled ? 'Restaurar bloco' : 'Puxar ponto de parada'}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-1 shrink-0 w-full sm:w-auto pt-1 sm:pt-0 sm:mt-0.5">
                      {!isCompleted && (
                        isActiveInTimer ? (
                          <button
                            type="button"
                            onClick={onTogglePlayTimer}
                            aria-label={
                              timerSession.isRunning
                                ? `Pausar timer de ${block.title}`
                                : `Retomar timer de ${block.title}`
                            }
                            className="h-8 px-2.5 rounded-lg bg-white text-black text-xs font-mono tabular-nums font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 shrink-0 mr-0.5"
                          >
                            {timerSession.isRunning ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                            <span>{formatMiniCountdown(timerSession.remainingSeconds)}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              triggerActivityTimer(
                                block.id,
                                'block',
                                block.title,
                                block.areaId,
                                block.durationMinutes ||
                                  (block.isFlexible
                                    ? currentWorkoutPlan.estimatedMinutes || 45
                                    : 25)
                              )
                            }
                            aria-label={`Iniciar timer para ${block.title}`}
                            title="Iniciar timer desta atividade"
                            className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.06] text-xs font-mono tabular-nums text-zinc-300 hover:text-white transition-colors inline-flex items-center gap-1.5 shrink-0 mr-0.5"
                          >
                            <Play className="w-3 h-3" />
                            <span>
                              {block.durationMinutes ||
                                (block.isFlexible
                                  ? currentWorkoutPlan.estimatedMinutes || 45
                                  : 25)}
                              m
                            </span>
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => startEditBlock(block)}
                        aria-label={`Editar bloco ${block.title}`}
                        className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteScheduleBlock(activeMode, block.id)}
                        aria-label={`Excluir bloco ${block.title}`}
                        className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBlockComplete(block)}
                        aria-label={isCompleted ? `Desmarcar ${block.title}` : `Concluir ${block.title}`}
                        className={cn(
                          'w-9 h-9 rounded-full border flex items-center justify-center transition-colors ml-1',
                          isCompleted
                            ? 'bg-white border-white text-black'
                            : 'border-white/15 hover:border-white/40 text-white'
                        )}
                      >
                        {isCompleted ? <Check className="w-4 h-4" /> : null}
                      </button>
                    </div>
                  </div>
                );
              })
              )}
            </div>
          </section>
        </div>
      );
    }

    if (sectionId === 'habits') {
      return (
          <section key="habits" className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-white">Hábitos do Dia</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Reinicia todo dia às 00:00 preservando seu histórico na matriz
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs font-mono tabular-nums text-zinc-300">
                  {completedHabitsCount}/{totalHabitsCount}
                </span>
                <button
                  type="button"
                  onClick={onOpenNewHabitModal}
                  className="h-8 px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white transition-colors inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Hábito</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
              {state.habits.length === 0 ? (
                <div className="py-7 text-center space-y-2.5">
                  <p className="text-sm text-zinc-400">Nenhum hábito diário configurado ainda.</p>
                  <button
                    type="button"
                    onClick={onOpenNewHabitModal}
                    className="text-xs font-medium text-white underline underline-offset-4 hover:text-zinc-300"
                  >
                    Adicionar primeiro hábito
                  </button>
                </div>
              ) : (
                state.habits.map((habit) => {
                const done = todayRecord.completedHabitIds.includes(habit.id);
                const area = AREAS[habit.areaId];
                const isHabitActiveInTimer =
                  timerSession.sourceId === habit.id ||
                  orderedBlocks.some(
                    (b) => b.linkedHabitId === habit.id && timerSession.sourceId === b.id
                  );
                const habitTimerMins =
                  habit.durationMinutes ||
                  (habit.isGym ? currentWorkoutPlan.estimatedMinutes || 45 : 25);
                return (
                  <div key={habit.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleHabit(habit.id)}
                      className="flex items-start sm:items-center gap-3 sm:gap-3.5 text-left min-w-0 w-full flex-1 group"
                    >
                      <span
                        className={cn(
                          'w-6 h-6 mt-0.5 sm:mt-0 rounded-lg border flex items-center justify-center transition-colors shrink-0',
                          done
                            ? 'bg-white border-white text-black'
                            : 'border-white/20 group-hover:border-white/40 text-transparent'
                        )}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div
                          className={cn(
                            'text-sm font-medium transition-colors break-words sm:truncate',
                            done ? 'line-through text-zinc-500' : 'text-zinc-100'
                          )}
                        >
                          {habit.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mt-0.5">
                          <span className={area.accentText}>{area.name}</span>
                          {habit.durationMinutes ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{habit.durationMinutes} min</span>
                            </>
                          ) : null}
                          {habit.isGym ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-emerald-300 truncate">
                                {currentGymWorkoutName} ({exercisesDoneCount}/{exercisesTotalCount})
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </button>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0 w-full sm:w-auto pl-9 sm:pl-0">
                      {habit.isGym && (
                        <button
                          type="button"
                          onClick={onOpenWorkout}
                          className="h-8 px-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition-colors whitespace-nowrap"
                        >
                          Ver treino
                        </button>
                      )}
                      {!done && (
                        isHabitActiveInTimer ? (
                          <button
                            type="button"
                            onClick={onTogglePlayTimer}
                            aria-label={
                              timerSession.isRunning
                                ? `Pausar timer de ${habit.title}`
                                : `Retomar timer de ${habit.title}`
                            }
                            className="h-8 px-2.5 rounded-lg bg-white text-black text-xs font-mono tabular-nums font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5 shrink-0"
                          >
                            {timerSession.isRunning ? (
                              <Pause className="w-3 h-3" />
                            ) : (
                              <Play className="w-3 h-3" />
                            )}
                            <span>{formatMiniCountdown(timerSession.remainingSeconds)}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              triggerActivityTimer(
                                habit.id,
                                'habit',
                                habit.title,
                                habit.areaId,
                                habitTimerMins
                              )
                            }
                            aria-label={`Iniciar timer para ${habit.title}`}
                            title="Iniciar timer deste hábito"
                            className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.06] text-xs font-mono tabular-nums text-zinc-300 hover:text-white transition-colors inline-flex items-center gap-1.5 shrink-0"
                          >
                            <Play className="w-3 h-3" />
                            <span>{habitTimerMins}m</span>
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        onClick={() => onEditHabit(habit)}
                        aria-label={`Editar ${habit.title}`}
                        className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveHabit(habit.id)}
                        aria-label={`Excluir ${habit.title}`}
                        className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
              )}
            </div>

            {/* Foco de Amanhã */}
            <div className="mt-5 pt-5 border-t border-white/[0.06] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="tomorrow-focus-note" className="text-xs font-medium text-zinc-300">
                  Foco de Amanhã
                </label>
                <span className="text-xs text-zinc-500">Aparece no seu painel amanhã</span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="tomorrow-focus-note"
                  type="text"
                  value={todayRecord.tomorrowFocusNote}
                  onChange={(e) => onUpdateTomorrowNote(e.target.value)}
                  placeholder="Qual é a principal prioridade para amanhã?"
                  className="flex-1 h-10 px-3.5 bg-white/[0.04] border border-white/[0.08] rounded-xl text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                />
                {todayRecord.tomorrowFocusNote.trim() &&
                  tomorrowHabit &&
                  !todayRecord.completedHabitIds.includes(tomorrowHabit.id) && (
                    <button
                      type="button"
                      onClick={() => onToggleHabit(tomorrowHabit.id)}
                      className="h-10 px-3.5 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0"
                    >
                      Concluir hábito
                    </button>
                  )}
              </div>
            </div>
          </section>
      );
    }

    if (sectionId === 'tasks') {
      const completedTasksCount = state.oneTimeTasks.filter((t) => t.completed).length;
      const sortedTasks = [...state.oneTimeTasks].sort((a, b) => {
        if (a.completed === b.completed) return 0;
        return a.completed ? 1 : -1;
      });

      const handleQuickTaskSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const title = quickTaskTitle.trim();
        if (!title) return;
        onQuickCreateTask({ title, areaId: quickTaskArea, dueLabel: 'Hoje' });
        setQuickTaskTitle('');
      };

      return (
          <section key="tasks" className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-white">Tarefas Pontuais</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Demandas específicas fora dos blocos fixos
                </p>
              </div>
              <div className="flex items-center gap-2">
                {completedTasksCount > 0 && (
                  <button
                    type="button"
                    onClick={onClearCompletedTasks}
                    className="h-8 px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-[11px] font-medium text-zinc-400 hover:text-white transition-colors whitespace-nowrap"
                  >
                    Limpar concluídas ({completedTasksCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenNewTaskModal}
                  className="h-8 px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Detalhada</span>
                </button>
              </div>
            </div>

            {/* Inline Quick-Add Bar */}
            <form onSubmit={handleQuickTaskSubmit} className="flex flex-col sm:flex-row gap-2 mb-4">
              <input
                type="text"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder="Adicionar rápido... (pressione Enter)"
                className="flex-1 h-9 px-3 bg-white/[0.04] border border-white/[0.08] rounded-xl text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
              />
              <div className="flex gap-2">
                <select
                  value={quickTaskArea}
                  onChange={(e) => setQuickTaskArea(e.target.value as AreaId)}
                  aria-label="Área da tarefa rápida"
                  className="flex-1 sm:flex-none h-9 px-2.5 bg-[#171A20] border border-white/[0.08] rounded-xl text-xs text-zinc-200 focus:outline-none focus:border-white/25"
                >
                  {Object.values(AREAS).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={!quickTaskTitle.trim()}
                  className="h-9 px-3.5 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 disabled:opacity-35 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                >
                  Adicionar
                </button>
              </div>
            </form>

            {sortedTasks.length === 0 ? (
              <div className="py-5 text-center border-t border-white/[0.06]">
                <p className="text-sm text-zinc-400">Nenhuma tarefa pontual pendente.</p>
                <p className="text-xs text-zinc-500 mt-1">
                  Use o campo acima para anotar uma tarefa rápida sem abrir menus.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                {sortedTasks.map((task) => {
                  const area = AREAS[task.areaId];
                  return (
                    <div key={task.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
                      <button
                        type="button"
                        onClick={() => onToggleOneTimeTask(task.id)}
                        className="flex items-start sm:items-center gap-3 sm:gap-3.5 text-left min-w-0 w-full flex-1 group"
                      >
                        <span
                          className={cn(
                            'w-6 h-6 mt-0.5 sm:mt-0 rounded-full border flex items-center justify-center transition-colors shrink-0',
                            task.completed
                              ? 'bg-white border-white text-black'
                              : 'border-white/20 group-hover:border-white/40 text-transparent'
                          )}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className={cn(
                              'text-sm font-medium break-words sm:truncate',
                              task.completed ? 'line-through text-zinc-500' : 'text-zinc-100'
                            )}
                          >
                            {task.title}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-400 mt-0.5">
                            <span className={area.accentText}>{area.name}</span>
                            {task.dueLabel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{task.dueLabel}</span>
                              </>
                            )}
                            {task.durationMinutes && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">{task.durationMinutes} min</span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>

                      <div className="flex flex-wrap items-center justify-end gap-1 shrink-0 w-full sm:w-auto pl-9 sm:pl-0">
                        {!task.completed && (
                          timerSession.sourceId === task.id ? (
                            <button
                              type="button"
                              onClick={onTogglePlayTimer}
                              aria-label={
                                timerSession.isRunning
                                  ? `Pausar timer de ${task.title}`
                                  : `Retomar timer de ${task.title}`
                              }
                              className="h-8 px-2.5 rounded-lg bg-white text-black text-xs font-mono tabular-nums font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center gap-1 mr-0.5"
                            >
                              {timerSession.isRunning ? (
                                <Pause className="w-3 h-3" />
                              ) : (
                                <Play className="w-3 h-3" />
                              )}
                              <span>{formatMiniCountdown(timerSession.remainingSeconds)}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                triggerActivityTimer(
                                  task.id,
                                  'task',
                                  task.title,
                                  task.areaId,
                                  task.durationMinutes || 25
                                )
                              }
                              aria-label={`Iniciar timer para ${task.title}`}
                              title="Iniciar timer desta tarefa"
                              className="h-8 px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] border border-white/[0.06] text-xs font-mono tabular-nums text-zinc-300 hover:text-white transition-colors inline-flex items-center gap-1 mr-0.5"
                            >
                              <Play className="w-3 h-3" />
                              <span>{task.durationMinutes || 25}m</span>
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          onClick={() => onEditOneTimeTask(task)}
                          aria-label={`Editar ${task.title}`}
                          className="p-2 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.04] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteOneTimeTask(task.id)}
                          aria-label={`Excluir ${task.title}`}
                          className="p-2 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
      );
    }

    return null;
  };

  return (
    <div className="space-y-5">
      {/* Top Layout Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
          <span className="capitalize">
            {format(todayDate, "EEEE, d 'de' MMMM", { locale: ptBR })}
          </span>
          <span aria-hidden="true">·</span>
          <span className={cn('font-medium', modeInfo.accentClass)}>{modeInfo.label}</span>
        </div>

        <button
          type="button"
          onClick={() => setIsLayoutPanelOpen((v) => !v)}
          aria-expanded={isLayoutPanelOpen}
          className={cn(
            'h-9 px-3.5 rounded-xl border text-xs font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap',
            isLayoutPanelOpen
              ? 'bg-white text-black border-white font-semibold'
              : 'bg-[#121418] border-white/[0.08] text-zinc-300 hover:text-white hover:border-white/20'
          )}
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span>Personalizar layout</span>
        </button>
      </div>

      {/* Collapsible Live Layout Customizer */}
      {isLayoutPanelOpen && (
        <section
          aria-label="Personalização do layout principal"
          className="bg-[#121418] border border-white/[0.12] rounded-2xl p-4 sm:p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Layout da tela inicial</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Escolha onde o relógio fica e reorganize a ordem das seções em tempo real.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {!isDefaultLayout && (
                <button
                  type="button"
                  onClick={handleResetLayout}
                  className="h-8 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-zinc-300 hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restaurar padrão</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsLayoutPanelOpen(false)}
                className="h-8 px-3.5 rounded-lg bg-white text-black text-xs font-semibold hover:bg-zinc-200 transition-colors whitespace-nowrap"
              >
                Pronto
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 border-t border-white/[0.06]">
            {/* Clock Position Selector */}
            <div className="lg:col-span-5 space-y-2.5">
              <div className="text-xs font-medium text-zinc-300">Posição do relógio de foco</div>
              <div className="grid grid-cols-2 gap-2">
                {CLOCK_POSITION_OPTIONS.map((opt) => {
                  const active = layout.clockPosition === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleSetClockPosition(opt.id)}
                      aria-pressed={active}
                      className={cn(
                        'px-3 py-2.5 rounded-xl border text-left transition-colors',
                        active
                          ? 'bg-white text-black border-white'
                          : 'bg-white/[0.02] border-white/[0.08] text-zinc-300 hover:border-white/25 hover:text-white'
                      )}
                    >
                      <div className="text-xs font-semibold">{opt.label}</div>
                      <div
                        className={cn(
                          'text-[11px] mt-0.5',
                          active ? 'text-zinc-700' : 'text-zinc-500'
                        )}
                      >
                        {opt.hint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section Order & Visibility */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="text-xs font-medium text-zinc-300">Ordem e visibilidade das seções</div>
              <div className="divide-y divide-white/[0.06] border border-white/[0.07] rounded-xl bg-white/[0.02]">
                {layout.sectionOrder.map((secId, index) => {
                  const meta = SECTION_META[secId];
                  const isHidden = layout.hiddenSections.includes(secId);
                  const canHide = isHidden || visibleCount > 1;
                  return (
                    <div
                      key={secId}
                      className={cn(
                        'px-3.5 py-2.5 flex items-center justify-between gap-3 transition-opacity',
                        isHidden && 'opacity-50'
                      )}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-white truncate">{meta.label}</div>
                        <div className="text-[11px] text-zinc-500 truncate">{meta.description}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMoveSection(secId, -1)}
                          disabled={index === 0}
                          aria-label={`Mover ${meta.label} para cima`}
                          title="Subir seção"
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveSection(secId, 1)}
                          disabled={index === layout.sectionOrder.length - 1}
                          aria-label={`Mover ${meta.label} para baixo`}
                          title="Descer seção"
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleSectionVisibility(secId)}
                          disabled={!canHide}
                          aria-label={isHidden ? `Mostrar ${meta.label}` : `Ocultar ${meta.label}`}
                          title={isHidden ? 'Mostrar seção' : 'Ocultar seção'}
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                        >
                          {isHidden ? (
                            <EyeOff className="w-3.5 h-3.5" />
                          ) : (
                            <Eye className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Customizable Layout Grid / Stack */}
      {isStackedLayout ? (
        <div className="space-y-6">
          {layout.clockPosition === 'top' && (
            <aside ref={timerAsideRef} className="scroll-mt-20">
              <FocusTimerPanel
                session={timerSession}
                sessionsDoneToday={todayRecord.sessionsDone}
                focusMinutesToday={todayRecord.focusMinutesLogged}
                layoutVariant="horizontal"
                soundEnabled={soundEnabled}
                onTogglePlay={onTogglePlayTimer}
                onReset={onResetTimer}
                onCompleteSession={onCompleteTimerSession}
                onAdjustMinutes={onAdjustTimerMinutes}
                onToggleSound={onToggleSound}
                onSelectPreset={(mins, title, areaId) =>
                  onStartTimer(`preset-${mins}`, 'preset', title, areaId, mins)
                }
              />
            </aside>
          )}

          <div className="min-w-0 space-y-6">
            {visibleSections.map((secId) => renderSection(secId))}
          </div>

          {layout.clockPosition === 'bottom' && (
            <aside ref={timerAsideRef} className="scroll-mt-20">
              <FocusTimerPanel
                session={timerSession}
                sessionsDoneToday={todayRecord.sessionsDone}
                focusMinutesToday={todayRecord.focusMinutesLogged}
                layoutVariant="horizontal"
                soundEnabled={soundEnabled}
                onTogglePlay={onTogglePlayTimer}
                onReset={onResetTimer}
                onCompleteSession={onCompleteTimerSession}
                onAdjustMinutes={onAdjustTimerMinutes}
                onToggleSound={onToggleSound}
                onSelectPreset={(mins, title, areaId) =>
                  onStartTimer(`preset-${mins}`, 'preset', title, areaId, mins)
                }
              />
            </aside>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div
            className={cn(
              'lg:col-span-7 min-w-0 space-y-6 order-2',
              layout.clockPosition === 'left' ? 'lg:order-2' : 'lg:order-1'
            )}
          >
            {visibleSections.map((secId) => renderSection(secId))}
          </div>

          <aside
            ref={timerAsideRef}
            className={cn(
              'lg:col-span-5 min-w-0 lg:sticky lg:top-20 scroll-mt-20 order-1',
              layout.clockPosition === 'left' ? 'lg:order-1' : 'lg:order-2'
            )}
          >
            <FocusTimerPanel
              session={timerSession}
              sessionsDoneToday={todayRecord.sessionsDone}
              focusMinutesToday={todayRecord.focusMinutesLogged}
              layoutVariant="vertical"
              soundEnabled={soundEnabled}
              onTogglePlay={onTogglePlayTimer}
              onReset={onResetTimer}
              onCompleteSession={onCompleteTimerSession}
              onAdjustMinutes={onAdjustTimerMinutes}
              onToggleSound={onToggleSound}
              onSelectPreset={(mins, title, areaId) =>
                onStartTimer(`preset-${mins}`, 'preset', title, areaId, mins)
              }
            />
          </aside>
        </div>
      )}
    </div>
  );
}
