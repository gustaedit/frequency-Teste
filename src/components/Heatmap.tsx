/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { format, subDays, eachDayOfInterval } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { cn } from '@/src/lib/utils';
import { DailyRecord } from '@/src/types';
import { calculateDayScore } from '@/src/data/defaultRoutine';

interface HeatmapProps {
  recordsByDate: Record<string, DailyRecord>;
  totalHabits: number;
  selectedDate: string;
  onSelectDate?: (dateStr: string) => void;
  weeks?: number;
}

export default function Heatmap({
  recordsByDate,
  totalHabits,
  selectedDate,
  onSelectDate,
  weeks = 22,
}: HeatmapProps) {
  const today = new Date();
  const startDate = subDays(today, weeks * 7 - 1);
  const days = eachDayOfInterval({ start: startDate, end: today });

  return (
    <div className="w-full overflow-x-auto pb-2 scrollbar-hide">
      <div className="inline-grid grid-rows-7 grid-flow-col gap-1.5 min-w-max">
        {days.map((day) => {
          const dStr = format(day, 'yyyy-MM-dd');
          const record = recordsByDate[dStr];
          const score = calculateDayScore(record, totalHabits);
          const isSelected = dStr === selectedDate;

          return (
            <button
              key={dStr}
              type="button"
              onClick={() => onSelectDate?.(dStr)}
              aria-label={`${format(day, "d 'de' MMMM", { locale: ptBR })}: ${Math.round(score * 100)}% concluído`}
              title={`${format(day, "d 'de' MMM, yyyy", { locale: ptBR })} · ${Math.round(score * 100)}% (${record?.focusMinutesLogged || 0} min foco)`}
              className={cn(
                'w-3 h-3 rounded-[2px] transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white',
                score === 0 && 'bg-white/[0.05] hover:bg-white/15',
                score > 0 && score <= 0.3 && 'bg-white/20 hover:bg-white/30',
                score > 0.3 && score <= 0.6 && 'bg-white/40 hover:bg-white/55',
                score > 0.6 && score < 0.9 && 'bg-white/70 hover:bg-white/85',
                score >= 0.9 && 'bg-white hover:bg-zinc-200',
                isSelected && 'ring-1 ring-white ring-offset-1 ring-offset-[#0A0B0D]'
              )}
            />
          );
        })}
      </div>
    </div>
  );
}
