import apiClient from './apiClient.js'

const login = async (credentials) => {
  const { data } = await apiClient.post('/auth/login', credentials)
  return data
}

const register = async (input) => {
  const { data } = await apiClient.post('/auth/register', input)
  return data
}

const getCurrentUser = async () => {
  const { data } = await apiClient.get('/auth/me')
  return data.user
}

export default {
  login,
  register,
  getCurrentUser,
}
