import { useMemo, useState } from 'react'

export const CHART_PALETTE = [
  '#8b6914',
  '#2c3a4a',
  '#a63d2f',
  '#3d6b5a',
  '#6b4c7a',
  '#b07d3a',
  '#1e4d6b',
  '#7a3e3e',
]
export const CHART_LIMIT = CHART_PALETTE.length

export type Choice = { key: string; label: string }
export type Selection = string[] | null

export function useChartSelection(choices: Choice[]) {
  const [selected, setSelected] = useState<Selection>(null)
  const effectiveSelected = useMemo(() => {
    if (selected === null) return choices.slice(0, CHART_LIMIT).map(({ key }) => key)
    const available = new Set(choices.map(({ key }) => key))
    return selected.filter((key) => available.has(key))
  }, [choices, selected])
  return { effectiveSelected, setSelected }
}
