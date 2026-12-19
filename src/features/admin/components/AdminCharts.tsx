import { useState } from 'react';
import { Card } from '@/components/ui/Card';

interface SinglePoint {
  date: string;
  value: number;
}

interface AreaTrendChartProps {
  title: string;
  subtitle: string;
  data: SinglePoint[];
  color?: string;
  valueLabel: string;
}

function shortDate(dateStr: string): string {
  const parts = dateStr.split('-');
  return parts.length === 3 ? `${Number(parts[2])}/${Number(parts[1])}` : dateStr;
}

export function AreaTrendChart({
  title,
  subtitle,
  data,
  color = '#7251E8',
  valueLabel,
}: AreaTrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const width = 460;
  const height = 170;
  const padX = 24;
  const padY = 18;

  const maxVal = Math.max(1, ...data.map((d) => d.value));
  const totalSum = data.reduce((sum, d) => sum + d.value, 0);

  const coords = data.map((d, i) => {
    const x =
      data.length > 1
        ? padX + (i / (data.length - 1)) * (width - padX * 2)
        : width / 2;
    const y = height - padY - (d.value / maxVal) * (height - padY * 2);
    return { x, y, ...d };
  });

  const linePath = coords
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`
      : '';

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const gradId = `grad-${title.replace(/\s+/g, '-')}-${color.replace('#', '')}`;

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-dark dark:text-white">{title}</h3>
          <p className="text-xs text-dark/55 dark:text-white/55">{subtitle}</p>
        </div>
        <div className="text-left">
          <p className="text-lg font-extrabold text-dark dark:text-white">
            {activePoint ? activePoint.value : totalSum}
          </p>
          <p className="text-[10px] font-semibold text-dark/50 dark:text-white/50">
            {activePoint ? shortDate(activePoint.date) : `الإجمالي (14 يوم)`}
          </p>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-44 w-full select-none"
          role="img"
          aria-label={`${title} — ${valueLabel}`}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0, 0.5, 1].map((ratio) => {
            const y = padY + ratio * (height - padY * 2);
            return (
              <line
                key={ratio}
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="currentColor"
                className="text-primary/10 dark:text-white/[0.07]"
                strokeDasharray="3 4"
              />
            );
          })}

          {areaPath && <path d={areaPath} fill={`url(#${gradId})`} />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke={color}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((p, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <g
                key={p.date}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={p.x - 14}
                  y={0}
                  width={28}
                  height={height}
                  fill="transparent"
                />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 5.5 : 3}
                  fill={isHovered ? color : '#ffffff'}
                  stroke={color}
                  strokeWidth="2.5"
                />
              </g>
            );
          })}
        </svg>

        <div className="mt-1 flex justify-between px-4 text-[10px] font-semibold text-dark/45 dark:text-white/45">
          <span>{data[0] ? shortDate(data[0].date) : ''}</span>
          <span>
            {data[Math.floor(data.length / 2)]
              ? shortDate(data[Math.floor(data.length / 2)].date)
              : ''}
          </span>
          <span>{data[data.length - 1] ? shortDate(data[data.length - 1].date) : ''}</span>
        </div>
      </div>
    </Card>
  );
}

interface DualBarPoint {
  date: string;
  primary: number;
  secondary: number;
}

interface DualBarChartProps {
  title: string;
  subtitle: string;
  data: DualBarPoint[];
  primaryLabel: string;
  secondaryLabel: string;
  primaryColor?: string;
  secondaryColor?: string;
}

export function DualBarChart({
  title,
  subtitle,
  data,
  primaryLabel,
  secondaryLabel,
  primaryColor = '#10B981',
  secondaryColor = '#F43F5E',
}: DualBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => Math.max(d.primary, d.secondary)));

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-dark dark:text-white">{title}</h3>
          <p className="text-xs text-dark/55 dark:text-white/55">{subtitle}</p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-bold">
          <span className="inline-flex items-center gap-1.5 text-dark/75 dark:text-white/75">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: primaryColor }}
            />
            {primaryLabel}
            {hovered ? `: ${hovered.primary}` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5 text-dark/75 dark:text-white/75">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: secondaryColor }}
            />
            {secondaryLabel}
            {hovered ? `: ${hovered.secondary}` : ''}
          </span>
        </div>
      </div>

      <div className="flex h-44 items-end gap-1.5 rounded-2xl bg-background/60 px-3 pb-3 pt-5 dark:bg-dark-bg/50">
        {data.map((d, idx) => {
          const pHeight = Math.max(d.primary > 0 ? 8 : 2, (d.primary / maxVal) * 100);
          const sHeight = Math.max(d.secondary > 0 ? 8 : 2, (d.secondary / maxVal) * 100);
          return (
            <div
              key={d.date}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              title={`${shortDate(d.date)} — ${primaryLabel}: ${d.primary} | ${secondaryLabel}: ${d.secondary}`}
              className="flex h-full flex-1 flex-col items-center justify-end gap-1 cursor-pointer"
            >
              <div className="flex h-full w-full items-end justify-center gap-0.5">
                <div
                  className="w-2.5 rounded-t-md transition-all"
                  style={{ height: `${pHeight}%`, backgroundColor: primaryColor }}
                />
                <div
                  className="w-2.5 rounded-t-md transition-all"
                  style={{ height: `${sHeight}%`, backgroundColor: secondaryColor }}
                />
              </div>
              <span className="hidden text-[9px] font-semibold text-dark/45 sm:block dark:text-white/45">
                {idx % 3 === 0 ? shortDate(d.date) : ''}
              </span>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
