import { ArrowRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  buildLanguageMasteryChartData,
  type LanguageMasteryChartDatum,
} from '../core/languageMastery';
import type { LanguageProgressStat, LanguageSlug } from '../core/types';

interface LanguageMasteryChartProps {
  languageStats: LanguageProgressStat[];
  onPracticeTracks: () => void;
  onPracticeLanguage?: (language: LanguageSlug) => void;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: LanguageMasteryChartDatum }>;
}

function MasteryChartTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0].payload;

  return (
    <div className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs shadow-lg dark:border-[#3F5859] dark:bg-[#05090A]">
      <p className="font-display font-bold text-zinc-950 dark:text-zinc-100">
        {item.displayName}
      </p>
      <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-[#90A7A8]">
        {item.realmName}
      </p>
      <div className="mt-1.5 flex items-center justify-between gap-4 font-mono tabular-nums">
        <span className="font-semibold text-[#D11936] dark:text-[#E84366]">
          {item.progressPct}% complete
        </span>
        <span className="text-zinc-600 dark:text-[#C8D5D6]">
          {item.clearedLessons}/{item.totalLessons} quests
        </span>
      </div>
    </div>
  );
}

export function LanguageMasteryChart({
  languageStats,
  onPracticeTracks,
  onPracticeLanguage,
}: LanguageMasteryChartProps) {
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined'
      ? document.documentElement.classList.contains('dark')
      : true,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const syncTheme = () => setIsDark(root.classList.contains('dark'));
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  const chartData = useMemo(
    () => buildLanguageMasteryChartData(languageStats),
    [languageStats],
  );

  const totalCleared = useMemo(
    () => chartData.reduce((sum, item) => sum + item.clearedLessons, 0),
    [chartData],
  );
  const totalLessons = useMemo(
    () => chartData.reduce((sum, item) => sum + item.totalLessons, 0),
    [chartData],
  );
  const averagePct = useMemo(() => {
    if (chartData.length === 0) return 0;
    const sumPct = chartData.reduce((sum, item) => sum + item.progressPct, 0);
    return Math.round(sumPct / chartData.length);
  }, [chartData]);

  const axisTickColor = isDark ? '#90A7A8' : '#52525B';
  const gridColor = isDark ? 'rgba(63, 88, 89, 0.45)' : '#E4E4E7';
  const trackFill = isDark ? '#10181A' : '#E4E4E7';
  const labelFill = isDark ? '#F4F7F7' : '#18181B';

  return (
    <section
      aria-labelledby="language-mastery-heading"
      data-testid="language-mastery-section"
      className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6 transition-colors dark:border-[#3F5859]/55 dark:bg-[#080D0F]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4 dark:border-[#3F5859]/60">
        <div>
          <h2
            id="language-mastery-heading"
            className="font-display text-base font-bold text-zinc-950 dark:text-zinc-100"
          >
            Language Mastery
          </h2>
          <p className="text-xs text-zinc-500 tabular-nums dark:text-[#90A7A8]">
            Progress percentages across Python, SQL, HTML/CSS, and JavaScript ·{' '}
            <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
              {averagePct}% average
            </span>{' '}
            ({totalCleared}/{totalLessons} quests)
          </p>
        </div>

        <button
          type="button"
          onClick={onPracticeTracks}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D11936] hover:underline dark:text-[#E84366] cursor-pointer"
        >
          Open Missions
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-5 grid gap-6 lg:grid-cols-12 items-center">
        <div
          data-testid="language-mastery-chart"
          className="h-[250px] w-full min-w-0 lg:col-span-8"
        >
          <ResponsiveContainer
            width="100%"
            height={250}
            minWidth={0}
            initialDimension={{ width: 640, height: 250 }}
          >
            <BarChart
              data={chartData}
              margin={{ top: 26, right: 12, left: -12, bottom: 4 }}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke={gridColor}
              />
              <XAxis
                dataKey="displayName"
                interval={0}
                axisLine={{ stroke: gridColor }}
                tickLine={false}
                tick={{ fill: axisTickColor, fontSize: 11, fontWeight: 600 }}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number) => `${value}%`}
                tick={{ fill: axisTickColor, fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(9,9,11,0.04)' }}
                content={<MasteryChartTooltip />}
              />
              <Bar
                dataKey="progressPct"
                name="Progress"
                minPointSize={4}
                radius={[6, 6, 0, 0]}
                maxBarSize={52}
                background={{ fill: trackFill, radius: 6 }}
                isAnimationActive={false}
              >
                {chartData.map((entry) => (
                  <Cell key={entry.language} fill={entry.fillColor} />
                ))}
                <LabelList
                  dataKey="progressPct"
                  position="top"
                  offset={8}
                  formatter={(value: unknown) => `${value ?? 0}%`}
                  style={{
                    fill: labelFill,
                    fontSize: 12,
                    fontWeight: 700,
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="divide-y divide-zinc-100 border-t border-zinc-100 lg:col-span-4 lg:border-t-0 lg:border-l lg:pl-6 dark:divide-[#3F5859]/45 dark:border-[#3F5859]/60">
          {chartData.map((item) => (
            <button
              key={item.language}
              type="button"
              data-testid={`language-mastery-row-${item.language}`}
              onClick={() =>
                onPracticeLanguage ? onPracticeLanguage(item.language) : onPracticeTracks()
              }
              className="group flex w-full items-center justify-between gap-3 py-3 text-left transition-colors hover:bg-zinc-50 dark:hover:bg-[#141F22] px-2 -mx-2 rounded-lg cursor-pointer"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: item.fillColor }}
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900 group-hover:text-[#D11936] dark:text-zinc-100 dark:group-hover:text-[#E84366]">
                    {item.displayName}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500 dark:text-[#90A7A8]">
                    {item.clearedLessons} of {item.totalLessons} quests
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-zinc-900 tabular-nums dark:text-zinc-100">
                {item.progressPct}%
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
