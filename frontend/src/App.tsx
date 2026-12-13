import { useEffect, useState, useRef } from 'react'
import { BrowserRouter, Routes, Route, useLocation, useNavigate, Link } from 'react-router-dom'
import { MapPin, Check, X, Search } from 'lucide-react'
import { api, Catalogue, clean, type Account, type Movie, type Show } from './services/api'
import Navbar from './components/Navbar'
import Home from './pages/Home'
import MovieDetail from './pages/MovieDetail'
import Theatres from './pages/Theatres'
import SeatSelection from './pages/SeatSelection'
import Login from './pages/Login'
import Tickets from './pages/Tickets'
import GroupSeats from './pages/GroupSeats'

function Cinema() {
  const [city, setCity] = useState(() => localStorage.getItem('cinema.city') || 'Kolkata')
  const [movies, setMovies] = useState<Movie[]>([])
  const [shows, setShows] = useState<Show[]>([])
  const [account, setAccount] = useState<Account | null>(() =>
    JSON.parse(sessionStorage.getItem('cinema.user') || 'null'),
  )
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')
  const location = useLocation()
  const scrollKey = location.pathname === '/group-seats' ? location.pathname : location.pathname + location.search
  const navigate = useNavigate()
  const modal = useRef<HTMLDialogElement>(null)
  const cities = [...new Set(movies.flatMap((m) => m.cities))].sort()
  useEffect(() => {
    const c = new AbortController()
    Promise.all([
      api.get('/cinema/movies', { signal: c.signal }),
      api.get('/cinema/shows', { params: { city }, signal: c.signal }),
    ])
      .then(([films, screenings]) => {
        if (!c.signal.aborted) {
          setMovies(films.data)
          setShows(screenings.data)
        }
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true)
      })
    return () => c.abort()
  }, [city])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [scrollKey])
  function login(user: Account | null) {
    setAccount(user)
    if (user) sessionStorage.setItem('cinema.user', JSON.stringify(user))
    else sessionStorage.removeItem('cinema.user')
  }
  function select(value: string) {
    modal.current?.close()
    if (city === value) return
    localStorage.setItem('cinema.city', value)
    setShows([])
    setCity(value)
    setError(false)
    if (location.pathname.startsWith('/book/') || location.pathname.startsWith('/theatres/'))
      navigate('/')
  }
  const options = cities.filter((c) =>
    clean(
      c +
        ' ' +
        (c === 'Bengaluru'
          ? 'Bangalore'
          : c === 'Delhi'
            ? 'New Delhi NCR'
            : c === 'Kolkata'
              ? 'Calcutta'
              : ''),
    ).includes(clean(query)),
  )
  return (
    <Catalogue.Provider
      value={{
        city,
        movies,
        shows,
        account,
        login,
        choose: () => {
          setQuery('')
          modal.current?.showModal()
        },
      }}
    >
      <Navbar key={location.pathname + new URLSearchParams(location.search).get('q')} />
      <dialog
        className="cities"
        ref={modal}
        aria-label="Choose city"
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close()
        }}
      >
        <div className="modal-body">
          <div className="between">
            <h2>Choose your city</h2>
            <button aria-label="Close" onClick={() => modal.current?.close()}>
              <X />
            </button>
          </div>
          <label className="field">
            <Search size={18} />
            <input
              autoFocus
              placeholder="Search for your city"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && options.length) select(options[0])
              }}
            />
          </label>
          <div className="city-list">
            {options.map((c) => (
              <button key={c} className={city === c ? 'active' : ''} onClick={() => select(c)}>
                <MapPin size={18} />
                {c}
                {c === city && <Check size={16} />}
              </button>
            ))}
          </div>
          {!options.length && <p className="muted">No matching city. Try another name.</p>}
        </div>
      </dialog>
      {error ? (
        <div className="empty">
          Couldn’t reach the local cinema service.{' '}
          <button className="link" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      ) : !shows.length ? (
        <div className="empty">Loading listings…</div>
      ) : (
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Home />} />
          <Route path="/movie/:id" element={<MovieDetail key={location.pathname} />} />
          <Route path="/theatres/:venue?" element={<Theatres key={city + location.pathname} />} />
          <Route path="/book/:showId" element={<SeatSelection key={location.pathname} />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Login register />} />
          <Route path="/tickets" element={<Tickets />} />
          <Route path="/group-seats" element={<GroupSeats key={city} />} />
          <Route
            path="*"
            element={
              <div className="empty">
                <Link to="/">Browse movies</Link>
              </div>
            }
          />
        </Routes>
      )}
    </Catalogue.Provider>
  )
}
export default function App() {
  return (
    <BrowserRouter>
      <Cinema />
    </BrowserRouter>
  )
}
