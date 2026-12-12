import { useMemo, useState } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { HistoryData, LatestData, SourceKey } from '../types'
import { formatPct, posterIndex } from '../utils'
import { PosterThumb } from './PosterThumb'
import { SourceToggle } from './SourceToggle'
import { useIsMobile } from '../useIsMobile'

import { CHART_PALETTE, useChartSelection } from '../useChartSelection'
import { ChartLegend, ChartSelection } from './ChartSelection'

const EMPTY_STANDINGS: NonNullable<LatestData['categories'][SourceKey]>[string] = []

interface Props {
  latest: LatestData
  history: HistoryData
  source: SourceKey
  onSourceChange: (s: SourceKey) => void
}

export function ByCategory({ latest, history, source, onSourceChange }: Props) {
  const isMobile = useIsMobile()
  const chartHeight = isMobile ? 220 : 360
  const categories = useMemo(() => {
    return Object.keys(latest.categories[source] || {}).sort()
  }, [latest, source])

  const [category, setCategory] = useState(categories[0] || '')

  const activeCategory =
    category && categories.includes(category)
      ? category
      : categories[0] || ''

  const standings = latest.categories[source]?.[activeCategory] ?? EMPTY_STANDINGS

  const posters = useMemo(() => posterIndex(latest), [latest])

  const labels = useMemo(() => new Map(standings.map((row) => [
    seriesKey(row.candidate, row.film),
    row.candidate === row.film ? row.film : `${row.candidate} (${row.film})`,
  ])), [standings])
  const choices = useMemo(() => [...labels].map(([key, label]) => ({ key, label })), [labels])
  const { effectiveSelected, setSelected } = useChartSelection(choices)

  const chartData = useMemo(() => {
    const catHistory = history.category[source]?.[activeCategory] || {}
    // A newly introduced race can appear with every contender at 0% before
    // Gold Derby publishes odds. Only a day with actual category odds is usable;
    // keep individual 0% entries on those days.
    const validDates = new Set<string>()
    for (const points of Object.values(catHistory)) {
      for (const point of points) {
        if (Number.isFinite(point.pct) && point.pct > 0) validDates.add(point.date)
      }
    }
    const observedDates = history.dates.filter((date) => validDates.has(date))
    if (observedDates.length === 0) return []
    const dates = history.dates.filter(
      (date) => date >= observedDates[0] && date <= observedDates[observedDates.length - 1],
    )
    const seriesByKey: Record<string, { date: string; pct: number }[]> = {}
    for (const row of standings) {
      const key = seriesKey(row.candidate, row.film)
      const historyId =
        row.candidate === row.film
          ? row.film
          : `${row.candidate} || ${row.film}`
      const points =
        catHistory[historyId] ||
        (catHistory[row.film] || []).filter(
          (p) => !p.candidate || p.candidate === row.candidate,
        )
      seriesByKey[key] = points.map((p) => ({
        date: p.date,
        pct: p.pct,
      }))
    }

    return dates.map((date) => {
      const row: Record<string, string | number | null> = { date }
      for (const key of effectiveSelected) {
        const pt = seriesByKey[key]?.find((p) => p.date === date)
        row[key] = validDates.has(date) && pt && Number.isFinite(pt.pct) ? pt.pct : null
      }
      return row
    })
  }, [history, source, activeCategory, standings, effectiveSelected])

  const hasTrend = chartData.filter((row) =>
    effectiveSelected.some((key) => typeof row[key] === 'number'),
  ).length >= 2

  function onCategoryChange(next: string) {
    setCategory(next)
    setSelected(null)
  }

  return (
    <section className="panel">
      <header className="panel-header">
        <div>
          <h2>By category</h2>
          <p className="lede">
            Nomination odds for a single race over time, plus today’s
            standings. New categories appear automatically when Gold Derby adds
            them.
          </p>
        </div>
        <SourceToggle value={source} onChange={onSourceChange} />
      </header>

      <div className="toolbar">
        <label className="select-label">
          Category
          <select
            value={activeCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      <ChartSelection
        key={activeCategory}
        choices={choices}
        effectiveSelected={effectiveSelected}
        setSelected={setSelected}
        plural="contenders"
      />

      <div className="chart-frame">
        {!effectiveSelected.length && standings.length > 0 ? (
          <p className="empty-chart">
            No contenders selected. Open All contenders to choose names, or reset to the top 8.
          </p>
        ) : !hasTrend ? (
          <p className="empty-chart">
            Need at least two days of published odds for the selected contenders
            before a category trend line appears.
          </p>
        ) : (
          <ResponsiveContainer width="100%" height={chartHeight}>
            <LineChart
              data={chartData}
              margin={{
                top: 8,
                right: isMobile ? 4 : 16,
                left: 0,
                bottom: 0,
              }}
            >
              <CartesianGrid
                stroke="rgba(44,58,74,0.12)"
                strokeDasharray="3 6"
              />
              <XAxis
                dataKey="date"
                tick={{ fill: '#2c3a4a', fontSize: isMobile ? 10 : 11 }}
                tickMargin={8}
                tickFormatter={(date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}
                interval="preserveStartEnd"
                minTickGap={isMobile ? 28 : 16}
              />
              <YAxis
                domain={[0, 100]}
                tick={{ fill: '#2c3a4a', fontSize: isMobile ? 10 : 11 }}
                tickFormatter={(v) => `${v}%`}
                width={isMobile ? 34 : 42}
              />
              <Tooltip
                formatter={(value) =>
                  typeof value === 'number' ? formatPct(value) : '—'
                }
                contentStyle={{
                  background: '#f7f1e6',
                  border: '1px solid #c4b59a',
                  borderRadius: 0,
                  fontSize: 12,
                }}
              />
              {effectiveSelected.map((key, i) => (
                <Line
                  key={key}
                  type="monotone"
                  dataKey={key}
                  name={labels.get(key) || key}
                  stroke={CHART_PALETTE[i]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
        {hasTrend && (
          <ChartLegend
            labels={effectiveSelected.map((key) => labels.get(key) || key)}
            ariaLabel="Contenders shown on chart"
          />
        )}
      </div>

      <ul className="mobile-cards">
        {standings.map((row) => (
          <li key={`${row.rank}-${row.candidate}-${row.film}`} className="mobile-card">
            <span className="mobile-rank">{row.rank}</span>
            <PosterThumb url={posters[row.film]} alt={row.film} size="md" />
            <div className="mobile-card-body">
              <div className="mobile-title">{row.candidate}</div>
              {row.candidate !== row.film && (
                <div className="mobile-sub">{row.film}</div>
              )}
              <div className="mobile-stats">
                <strong>{formatPct(row.pct)}</strong>
                <span>odds</span>
              </div>
            </div>
          </li>
        ))}
        {standings.length === 0 && (
          <li className="empty">No standings for this category yet.</li>
        )}
      </ul>

      <div className="table-wrap desktop-only">
        <table className="data-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Contender</th>
              <th>Film</th>
              <th>Odds</th>
              <th>Trend</th>
            </tr>
          </thead>
          <tbody>
            {standings.map((row) => {
              const historyId =
                row.candidate === row.film
                  ? row.film
                  : `${row.candidate} || ${row.film}`
              const series =
                history.category[source]?.[activeCategory]?.[historyId] ||
                history.category[source]?.[activeCategory]?.[row.film] ||
                []
              const spark = series
                .filter(
                  (p) =>
                    !p.candidate ||
                    p.candidate === row.candidate ||
                    p.candidate === row.film,
                )
                .map((p) => ({
                  date: p.date,
                  pct: p.pct,
                }))
              return (
                <tr key={`${row.rank}-${row.candidate}-${row.film}`}>
                  <td className="num">{row.rank}</td>
                  <td>
                    <span className="film-cell">
                      <PosterThumb
                        url={posters[row.film]}
                        alt={row.film}
                      />
                      <span>{row.candidate}</span>
                    </span>
                  </td>
                  <td className="film">{row.film}</td>
                  <td className="num strong">{formatPct(row.pct)}</td>
                  <td className="spark">
                    {spark.length >= 2 ? (
                      <ResponsiveContainer width={120} height={36}>
                        <LineChart data={spark}>
                          <YAxis domain={[0, 100]} hide />
                          <Tooltip
                            formatter={(v) =>
                              typeof v === 'number' ? formatPct(v) : '—'
                            }
                          />
                          <Line
                            type="monotone"
                            dataKey="pct"
                            stroke="#8b6914"
                            strokeWidth={1.5}
                            dot={false}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
            {standings.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  No standings for this category yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function seriesKey(candidate: string, film: string): string {
  return candidate === film ? film : `${candidate} · ${film}`
}
