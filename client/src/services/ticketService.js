import apiClient from './apiClient.js'

const list = async (params = {}) => (await apiClient.get('/tickets', { params })).data
const get = async (id) => (await apiClient.get(`/tickets/${id}`)).data
const create = async (input) => (await apiClient.post('/tickets', input)).data
const update = async (id, input) => (await apiClient.patch(`/tickets/${id}`, input)).data
const assign = async (id, input) => (await apiClient.patch(`/tickets/${id}/assign`, input)).data
const updateStatus = async (id, status) => (
  await apiClient.patch(`/tickets/${id}/status`, { status })
).data
const addComment = async (id, input) => (
  await apiClient.post(`/tickets/${id}/comments`, input)
).data
const submitSurvey = async (id, input) => (
  await apiClient.post(`/tickets/${id}/survey`, input)
).data
const getHistory = async (id) => (await apiClient.get(`/tickets/${id}/history`)).data
const getAttachments = async (id) => (
  await apiClient.get(`/tickets/${id}/attachments`)
).data
const uploadAttachment = async (id, file) => {
  const formData = new FormData()
  formData.append('file', file)
  return (await apiClient.post(`/tickets/${id}/attachments`, formData)).data
}
const downloadAttachment = async (ticketId, attachmentId) => (
  await apiClient.get(`/tickets/${ticketId}/attachments/${attachmentId}/download`, {
    responseType: 'blob',
  })
).data

export default {
  list,
  get,
  create,
  update,
  assign,
  updateStatus,
  addComment,
  submitSurvey,
  getHistory,
  getAttachments,
  uploadAttachment,
  downloadAttachment,
}
