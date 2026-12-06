import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useWindowDimensions, View } from 'react-native';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import type { Range } from '../../api/types';
import { formatDay } from '../../lib/date';
import { useTheme } from '../../theme';
import { Card } from '../ui/Card';
import { Segmented } from '../ui/Layout';
import { EmptyState, SkeletonCard } from '../ui/States';
import { Text } from '../ui/Text';

export interface Point {
  date: string;
  value: number;
}

/** Pick ~6 evenly spaced x labels so they never overlap. */
function labelFor(i: number, n: number, date: string, lang: string): string {
  const every = Math.max(1, Math.ceil(n / 6));
  if (i % every !== 0 && i !== n - 1) return '';
  return n <= 7 ? formatDay(date, lang, { weekday: 'narrow' }) : formatDay(date, lang, { day: 'numeric', month: 'numeric' });
}

function Tooltip({ value, date, unit }: { value: number; date: string; unit?: string }) {
  const t = useTheme();
  const { i18n } = useTranslation();
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: t.colors.surfaceStrong, borderWidth: 1, borderColor: t.colors.border, minWidth: 70 }}>
      <Text variant="bodyStrong">
        {value}
        {unit ? ` ${unit}` : ''}
      </Text>
      <Text variant="caption" tone="muted">
        {formatDay(date, i18n.language)}
      </Text>
    </View>
  );
}

interface ChartCardProps {
  title: string;
  right?: ReactNode;
  range?: Range;
  onRange?: (r: Range) => void;
  loading?: boolean;
  empty?: boolean;
  children: ReactNode;
  footer?: ReactNode;
}

