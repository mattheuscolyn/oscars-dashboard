import { useMemo, useRef, useState } from 'react'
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

const PALETTE = [
  '#8b6914',
  '#2c3a4a',
  '#a63d2f',
  '#3d6b5a',
  '#6b4c7a',
  '#b07d3a',
  '#1e4d6b',
  '#7a3e3e',
]

const FILM_LIMIT = PALETTE.length
const EMPTY_FILMS: string[] = []

function searchKey(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

interface Props {
  latest: LatestData
  history: HistoryData
  source: SourceKey
  onSourceChange: (s: SourceKey) => void
}

export function Momentum({ latest, history, source, onSourceChange }: Props) {
  const isMobile = useIsMobile()
  const chartHeight = isMobile ? 220 : 360
  const [selected, setSelected] = useState<string[] | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [windowDays, setWindowDays] = useState<number | 'all'>(30)
  const pickerButton = useRef<HTMLButtonElement>(null)

  const allFilms = useMemo(
    () => Array.from(new Set((latest.watch_priority[source] || []).map((r) => r.film))),
    [latest, source],
  )
  const effectiveSelected = useMemo(() => {
    if (selected === null) return allFilms.slice(0, FILM_LIMIT)
    const available = new Set(allFilms)
    return selected.filter((film) => available.has(film))
  }, [allFilms, selected])
  const matchingFilms = useMemo(() => {
    if (!pickerOpen) return EMPTY_FILMS
    const needle = searchKey(query)
    return needle ? allFilms.filter((film) => searchKey(film).includes(needle)) : allFilms
  }, [allFilms, pickerOpen, query])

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

  function toggleFilm(film: string) {
    if (effectiveSelected.includes(film)) {
      setSelected(effectiveSelected.filter((f) => f !== film))
    } else if (effectiveSelected.length < FILM_LIMIT) {
      setSelected([...effectiveSelected, film])
    }
  }

  function closePicker() {
    setPickerOpen(false)
    setQuery('')
    pickerButton.current?.focus()
  }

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

      <div className="momentum-picker" role="group" aria-label="Chart films">
        <div className="momentum-picker-bar">
          <button
            ref={pickerButton}
            type="button"
            className="all-films-button"
            aria-expanded={pickerOpen}
            aria-controls="momentum-film-picker"
            onClick={() => pickerOpen ? closePicker() : setPickerOpen(true)}
          >
            All films <span aria-hidden="true">{pickerOpen ? '▴' : '▾'}</span>
          </button>
          <button type="button" onClick={() => setSelected(null)}>Reset to top 8</button>
          <span className="momentum-picker-count" role="status">
            {effectiveSelected.length} of {FILM_LIMIT} shown
          </span>
        </div>
        <div
          id="momentum-film-picker"
          className="momentum-picker-panel"
          hidden={!pickerOpen}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              closePicker()
            }
          }}
        >
          <label className="momentum-search">
            Search all {allFilms.length} films
            <input
              type="search"
              placeholder="Film title"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <p id="momentum-film-limit" className="momentum-picker-hint">
            {effectiveSelected.length >= FILM_LIMIT
              ? 'Chart is full. Uncheck a film or clear the selection to add another.'
              : `Choose up to ${FILM_LIMIT} films to compare.`}
          </p>
          <ul className="momentum-film-list" aria-label="Available films">
            {[...matchingFilms].sort((a, b) => a.localeCompare(b)).map((film) => {
              const checked = effectiveSelected.includes(film)
              return (
                <li key={film}>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={!checked && effectiveSelected.length >= FILM_LIMIT}
                      aria-describedby="momentum-film-limit"
                      onChange={() => toggleFilm(film)}
                    />
                    <span>{film}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          {!matchingFilms.length && (
            <p role="status">{query.trim() ? 'No matching films.' : 'No films available.'}</p>
          )}
          <div className="momentum-picker-actions">
            <button
              type="button"
              disabled={!effectiveSelected.length}
              onClick={() => setSelected([])}
            >
              Clear selection
            </button>
            <button type="button" onClick={closePicker}>Done</button>
          </div>
        </div>
      </div>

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
                  stroke={PALETTE[i % PALETTE.length]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
        {history.dates.length >= 2 && effectiveSelected.length > 0 && (
          <ul className="momentum-legend" aria-label="Films shown on chart">
            {effectiveSelected.map((film, i) => (
              <li key={film}>
                <span aria-hidden="true" style={{ backgroundColor: PALETTE[i] }} />
                {film}
              </li>
            ))}
          </ul>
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
