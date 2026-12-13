import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Film, Star } from 'lucide-react'
import { type Movie, useCinema } from '../services/api'

export function Poster({ movie }: { movie: Movie }) {
  const [broken, setBroken] = useState(false)
  return (
    <div className="poster">
      {movie.poster && !broken ? (
        <img src={movie.poster} loading="lazy" alt={movie.name} onError={() => setBroken(true)} />
      ) : (
        <div className="cover-missing">
          <Film />
          {movie.name}
        </div>
      )}
    </div>
  )
}
export default function MovieCard({ movie }: { movie: Movie }) {
  const { city } = useCinema()
  return (
    <Link to={'/movie/' + movie.id} className="movie-card">
      <div className="art">
        <Poster movie={movie} />
        <div className="card-info">
          {movie.score ? (
            <>
              <Star size={14} fill="currentColor" />
              {movie.score}/10 <small>IMDb</small>
            </>
          ) : (
            <>{movie.certificate || movie.year}</>
          )}
          <span>{movie.cities.includes(city) ? movie.language?.split(',')[0] : 'Movie info'}</span>
        </div>
      </div>
      <h3>{movie.name}</h3>
      <p>{movie.genre?.replaceAll('/', ' • ') || movie.year}</p>
    </Link>
  )
}
