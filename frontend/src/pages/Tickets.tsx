import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, auth, day, time, useCinema, type Ticket } from '../services/api'
export default function Tickets() {
  const { account } = useCinema()
  const [tickets, setTickets] = useState<Ticket[]>()
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!account) return
    const req = new AbortController()
    api
      .get('/cinema/tickets', { ...auth(account), signal: req.signal })
      .then((r) => setTickets(r.data))
      .catch(() => {
        if (!req.signal.aborted) setError(true)
      })
    return () => req.abort()
  }, [account])
  return (
    <main className="wrap page">
      <h1>My tickets</h1>
      {!account || error ? (
        <p className="message">
          <Link className="link" to="/login?next=/tickets">
            Sign in
          </Link>{' '}
          to see your demo tickets.
        </p>
      ) : !tickets ? (
        <p>Loading…</p>
      ) : !tickets.length ? (
        <p>
          No bookings yet.{' '}
          <Link className="link" to="/">
            Explore movies
          </Link>
        </p>
      ) : (
        <div className="receipts">
          {tickets.map((t) => (
            <article key={t.id}>
              <small>
                DEMO TICKET #{t.id} · {t.status}
              </small>
              <h2>{t.name}</h2>
              <p>{t.theatre}</p>
              <p>
                {day(t.day)} · {time(t.time)}
              </p>
              <strong>
                {t.seats} · ₹{t.total}
              </strong>
            </article>
          ))}
        </div>
      )}
    </main>
  )
}
