/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { format, subDays, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Check, Flame, Clock, Target } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { AppState } from '@/src/types';
import Heatmap from './Heatmap';
import {
  AREAS,
  getModeInfo,
  calculateDayScore,
  calculateStreak,
  getDefaultModeForDate,
} from '@/src/data/defaultRoutine';

interface HistoryInsightsViewProps {
  state: AppState;
  todayStr: string;
  onToggleHabitForDate: (dateStr: string, habitId: string) => void;
}

export default function HistoryInsightsView({
  state,
  todayStr,
  onToggleHabitForDate,
}: HistoryInsightsViewProps) {
  const [selectedDate, setSelectedDate] = useState(todayStr);

  const streak = useMemo(
    () => calculateStreak(state.recordsByDate, state.habits.length),
    [state.recordsByDate, state.habits.length]
  );

  const summary = useMemo(() => {
    const today = new Date();
    let totalFocusMinutes30d = 0;
    let totalSessions30d = 0;
    let activeDays30d = 0;
    let sumScore30d = 0;

    for (let i = 0; i < 30; i++) {
      const dStr = format(subDays(today, i), 'yyyy-MM-dd');
      const rec = state.recordsByDate[dStr];
      const score = calculateDayScore(rec, state.habits.length);
      sumScore30d += score;
      if (score >= 0.3) activeDays30d++;
      if (rec) {
        totalFocusMinutes30d += rec.focusMinutesLogged || 0;
        totalSessions30d += rec.sessionsDone || 0;
      }
    }

    const avgCompletion30d = Math.round((sumScore30d / 30) * 100);
    return {
      totalFocusMinutes30d,
      totalSessions30d,
      activeDays30d,
      avgCompletion30d,
    };
  }, [state.recordsByDate, state.habits.length]);

  // Habit consistency in last 14 days
  const habitStats14d = useMemo(() => {
    const today = new Date();
    return state.habits.map((habit) => {
      let doneCount = 0;
      for (let i = 0; i < 14; i++) {
        const dStr = format(subDays(today, i), 'yyyy-MM-dd');
        if (state.recordsByDate[dStr]?.completedHabitIds.includes(habit.id)) {
          doneCount++;
        }
      }
      return {
        habit,
        doneCount,
        pct: Math.round((doneCount / 14) * 100),
      };
    });
  }, [state.habits, state.recordsByDate]);

  const selectedRecord = state.recordsByDate[selectedDate];
  const selectedDateObj = parseISO(selectedDate);
  const selectedMode = selectedRecord?.modeOverride || getDefaultModeForDate(selectedDateObj);
  const selectedScore = Math.round(calculateDayScore(selectedRecord, state.habits.length) * 100);

  return (
    <div className="space-y-8">
      {/* KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Sequência Atual</span>
            <Flame className="w-4 h-4 text-amber-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-white mt-2">
            {streak} <span className="text-xs sm:text-sm font-sans font-normal text-zinc-400">dias</span>
          </div>
        </div>

        <div className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Consistência (30d)</span>
            <Target className="w-4 h-4 text-indigo-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-white mt-2">
            {summary.avgCompletion30d}%
          </div>
        </div>

        <div className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Foco Acumulado (30d)</span>
            <Clock className="w-4 h-4 text-sky-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-white mt-2">
            {Math.floor(summary.totalFocusMinutes30d / 60)}h{' '}
            <span className="text-base sm:text-lg">{summary.totalFocusMinutes30d % 60}m</span>
          </div>
        </div>

        <div className="bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Dias Ativos (30d)</span>
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-white mt-2">
            {summary.activeDays30d} <span className="text-xs sm:text-sm font-sans font-normal text-zinc-400">/ 30</span>
          </div>
        </div>
      </section>

      {/* Full Consistency Matrix + Day Inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0 bg-[#121418] border border-white/[0.07] rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="text-base font-semibold text-white">Matriz de Consistência</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Últimas 26 semanas · Clique em um quadrado para inspecionar o dia
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>Menos</span>
              <div className="flex items-center gap-1">
                <div className="w-2.5 h-2.5 rounded-[2px] bg-white/[0.05]" />
                <div className="w-2.5 h-2.5 rounded-[2px] bg-white/20" />
                <div className="w-2.5 h-2.5 rounded-[2px] bg-white/40" />
                <div className="w-2.5 h-2.5 rounded-[2px] bg-white/70" />
                <div className="w-2.5 h-2.5 rounded-[2px] bg-white" />
              </div>
              <span>Mais</span>
            </div>
          </div>

          <Heatmap
            recordsByDate={state.recordsByDate}
            totalHabits={state.habits.length}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            weeks={26}
          />
        </div>

        {/* Selected Day Inspector */}
        <div className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs text-zinc-400 capitalize">
                {format(selectedDateObj, "EEEE, d 'de' MMM", { locale: ptBR })}
              </span>
              <span className={cn('text-xs font-medium', getModeInfo(selectedMode, state.settings).accentClass)}>
                {getModeInfo(selectedMode, state.settings).label}
              </span>
            </div>
            <div className="flex items-baseline gap-3 mt-2 pb-4 border-b border-white/[0.06]">
              <span className="text-3xl font-semibold font-mono tabular-nums text-white">{selectedScore}%</span>
              <span className="text-xs text-zinc-400">
                {selectedRecord?.focusMinutesLogged || 0} min focados · {selectedRecord?.sessionsDone || 0} sessões
              </span>
            </div>

            <div className="mt-4 space-y-1.5">
              {state.habits.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  Nenhum hábito diário cadastrado ainda.
                </p>
              ) : (
                <>
                  <div className="text-[11px] text-zinc-500 mb-2">
                    Toque em um hábito para marcar ou desmarcar neste dia
                  </div>
                  {state.habits.map((habit) => {
                    const done = selectedRecord?.completedHabitIds.includes(habit.id) ?? false;
                    return (
                      <button
                        key={habit.id}
                        type="button"
                        onClick={() => onToggleHabitForDate(selectedDate, habit.id)}
                        className="w-full flex items-center justify-between gap-3 py-1.5 px-2 -mx-2 rounded-lg text-xs hover:bg-white/[0.04] transition-colors text-left"
                      >
                        <span className={cn('truncate', done ? 'text-zinc-100 font-medium' : 'text-zinc-400')}>
                          {habit.title}
                        </span>
                        <span
                          className={cn(
                            'font-mono shrink-0 inline-flex items-center gap-1',
                            done ? 'text-emerald-400' : 'text-zinc-600'
                          )}
                        >
                          {done ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>Feito</span>
                            </>
                          ) : (
                            <span>Marcar</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/[0.06] space-y-3">
            {selectedRecord?.workoutIdUsed && (
              <div>
                <div className="text-xs text-zinc-400 mb-0.5">Treino registrado</div>
                <p className="text-xs text-emerald-300 font-medium">{selectedRecord.workoutIdUsed}</p>
              </div>
            )}
            {selectedRecord?.tomorrowFocusNote ? (
              <div>
                <div className="text-xs text-zinc-400 mb-0.5">Foco anotado</div>
                <p className="text-xs text-zinc-200 leading-relaxed">{selectedRecord.tomorrowFocusNote}</p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 14-day Habit Breakdown */}
      <section className="bg-[#121418] border border-white/[0.07] rounded-2xl p-6">
        <h3 className="text-base font-semibold text-white mb-1">Desempenho por Hábito (14 dias)</h3>
        <p className="text-xs text-zinc-400 mb-6">Frequência real de conclusão dos hábitos diários nas últimas 2 semanas</p>

        {habitStats14d.length === 0 ? (
          <div className="py-6 text-center border-t border-white/[0.06] text-xs text-zinc-500">
            Adicione hábitos diários na aba Hoje ou usando o Assistente IA para acompanhar sua consistência aqui.
          </div>
        ) : (
          <div className="space-y-4">
            {habitStats14d.map(({ habit, doneCount, pct }) => {
              const area = AREAS[habit.areaId];
              return (
                <div key={habit.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn('text-xs font-medium shrink-0', area.accentText)}>{area.name}</span>
                      <span className="text-zinc-600" aria-hidden="true">·</span>
                      <span className="text-zinc-200 truncate">{habit.title}</span>
                    </div>
                    <div className="font-mono tabular-nums text-xs text-zinc-300 shrink-0">
                      {doneCount}/14 ({pct}%)
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-white/[0.05] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%`, backgroundColor: area.accentHex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
