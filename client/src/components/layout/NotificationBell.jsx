import { useCallback, useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import notificationService from '../../services/notificationService.js'

function NotificationBell() {
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const refresh = useCallback(async () => {
    try {
      const result = await notificationService.list({ page: 1, limit: 10 })
      setNotifications(result.notifications)
      setUnreadCount(result.unreadCount)
      setErrorMessage('')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Notifications could not be loaded.')
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    const loadNotifications = async () => {
      try {
        const result = await notificationService.list({ page: 1, limit: 10 })
        if (isMounted) {
          setNotifications(result.notifications)
          setUnreadCount(result.unreadCount)
          setErrorMessage('')
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Notifications could not be loaded.')
        }
      }
    }
    loadNotifications()
    const intervalId = window.setInterval(loadNotifications, 60_000)
    return () => {
      isMounted = false
      window.clearInterval(intervalId)
    }
  }, [])

  const handleOpen = () => {
    const shouldOpen = !isOpen
    setIsOpen(shouldOpen)
    if (shouldOpen) refresh()
  }

  const handleMarkRead = async (notification) => {
    try {
      await notificationService.markAsRead(notification.id)
      await refresh()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Notification could not be marked as read.')
    }
  }

  const handleMarkAllRead = async () => {
    try {
      const result = await notificationService.markAllAsRead()
      setUnreadCount(result.unreadCount)
      await refresh()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Notifications could not be marked as read.')
    }
  }

  return (
    <div className="notification-menu">
      <button
        aria-controls="notification-popover"
        aria-expanded={isOpen}
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        className="notification-trigger"
        onClick={handleOpen}
        type="button"
      >
        <Bell aria-hidden="true" size={19} />
        {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
      </button>
      {isOpen && (
        <section className="notification-popover" id="notification-popover" aria-label="Notifications">
          <div className="notification-header">
            <div>
              <strong>Notifications</strong>
              <span>{unreadCount} unread</span>
            </div>
            <button className="text-button" disabled={unreadCount === 0} onClick={handleMarkAllRead} type="button">
              Mark all read
            </button>
          </div>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
          {notifications.length === 0
            ? <p className="empty-state">No notifications to display.</p>
            : (
              <ul className="notification-list">
                {notifications.map((notification) => (
                  <li className={notification.isRead ? '' : 'is-unread'} key={notification.id}>
                    <div className="notification-copy">
                      <strong>{notification.title}</strong>
                      <p>{notification.message}</p>
                      <time>{new Date(notification.createdAt).toLocaleString()}</time>
                    </div>
                    {!notification.isRead && (
                      <button
                        aria-label={`Mark ${notification.title} as read`}
                        className="text-button"
                        onClick={() => handleMarkRead(notification)}
                        type="button"
                      >
                        Mark read
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}
    </div>
  )
}

export default NotificationBell
