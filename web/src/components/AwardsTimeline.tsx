import { useEffect, useState } from 'react'
import events from '../data/awards-calendar-2027.json'
import './AwardsTimeline.css'

const first = events[0]
const ceremony = events[events.length - 1]
const dayMs = 86_400_000
const pacific = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
})
const shortDate = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC', month: 'short', day: 'numeric',
})

function pacificDate() {
  const fields = Object.fromEntries(pacific.formatToParts(new Date()).map(p => [p.type, p.value]))
  return `${fields.year}-${fields.month}-${fields.day}`
}

function dayNumber(date: string) {
  return Date.parse(`${date}T00:00:00Z`) / dayMs
}

function dateLabel(date: string) {
  return shortDate.format(dayNumber(date) * dayMs)
}

function position(date: string) {
  return Math.max(0, Math.min(100, 100 * (dayNumber(date) - dayNumber(first.date))
    / (dayNumber(ceremony.date) - dayNumber(first.date))))
}

export function AwardsTimeline({ onShortlists }: { onShortlists: () => void }) {
  const [today, setToday] = useState(pacificDate)
  useEffect(() => {
    const refresh = () => setToday(pacificDate())
    const check = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(check)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const remaining = dayNumber(ceremony.date) - dayNumber(today)
  const pct = position(today)
  const next = events.find(event => event.date > today)
  const countdown = remaining > 0
    ? `${remaining} ${remaining === 1 ? 'day' : 'days'} to the Oscars`
    : remaining === 0 ? 'Oscars today' : 'Season complete'

  return (
    <section className="awards-timeline" aria-labelledby="awards-timeline-heading">
      <div className="awards-timeline-header">
        <div>
          <p id="awards-timeline-heading" className="eyebrow">Awards season timeline</p>
          <p className="awards-countdown">{countdown}</p>
        </div>
        {next && (
          <p className="awards-next">
            <span>Next · <time dateTime={next.date}>{dateLabel(next.date)}</time></span>
            <a href={next.url}>{next.title}</a>
          </p>
        )}
      </div>
      <div className="awards-track" role="progressbar" aria-label="Calendar progress toward the Oscars"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}
        aria-valuetext={`${Math.round(pct)}% of the timeline elapsed. ${countdown}.`}>
        <span className="awards-fill" style={{ width: `${pct}%` }} />
        {events.map(event => (
          <span key={event.date} aria-hidden="true" title={`${dateLabel(event.date)} · ${event.title}`}
            className={`awards-dot ${event.date < today ? 'past' : ''} ${event.date === next?.date ? 'next' : ''}`}
            style={{ left: `${position(event.date)}%` }} />
        ))}
        <span className="awards-today" aria-hidden="true" style={{ left: `${pct}%` }} />
      </div>
      <div className="awards-endpoints">
        <time dateTime={first.date}>{dateLabel(first.date)}</time>
        <span>Oscars · <time dateTime={ceremony.date}>{dateLabel(ceremony.date)}</time></span>
      </div>
      <details className="awards-details">
        <summary>Show all milestones</summary>
        <ol>
          {events.map(event => (
            <li key={event.date} className={event.date === next?.date ? 'is-next' : undefined}>
              <time dateTime={event.date}>{dateLabel(event.date)}</time>
              <span>
                <a href={event.url}>{event.title}</a>
                {event.title === 'Oscars shortlists' && (
                  <button type="button" className="text-link awards-shortlists"
                    onClick={event => {
                      event.currentTarget.closest('details')?.removeAttribute('open')
                      onShortlists()
                      document.getElementById('dashboard-tab-shortlists')?.focus()
                    }}>View in dashboard</button>
                )}
              </span>
              <small>{event.date < today ? 'Past' : event.date === today ? 'Today' : event.date === next?.date ? 'Next' : event.type === 'ceremony' ? 'Ceremony' : 'Announcement'}</small>
            </li>
          ))}
        </ol>
        <p>Selected milestones. Countdown uses Pacific Time; dates link to official schedules.</p>
      </details>
    </section>
  )
}
