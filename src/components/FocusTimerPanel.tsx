/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Play, Pause, RotateCcw, Check, Volume2, VolumeX } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { AreaId } from '@/src/types';
import { AREAS } from '@/src/data/defaultRoutine';

export interface ActiveTimerSession {
  sourceId: string;
  sourceType: 'block' | 'habit' | 'task' | 'preset';
  title: string;
  areaId: AreaId;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
}

interface FocusTimerPanelProps {
  session: ActiveTimerSession;
  sessionsDoneToday: number;
  focusMinutesToday: number;
  layoutVariant?: 'vertical' | 'horizontal';
  soundEnabled?: boolean;
  onTogglePlay: () => void;
  onReset: () => void;
  onCompleteSession: () => void;
  onSelectPreset: (minutes: number, title: string, areaId: AreaId) => void;
  onAdjustMinutes?: (deltaMinutes: number) => void;
  onToggleSound?: () => void;
}

const PRESETS: { label: string; minutes: number; title: string; areaId: AreaId }[] = [
  { label: '5m', minutes: 5, title: 'Pausa & Organização', areaId: 'rotina' },
  { label: '15m', minutes: 15, title: 'Sprint Rápido', areaId: 'rotina' },
  { label: '25m', minutes: 25, title: 'Sessão de Foco', areaId: 'rotina' },
  { label: '50m', minutes: 50, title: 'Bloco Profundo', areaId: 'faculdade' },
  { label: '90m', minutes: 90, title: 'Foco Estendido', areaId: 'projetos' },
];

