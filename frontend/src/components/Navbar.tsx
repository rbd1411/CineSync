import { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight, ChevronDown, MapPin, Search, Ticket, UserRound, Users, X } from 'lucide-react'
import { useCinema } from '../services/api'
export default function Navbar() {
  const { city, choose, account, login } = useCinema()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [q, setQ] = useState(params.get('q') || '')
  return (
    <header className="top">
      <div className="wrap mast">
        <Link className="wordmark" to="/" aria-label="CineSync home">
          <img src="/cinesync.svg" alt="" />Cine<span>Sync</span>
        </Link>
        <form
          className="search"
          role="search"
          onSubmit={(e) => {
            e.preventDefault()
            navigate(q.trim() ? '/search?q=' + encodeURIComponent(q.trim()) : '/')
          }}
        >
          <Search size={19} />
          <input
            type="search"
            aria-label="Search movies and theatres"
            placeholder="Search for movies or theatres"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            maxLength={110}
          />
          {q && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQ('')
                if (location.pathname === '/search') navigate('/')
              }}
            >
              <X size={17} />
            </button>
          )}
          <button type="submit" aria-label="Search" className="search-button">
            Search
            <ArrowRight size={15} />
          </button>
        </form>
        <button className="city-button" onClick={choose}>
          <MapPin size={17} />
          {city}
          <ChevronDown size={16} />
        </button>
        {account ? (
          <button
            className="sign-in"
            onClick={() => {
              login(null)
              navigate('/')
            }}
          >
            Sign out
          </button>
        ) : (
          <Link to="/login" className="sign-in">
            <UserRound size={15} />
            Sign in
          </Link>
        )}
      </div>
      <nav>
        <div className="wrap nav">
          <NavLink to="/">Movies</NavLink>
          <NavLink to="/theatres">Theatres</NavLink>
          <NavLink className="finder-link" to="/group-seats">
            <Users size={16} />Group seats
          </NavLink>
          <NavLink className="my-tickets" to="/tickets">
            <Ticket size={16} />
            My tickets
          </NavLink>
        </div>
      </nav>
    </header>
  )
}
