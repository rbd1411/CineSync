import { useState } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { type Movie, runtime } from '../services/api'

export default function Hero({ films }: { films: Movie[] }) {
  const [index, setIndex] = useState(0)
  const m = films[index % films.length]
  return (
    <section className="hero" aria-label="Featured films">
      <img
        key={m.id}
        src={m.cover || m.poster}
        alt=""
        onError={(e) => {
          if (m.poster && e.currentTarget.src !== m.poster) e.currentTarget.src = m.poster
        }}
      />
      <div className="hero-content">
        <div className="kicker">In cinemas</div>
        <h1>{m.name}</h1>
        <div className="meta">
          {[m.language?.split(',')[0], m.genre?.split('/')[0], runtime(m.runtime), m.certificate]
            .filter(Boolean)
            .join('   •   ')}
        </div>
        <div className="actions">
          <Link to={'/movie/' + m.id + '?book=1'} className="primary">
            Book tickets
          </Link>
          {m.trailer && (
            <a href={m.trailer} className="trail" target="_blank" rel="noreferrer">
              <Play fill="currentColor" size={15} />
              Trailer
            </a>
          )}
        </div>
      </div>
      <div className="slides">
        {films.map((f, i) => (
          <button
            key={f.id}
            aria-label={'Feature ' + f.name}
            className={i === index ? 'selected' : ''}
            onClick={() => setIndex(i)}
          />
        ))}
      </div>
      <div className="arrows">
        <button
          aria-label="Previous movie"
          onClick={() => setIndex((index + films.length - 1) % films.length)}
        >
          <ChevronLeft />
        </button>
        <button aria-label="Next movie" onClick={() => setIndex((index + 1) % films.length)}>
          <ChevronRight />
        </button>
      </div>
    </section>
  )
}
