import apiClient from './apiClient.js'

const list = async () => (await apiClient.get('/sla-policies')).data
const create = async (input) => (await apiClient.post('/sla-policies', input)).data
const update = async (id, input) => (
  await apiClient.patch(`/sla-policies/${id}`, input)
).data

export default {
  list,
  create,
  update,
}
