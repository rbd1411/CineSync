import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Search, MapPin } from 'lucide-react'
import { clean, day, groupShows, time, useCinema, type Show } from '../services/api'

export function Times({ list, byMovie = false }: { list: Show[]; byMovie?: boolean }) {
  const { movies } = useCinema()
  const [q, setQ] = useState('')
  const groups = groupShows(list, byMovie ? 'movie' : 'venue')
  return (
    <>
      {!byMovie && (
        <label className="field narrow">
          <Search size={18} />
          <input placeholder="Filter theatres" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      )}
      <div className="show-list">
        {groups
          .filter(([s]) => clean(s.theatre).includes(clean(q)))
          .map((group) => {
            const s = group[0]
            return (
              <div className="show-row" key={s.id}>
                <div>
                  <Link
                    className="show-name"
                    to={byMovie ? '/movie/' + s.movie : '/theatres/' + s.venue}
                  >
                    {byMovie ? movies.find((m) => m.id === s.movie)?.name : s.theatre}
                  </Link>
                  {!byMovie && <p>{s.address}</p>}
                </div>
                <div className="show-times">
                  {group.map((show) => (
                    <Link key={show.id} to={'/book/' + show.id}>
                      {time(show.time)}
                      <small>
                        {show.format} · ₹{show.price}
                      </small>
                    </Link>
                  ))}
                </div>
              </div>
            )
          })}
      </div>
      {!groups.some(([s]) => clean(s.theatre).includes(clean(q))) && (
        <p className="message">No matching theatre.</p>
      )}
    </>
  )
}
export default function Theatres() {
  const { shows, city } = useCinema()
  const { venue } = useParams()
  const [q, setQ] = useState('')
  const available = groupShows(shows, 'venue').filter(([s]) =>
    clean(s.theatre + ' ' + s.address).includes(clean(q)),
  )
  if (venue) {
    const times = shows.filter((s) => s.venue === Number(venue))
    if (!times.length)
      return (
        <div className="empty">
          <Link to="/theatres">Browse theatres in {city}</Link>
        </div>
      )
    return (
      <main className="wrap page">
        <Link className="link" to="/theatres">
          ‹ All theatres
        </Link>
        <h1>{times[0].theatre}</h1>
        <p>{times[0].address}</p>
        <h2>{day(times[0].day)}</h2>
        <Times list={times} byMovie />
      </main>
    )
  }
  return (
    <main className="wrap page">
      <h1>Theatres in {city}</h1>
      <label className="field narrow">
        <Search size={18} />
        <input
          type="search"
          placeholder="Search theatre or neighbourhood"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <div className="list">
        {available.map((group) => (
          <Link key={group[0].venue} to={'/theatres/' + group[0].venue}>
            <MapPin size={20} />
            <div>
              <b>{group[0].theatre}</b>
              <p>{group[0].address}</p>
            </div>
            <ChevronRight />
          </Link>
        ))}
      </div>
      {!available.length && <p>No matching theatres in {city}.</p>}
    </main>
  )
}
