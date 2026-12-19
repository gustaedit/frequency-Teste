/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo, useState, useEffect } from 'react';
import { format } from 'date-fns';
import {
  TrendingUp,
  TrendingDown,
  Minus,
  Trophy,
  Plus,
  Trash2,
  Pencil,
  Check,
  Dumbbell,
  Calendar,
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { WeightLogEntry, WorkoutPlan } from '@/src/types';
import {
  formatDeltaKg,
  formatFullDateBR,
  formatShortDateBR,
  formatWeightKg,
  getExerciseProgressStats,
  getTrackedExerciseOptions,
  normalizeExerciseKey,
  parseWeightKg,
} from '@/src/lib/workoutProgress';

interface WorkoutProgressPanelProps {
  weightLogs: WeightLogEntry[];
  workoutPlans: Record<string, WorkoutPlan>;
  selectedExerciseName: string;
  onSelectExerciseName: (name: string) => void;
  defaultWorkoutName?: string;
  onAddWeightLog: (entry: {
    exerciseName: string;
    weightKg: number;
    reps?: string;
    date: string;
    workoutName?: string;
    note?: string;
  }) => void;
  onUpdateWeightLog: (
    id: string,
    patch: Partial<Pick<WeightLogEntry, 'weightKg' | 'reps' | 'date' | 'note'>>
  ) => void;
  onDeleteWeightLog: (id: string) => void;
}

function WeightProgressionChart({
  entries,
  prWeightKg,
  selectedPointId,
  onSelectPoint,
}: {
  entries: WeightLogEntry[];
  prWeightKg: number | null;
  selectedPointId: string | null;
  onSelectPoint: (id: string | null) => void;
}) {
  const width = 560;
  const height = 188;
  const padLeft = 46;
  const padRight = 18;
  const padTop = 20;
  const padBottom = 30;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const weights = entries.map((e) => e.weightKg);
  const rawMin = Math.min(...weights);
  const rawMax = Math.max(...weights);
  const range = rawMax - rawMin;
  const yPad = range === 0 ? Math.max(5, rawMax * 0.1) : range * 0.2;
  const minY = Math.max(0, Math.floor((rawMin - yPad) * 10) / 10);
  const maxY = Math.ceil((rawMax + yPad) * 10) / 10;
  const spanY = Math.max(1, maxY - minY);

  const points = entries.map((entry, idx) => {
    const x =
      entries.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (entries.length - 1)) * innerW;
    const y = padTop + (1 - (entry.weightKg - minY) / spanY) * innerH;
    return { entry, x, y };
  });

  const linePath = points
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 1
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  const prY =
    prWeightKg !== null && entries.length > 1
      ? padTop + (1 - (prWeightKg - minY) / spanY) * innerH
      : null;

  const yTicks = [maxY, minY + spanY / 2, minY];
  const labelStep = points.length <= 6 ? 1 : Math.ceil(points.length / 5);

  const activePoint =
    points.find((p) => p.entry.id === selectedPointId) || points[points.length - 1];

  return (
    <div className="bg-white/[0.025] border border-white/[0.08] rounded-xl p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-zinc-400 font-medium">Evolução de carga</span>
        {activePoint && (
          <div className="flex items-center gap-2 font-mono tabular-nums text-[11px]">
            <span className="text-zinc-400">{formatFullDateBR(activePoint.entry.date)}</span>
            <span className="text-zinc-600">·</span>
            <span className="text-emerald-300 font-semibold">
              {formatWeightKg(activePoint.entry.weightKg)}
            </span>
            {activePoint.entry.reps && (
              <>
                <span className="text-zinc-600">·</span>
                <span className="text-zinc-300">{activePoint.entry.reps}</span>
              </>
            )}
          </div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-44 sm:h-48 overflow-visible"
        role="img"
        aria-label="Gráfico de evolução de carga ao longo do tempo"
      >
        <defs>
          <linearGradient id="freqWeightGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((tick, idx) => {
          const y = padTop + (idx / (yTicks.length - 1)) * innerH;
          const label = Number.isInteger(tick)
            ? `${tick}`
            : tick.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-zinc-500 text-[10px] font-mono"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* PR dashed line */}
        {prY !== null && rawMax !== rawMin && (
          <line
            x1={padLeft}
            x2={width - padRight}
            y1={prY}
            y2={prY}
            stroke="rgba(52,211,153,0.35)"
            strokeWidth="1"
            strokeDasharray="4 4"
          />
        )}

        {/* Area */}
        {areaPath && <path d={areaPath} fill="url(#freqWeightGrad)" />}

        {/* Line */}
        {points.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {/* Data points */}
        {points.map((pt, idx) => {
          const isSelected = activePoint?.entry.id === pt.entry.id;
          const isPR = prWeightKg !== null && pt.entry.weightKg === prWeightKg;
          const showXLabel =
            points.length <= 2 || idx === 0 || idx === points.length - 1 || idx % labelStep === 0;

          return (
            <g
              key={pt.entry.id}
              onClick={() => onSelectPoint(pt.entry.id)}
              className="cursor-pointer"
            >
              {/* Larger touch target */}
              <circle cx={pt.x} cy={pt.y} r="12" fill="transparent" />
              {isSelected && (
                <circle cx={pt.x} cy={pt.y} r="7.5" fill="rgba(52,211,153,0.22)" />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? 4.5 : 3.5}
                fill={isPR ? '#34d399' : '#09090b'}
                stroke="#34d399"
                strokeWidth="2"
              />
              {showXLabel && (
                <text
                  x={pt.x}
                  y={height - 8}
                  textAnchor="middle"
                  className="fill-zinc-500 text-[10px] font-mono"
                >
                  {formatShortDateBR(pt.entry.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function WorkoutProgressPanel({
  weightLogs,
  workoutPlans,
  selectedExerciseName,
  onSelectExerciseName,
  defaultWorkoutName,
  onAddWeightLog,
  onUpdateWeightLog,
  onDeleteWeightLog,
}: WorkoutProgressPanelProps) {
  const options = useMemo(
    () => getTrackedExerciseOptions(weightLogs, workoutPlans),
    [weightLogs, workoutPlans]
  );

  // Auto-select first exercise if none selected
  useEffect(() => {
    if (!selectedExerciseName && options.length > 0) {
      onSelectExerciseName(options[0].name);
    }
  }, [selectedExerciseName, options, onSelectExerciseName]);

  const [newExerciseMode, setNewExerciseMode] = useState(false);
  const [newExerciseInput, setNewExerciseInput] = useState('');

  // Quick log form
  const todayStr = format(new Date(), 'yyyy-MM-dd');
  const [weightInput, setWeightInput] = useState('');
  const [repsInput, setRepsInput] = useState('');
  const [dateInput, setDateInput] = useState(todayStr);
  const [noteInput, setNoteInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  // Chart point selection
  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);

  // History edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [editReps, setEditReps] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNote, setEditNote] = useState('');

  const stats = useMemo(() => {
    if (!selectedExerciseName) return null;
    return getExerciseProgressStats(weightLogs, selectedExerciseName);
  }, [weightLogs, selectedExerciseName]);

  // Pre-fill latest reps/weight hint when switching exercise
  useEffect(() => {
    setSelectedPointId(null);
    setEditingId(null);
    setFormError(null);
    setDateInput(format(new Date(), 'yyyy-MM-dd'));
    if (stats?.latest) {
      setWeightInput('');
      setRepsInput(stats.latest.reps || '');
    } else {
      setWeightInput('');
      setRepsInput('');
    }
  }, [selectedExerciseName]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleCreateCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newExerciseInput.trim();
    if (!cleaned) return;
    onSelectExerciseName(cleaned);
    setNewExerciseInput('');
    setNewExerciseMode(false);
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const targetName = selectedExerciseName.trim();
    if (!targetName) {
      setFormError('Selecione ou crie um exercício primeiro.');
      return;
    }
    const parsedKg = parseWeightKg(weightInput);
    if (parsedKg === null) {
      setFormError('Informe um peso válido em kg (ex: 40 ou 22,5).');
      return;
    }
    onAddWeightLog({
      exerciseName: targetName,
      weightKg: parsedKg,
      reps: repsInput.trim() || undefined,
      date: dateInput || todayStr,
      workoutName: defaultWorkoutName || undefined,
      note: noteInput.trim() || undefined,
    });
    setWeightInput('');
    setNoteInput('');
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  const startEdit = (entry: WeightLogEntry) => {
    setEditingId(entry.id);
    setEditWeight(
      Number.isInteger(entry.weightKg)
        ? String(entry.weightKg)
        : entry.weightKg.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
    );
    setEditReps(entry.reps || '');
    setEditDate(entry.date);
    setEditNote(entry.note || '');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId) return;
    const parsedKg = parseWeightKg(editWeight);
    if (parsedKg === null) return;
    onUpdateWeightLog(editingId, {
      weightKg: parsedKg,
      reps: editReps.trim() || undefined,
      date: editDate || todayStr,
      note: editNote.trim() || undefined,
    });
    setEditingId(null);
  };

  const activeKey = selectedExerciseName ? normalizeExerciseKey(selectedExerciseName) : '';
  const hasSelectedInOptions = options.some((o) => o.key === activeKey);

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
      {/* Exercise Selector Header */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-medium text-zinc-400">
            Exercício ({options.length})
          </div>
          {!newExerciseMode && (
            <button
              type="button"
              onClick={() => setNewExerciseMode(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Anotar novo exercício</span>
            </button>
          )}
        </div>

        {newExerciseMode && (
          <form onSubmit={handleCreateCustomExercise} className="flex gap-2">
            <input
              type="text"
              autoFocus
              required
              value={newExerciseInput}
              onChange={(e) => setNewExerciseInput(e.target.value)}
              placeholder="Ex: Supino reto, Agachamento livre, Remada..."
              className="flex-1 h-9 px-3 bg-white/[0.04] border border-white/[0.12] rounded-lg text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400/50"
            />
            <button
              type="submit"
              className="h-9 px-3.5 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200 transition-colors whitespace-nowrap"
            >
              Selecionar
            </button>
            <button
              type="button"
              onClick={() => {
                setNewExerciseMode(false);
                setNewExerciseInput('');
              }}
              className="h-9 px-2.5 text-xs text-zinc-400 hover:text-white"
            >
              Cancelar
            </button>
          </form>
        )}

        {options.length === 0 && !selectedExerciseName ? (
          <div className="bg-white/[0.025] border border-dashed border-white/[0.1] rounded-xl p-6 text-center space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto">
              <Dumbbell className="w-5 h-5 text-emerald-400" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <p className="text-sm font-medium text-white">Acompanhe sua evolução de carga</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Anote o peso dos seus exercícios para acompanhar recordes pessoais (PR) e evolução ao longo das semanas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewExerciseMode(true)}
              className="h-9 px-4 bg-white text-black rounded-xl text-xs font-semibold hover:bg-zinc-200 transition-colors inline-flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar primeiro exercício</span>
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-hide pb-0.5">
            {!hasSelectedInOptions && selectedExerciseName && (
              <button
                type="button"
                onClick={() => onSelectExerciseName(selectedExerciseName)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-black whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
              >
                <span>{selectedExerciseName}</span>
                <span className="text-[10px] font-mono opacity-60">novo</span>
              </button>
            )}
            {options.map((opt) => {
              const active = opt.key === activeKey;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onSelectExerciseName(opt.name)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 border',
                    active
                      ? 'bg-white text-black border-white font-semibold'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                  )}
                >
                  <span>{opt.name}</span>
                  {opt.latestWeightKg !== null && (
                    <span
                      className={cn(
                        'font-mono tabular-nums text-[10px]',
                        active ? 'text-zinc-600' : 'text-emerald-400'
                      )}
                    >
                      {formatWeightKg(opt.latestWeightKg)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Exercise Section */}
      {selectedExerciseName && (
        <>
          {/* Quick Weight Entry Form */}
          <form
            onSubmit={handleLogSubmit}
            className="bg-white/[0.025] border border-white/[0.08] rounded-xl p-3.5 sm:p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-white">
                Registrar peso · <span className="text-emerald-400">{selectedExerciseName}</span>
              </span>
              {stats?.latest && (
                <span className="text-[11px] font-mono tabular-nums text-zinc-500">
                  Último: {formatWeightKg(stats.latest.weightKg)}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-12 gap-2">
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-zinc-500 mb-1">Peso (kg)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  required
                  value={weightInput}
                  onChange={(e) => {
                    setWeightInput(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  placeholder={stats?.latest ? String(stats.latest.weightKg) : 'Ex: 40'}
                  className="w-full h-9 px-3 bg-white/[0.04] border border-white/[0.1] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400/50"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] text-zinc-500 mb-1">Séries / Reps</label>
                <input
                  type="text"
                  value={repsInput}
                  onChange={(e) => setRepsInput(e.target.value)}
                  placeholder="Ex: 4x10"
                  className="w-full h-9 px-3 bg-white/[0.04] border border-white/[0.1] rounded-lg text-xs font-mono text-white placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
                />
              </div>
              <div className="col-span-2 sm:col-span-3">
                <label className="block text-[10px] text-zinc-500 mb-1">Data</label>
                <input
                  type="date"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full h-9 px-2.5 bg-white/[0.04] border border-white/[0.1] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/25"
                />
              </div>
              <div className="col-span-2 sm:col-span-3 flex items-end">
                <button
                  type="submit"
                  className={cn(
                    'w-full h-9 px-3 rounded-lg text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5',
                    savedFeedback
                      ? 'bg-emerald-400 text-black'
                      : 'bg-white text-black hover:bg-zinc-200'
                  )}
                >
                  {savedFeedback ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Salvo</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Registrar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <input
              type="text"
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Observação opcional (ex: Subiu fácil, última série até a falha)"
              className="w-full h-8 px-3 bg-white/[0.03] border border-white/[0.07] rounded-lg text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-white/25"
            />

            {formError && <p className="text-xs text-red-400">{formError}</p>}
          </form>

          {/* Metrics Summary */}
          {stats && stats.entriesChronological.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="bg-white/[0.025] border border-white/[0.08] rounded-xl p-3 space-y-1">
                <div className="text-[11px] text-zinc-400 truncate">Última carga</div>
                <div className="text-base sm:text-lg font-mono tabular-nums font-semibold text-white">
                  {stats.latest ? formatWeightKg(stats.latest.weightKg) : '—'}
                </div>
                {stats.deltaFromPrevious !== null ? (
                  <div
                    className={cn(
                      'inline-flex items-center gap-1 text-[11px] font-mono tabular-nums',
                      stats.deltaFromPrevious > 0
                        ? 'text-emerald-400'
                        : stats.deltaFromPrevious < 0
                          ? 'text-amber-400'
                          : 'text-zinc-400'
                    )}
                  >
                    {stats.deltaFromPrevious > 0 ? (
                      <TrendingUp className="w-3 h-3" />
                    ) : stats.deltaFromPrevious < 0 ? (
                      <TrendingDown className="w-3 h-3" />
                    ) : (
                      <Minus className="w-3 h-3" />
                    )}
                    <span>{formatDeltaKg(stats.deltaFromPrevious)}</span>
                  </div>
                ) : (
                  <div className="text-[11px] text-zinc-500">1º registro</div>
                )}
              </div>

              <div className="bg-white/[0.025] border border-white/[0.08] rounded-xl p-3 space-y-1">
                <div className="flex items-center gap-1 text-[11px] text-zinc-400 truncate">
                  <Trophy className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span>Recorde (PR)</span>
                </div>
                <div className="text-base sm:text-lg font-mono tabular-nums font-semibold text-emerald-300">
                  {stats.pr ? formatWeightKg(stats.pr.weightKg) : '—'}
                </div>
                <div className="text-[11px] font-mono text-zinc-500">
                  {stats.pr ? formatShortDateBR(stats.pr.date) : '—'}
                </div>
              </div>

              <div className="bg-white/[0.025] border border-white/[0.08] rounded-xl p-3 space-y-1">
                <div className="text-[11px] text-zinc-400 truncate">Evolução total</div>
                <div
                  className={cn(
                    'text-base sm:text-lg font-mono tabular-nums font-semibold',
                    stats.deltaFromFirst === null || stats.deltaFromFirst === 0
                      ? 'text-zinc-200'
                      : stats.deltaFromFirst > 0
                        ? 'text-emerald-400'
                        : 'text-amber-400'
                  )}
                >
                  {stats.deltaFromFirst !== null ? formatDeltaKg(stats.deltaFromFirst) : '—'}
                </div>
                <div className="text-[11px] font-mono text-zinc-500">
                  {stats.percentFromFirst !== null
                    ? `${stats.percentFromFirst > 0 ? '+' : ''}${stats.percentFromFirst.toLocaleString('pt-BR')}%`
                    : `${stats.entriesChronological.length} reg.`}
                </div>
              </div>
            </div>
          )}

          {/* Progression Chart */}
          {stats && stats.entriesChronological.length > 0 ? (
            <WeightProgressionChart
              entries={stats.entriesChronological}
              prWeightKg={stats.pr?.weightKg ?? null}
              selectedPointId={selectedPointId}
              onSelectPoint={setSelectedPointId}
            />
          ) : (
            <div className="bg-white/[0.02] border border-dashed border-white/[0.08] rounded-xl py-7 px-4 text-center space-y-1">
              <p className="text-xs font-medium text-zinc-300">
                Nenhum peso anotado para {selectedExerciseName} ainda
              </p>
              <p className="text-[11px] text-zinc-500">
                Use o formulário acima para registrar a primeira carga e acompanhar seu gráfico de evolução.
              </p>
            </div>
          )}

          {/* History List */}
          {stats && stats.entriesNewestFirst.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span className="font-medium">Histórico</span>
                <span className="font-mono tabular-nums text-[11px] text-zinc-500">
                  {stats.entriesNewestFirst.length}{' '}
                  {stats.entriesNewestFirst.length === 1 ? 'registro' : 'registros'}
                </span>
              </div>

              <div className="divide-y divide-white/[0.06] border border-white/[0.07] rounded-xl overflow-hidden bg-white/[0.015]">
                {stats.entriesNewestFirst.map((entry) => {
                  const isEditing = editingId === entry.id;
                  const isPRRecord = stats.prIds.has(entry.id) && stats.entriesChronological.length > 1;
                  const isCurrentMax = stats.pr?.id === entry.id && stats.entriesChronological.length > 1;

                  if (isEditing) {
                    return (
                      <form
                        key={entry.id}
                        onSubmit={handleSaveEdit}
                        className="p-3 bg-white/[0.03] space-y-2"
                      >
                        <div className="grid grid-cols-3 gap-2">
                          <input
                            type="text"
                            inputMode="decimal"
                            required
                            value={editWeight}
                            onChange={(e) => setEditWeight(e.target.value)}
                            placeholder="Peso (kg)"
                            className="h-8 px-2.5 bg-white/[0.05] border border-white/[0.12] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-emerald-400/50"
                          />
                          <input
                            type="text"
                            value={editReps}
                            onChange={(e) => setEditReps(e.target.value)}
                            placeholder="Séries / Reps"
                            className="h-8 px-2.5 bg-white/[0.05] border border-white/[0.12] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/25"
                          />
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="h-8 px-2 bg-white/[0.05] border border-white/[0.12] rounded-lg text-xs font-mono text-white focus:outline-none focus:border-white/25"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Observação"
                            className="flex-1 h-8 px-2.5 bg-white/[0.05] border border-white/[0.12] rounded-lg text-xs text-white focus:outline-none focus:border-white/25"
                          />
                          <button
                            type="submit"
                            className="h-8 px-3 bg-white text-black rounded-lg text-xs font-semibold hover:bg-zinc-200"
                          >
                            Salvar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="h-8 px-2 text-xs text-zinc-400 hover:text-white"
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    );
                  }

                  return (
                    <div
                      key={entry.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-mono tabular-nums font-semibold text-white">
                            {formatWeightKg(entry.weightKg)}
                          </span>
                          {entry.reps && (
                            <span className="text-xs font-mono text-zinc-300">{entry.reps}</span>
                          )}
                          {isPRRecord && (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium',
                                isCurrentMax
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-white/[0.06] text-zinc-300'
                              )}
                            >
                              <Trophy className="w-2.5 h-2.5" />
                              {isCurrentMax ? 'PR atual' : 'PR'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                          <span className="inline-flex items-center gap-1 font-mono">
                            <Calendar className="w-3 h-3" />
                            {formatFullDateBR(entry.date)}
                          </span>
                          {entry.workoutName && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate max-w-[160px]">{entry.workoutName}</span>
                            </>
                          )}
                          {entry.note && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-zinc-400 truncate max-w-[220px]">
                                {entry.note}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(entry)}
                          aria-label={`Editar registro de ${formatWeightKg(entry.weightKg)}`}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.05] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteWeightLog(entry.id)}
                          aria-label={`Excluir registro de ${formatWeightKg(entry.weightKg)}`}
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-white/[0.05] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
