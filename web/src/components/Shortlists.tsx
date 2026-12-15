import { useState } from 'react'
import data from '../data/shortlists-2027.json'
import './Shortlists.css'

type Entry = { film: string; detail?: string; rank?: number; pct?: number }
type Category = { id: string; label: string; tracked: boolean; entries: Entry[]; topFiveMisses: Entry[] }
const categories: Category[] = data.categories
const snapshotDate = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long', timeZone: 'UTC',
}).format(new Date(data.snapshotAt))
const counts = categories.flatMap(category => category.topFiveMisses)
const rankedCategories = categories.filter(category => category.tracked).length
const topFiveTotal = 5 * rankedCategories

export function Shortlists() {
  const [categoryId, setCategoryId] = useState(categories[0].id)
  const category = categories.find(item => item.id === categoryId) ?? categories[0]
  const entries = [...category.entries].sort((a, b) =>
    (a.rank ?? Infinity) - (b.rank ?? Infinity) || a.film.localeCompare(b.film),
  )
  const ranked = entries.filter(entry => entry.rank !== undefined).length

  return (
    <section className="panel shortlists" aria-labelledby="shortlists-heading">
      <div className="panel-header">
        <div>
          <p className="eyebrow">99th Academy Awards</p>
          <h2 id="shortlists-heading">Shortlists</h2>
          <p className="lede">Who made the cut, ranked by their Gold Derby nomination odds before the Academy announced the shortlists.</p>
        </div>
      </div>

      <div className="shortlist-overview">
        <div>
          <span className="shortlist-stat">{topFiveTotal - counts.length}/{topFiveTotal}</span>
          <span> pre-shortlist top-five picks advanced</span>
        </div>
        <p>Across {rankedCategories} categories with odds. This is a fixed snapshot, not an updated forecast.</p>
      </div>

      <div className="shortlist-tools">
        <label htmlFor="shortlist-category">Category</label>
        <select id="shortlist-category" value={category.id} onChange={event => setCategoryId(event.target.value)}>
          {categories.map(item => <option key={item.id} value={item.id}>{item.label} · {item.entries.length}</option>)}
        </select>
        <p aria-live="polite">{entries.length} advanced{category.tracked && ranked < entries.length ? ` · ${entries.length - ranked} not in snapshot` : ''}</p>
      </div>

      {category.topFiveMisses.length > 0 && (
        <aside className="shortlist-misses" aria-label="Top-five misses">
          <strong>Top-five misses</strong>
          <ul>
            {category.topFiveMisses.map(entry => (
              <li key={entry.film}>{entry.film} <span>#{entry.rank} · {entry.pct?.toFixed(2)}%</span></li>
            ))}
          </ul>
        </aside>
      )}

      <table className="shortlist-table" aria-label={`${category.label} shortlist`}>
        <thead>
          <tr>
            <th scope="col">{category.id === 'song' ? 'Song / Film' : 'Film'}</th>
            {category.tracked && <><th scope="col">Prior rank</th><th scope="col">Prior odds</th></>}
          </tr>
        </thead>
        <tbody>
          {entries.map(entry => (
            <tr key={`${entry.film}:${entry.detail ?? ''}`}>
              <th scope="row">
                {category.id === 'song' ? entry.detail : entry.film}
                {entry.detail && <small>{category.id === 'song' ? entry.film : entry.detail}</small>}
              </th>
              {category.tracked && (
                <>
                  <td>{entry.rank === undefined ? '—' : `#${entry.rank}`}</td>
                  <td>{entry.pct === undefined ? '—' : `${entry.pct.toFixed(2)}%`}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="shortlist-source">
        {category.tracked
          ? 'Prior rank is the position among all original contenders. A dash means no matching entry was recorded in the snapshot, not 0%.'
          : 'The dashboard did not track odds for this category. Titles are listed alphabetically.'}
      </p>
      <p className="shortlist-source">
        <a href={data.academyUrl}>Official Academy shortlists</a>
        {' · '}
        <a href={data.snapshotUrl}>Gold Derby Combined snapshot: {snapshotDate}</a>
      </p>
    </section>
  )
}
