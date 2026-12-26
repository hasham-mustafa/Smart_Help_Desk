import axios from 'axios'

const TOKEN_STORAGE_KEY = 'smarthelpdesk.token'

export const getStoredToken = () => window.localStorage.getItem(TOKEN_STORAGE_KEY)

export const storeToken = (token) => {
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token)
    return
  }

  window.localStorage.removeItem(TOKEN_STORAGE_KEY)
}

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config?.url || ''
    const isLoginRequest = /\/auth\/(login|register)$/.test(requestUrl)

    if (error.response?.status === 401 && !isLoginRequest) {
      storeToken(null)
      window.dispatchEvent(new Event('smarthelpdesk:unauthorized'))
    }

    return Promise.reject(error)
  },
)

export default apiClient
