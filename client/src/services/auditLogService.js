import apiClient from './apiClient.js'

const list = async (params = {}) => (await apiClient.get('/audit-logs', { params })).data

export default { list }
