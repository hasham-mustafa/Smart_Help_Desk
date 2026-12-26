import apiClient from './apiClient.js'

const listCurrent = async () => (await apiClient.get('/asset-assignments')).data
const assign = async (input) => (await apiClient.post('/asset-assignments', input)).data
const returnAsset = async (assignmentId) => (
  await apiClient.patch(`/asset-assignments/${assignmentId}/return`)
).data
const getAssetHistory = async (assetId) => (
  await apiClient.get(`/asset-assignments/assets/${assetId}/assignments`)
).data
const getEmployeeAssets = async (employeeId) => (
  await apiClient.get(`/asset-assignments/users/${employeeId}/assets`)
).data

export default {
  listCurrent,
  assign,
  returnAsset,
  getAssetHistory,
  getEmployeeAssets,
}
