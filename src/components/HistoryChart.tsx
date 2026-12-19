import {
  buildChartGeometry,
  formatPercent,
  formatRate,
  formatSourceDate,
  historyStats,
  parseIsoDate,
  type HistoryPoint,
} from '../lib/currency';
import { localeFor, messages, type Lang } from '../lib/i18n';

interface HistoryChartProps {
  lang: Lang;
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

function shortDate(isoDate: string, lang: Lang): string {
  const parsed = parseIsoDate(isoDate);
  if (!parsed) return isoDate;
  return new Intl.DateTimeFormat(localeFor(lang), {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(parsed);
}

/**
 * Gráfico de linha SVG próprio (sem biblioteca de gráficos), com eixos
 * legíveis: valores à esquerda, datas em baixo e os extremos anotados
 * no próprio traço. A leitura acessível faz-se pelo resumo em texto e
 * pela tabela de valores que acompanha o gráfico na página.
 */
export function HistoryChart({ lang, from, to, points }: HistoryChartProps) {
  const t = messages[lang];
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
    stats.changePercent > 0 ? t.chartRose : stats.changePercent < 0 ? t.chartFell : t.chartFlat;
  const summary = t.chartSummary(
    from,
    to,
    direction,
    formatPercent(Math.abs(stats.changePercent), lang),
    formatRate(stats.first.rate, lang),
    formatRate(stats.last.rate, lang),
    formatRate(stats.min.rate, lang),
    formatRate(stats.max.rate, lang),
  );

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
          {label} {formatRate(point.rate, lang)}, {shortDate(point.date, lang)}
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
              {formatRate(rate, lang)}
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
          {t.chartAxisTitle(from, to)}
        </text>

        <polyline points={geometry.polylinePoints} className="chart__line" />

        {annotation(maxCoord, stats.max, t.chartMax, 'above')}
        {stats.min.date !== stats.max.date
          ? annotation(minCoord, stats.min, t.chartMin, 'below')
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
            {shortDate(stats.first.date, lang)}
          </text>
        ) : null}
        {midCoord && midPoint ? (
          <text
            x={midCoord.x}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="chart__axis-label"
          >
            {shortDate(midPoint.date, lang)}
          </text>
        ) : null}
        {lastCoord ? (
          <text
            x={lastCoord.x}
            y={HEIGHT - 12}
            textAnchor="middle"
            className="chart__axis-label"
          >
            {shortDate(stats.last.date, lang)}
          </text>
        ) : null}
      </svg>
      <figcaption className="chart__caption">
        {t.chartCaption(
          formatRate(stats.first.rate, lang),
          to,
          formatSourceDate(stats.first.date, lang),
          formatRate(stats.last.rate, lang),
          formatSourceDate(stats.last.date, lang),
        )}
        <span
          className={
            stats.changePercent >= 0
              ? 'chart__change chart__change--up'
              : 'chart__change chart__change--down'
          }
        >
          {stats.changePercent >= 0 ? '+' : '-'}
          {formatPercent(Math.abs(stats.changePercent), lang)}%
        </span>
        {t.chartCaptionNote}
      </figcaption>
    </figure>
  );
}
