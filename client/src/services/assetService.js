import apiClient from './apiClient.js'

const list = async (params = {}) => (await apiClient.get('/assets', { params })).data
const get = async (id) => (await apiClient.get(`/assets/${id}`)).data
const create = async (input) => (await apiClient.post('/assets', input)).data
const update = async (id, input) => (await apiClient.patch(`/assets/${id}`, input)).data
const archive = async (id) => (await apiClient.delete(`/assets/${id}`)).data
const lookup = async (identifier) => (
  await apiClient.get('/assets/lookup', { params: { identifier } })
).data
const getTickets = async (id) => (await apiClient.get(`/assets/${id}/tickets`)).data

export default {
  list,
  get,
  create,
  update,
  archive,
  lookup,
  getTickets,
}
