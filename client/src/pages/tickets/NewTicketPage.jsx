import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import referenceService from '../../services/referenceService.js'
import ticketService from '../../services/ticketService.js'

function NewTicketPage() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [isLoadingCategories, setIsLoadingCategories] = useState(true)
  const [categoryError, setCategoryError] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [priority, setPriority] = useState('Medium')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    referenceService.listTicketCategories()
      .then((result) => {
        if (isMounted) setCategories(result.categories)
      })
      .catch((error) => {
        if (isMounted) {
          setCategoryError(error.response?.data?.message || 'Ticket categories could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoadingCategories(false)
      })

    return () => {
      isMounted = false
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')

    try {
      const result = await ticketService.create({
        title: title.trim(),
        description: description.trim(),
        categoryId: Number(categoryId),
        priority,
      })
      navigate(`/tickets/${result.ticket.id}`)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Ticket could not be created.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader
        description="Tell support what is happening. Your account will be recorded as the requester."
        eyebrow="SUPPORT"
        title="Create a ticket"
        action={<Link className="button button-secondary" to="/tickets">Back to tickets</Link>}
      />

      <RequestState
        error={categoryError}
        isLoading={isLoadingCategories}
        empty={!isLoadingCategories && !categoryError && categories.length === 0}
        emptyMessage="No active ticket categories are available."
      />

      {!isLoadingCategories && !categoryError && categories.length > 0 && (
        <form className="panel form-layout" onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="ticket-title">
            Title
            <input
              className="text-input"
              id="ticket-title"
              maxLength={200}
              onChange={(event) => setTitle(event.target.value)}
              required
              value={title}
            />
          </label>

          <label className="form-field" htmlFor="ticket-category">
            Category
            <select
              className="select-input"
              id="ticket-category"
              onChange={(event) => setCategoryId(event.target.value)}
              required
              value={categoryId}
            >
              <option value="">Choose a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="ticket-priority">
            Priority
            <select
              className="select-input"
              id="ticket-priority"
              onChange={(event) => setPriority(event.target.value)}
              value={priority}
            >
              {['Low', 'Medium', 'High', 'Critical'].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>

          <label className="form-field" htmlFor="ticket-description">
            Description
            <textarea
              className="text-area"
              id="ticket-description"
              maxLength={20000}
              onChange={(event) => setDescription(event.target.value)}
              required
              value={description}
            />
          </label>

          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}

          <div className="form-actions">
            <button className="button button-primary" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Creating…' : 'Submit ticket'}
            </button>
            <Link className="button button-secondary" to="/tickets">Cancel</Link>
          </div>
        </form>
      )}
    </>
  )
}

export default NewTicketPage
