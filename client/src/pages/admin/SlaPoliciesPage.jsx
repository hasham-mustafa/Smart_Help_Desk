import { useEffect, useState } from 'react'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import referenceService from '../../services/referenceService.js'
import slaPolicyService from '../../services/slaPolicyService.js'

const priorities = ['Low', 'Medium', 'High', 'Critical']
const emptyForm = {
  categoryId: '',
  priority: 'Medium',
  responseTimeMinutes: '',
  resolutionTimeMinutes: '',
}

function SlaPoliciesPage() {
  const [categories, setCategories] = useState([])
  const [policies, setPolicies] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingPolicy, setEditingPolicy] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadData = async () => {
    const [categoryResult, policyResult] = await Promise.all([
      referenceService.listTicketCategories(),
      slaPolicyService.list(),
    ])
    setCategories(categoryResult.categories)
    setPolicies(policyResult.policies)
  }

  useEffect(() => {
    let isMounted = true
    Promise.all([
      referenceService.listTicketCategories(),
      slaPolicyService.list(),
    ])
      .then(([categoryResult, policyResult]) => {
        if (isMounted) {
          setCategories(categoryResult.categories)
          setPolicies(policyResult.policies)
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'SLA policies could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [])

  const resetForm = () => {
    setEditingPolicy(null)
    setForm(emptyForm)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    const input = {
      categoryId: Number(form.categoryId),
      priority: form.priority,
      responseTimeMinutes: Number(form.responseTimeMinutes),
      resolutionTimeMinutes: Number(form.resolutionTimeMinutes),
    }

    try {
      if (editingPolicy) {
        await slaPolicyService.update(editingPolicy.id, input)
        setSuccessMessage('SLA policy updated. Existing ticket deadlines were not changed.')
      } else {
        await slaPolicyService.create(input)
        setSuccessMessage('SLA policy created for future tickets.')
      }
      resetForm()
      await loadData()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'SLA policy could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startEditing = (policy) => {
    setEditingPolicy(policy)
    setForm({
      categoryId: String(policy.categoryId),
      priority: policy.priority,
      responseTimeMinutes: String(policy.responseTimeMinutes),
      resolutionTimeMinutes: String(policy.resolutionTimeMinutes),
    })
    setSuccessMessage('')
  }

  const togglePolicy = async (policy) => {
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await slaPolicyService.update(policy.id, { isActive: !policy.isActive })
      setSuccessMessage(
        policy.isActive
          ? 'Policy deactivated. Existing ticket deadlines remain unchanged.'
          : 'Policy activated for future tickets.',
      )
      await loadData()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'SLA policy status could not be changed.')
    }
  }

  const columns = [
    { key: 'category', label: 'Category', render: (policy) => policy.category?.name || '—' },
    { key: 'priority', label: 'Priority' },
    { key: 'responseTimeMinutes', label: 'Response (minutes)' },
    { key: 'resolutionTimeMinutes', label: 'Resolution (minutes)' },
    { key: 'isActive', label: 'Status', render: (policy) => <StatusBadge status={policy.isActive ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (policy) => (
        <div className="inline-actions">
          <button className="text-button" onClick={() => startEditing(policy)} type="button">Edit</button>
          <button className="text-button" onClick={() => togglePolicy(policy)} type="button">
            {policy.isActive ? 'Deactivate' : 'Activate'}
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        description="Set response and resolution targets by ticket category and priority. Durations use elapsed calendar minutes."
        eyebrow="ADMINISTRATION"
        title="SLA policies"
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}

      <section className="panel detail-section">
        <h2>{editingPolicy ? 'Update policy' : 'Create policy'}</h2>
        <p className="field-hint">
          Tickets created without a matching active policy show “Not configured.” Existing ticket deadlines are kept when a policy changes.
        </p>
        <form className="form-layout" onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="sla-category">
            Ticket category
            <select
              className="select-input"
              disabled={Boolean(editingPolicy)}
              id="sla-category"
              onChange={(event) => setForm((current) => ({ ...current, categoryId: event.target.value }))}
              required
              value={form.categoryId}
            >
              <option value="">Choose category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </label>
          <label className="form-field" htmlFor="sla-priority">
            Priority
            <select
              className="select-input"
              disabled={Boolean(editingPolicy)}
              id="sla-priority"
              onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}
              value={form.priority}
            >
              {priorities.map((priority) => <option key={priority}>{priority}</option>)}
            </select>
          </label>
          <label className="form-field" htmlFor="sla-response-minutes">
            Response target (minutes)
            <input
              className="text-input"
              id="sla-response-minutes"
              max="525600"
              min="1"
              onChange={(event) => setForm((current) => ({ ...current, responseTimeMinutes: event.target.value }))}
              required
              type="number"
              value={form.responseTimeMinutes}
            />
          </label>
          <label className="form-field" htmlFor="sla-resolution-minutes">
            Resolution target (minutes)
            <input
              className="text-input"
              id="sla-resolution-minutes"
              max="525600"
              min="1"
              onChange={(event) => setForm((current) => ({ ...current, resolutionTimeMinutes: event.target.value }))}
              required
              type="number"
              value={form.resolutionTimeMinutes}
            />
          </label>
          <div className="form-actions">
            <button className="button button-primary" disabled={isSubmitting || categories.length === 0} type="submit">
              {isSubmitting ? 'Saving…' : editingPolicy ? 'Save policy' : 'Create policy'}
            </button>
            {editingPolicy && (
              <button className="button button-secondary" onClick={resetForm} type="button">Cancel edit</button>
            )}
          </div>
        </form>
      </section>

      <RequestState isLoading={isLoading} empty={!isLoading && policies.length === 0} emptyMessage="No SLA policies configured." />
      {!isLoading && policies.length > 0 && <DataTable columns={columns} rows={policies} />}
    </>
  )
}

export default SlaPoliciesPage
