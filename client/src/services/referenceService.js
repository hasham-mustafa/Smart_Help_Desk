import apiClient from './apiClient.js'
import assetCategoryService from './assetCategoryService.js'

const listAssetCategories = assetCategoryService.list
const listTicketCategories = async () => (
  await apiClient.get('/ticket-categories')
).data
const listUsers = async (params = {}) => (
  await apiClient.get('/users', { params })
).data
const listSupportTeams = async () => (await apiClient.get('/support-teams')).data

export default {
  listAssetCategories,
  listTicketCategories,
  listUsers,
  listSupportTeams,
}
