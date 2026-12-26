import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth.js'
import NotificationBell from '../components/layout/NotificationBell.jsx'

const navigation = [
  { label: 'Dashboard', to: '/', roles: ['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin'] },
  { label: 'Tickets', to: '/tickets', roles: ['Employee', 'Technician', 'Team Lead', 'Admin'] },
  { label: 'Assets', to: '/assets', roles: ['Asset Manager', 'Admin'] },
  { label: 'Asset categories', to: '/asset-categories', roles: ['Asset Manager', 'Admin'] },
  { label: 'Software licenses', to: '/licenses', roles: ['Asset Manager', 'Admin'] },
  { label: 'Requests', to: '/requests', roles: ['Employee', 'Asset Manager', 'Admin'] },
  { label: 'Approvals', to: '/approvals', roles: ['Asset Manager', 'Admin'] },
  { label: 'Knowledge base', to: '/knowledge', roles: ['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin'] },
  { label: 'Knowledge categories', to: '/knowledge-categories', roles: ['Admin'] },
  { label: 'SLA policies', to: '/sla-policies', roles: ['Admin'] },
  { label: 'Pending registrations', to: '/pending-registrations', roles: ['Admin'] },
  { label: 'Staff and departments', to: '/staff-management', roles: ['Admin'] },
  { label: 'Audit logs', to: '/audit-logs', roles: ['Admin'] },
  { label: 'Reports', to: '/reports', roles: ['Technician', 'Team Lead', 'Admin'] },
  { label: 'Help chatbot', to: '/chatbot', roles: ['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin'] },
]

function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const roleNames = user.roles.map((role) => role.name)
  const visibleNavigation = navigation.filter((item) => (
    item.roles.some((role) => roleNames.includes(role))
  ))

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="app-shell">
      <button
        aria-expanded={isMenuOpen}
        aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        className="mobile-menu-toggle"
        onClick={() => setIsMenuOpen((open) => !open)}
        type="button"
      >
        {isMenuOpen ? 'Close' : 'Menu'}
      </button>

      <aside className={`app-sidebar${isMenuOpen ? ' is-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">SD</div>
          <div>
            <strong>SmartHelpDesk</strong>
            <span>IT service workspace</span>
          </div>
        </div>

        <nav aria-label="Main navigation" className="sidebar-navigation">
          <p className="sidebar-label">WORKSPACE</p>
          {visibleNavigation.map((item) => (
            <NavLink
              className={({ isActive }) => `sidebar-link${isActive ? ' is-active' : ''}`}
              end={item.to === '/'}
              key={item.to}
              onClick={() => setIsMenuOpen(false)}
              to={item.to}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-profile">
          <div className="avatar" aria-hidden="true">
            {user.fullName.split(/\s+/).map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
          </div>
          <div className="profile-copy">
            <strong>{user.fullName}</strong>
            <span>{roleNames.join(', ')}</span>
          </div>
          <button className="icon-button" onClick={handleLogout} type="button">
            Sign out
          </button>
        </div>
      </aside>

      {isMenuOpen && (
        <button
          aria-label="Close navigation menu"
          className="mobile-menu-backdrop"
          onClick={() => setIsMenuOpen(false)}
          type="button"
        />
      )}

      <div className="app-main">
        <header className="app-topbar">
          <div>
            <p className="topbar-kicker">SMART HELPDESK</p>
            <p className="topbar-title">IT service management</p>
          </div>
          <div className="topbar-user">
            <span>{user.fullName}</span>
            <span className="topbar-role">{roleNames[0]}</span>
          </div>
          <NotificationBell />
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default AppLayout
