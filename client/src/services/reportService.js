import apiClient from './apiClient.js'

const getTechnicianProductivity = async (params = {}) => (
  await apiClient.get('/reports/technician-productivity', { params })
).data
const getTicketAging = async (params = {}) => (
  await apiClient.get('/reports/ticket-aging', { params })
).data
const getTicketAgingCsv = async (params = {}) => (
  await apiClient.get('/reports/ticket-aging', {
    params: { ...params, format: 'csv' },
    responseType: 'blob',
  })
).data
const getSlaCompliance = async (params = {}) => (
  await apiClient.get('/reports/sla-compliance', { params })
).data
const getSlaComplianceCsv = async (params = {}) => (
  await apiClient.get('/reports/sla-compliance', {
    params: { ...params, format: 'csv' },
    responseType: 'blob',
  })
).data
const getRecurringFailures = async (params = {}) => (
  await apiClient.get('/reports/recurring-failures', { params })
).data
const getSatisfactionSummary = async (params = {}) => (
  await apiClient.get('/reports/satisfaction', { params })
).data
export default {
  getTechnicianProductivity,
  getTicketAging,
  getTicketAgingCsv,
  getSlaCompliance,
  getSlaComplianceCsv,
  getRecurringFailures,
  getSatisfactionSummary,
}
