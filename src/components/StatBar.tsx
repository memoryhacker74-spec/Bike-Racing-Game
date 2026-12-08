import React from 'react';

interface StatBarProps {
  label: string;
  value: number;
  maxValue: number;
  displayValue: string;
  deltaLabel?: string;
  previewBonus?: number;
}

export const StatBar: React.FC<StatBarProps> = ({
  label,
  value,
  maxValue,
  displayValue,
  deltaLabel,
  previewBonus = 0,
}) => {
  const basePct = Math.min(100, Math.max(0, (value / maxValue) * 100));
  const bonusPct = Math.min(100 - basePct, Math.max(0, (previewBonus / maxValue) * 100));

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-slate-300 font-medium">{label}</span>
        <span className="tabular-nums font-semibold text-white">
          {displayValue}
          {deltaLabel && (
            <span className="ml-1.5 text-amber-400 font-semibold">{deltaLabel}</span>
          )}
        </span>
      </div>
      <div className="h-2 w-full bg-white/10 rounded-sm overflow-hidden flex">
        <div
          className="h-full bg-slate-100 transition-all duration-200"
          style={{ width: `${basePct}%` }}
        />
        {bonusPct > 0 && (
          <div
            className="h-full bg-amber-500 transition-all duration-200"
            style={{ width: `${bonusPct}%` }}
          />
        )}
      </div>
    </div>
  );
};
