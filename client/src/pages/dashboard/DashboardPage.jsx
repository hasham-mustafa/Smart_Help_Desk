import { useEffect, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import useAuth from '../../hooks/useAuth.js'
import dashboardService from '../../services/dashboardService.js'

function formatActivity(notification) {
  const createdAt = notification.createdAt
    ? new Date(notification.createdAt).toLocaleString()
    : 'Recently'
  return { ...notification, createdAt }
}

function DashboardPage() {
  const { user } = useAuth()
  const [dashboard, setDashboard] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true

    dashboardService.getDashboard(user)
      .then((result) => {
        if (isMounted) setDashboard(result)
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            error.response?.data?.message
              || 'Dashboard data could not be loaded. Confirm the API server is running and try again.',
          )
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [user])

  if (isLoading) {
    return <p className="loading-state" role="status">Loading dashboard data…</p>
  }

  if (errorMessage) {
    return (
      <section className="error-panel" role="alert">
        <h1>Dashboard unavailable</h1>
        <p>{errorMessage}</p>
        <button className="button button-secondary" onClick={() => window.location.reload()} type="button">
          Try again
        </button>
      </section>
    )
  }

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>{dashboard.title}</h1>
          <p className="muted-copy">{dashboard.description}</p>
        </div>
      </div>

      <section className="metric-grid" aria-label="Dashboard metrics">
        {dashboard.metrics.map((metric) => (
          <article className="metric-card" key={metric.label}>
            <p>{metric.label}</p>
            <strong>{metric.value}</strong>
          </article>
        ))}
      </section>

      <div className="dashboard-panels">
        {dashboard.chart && (
          <section className="panel chart-panel">
            <div className="panel-heading">
              <div>
                <h2>Ticket status</h2>
                <p>Current totals returned by the ticket API</p>
              </div>
            </div>
            <div className="chart-container">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboard.chart} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="#e9edf4" strokeDasharray="4 4" vertical={false} />
                  <XAxis axisLine={false} dataKey="name" tickLine={false} />
                  <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="value" fill="#2155cd" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}

        {dashboard.activity && (
          <section className="panel activity-panel">
            <div className="panel-heading">
              <div>
                <h2>Recent notifications</h2>
                <p>Updates delivered to your account</p>
              </div>
            </div>
            {dashboard.activity.length === 0 ? (
              <p className="empty-state">No notifications to show.</p>
            ) : (
              <ul className="activity-list">
                {dashboard.activity.map((notification) => {
                  const activity = formatActivity(notification)
                  return (
                    <li key={activity.id}>
                      <span className={`activity-dot${activity.isRead ? '' : ' is-unread'}`} />
                      <div>
                        <strong>{activity.title}</strong>
                        <p>{activity.message}</p>
                        <time>{activity.createdAt}</time>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </>
  )
}

export default DashboardPage
