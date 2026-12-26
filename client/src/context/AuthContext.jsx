import { useCallback, useEffect, useMemo, useState } from 'react'
import AuthContext from './authContext.js'
import authService from '../services/authService.js'
import { getStoredToken, storeToken } from '../services/apiClient.js'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let isMounted = true

    const restoreSession = async () => {
      if (!getStoredToken()) {
        setIsLoading(false)
        return
      }

      try {
        const currentUser = await authService.getCurrentUser()
        if (isMounted) {
          setUser(currentUser)
        }
      } catch (error) {
        if (isMounted) {
          setAuthError(error.response?.status === 401
            ? 'Your session expired. Please sign in again.'
            : 'Could not restore your session. Check that the helpdesk server is available.')
          setUser(null)
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    restoreSession()

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    const clearExpiredSession = () => {
      setUser(null)
      setAuthError('Your session expired. Please sign in again.')
      setIsLoading(false)
    }

    window.addEventListener('smarthelpdesk:unauthorized', clearExpiredSession)
    return () => {
      window.removeEventListener('smarthelpdesk:unauthorized', clearExpiredSession)
    }
  }, [])

  const login = useCallback(async (credentials) => {
    setAuthError('')
    const result = await authService.login(credentials)
    storeToken(result.token)
    setUser(result.user)
    return result.user
  }, [])

  const logout = useCallback(() => {
    storeToken(null)
    setUser(null)
    setAuthError('')
  }, [])

  const value = useMemo(() => ({
    user,
    isLoading,
    authError,
    login,
    logout,
  }), [user, isLoading, authError, login, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
