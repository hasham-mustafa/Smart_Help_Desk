import apiClient from './apiClient.js'

const list = async (params = {}) => (
  await apiClient.get('/notifications', { params })
).data
const markAsRead = async (id) => (
  await apiClient.patch(`/notifications/${id}/read`)
).data
const markAllAsRead = async () => (
  await apiClient.patch('/notifications/read-all')
).data

export default {
  list,
  markAsRead,
  markAllAsRead,
}
