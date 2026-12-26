import apiClient from './apiClient.js'

const listCategories = async () => (
  await apiClient.get('/knowledge-categories')
).data
const createCategory = async (input) => (
  await apiClient.post('/knowledge-categories', input)
).data
const updateCategory = async (id, input) => (
  await apiClient.patch(`/knowledge-categories/${id}`, input)
).data
const removeCategory = async (id) => (
  await apiClient.delete(`/knowledge-categories/${id}`)
).data
const listArticles = async (params = {}) => (
  await apiClient.get('/knowledge-articles', { params })
).data
const searchArticles = async (params = {}) => (
  await apiClient.get('/knowledge-articles/search', { params })
).data
const suggestArticles = async (params = {}) => (
  await apiClient.get('/knowledge-articles/suggestions', { params })
).data
const getArticle = async (id) => (
  await apiClient.get(`/knowledge-articles/${id}`)
).data
const createArticle = async (input) => (
  await apiClient.post('/knowledge-articles', input)
).data
const updateArticle = async (id, input) => (
  await apiClient.patch(`/knowledge-articles/${id}`, input)
).data
const publishArticle = async (id) => (
  await apiClient.patch(`/knowledge-articles/${id}/publish`)
).data
const unpublishArticle = async (id) => (
  await apiClient.patch(`/knowledge-articles/${id}/unpublish`)
).data

export default {
  listCategories,
  createCategory,
  updateCategory,
  removeCategory,
  listArticles,
  searchArticles,
  suggestArticles,
  getArticle,
  createArticle,
  updateArticle,
  publishArticle,
  unpublishArticle,
}
