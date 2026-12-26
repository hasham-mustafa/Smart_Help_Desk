import apiClient from './apiClient.js'

const list = async () => (await apiClient.get('/asset-maintenance')).data
const get = async (id) => (await apiClient.get(`/asset-maintenance/${id}`)).data
const create = async (input) => (await apiClient.post('/asset-maintenance', input)).data
const update = async (id, input) => (
  await apiClient.patch(`/asset-maintenance/${id}`, input)
).data
const getAssetHistory = async (assetId) => (
  await apiClient.get(`/asset-maintenance/assets/${assetId}/maintenance`)
).data

export default {
  list,
  get,
  create,
  update,
  getAssetHistory,
}
