import type { Movie } from '../services/api'
import MovieCard from './MovieCard'
export default function MovieGrid({ movies }: { movies: Movie[] }) {
  return (
    <div className="grid">
      {movies.map((m) => (
        <MovieCard movie={m} key={m.id} />
      ))}
    </div>
  )
}
