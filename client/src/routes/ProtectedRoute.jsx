import { Link, Navigate, useLocation } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'

function ProtectedRoute({ children, allowedRoles }) {
  const { user, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <main className="auth-shell" aria-busy="true">
        <p role="status">Restoring your session…</p>
      </main>
    )
  }

  if (!user) {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  if (allowedRoles && !user.roles.some((role) => allowedRoles.includes(role.name))) {
    return (
      <main className="auth-shell">
        <section className="home-card">
          <p className="eyebrow">ACCESS RESTRICTED</p>
          <h1>You do not have access to this page.</h1>
          <p className="muted-copy">Your account is signed in, but this area is for a different role.</p>
          <Link className="button button-secondary" to="/">Return to your workspace</Link>
        </section>
      </main>
    )
  }

  return children
}

export default ProtectedRoute
