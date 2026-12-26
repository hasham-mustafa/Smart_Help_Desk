import apiClient from './apiClient.js'

const list = async () => (await apiClient.get('/software-licenses')).data
const get = async (id) => (await apiClient.get(`/software-licenses/${id}`)).data
const create = async (input) => (await apiClient.post('/software-licenses', input)).data
const update = async (id, input) => (
  await apiClient.patch(`/software-licenses/${id}`, input)
).data
const getExpiring = async (withinDays = 30) => (
  await apiClient.get('/software-licenses/expiring', { params: { withinDays } })
).data
const allocate = async (input) => (
  await apiClient.post('/software-licenses/allocations', input)
).data
const releaseAllocation = async (allocationId) => (
  await apiClient.patch(`/software-licenses/allocations/${allocationId}/release`)
).data
const getAllocationHistory = async (licenseId) => (
  await apiClient.get(`/software-licenses/${licenseId}/allocations`)
).data

export default {
  list,
  get,
  create,
  update,
  getExpiring,
  allocate,
  releaseAllocation,
  getAllocationHistory,
}
