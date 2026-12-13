import { useState, useEffect, useRef } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { api, auth, day, time, useCinema, type Seat } from '../services/api'
import axios from 'axios'

export default function SeatSelection() {
  const { showId } = useParams()
  const { shows, movies, account, login } = useCinema()
  const navigate = useNavigate()
  const show = shows.find((s) => s.id === Number(showId))
  const movie = movies.find((m) => m.id === show?.movie)
  const storage = 'selection.' + showId
  const finder = 'finder.' + showId
  const returnPath = sessionStorage.getItem(finder)
  const [seats, setSeats] = useState<Seat[]>([])
  const [selected, setSelected] = useState<number[]>(() =>
    JSON.parse(sessionStorage.getItem(storage) || '[]'),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [receipt, setReceipt] = useState<{ id: number; total: number }>()
  const [revision, setRevision] = useState(0)
  const key = useRef(crypto.randomUUID())
  useEffect(() => {
    const c = new AbortController()
    api
      .get<Seat[]>('/cinema/shows/' + showId + '/seats', { signal: c.signal })
      .then(({ data }) => {
        if (c.signal.aborted) return
        const saved: number[] = JSON.parse(sessionStorage.getItem(storage) || '[]')
        if (saved.some((id) => !data.some((s) => s.id === id && s.available))) {
          sessionStorage.removeItem(storage)
          setSelected([])
          setError('Some seats are no longer available. Choose a new group or try another show.')
        }
        setSeats(data)
      })
      .catch(() => {
        if (!c.signal.aborted) setError('Unable to load seats. Reload this page to retry.')
      })
    return () => c.abort()
  }, [showId, revision, storage])
  if (!show || !movie)
    return (
      <div className="empty">
        This show is outside your current listings.{' '}
        <Link className="link" to="/">
          Browse movies
        </Link>
      </div>
    )
  const chosen = seats.filter((s) => selected.includes(s.id))
  const labels = chosen.map((s) => s.label).join(', ')
  const reserved = seats.filter((s) => !s.available).length
  function toggle(id: number) {
    setError('')
    key.current = crypto.randomUUID()
    const ids = selected.includes(id) ? selected.filter((v) => v !== id) : [...selected, id]
    sessionStorage.setItem(storage, JSON.stringify(ids))
    setSelected(ids)
  }
  async function confirm() {
    if (!account) {
      navigate('/login?next=/book/' + showId)
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(
        '/cinema/tickets',
        { showId: Number(showId), seatIds: selected, key: key.current },
        auth(account),
      )
      sessionStorage.removeItem(storage)
      sessionStorage.removeItem(finder)
      setReceipt(data)
    } catch (e) {
      const status = axios.isAxiosError(e) ? e.response?.status : 0
      if (status === 401 || status === 403) {
        login(null)
        navigate('/login?next=/book/' + showId)
        return
      }
      if (status === 409) {
        setError('A seat was just booked. Please choose again.')
        setRevision((r) => r + 1)
        setSelected([])
        sessionStorage.removeItem(storage)
        key.current = crypto.randomUUID()
      } else setError('Could not confirm this booking. Retry or check My tickets.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="wrap page seating">
      <Link className="link" to={returnPath || '/movie/' + movie.id + '?book=1'}>
        {returnPath ? '‹ Back to group seats' : '‹ Other showtimes'}
      </Link>
      <h1>{movie.name}</h1>
      <p>{show.theatre}</p>
      <p>
        {day(show.day)} · {time(show.time)} · {show.format}
      </p>
      {receipt ? (
        <article className="confirmation">
          <h2>Demo booking confirmed</h2>
          <p>
            Ticket #{receipt.id} · Seats {labels} · ₹{receipt.total}
          </p>
          <Link className="primary" to="/tickets">
            View my tickets
          </Link>
        </article>
      ) : (
        <section className="seat-panel">
          <p className="muted">Local demo · ₹{show.price} per seat · No payment required</p>
          <div className="screen">SCREEN</div>
          <div className="seat-map">
            {seats.map((s) => (
              <button
                className="seat"
                aria-label={s.label}
                aria-description={s.available ? undefined : 'Reserved'}
                title={s.available ? s.label : s.label + ' · Reserved'}
                data-reserved={!s.available}
                aria-pressed={selected.includes(s.id)}
                key={s.id}
                disabled={!s.available || busy}
                onClick={() => toggle(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
          {seats.length > 0 && (
            <div className="legend" aria-live="polite">
              <span>Available ({seats.length - reserved - chosen.length})</span>
              <span>Selected ({chosen.length})</span>
              <span>Reserved ({reserved})</span>
            </div>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {chosen.length > 0 && (
            <div className="checkout">
              <strong>
                {labels} · ₹{show.price * chosen.length}
              </strong>
              <button className="primary" disabled={busy} onClick={confirm}>
                {busy ? 'Saving…' : account ? 'Confirm demo booking' : 'Sign in to book'}
              </button>
            </div>
          )}
        </section>
      )}
    </main>
  )
}
