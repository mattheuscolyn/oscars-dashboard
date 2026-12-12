import { useId, useMemo, useRef, useState } from 'react'

import { CHART_LIMIT, CHART_PALETTE, type Choice, type Selection } from '../useChartSelection'

function searchKey(text: string) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

interface PickerProps {
  choices: Choice[]
  effectiveSelected: string[]
  setSelected: (selection: Selection) => void
  plural: 'films' | 'contenders'
}

export function ChartSelection({ choices, effectiveSelected, setSelected, plural }: PickerProps) {
  const [pickerOpen, setPickerOpen] = useState(false)
  const [query, setQuery] = useState('')
  const pickerButton = useRef<HTMLButtonElement>(null)
  const id = useId()
  const hintId = useId()
  const singular = plural === 'films' ? 'film' : 'contender'
  const matches = useMemo(() => {
    if (!pickerOpen) return []
    const needle = searchKey(query)
    return choices
      .filter(({ label }) => !needle || searchKey(label).includes(needle))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [choices, pickerOpen, query])

  function toggleKey(key: string) {
    if (effectiveSelected.includes(key)) {
      setSelected(effectiveSelected.filter((value) => value !== key))
    } else if (effectiveSelected.length < CHART_LIMIT) {
      setSelected([...effectiveSelected, key])
    }
  }

  function closePicker() {
    setPickerOpen(false)
    setQuery('')
    pickerButton.current?.focus()
  }

  return (
    <div className="chart-picker" role="group" aria-label={`Chart ${plural}`}>
      <div className="chart-picker-bar">
        <button
          ref={pickerButton}
          type="button"
          className="chart-picker-primary"
          aria-expanded={pickerOpen}
          aria-controls={id}
          onClick={() => pickerOpen ? closePicker() : setPickerOpen(true)}
        >
          All {plural} <span aria-hidden="true">{pickerOpen ? '▴' : '▾'}</span>
        </button>
        <button type="button" onClick={() => setSelected(null)}>Reset to top {CHART_LIMIT}</button>
        <span className="chart-picker-count" role="status">
          {effectiveSelected.length} of {CHART_LIMIT} shown
        </span>
      </div>
      <div
        id={id}
        className="chart-picker-panel"
        hidden={!pickerOpen}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            closePicker()
          }
        }}
      >
        <label className="chart-search">
          Search all {choices.length} {plural}
          <input
            type="search"
            placeholder={plural === 'films' ? 'Film title' : 'Name or film title'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
        <p id={hintId} className="chart-picker-hint">
          {effectiveSelected.length >= CHART_LIMIT
            ? `Chart is full. Uncheck a ${singular} or clear the selection to add another.`
            : `Choose up to ${CHART_LIMIT} ${plural} to compare.`}
        </p>
        <ul className="chart-choice-list" aria-label={`Available ${plural}`}>
          {matches.map(({ key, label }) => {
            const checked = effectiveSelected.includes(key)
            return (
              <li key={key}>
                <label>
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && effectiveSelected.length >= CHART_LIMIT}
                    aria-describedby={hintId}
                    onChange={() => toggleKey(key)}
                  />
                  <span>{label}</span>
                </label>
              </li>
            )
          })}
        </ul>
        {!matches.length && pickerOpen && (
          <p role="status">{query.trim() ? `No matching ${plural}.` : `No ${plural} available.`}</p>
        )}
        <div className="chart-picker-actions">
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
  )
}

export function ChartLegend({ labels, ariaLabel }: { labels: string[]; ariaLabel: string }) {
  return (
    <ul className="chart-legend" aria-label={ariaLabel}>
      {labels.map((label, index) => (
        <li key={label}>
          <span aria-hidden="true" style={{ backgroundColor: CHART_PALETTE[index] }} />
          {label}
        </li>
      ))}
    </ul>
  )
}
