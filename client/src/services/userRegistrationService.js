import apiClient from './apiClient.js'

const listPending = async (params = {}) => (
  await apiClient.get('/users/pending-registrations', { params })
).data

const approve = async (id) => (
  await apiClient.patch(`/users/${id}/approve`)
).data

export default {
  listPending,
  approve,
}
