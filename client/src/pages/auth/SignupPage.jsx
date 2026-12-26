import { useState } from 'react'
import { Link } from 'react-router-dom'
import authService from '../../services/authService.js'

function SignupPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      const result = await authService.register({
        ...form,
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      })
      setSuccessMessage(result.message || 'Registration submitted for Admin approval.')
    } catch (error) {
      const details = error.response?.data?.errors
      setErrorMessage(
        Array.isArray(details) && details.length
          ? `${error.response?.data?.message || 'Registration failed.'} ${details.join(' ')}`
          : error.response?.data?.message || 'Registration failed. Please check your details and try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card" aria-labelledby="signup-title">
        <div className="brand-mark" aria-hidden="true">SD</div>
        <p className="eyebrow">SMART HELPDESK</p>
        <h1 id="signup-title">Request an employee account</h1>
        <p className="muted-copy">
          New accounts are reviewed by an administrator. You can sign in after approval.
        </p>

        {successMessage ? (
          <div role="status">
            <p className="success-message">{successMessage}</p>
            <p className="muted-copy">Your account is pending approval. We have not signed you in.</p>
            <Link className="button button-primary" to="/login">Return to sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <label className="form-field" htmlFor="signup-full-name">
              Full name
              <input
                autoComplete="name"
                id="signup-full-name"
                maxLength={100}
                onChange={(event) => setForm({ ...form, fullName: event.target.value })}
                required
                value={form.fullName}
              />
            </label>

            <label className="form-field" htmlFor="signup-email">
              Work email address
              <input
                autoComplete="email"
                id="signup-email"
                maxLength={150}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                required
                type="email"
                value={form.email}
              />
            </label>

            <label className="form-field" htmlFor="signup-password">
              Password
              <input
                autoComplete="new-password"
                id="signup-password"
                maxLength={72}
                minLength={8}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,72}"
                required
                title="Use at least 8 characters with uppercase and lowercase letters, a number, and a special character."
                type="password"
                value={form.password}
              />
              <span className="field-hint">
                At least 8 characters with uppercase and lowercase letters, a number, and a special character.
              </span>
            </label>

            <label className="form-field" htmlFor="signup-phone">
              Phone (optional)
              <input
                autoComplete="tel"
                id="signup-phone"
                maxLength={20}
                onChange={(event) => setForm({ ...form, phone: event.target.value })}
                type="tel"
                value={form.phone}
              />
            </label>

            {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}

            <button className="button button-primary" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Submitting…' : 'Request account'}
            </button>
          </form>
        )}

        {!successMessage && (
          <p className="muted-copy">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        )}
      </section>
    </main>
  )
}

export default SignupPage