export default function FocusTimerPanel({
  session,
  sessionsDoneToday,
  focusMinutesToday,
  layoutVariant = 'vertical',
  soundEnabled = true,
  onTogglePlay,
  onReset,
  onCompleteSession,
  onSelectPreset,
  onAdjustMinutes,
  onToggleSound,
}: FocusTimerPanelProps) {
  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const progress =
    session.totalSeconds > 0
      ? Math.min(1, Math.max(0, 1 - session.remainingSeconds / session.totalSeconds))
      : 0;
  const strokeDashoffset = circumference * (1 - progress);

  const formatCountdown = (totalSecs: number) => {
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatMinutesSummary = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h === 0) return `${m}m`;
    if (m === 0) return `${h}h`;
    return `${h}h ${m}m`;
  };

  const area = AREAS[session.areaId] || AREAS.rotina;
  const isHorizontal = layoutVariant === 'horizontal';

  return (
    <div
      className={cn(
        'bg-[#121418] border rounded-2xl p-5 sm:p-6 transition-colors',
        isHorizontal
          ? 'flex flex-col md:flex-row md:items-center md:justify-between gap-5 md:gap-8'
          : 'flex flex-col justify-between',
        session.isRunning ? 'border-white/25' : 'border-white/[0.07]'
      )}
    >
      {/* Left/Top Section: Title + Circular Clock */}
      <div
        className={cn(
          isHorizontal
            ? 'flex flex-col sm:flex-row items-center gap-5 sm:gap-6 min-w-0'
            : 'w-full'
        )}
      >
        {!isHorizontal && (
          <>
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium text-zinc-400">
                {session.isRunning ? 'Relógio · Em foco' : 'Relógio de Foco'}
              </span>
              <div className="flex items-center gap-2">
                <span className={cn('text-xs font-medium', area.accentText)}>{area.name}</span>
                {onToggleSound && (
                  <button
                    type="button"
                    onClick={onToggleSound}
                    aria-label={soundEnabled ? 'Silenciar alerta' : 'Ativar alerta sonoro'}
                    title={soundEnabled ? 'Som ligado' : 'Som desligado'}
                    className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-colors"
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <h3 className="text-base font-semibold text-white truncate mb-4" title={session.title}>
              {session.title}
            </h3>
          </>
        )}

        {/* SVG Circular Timer */}
        <div className={cn('flex justify-center shrink-0', !isHorizontal && 'my-2')}>
          <div
            className={cn(
              'relative flex items-center justify-center',
              isHorizontal ? 'w-36 h-36 sm:w-40 sm:h-40' : 'w-44 h-44 sm:w-48 sm:h-48'
            )}
          >
            <svg className="w-full h-full -rotate-90" viewBox="0 0 232 232">
              <circle
                cx="116"
                cy="116"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="5"
              />
              <circle
                cx="116"
                cy="116"
                r={radius}
                fill="none"
                stroke={area.accentHex}
                strokeWidth="5"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-[stroke-dashoffset] duration-300 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span
                className={cn(
                  'font-mono tabular-nums font-normal tracking-tight text-white',
                  isHorizontal
                    ? session.remainingSeconds >= 3600
                      ? 'text-2xl'
                      : 'text-3xl'
                    : session.remainingSeconds >= 3600
                      ? 'text-3xl'
                      : 'text-4xl'
                )}
              >
                {formatCountdown(session.remainingSeconds)}
              </span>
              <span className="text-xs text-zinc-400 mt-1">
                {session.isRunning ? 'Em andamento' : 'Pausado'} · {Math.round(session.totalSeconds / 60)} min
              </span>
            </div>
          </div>
        </div>

        {isHorizontal && (
          <div className="min-w-0 text-center sm:text-left space-y-2">
            <div className="flex items-center justify-center sm:justify-start gap-2 text-xs">
              <span className="font-medium text-zinc-400">
                {session.isRunning ? 'Relógio · Em foco' : 'Relógio de Foco'}
              </span>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <span className={cn('font-medium', area.accentText)}>{area.name}</span>
            </div>
            <h3 className="text-lg font-semibold text-white truncate max-w-xs sm:max-w-sm" title={session.title}>
              {session.title}
            </h3>
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-xs pt-0.5">
              <div>
                <span className="font-mono tabular-nums font-semibold text-white">{sessionsDoneToday}</span>
                <span className="text-zinc-400 ml-1.5">sessões hoje</span>
              </div>
              <span className="text-zinc-600" aria-hidden="true">·</span>
              <div>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {formatMinutesSummary(focusMinutesToday)}
                </span>
                <span className="text-zinc-400 ml-1.5">focados</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right/Bottom Section: Presets + Action Controls */}
      <div
        className={cn(
          isHorizontal
            ? 'flex-1 min-w-0 md:max-w-md space-y-3.5'
            : 'w-full'
        )}
      >
        {/* Presets */}
        <div className={cn(!isHorizontal && 'mt-4', 'space-y-2')}>
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
            <span>Atalhos de tempo</span>
            {onAdjustMinutes && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onAdjustMinutes(-5)}
                  title="Remover 5 minutos"
                  aria-label="Remover 5 minutos"
                  className="px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-[10px] font-mono text-zinc-300 transition-colors"
                >
                  -5m
                </button>
                <button
                  type="button"
                  onClick={() => onAdjustMinutes(5)}
                  title="Adicionar 5 minutos"
                  aria-label="Adicionar 5 minutos"
                  className="px-1.5 py-0.5 rounded bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.06] text-[10px] font-mono text-zinc-300 transition-colors"
                >
                  +5m
                </button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-5 gap-1 sm:gap-1.5 p-1 bg-white/[0.03] border border-white/[0.06] rounded-xl">
            {PRESETS.map((preset) => {
              const active =
                session.sourceType === 'preset' &&
                Math.round(session.totalSeconds / 60) === preset.minutes;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onSelectPreset(preset.minutes, preset.title, preset.areaId)}
                  className={cn(
                    'py-1.5 rounded-lg text-[11px] sm:text-xs font-mono tabular-nums transition-colors whitespace-nowrap',
                    active
                      ? 'bg-white text-black font-semibold'
                      : 'text-zinc-400 hover:text-white hover:bg-white/[0.05]'
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={cn(
            !isHorizontal ? 'mt-5 pt-5 border-t border-white/[0.06] space-y-3.5' : 'space-y-3'
          )}
        >
          <div className={cn('flex items-center gap-2.5 sm:gap-3')}>
            <button
              type="button"
              onClick={onTogglePlay}
              title={session.isRunning ? 'Pausar (Espaço)' : 'Iniciar (Espaço)'}
              className="flex-1 h-11 px-4 bg-white text-black rounded-xl text-sm font-semibold hover:bg-zinc-200 transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {session.isRunning ? (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  <span>Iniciar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onCompleteSession}
              className="flex-1 h-11 px-4 bg-white/[0.06] text-white border border-white/[0.1] rounded-xl text-sm font-medium hover:bg-white/[0.12] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Check className="w-4 h-4" />
              <span>Concluir</span>
            </button>

            {isHorizontal && (
              <div className="flex items-center gap-1.5 shrink-0">
                {onToggleSound && (
                  <button
                    type="button"
                    onClick={onToggleSound}
                    aria-label={soundEnabled ? 'Silenciar alerta' : 'Ativar alerta sonoro'}
                    title={soundEnabled ? 'Som ligado' : 'Som desligado'}
                    className="h-11 w-11 rounded-xl bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0"
                  >
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onReset}
                  aria-label="Reiniciar timer"
                  title="Reiniciar timer"
                  className="h-11 w-11 rounded-xl bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors flex items-center justify-center shrink-0"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {!isHorizontal && (
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                <div>
                  <span className="font-mono tabular-nums font-semibold text-white">{sessionsDoneToday}</span>
                  <span className="text-zinc-400 ml-1.5">sessões hoje</span>
                </div>
                <span className="text-zinc-600" aria-hidden="true">·</span>
                <div>
                  <span className="font-mono tabular-nums font-semibold text-white">
                    {formatMinutesSummary(focusMinutesToday)}
                  </span>
                  <span className="text-zinc-400 ml-1.5">focados</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onReset}
                aria-label="Reiniciar timer"
                title="Reiniciar timer"
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
