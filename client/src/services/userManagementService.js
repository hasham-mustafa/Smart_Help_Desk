import apiClient from './apiClient.js'

const listUsers = async (params = {}) => (
  await apiClient.get('/users', { params })
).data

const getManagementOptions = async () => (
  await apiClient.get('/users/management-options')
).data

const createDepartment = async (department) => (
  await apiClient.post('/users/departments', department)
).data

const updateRoleAndDepartment = async (id, values) => (
  await apiClient.patch(`/users/${id}/role-and-department`, values)
).data

export default {
  listUsers,
  getManagementOptions,
  createDepartment,
  updateRoleAndDepartment,
}
