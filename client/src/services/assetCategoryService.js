import apiClient from './apiClient.js'

const list = async () => (await apiClient.get('/asset-categories')).data
const create = async (input) => (await apiClient.post('/asset-categories', input)).data
const update = async (id, input) => (
  await apiClient.patch(`/asset-categories/${id}`, input)
).data
const remove = async (id) => (await apiClient.delete(`/asset-categories/${id}`)).data

export default {
  list,
  create,
  update,
  remove,
}
