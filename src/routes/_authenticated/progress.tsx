import { Link, createFileRoute } from '@tanstack/react-router';
import { convexQuery } from '@convex-dev/react-query';
import { useSuspenseQuery } from '@tanstack/react-query';
import { api } from '../../../convex/_generated/api';
import { useState } from 'react';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { Bar, BarChart, XAxis, YAxis, CartesianGrid } from 'recharts';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export const Route = createFileRoute('/_authenticated/progress')({
  component: ProgressPage,
});

type Period = 'day' | 'week' | 'month';

const periodLabels: Record<Period, string> = {
  day: 'Daily',
  week: 'Weekly',
  month: 'Monthly',
};

const periodCounts: Record<Period, number> = {
  day: 14,
  week: 8,
  month: 6,
};

function formatPeriodLabel(period: string, periodType: Period): string {
  if (periodType === 'day') {
    const date = new Date(period + 'T12:00:00');
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  if (periodType === 'week') {
    // "2026-W04" -> "W4"
    return period.replace(/^\d{4}-W0?/, 'W');
  }
  // "2026-01" -> "Jan"
  const date = new Date(period + '-15');
  return date.toLocaleDateString('en-US', { month: 'short' });
}

// Chart colors
const COLORS = [
  'hsl(var(--chart-1))',
  'hsl(var(--chart-2))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-4))',
  'hsl(var(--chart-5))',
];

function ProgressPage() {
  const [period, setPeriod] = useState<Period>('week');

  const { data: stats } = useSuspenseQuery(
    convexQuery(api.behaviorLogs.getStats, {
      period,
      count: periodCounts[period],
    }),
  );

  const { behaviors, data } = stats;

  // Build chart config dynamically
  const chartConfig: ChartConfig = {
    total: {
      label: 'Total',
      color: 'hsl(var(--foreground))',
    },
  };

  behaviors.forEach((behavior, index) => {
    chartConfig[behavior._id] = {
      label: behavior.name,
      color: COLORS[index % COLORS.length],
    };
  });

  // Format data for the chart
  const chartData = data.map((d) => ({
    ...d,
    periodLabel: formatPeriodLabel(d.period as string, period),
  }));

  // Calculate overall totals for the summary
  const overallTotal = behaviors.reduce((sum, b) => sum + b.totalPoints, 0);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 bg-background/80 backdrop-blur-sm border-b">
        <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between">
          <div className="flex items-center">
            <Link to="/" className="mr-6 text-muted-foreground hover:text-foreground transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <span className="font-semibold">Progress</span>
          </div>
          <Select value={period} onValueChange={(v) => setPeriod(v as Period)}>
            <SelectTrigger className="w-28 h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="day">Daily</SelectItem>
              <SelectItem value="week">Weekly</SelectItem>
              <SelectItem value="month">Monthly</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6">
        {behaviors.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-muted-foreground mb-4">No data yet</p>
            <Link to="/log" className="text-sm font-medium hover:underline">
              Start logging behaviors
            </Link>
          </div>
        ) : (
          <>
            {/* Summary */}
            <div className="text-center py-6 border-b">
              <div className="text-4xl font-bold">{overallTotal}</div>
              <div className="text-muted-foreground mt-1">
                total points ({periodLabels[period].toLowerCase()})
              </div>
            </div>

            {/* Stacked Bar Chart */}
            <div className="py-6 border-b">
              <h2 className="text-sm text-muted-foreground mb-4">Points over time</h2>
              <ChartContainer config={chartConfig} className="h-64 w-full">
                <BarChart data={chartData} accessibilityLayer>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="periodLabel"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                    fontSize={12}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  {behaviors.map((behavior, index) => (
                    <Bar
                      key={behavior._id}
                      dataKey={behavior._id}
                      stackId="a"
                      fill={COLORS[index % COLORS.length]}
                      radius={index === behaviors.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ChartContainer>
            </div>

            {/* Behavior Rankings */}
            <div className="py-6">
              <h2 className="text-sm text-muted-foreground mb-4">Behavior breakdown</h2>
              <div className="space-y-3">
                {behaviors.map((behavior, index) => {
                  const percentage = overallTotal > 0
                    ? Math.round((behavior.totalPoints / overallTotal) * 100)
                    : 0;

                  return (
                    <div key={behavior._id} className="flex items-center gap-3">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-medium truncate">{behavior.name}</span>
                          <span className="text-sm text-muted-foreground ml-2">
                            {behavior.totalPoints} pts
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${percentage}%`,
                              backgroundColor: COLORS[index % COLORS.length],
                            }}
                          />
                        </div>
                      </div>
                      <span className="text-sm text-muted-foreground w-10 text-right">
                        {percentage}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Insights */}
            {behaviors.length >= 2 && (
              <div className="py-6 border-t">
                <h2 className="text-sm text-muted-foreground mb-4">Insights</h2>
                <div className="space-y-3 text-sm">
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <span className="font-medium">{behaviors[0]?.name}</span>
                    <span className="text-muted-foreground"> is your strongest behavior with </span>
                    <span className="font-medium">{behaviors[0]?.totalPoints} points</span>
                  </div>
                  {behaviors.length > 1 && behaviors[behaviors.length - 1]?.totalPoints < behaviors[0]?.totalPoints && (
                    <div className="p-3 bg-muted/50 rounded-lg">
                      <span className="font-medium">{behaviors[behaviors.length - 1]?.name}</span>
                      <span className="text-muted-foreground"> needs attention with only </span>
                      <span className="font-medium">{behaviors[behaviors.length - 1]?.totalPoints} points</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
