import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import useAuth from '../../hooks/useAuth.js'

function getErrorMessage(error) {
  return error.response?.data?.message || 'Unable to sign in. Please check your details and try again.'
}

function LoginPage() {
  const { user, login, isLoading, authError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (isLoading) {
    return (
      <main className="auth-shell" aria-busy="true">
        <p role="status">Checking your session…</p>
      </main>
    )
  }

  if (user) {
    return <Navigate replace to="/" />
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      await login({ email: email.trim(), password })
      const returnPath = location.state?.from?.pathname || '/'
      navigate(returnPath, { replace: true })
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="login-title">
        <div className="brand-mark" aria-hidden="true">SD</div>
        <p className="eyebrow">SMART HELPDESK</p>
        <h1 id="login-title">Welcome back</h1>
        <p className="muted-copy">Sign in with your organization account to continue.</p>

        {authError && <p className="form-error" role="status">{authError}</p>}

        <form onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="email">
            Email address
            <input
              autoComplete="username"
              id="email"
              name="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </label>

          <label className="form-field" htmlFor="password">
            Password
            <input
              autoComplete="current-password"
              id="password"
              name="password"
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>

          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}

          <button className="button button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="muted-copy">
          Need an employee account? <Link to="/signup">Request access</Link>
        </p>
      </section>
    </main>
  )
}

export default LoginPage
