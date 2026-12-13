import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, useCinema } from '../services/api'
import axios from 'axios'

export default function Login({ register = false }: { register?: boolean }) {
  const { login } = useCinema()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const next = params.get('next') || '/'
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    setBusy(true)
    setError('')
    try {
      if (register) await api.post('/users/register', data)
      const { data: user } = await api.post('/users/login', {
        email: data.email,
        password: data.password,
      })
      login(user)
      navigate(/^\/(?:tickets|book\/\d+)$/.test(next) ? next : '/', { replace: true })
    } catch (err) {
      setError(
        axios.isAxiosError(err) && err.response?.status === 409
          ? 'This email already has an account. Sign in to continue.'
          : 'Check your email and password and try again.',
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="wrap page">
      <form onSubmit={submit} className="auth">
        <h1>{register ? 'Create account' : 'Sign in'}</h1>
        <p className="muted">Use a local account to save your demo tickets.</p>
        {register && (
          <label>
            Name
            <input name="name" required maxLength={100} autoComplete="name" />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Password
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={70}
            required
            placeholder="At least 8 characters"
            autoComplete={register ? 'new-password' : 'current-password'}
          />
        </label>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
        </button>
        <Link
          className="link"
          to={(register ? '/login' : '/signup') + '?next=' + encodeURIComponent(next)}
        >
          {register ? 'Already registered? Sign in' : 'New here? Create an account'}
        </Link>
      </form>
    </main>
  )
}
