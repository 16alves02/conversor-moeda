import {
  buildChartGeometry,
  formatPercent,
  formatRate,
  formatSourceDate,
  historyStats,
  parseIsoDate,
  type HistoryPoint,
} from '../lib/currency';

interface HistoryChartProps {
  from: string;
  to: string;
  points: HistoryPoint[];
}

const WIDTH = 760;
const HEIGHT = 300;
/* Margem larga à esquerda para os valores do eixo vertical e em baixo
   para as datas; à direita fica espaço para anotar o último ponto. */
const PADDING = 58;
const BOTTOM = HEIGHT - 34;

const shortDateFormatter = new Intl.DateTimeFormat('pt-PT', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function shortDate(isoDate: string): string {
  const parsed = parseIsoDate(isoDate);
  return parsed ? shortDateFormatter.format(parsed) : isoDate;
}

/**
 * Gráfico de linha SVG próprio (sem biblioteca de gráficos), com eixos
 * legíveis: valores à esquerda, datas em baixo e os extremos anotados
 * no próprio traço. A leitura acessível faz-se pelo resumo em texto e
 * pela tabela de valores que acompanha o gráfico na página.
 */
export function HistoryChart({ from, to, points }: HistoryChartProps) {
  const geometry = buildChartGeometry(points, WIDTH, HEIGHT, PADDING);
  const stats = historyStats(points);
  if (!geometry || !stats) return null;

  const { coords } = geometry;
  const firstCoord = coords[0];
  const lastCoord = coords[coords.length - 1];
  const midIndex = Math.floor((points.length - 1) / 2);
  const midPoint = points[midIndex];
  const midCoord = coords[midIndex];

  const minIndex = points.findIndex((point) => point.date === stats.min.date);
  const maxIndex = points.findIndex((point) => point.date === stats.max.date);
  const minCoord = coords[minIndex];
  const maxCoord = coords[maxIndex];

  /* Escala vertical derivada dos extremos já projetados, para os
     valores do eixo caírem exatamente sobre as linhas de grelha. */
  const yForRate = (rate: number): number => {
    if (!minCoord || !maxCoord || stats.max.rate === stats.min.rate) {
      return HEIGHT / 2;
    }
    const ratio = (rate - stats.min.rate) / (stats.max.rate - stats.min.rate);
    return minCoord.y + ratio * (maxCoord.y - minCoord.y);
  };
  const yTicks = [
    stats.max.rate,
    (stats.max.rate + stats.min.rate) / 2,
    stats.min.rate,
  ];

  const direction =
    stats.changePercent > 0
      ? 'subiu'
      : stats.changePercent < 0
        ? 'desceu'
        : 'manteve-se';
  const summary =
    `Gráfico da taxa de 1 ${from} para ${to} nos últimos 30 dias. ` +
    `A taxa ${direction} ${formatPercent(Math.abs(stats.changePercent))}% no período, ` +
    `de ${formatRate(stats.first.rate)} para ${formatRate(stats.last.rate)}. ` +
    `Mínimo de ${formatRate(stats.min.rate)} e máximo de ${formatRate(stats.max.rate)}.`;

  const annotation = (
    coord: { x: number; y: number } | undefined,
    point: HistoryPoint,
    label: string,
    place: 'above' | 'below',
  ) => {
    if (!coord) return null;
    const anchor =
      coord.x < PADDING + 70 ? 'start' : coord.x > WIDTH - PADDING - 70 ? 'end' : 'middle';
    const textY = place === 'above' ? coord.y - 12 : coord.y + 20;
    const textX =
      coord.x + (anchor === 'start' ? 8 : anchor === 'end' ? -8 : 0);
    return (
      <g className="chart__annotation">
        <circle cx={coord.x} cy={coord.y} r="4" className="chart__extreme" />
        <text x={textX} y={textY} textAnchor={anchor}>
          {label} {formatRate(point.rate)} · {shortDate(point.date)}
        </text>
      </g>
    );
  };

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={summary}>
        {yTicks.map((rate) => (
          <g key={rate}>
            <line
              x1={PADDING}
              x2={WIDTH - PADDING + 18}
              y1={yForRate(rate)}
              y2={yForRate(rate)}
              className="chart__grid"
            />
            <text
              x={PADDING - 8}
              y={yForRate(rate) + 4}
              textAnchor="end"
              className="chart__axis-label"
            >
              {formatRate(rate)}
            </text>
          </g>
        ))}
        <line
          x1={PADDING}
          x2={PADDING}
          y1={PADDING - 22}
          y2={BOTTOM}
          className="chart__axis"
        />
        <line
          x1={PADDING}
          x2={WIDTH - PADDING + 18}
          y1={BOTTOM}
          y2={BOTTOM}
          className="chart__axis"
        />
        <text
          x={PADDING}
          y={PADDING - 30}
          textAnchor="start"
          className="chart__axis-title"
        >
          1 {from} em {to}
        </text>

        <polyline points={geometry.polylinePoints} className="chart__line" />

        {annotation(maxCoord, stats.max, 'máx.', 'above')}
        {stats.min.date !== stats.max.date
          ? annotation(minCoord, stats.min, 'mín.', 'below')
          : null}
        {lastCoord ? (
          <circle cx={lastCoord.x} cy={lastCoord.y} r="5" className="chart__dot" />
        ) : null}

        {firstCoord ? (
          <text
            x={firstCoord.x}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="chart__axis-label"
          >
            {shortDate(stats.first.date)}
          </text>
        ) : null}
        {midCoord && midPoint ? (
          <text
            x={midCoord.x}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="chart__axis-label"
          >
            {shortDate(midPoint.date)}
          </text>
        ) : null}
        {lastCoord ? (
          <text
            x={lastCoord.x}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="chart__axis-label"
          >
            {shortDate(stats.last.date)}
          </text>
        ) : null}
      </svg>
      <figcaption className="chart__caption">
        Começou a {formatRate(stats.first.rate)} {to} em{' '}
        {formatSourceDate(stats.first.date)} e fechou a{' '}
        {formatRate(stats.last.rate)} {to} em {formatSourceDate(stats.last.date)}{' '}
        (
        <span
          className={
            stats.changePercent >= 0
              ? 'chart__change chart__change--up'
              : 'chart__change chart__change--down'
          }
        >
          {stats.changePercent >= 0 ? '+' : '-'}
          {formatPercent(Math.abs(stats.changePercent))}%
        </span>
        ). Só entram dias com publicação do BCE - fins de semana e feriados
        não têm taxa nova.
      </figcaption>
    </figure>
  );
}