/** Card wrapper with Week / Month / All-time toggle and loading/empty states. */
export function ChartCard({ title, right, range, onRange, loading, empty, children, footer }: ChartCardProps) {
  const { t } = useTranslation();
  const th = useTheme();
  return (
    <Card style={{ gap: th.spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="h3" accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      {range && onRange ? (
        <Segmented<Range>
          value={range}
          onChange={onRange}
          options={[
            { value: 'week', label: t('common.week') },
            { value: 'month', label: t('common.month') },
            { value: 'all', label: t('common.all') },
          ]}
        />
      ) : null}
      {loading ? <SkeletonCard height={160} /> : empty ? <EmptyState title={t('progress.noData')} subtitle={t('progress.noDataSub')} /> : children}
      {footer}
    </Card>
  );
}

interface TrendProps {
  data: Point[];
  unit?: string;
  color?: [string, string];
  height?: number;
  target?: number;
  /** Don't start the y-axis at 0 (weight). */
  floating?: boolean;
}

/** Curved, gradient-filled area chart with a press-and-drag tooltip. */
export function TrendChart({ data, unit, color, height = 170, target, floating }: TrendProps) {
  const th = useTheme();
  const { i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const chartW = width - th.spacing.xl * 2 - th.spacing.lg * 2 - 40;
  const [from, to] = color ?? [th.colors.accentFrom, th.colors.accentTo];
  const values = data.map((d) => d.value);
  const min = Math.min(...values, target ?? Infinity);
  const max = Math.max(...values, target ?? -Infinity);
  const offset = floating ? Math.max(0, Math.floor(min - (max - min) * 0.3 - 1)) : 0;
  const spacing = data.length > 1 ? chartW / (data.length - 1) : chartW;

  return (
    <View accessible accessibilityLabel={`${data.length} points, latest ${values.at(-1) ?? 0} ${unit ?? ''}`}>
      <LineChart
        areaChart
        curved
        isAnimated={!th.reduceMotion}
        animationDuration={700}
        data={data.map((d, i) => ({ value: d.value - offset, label: labelFor(i, data.length, d.date, i18n.language) }))}
        height={height}
        width={chartW}
        spacing={spacing}
        initialSpacing={6}
        endSpacing={6}
        thickness={3}
        color={to}
        startFillColor={from}
        endFillColor={th.colors.bg}
        startOpacity={0.45}
        endOpacity={0.02}
        hideDataPoints={data.length > 14}
        dataPointsColor={to}
        dataPointsRadius={3}
        noOfSections={4}
        yAxisOffset={offset}
        maxValue={Math.ceil((max - offset) * 1.15) || 10}
        yAxisColor="transparent"
        xAxisColor={th.colors.chartGrid}
        rulesColor={th.colors.chartGrid}
        rulesType="solid"
        yAxisTextStyle={{ color: th.colors.textFaint, fontSize: 10 }}
        xAxisLabelTextStyle={{ color: th.colors.textFaint, fontSize: 10, width: 36, textAlign: 'center' }}
        yAxisLabelWidth={34}
        disableScroll
        showReferenceLine1={target !== undefined}
        referenceLine1Position={target !== undefined ? target - offset : 0}
        referenceLine1Config={{ color: th.colors.energy, dashWidth: 4, dashGap: 4, thickness: 1.5 }}
        pointerConfig={{
          pointerStripColor: th.colors.textFaint,
          pointerStripWidth: 1,
          pointerColor: to,
          radius: 6,
          pointerLabelWidth: 90,
          pointerLabelHeight: 50,
          activatePointersOnLongPress: false,
          autoAdjustPointerLabelPosition: true,
          pointerLabelComponent: (items: { value: number }[], _s: unknown, index: number) => {
            const d = data[index] ?? data.at(-1);
            return d ? <Tooltip value={Number((items[0].value + offset).toFixed(1))} date={d.date} unit={unit} /> : null;
          },
        }}
      />
    </View>
  );
}

interface BarsProps {
  data: Point[];
  unit?: string;
  target?: number;
  height?: number;
  /** Highlight predicate: highlighted bars use the energy colour. */
  highlight?: (p: Point) => boolean;
  color?: [string, string];
}

/** Rounded, gradient bars with a tap tooltip and optional dashed target line. */
export function BarsChart({ data, unit, target, height = 170, highlight, color }: BarsProps) {
  const th = useTheme();
  const { i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const chartW = width - th.spacing.xl * 2 - th.spacing.lg * 2 - 40;
  const n = Math.max(1, data.length);
  const barWidth = Math.max(4, Math.min(28, (chartW / n) * 0.62));
  const spacing = Math.max(2, chartW / n - barWidth);
  const [from, to] = color ?? [th.colors.accentTo, th.colors.accentFrom];
  const max = Math.max(...data.map((d) => d.value), target ?? 0, 1);

  return (
    <View accessible accessibilityLabel={data.map((d) => `${formatDay(d.date, i18n.language)} ${d.value} ${unit ?? ''}`).join(', ')}>
      <BarChart
        data={data.map((d, i) => {
          const hot = highlight?.(d) ?? false;
          return {
            value: d.value,
            label: labelFor(i, data.length, d.date, i18n.language),
            frontColor: hot ? th.colors.energy : to,
            gradientColor: hot ? '#FFC07A' : from,
          };
        })}
        showGradient
        isAnimated={!th.reduceMotion}
        animationDuration={600}
        height={height}
        width={chartW}
        barWidth={barWidth}
        spacing={spacing}
        initialSpacing={spacing / 2}
        roundedTop
        barBorderRadius={Math.min(8, barWidth / 2)}
        noOfSections={4}
        maxValue={Math.ceil(max * 1.15)}
        yAxisColor="transparent"
        xAxisColor={th.colors.chartGrid}
        rulesColor={th.colors.chartGrid}
        rulesType="solid"
        yAxisTextStyle={{ color: th.colors.textFaint, fontSize: 10 }}
        xAxisLabelTextStyle={{ color: th.colors.textFaint, fontSize: 10, width: 36, textAlign: 'center' }}
        yAxisLabelWidth={34}
        disableScroll
        showReferenceLine1={target !== undefined}
        referenceLine1Position={target ?? 0}
        referenceLine1Config={{ color: th.colors.energy, dashWidth: 4, dashGap: 4, thickness: 1.5 }}
        renderTooltip={(_item: unknown, index: number) => {
          const d = data[index];
          return d ? <Tooltip value={d.value} date={d.date} unit={unit} /> : null;
        }}
        leftShiftForTooltip={20}
      />
    </View>
  );
}

export function Legend({ items }: { items: { color: string; label: string; dashed?: boolean }[] }) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.spacing.lg }}>
      {items.map((i) => (
        <View key={i.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ width: 14, height: i.dashed ? 2 : 10, borderRadius: 3, backgroundColor: i.color }} />
          <Text variant="caption" tone="muted">
            {i.label}
          </Text>
        </View>
      ))}
    </View>
  );
}
