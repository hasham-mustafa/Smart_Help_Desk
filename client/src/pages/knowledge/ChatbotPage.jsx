import { useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader.jsx'
import chatbotService from '../../services/chatbotService.js'

function ChatbotPage() {
  const [message, setMessage] = useState('')
  const [conversation, setConversation] = useState([])
  const [isSending, setIsSending] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [sessionId, setSessionId] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    const text = message.trim()
    if (!text || isSending) return

    setConversation((current) => [...current, { role: 'user', text, id: `u-${Date.now()}` }])
    setMessage('')
    setErrorMessage('')
    setIsSending(true)
    try {
      const result = await chatbotService.sendMessage(text)
      setSessionId(result.sessionId)
      setConversation((current) => [...current, {
        role: 'bot',
        text: result.reply,
        fallback: result.fallback,
        suggestions: result.suggestedArticles,
        id: `b-${Date.now()}`,
      }])
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Chatbot could not respond. Please try again.')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <>
      <PageHeader
        description="Ask a support question. The rule-based assistant may also suggest published articles."
        eyebrow="SELF SERVICE"
        title="Help chatbot"
      />
      <section aria-label="Chatbot conversation" className="panel chatbot-panel">
        {conversation.length === 0
          ? <p className="empty-state">Type a question to start a conversation.</p>
          : (
            <ol className="chat-message-list">
              {conversation.map((entry) => (
                <li className={`chat-message ${entry.role}`} key={entry.id}>
                  <span className="chat-author">{entry.role === 'user' ? 'You' : 'Helpdesk assistant'}</span>
                  <p>{entry.text}</p>
                  {entry.fallback && <span className="field-hint">No matching active rule was found.</span>}
                  {entry.suggestions?.length > 0 && (
                    <div className="chat-suggestions">
                      <strong>Suggested articles</strong>
                      {entry.suggestions.map((article) => (
                        <Link key={article.id} to={`/knowledge/${article.id}`}>{article.title}</Link>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}

        {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
        {isSending && <p className="loading-state" role="status">Finding a response…</p>}
        <form className="chat-form" onSubmit={handleSubmit}>
          <label className="visually-hidden" htmlFor="chat-message">Your question</label>
          <textarea
            className="text-area"
            id="chat-message"
            maxLength={1000}
            onChange={(event) => setMessage(event.target.value)}
            placeholder="Describe what you need help with"
            required
            value={message}
          />
          <button className="button button-primary" disabled={isSending || !message.trim()} type="submit">
            Send
          </button>
        </form>
        {sessionId && <p className="field-hint">Conversation session {sessionId} is stored by the helpdesk.</p>}
      </section>
    </>
  )
}

export default ChatbotPage
