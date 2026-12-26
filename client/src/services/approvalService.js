import apiClient from './apiClient.js'

const listPending = async (params = {}) => (
  await apiClient.get('/approvals/pending', { params })
).data
const get = async (id) => (await apiClient.get(`/approvals/${id}`)).data
const approve = async (id, input = {}) => (
  await apiClient.patch(`/approvals/${id}/approve`, input)
).data
const reject = async (id, input) => (
  await apiClient.patch(`/approvals/${id}/reject`, input)
).data
const getHistory = async (id) => (
  await apiClient.get(`/approvals/${id}/history`)
).data

export default {
  listPending,
  get,
  approve,
  reject,
  getHistory,
}
