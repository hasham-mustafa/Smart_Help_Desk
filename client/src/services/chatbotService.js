import apiClient from './apiClient.js'

const sendMessage = async (message) => (
  await apiClient.post('/chatbot/message', { message })
).data

export default {
  sendMessage,
}
