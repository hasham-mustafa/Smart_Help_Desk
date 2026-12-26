import apiClient from './apiClient.js'

const list = async (params = {}) => (
  await apiClient.get('/service-requests', { params })
).data
const listMine = async (params = {}) => (
  await apiClient.get('/service-requests/my', { params })
).data
const get = async (id) => (await apiClient.get(`/service-requests/${id}`)).data
const create = async (input) => (
  await apiClient.post('/service-requests', input)
).data
const update = async (id, input) => (
  await apiClient.patch(`/service-requests/${id}`, input)
).data
const cancel = async (id) => (
  await apiClient.patch(`/service-requests/${id}/cancel`)
).data

export default {
  list,
  listMine,
  get,
  create,
  update,
  cancel,
}
