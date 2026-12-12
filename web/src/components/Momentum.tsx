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
import { alwaysTopN, formatPct, risersFallers } from '../utils'
import { SourceToggle } from './SourceToggle'
import { useIsMobile } from '../useIsMobile'

import { CHART_PALETTE, useChartSelection } from '../useChartSelection'
import { ChartLegend, ChartSelection } from './ChartSelection'

interface Props {
  latest: LatestData
  history: HistoryData
  source: SourceKey
  onSourceChange: (s: SourceKey) => void
}

export function Momentum({ latest, history, source, onSourceChange }: Props) {
  const isMobile = useIsMobile()
  const chartHeight = isMobile ? 220 : 360
  const [windowDays, setWindowDays] = useState<number | 'all'>(30)
  const choices = useMemo(
    () => Array.from(new Set((latest.watch_priority[source] || []).map((r) => r.film)))
      .map((film) => ({ key: film, label: film })),
    [latest, source],
  )
  const { effectiveSelected, setSelected } = useChartSelection(choices)

  const chartData = useMemo(() => {
    const watch = history.watch[source] || {}
    const dates = history.dates
    return dates.map((date) => {
      const row: Record<string, string | number | null> = { date }
      for (const film of effectiveSelected) {
        const pt = watch[film]?.find((p) => p.date === date)
        row[film] = pt ? pt.p_at_least_one : null
      }
      return row
    })
  }, [history, source, effectiveSelected])

  const { risers, fallers } = useMemo(
    () => risersFallers(history, source, windowDays),
    [history, source, windowDays],
  )

  const sticky = useMemo(
    () => alwaysTopN(history, source, 10),
    [history, source],
  )

  return (
    <section className="panel">
      <header className="panel-header">
        <div>
          <h2>Momentum</h2>
          <p className="lede">
            How P(≥1 nomination) has shifted over time. Early season swings
            should be large — that is the point.
          </p>
        </div>
        <SourceToggle value={source} onChange={onSourceChange} />
      </header>

      <ChartSelection
        choices={choices}
        effectiveSelected={effectiveSelected}
        setSelected={setSelected}
        plural="films"
      />

      <div className="chart-frame">
        {history.dates.length < 2 ? (
          <p className="empty-chart">
            Need at least two daily scrapes before a trend line appears. Check
            back after the next scheduled run.
          </p>
        ) : !effectiveSelected.length ? (
          <p className="empty-chart">
            No films selected. Open All films to choose titles, or reset to the top 8.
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
              <CartesianGrid stroke="rgba(44,58,74,0.12)" strokeDasharray="3 6" />
              <XAxis
                dataKey="date"
                tick={{ fill: '#2c3a4a', fontSize: isMobile ? 10 : 11 }}
                tickMargin={8}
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
              {effectiveSelected.map((film, i) => (
                <Line
                  key={film}
                  type="monotone"
                  dataKey={film}
                  stroke={CHART_PALETTE[i]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
        {history.dates.length >= 2 && effectiveSelected.length > 0 && (
          <ChartLegend labels={effectiveSelected} ariaLabel="Films shown on chart" />
        )}
      </div>

      <div className="toolbar">
        <div className="pill-group" role="group" aria-label="Window">
          {(
            [
              [7, '7 days'],
              [30, '30 days'],
              ['all', 'All time'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={String(id)}
              type="button"
              className={windowDays === id ? 'active' : ''}
              onClick={() => setWindowDays(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="split-lists">
        <div>
          <h3>Biggest risers</h3>
          <ol className="change-list">
            {risers.map((r) => (
              <li key={r.film}>
                <span>{r.film}</span>
                <span className="up">+{formatPct(r.delta)}</span>
              </li>
            ))}
            {risers.length === 0 && <li className="empty">No risers yet.</li>}
          </ol>
        </div>
        <div>
          <h3>Biggest fallers</h3>
          <ol className="change-list">
            {fallers.map((r) => (
              <li key={r.film}>
                <span>{r.film}</span>
                <span className="down">{formatPct(r.delta)}</span>
              </li>
            ))}
            {fallers.length === 0 && <li className="empty">No fallers yet.</li>}
          </ol>
        </div>
        <div>
          <h3>Always in top 10</h3>
          <ul className="change-list plain">
            {sticky.map((film) => (
              <li key={film}>{film}</li>
            ))}
            {sticky.length === 0 && (
              <li className="empty">
                {history.dates.length < 2
                  ? 'Appears after multiple scrapes.'
                  : 'No film has stayed in the top 10 every day.'}
              </li>
            )}
          </ul>
        </div>
      </div>
    </section>
  )
}
