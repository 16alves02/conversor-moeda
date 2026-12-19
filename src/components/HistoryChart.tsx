import {
  buildChartGeometry,
  formatRate,
  formatSourceDate,
  historyStats,
  type HistoryPoint,
} from '../lib/currency';

interface HistoryChartProps {
  from: string;
  to: string;
  points: HistoryPoint[];
}

const WIDTH = 720;
const HEIGHT = 240;
const PADDING = 20;

/**
 * Gráfico de linha SVG próprio (sem biblioteca de gráficos).
 * A leitura acessível faz-se pelo resumo em texto e pela tabela
 * de valores que acompanha o gráfico na página.
 */
export function HistoryChart({ from, to, points }: HistoryChartProps) {
  const geometry = buildChartGeometry(points, WIDTH, HEIGHT, PADDING);
  const stats = historyStats(points);
  if (!geometry || !stats) return null;

  const firstCoord = geometry.coords[0];
  const lastCoord = geometry.coords[geometry.coords.length - 1];
  const areaPoints = firstCoord && lastCoord
    ? `${firstCoord.x.toFixed(2)},${HEIGHT - PADDING} ${geometry.polylinePoints} ${lastCoord.x.toFixed(2)},${HEIGHT - PADDING}`
    : geometry.polylinePoints;

  const direction =
    stats.changePercent > 0
      ? 'subiu'
      : stats.changePercent < 0
        ? 'desceu'
        : 'manteve-se';
  const summary =
    `Gráfico da taxa de 1 ${from} para ${to} nos últimos 30 dias. ` +
    `A taxa ${direction} ${formatRate(Math.abs(stats.changePercent))}% no período, ` +
    `de ${formatRate(stats.first.rate)} para ${formatRate(stats.last.rate)}. ` +
    `Mínimo de ${formatRate(stats.min.rate)} e máximo de ${formatRate(stats.max.rate)}.`;

  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={summary}
        preserveAspectRatio="none"
      >
        {[0.25, 0.5, 0.75].map((fraction) => (
          <line
            key={fraction}
            x1={PADDING}
            x2={WIDTH - PADDING}
            y1={PADDING + fraction * (HEIGHT - PADDING * 2)}
            y2={PADDING + fraction * (HEIGHT - PADDING * 2)}
            className="chart__grid"
          />
        ))}
        <polygon points={areaPoints} className="chart__area" />
        <polyline points={geometry.polylinePoints} className="chart__line" />
        {lastCoord ? (
          <circle cx={lastCoord.x} cy={lastCoord.y} r="5" className="chart__dot" />
        ) : null}
      </svg>
      <figcaption className="chart__caption">
        <span>
          {formatSourceDate(stats.first.date)} - {formatRate(stats.first.rate)}
        </span>
        <span
          className={
            stats.changePercent >= 0
              ? 'chart__change chart__change--up'
              : 'chart__change chart__change--down'
          }
        >
          {stats.changePercent >= 0 ? '+' : '-'}
          {formatRate(Math.abs(stats.changePercent))}% em 30 dias
        </span>
        <span>
          {formatSourceDate(stats.last.date)} - {formatRate(stats.last.rate)}
        </span>
      </figcaption>
    </figure>
  );
}
