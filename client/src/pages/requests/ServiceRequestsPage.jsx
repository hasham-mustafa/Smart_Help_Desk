import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import useAuth from '../../hooks/useAuth.js'
import serviceRequestService from '../../services/serviceRequestService.js'

const requestStatuses = ['Pending', 'Approved', 'Rejected', 'Fulfilled', 'Cancelled']

function ServiceRequestsPage() {
  const { user } = useAuth()
  const isManager = user.roles.some((role) => ['Admin', 'Asset Manager'].includes(role.name))
  const [requests, setRequests] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [requestType, setRequestType] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortOrder, setSortOrder] = useState('DESC')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [selectedRequest, setSelectedRequest] = useState(null)
  const [editRequest, setEditRequest] = useState(null)
  const [formType, setFormType] = useState('Equipment')
  const [formTitle, setFormTitle] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    const listRequests = isManager
      ? serviceRequestService.list
      : serviceRequestService.listMine
    listRequests({
      page,
      limit: 20,
      status: status || undefined,
      requestType: requestType || undefined,
      search: search || undefined,
      sortBy,
      sortOrder,
    })
      .then((result) => {
        if (isMounted) {
          setRequests(result.serviceRequests)
          setPagination(result.pagination)
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Service requests could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [isManager, page, requestType, search, sortBy, sortOrder, status])

  const reload = async () => {
    const listRequests = isManager
      ? serviceRequestService.list
      : serviceRequestService.listMine
    const result = await listRequests({
      page,
      limit: 20,
      status: status || undefined,
      requestType: requestType || undefined,
      search: search || undefined,
      sortBy,
      sortOrder,
    })
    setRequests(result.serviceRequests)
    setPagination(result.pagination)
  }

  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  const resetForm = () => {
    setEditRequest(null)
    setFormType('Equipment')
    setFormTitle('')
    setFormDescription('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    const input = {
      requestType: formType,
      title: formTitle.trim(),
      description: formDescription.trim(),
    }
    try {
      if (editRequest) {
        await serviceRequestService.update(editRequest.id, input)
        setSuccessMessage('Request updated.')
      } else {
        await serviceRequestService.create(input)
        setSuccessMessage('Request submitted for approval.')
      }
      resetForm()
      await reload()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Service request could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const openRequest = async (request) => {
    setErrorMessage('')
    try {
      const result = await serviceRequestService.get(request.id)
      setSelectedRequest(result.serviceRequest)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Request details could not be loaded.')
    }
  }

  const startEditing = (request) => {
    setEditRequest(request)
    setFormType(request.requestType)
    setFormTitle(request.title)
    setFormDescription(request.description)
    setSuccessMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleCancel = async (request) => {
    if (!window.confirm(`Cancel request "${request.title}"?`)) return
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await serviceRequestService.cancel(request.id)
      setSuccessMessage('Request cancelled.')
      if (selectedRequest?.id === request.id) {
        const result = await serviceRequestService.get(request.id)
        setSelectedRequest(result.serviceRequest)
      }
      await reload()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Request could not be cancelled.')
    }
  }

  const columns = [
    { key: 'id', label: 'ID', render: (request) => `SR-${request.id}` },
    { key: 'title', label: 'Request', render: (request) => <button className="text-button" onClick={() => openRequest(request)} type="button">{request.title}</button> },
    { key: 'requestType', label: 'Type' },
    { key: 'status', label: 'Status', render: (request) => <StatusBadge status={request.status} /> },
    { key: 'requester', label: 'Requester', render: (request) => request.requester?.fullName || `User ${request.requesterId}` },
    { key: 'createdAt', label: 'Submitted', render: (request) => new Date(request.createdAt).toLocaleDateString() },
    {
      key: 'actions',
      label: 'Actions',
      render: (request) => (
        <div className="inline-actions">
          <button className="text-button" onClick={() => openRequest(request)} type="button">View</button>
          {request.requesterId === user.id && request.status === 'Pending' && (
            <>
              <button className="text-button" onClick={() => startEditing(request)} type="button">Edit</button>
              <button className="text-button danger-text" onClick={() => handleCancel(request)} type="button">Cancel</button>
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        description={isManager ? 'Review requests within your authorized scope.' : 'Create and track your own equipment or software requests.'}
        eyebrow="REQUESTS"
        title="Service requests"
        action={<Link className="button button-secondary" to="/approvals">Approvals</Link>}
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}

      <details className="panel expandable-form" open={Boolean(editRequest)}>
        <summary>{editRequest ? 'Update pending request' : 'Submit a request'}</summary>
        <form className="form-layout" onSubmit={handleSubmit}>
          <label className="form-field" htmlFor="request-type">
            Request type
            <select className="select-input" id="request-type" onChange={(event) => setFormType(event.target.value)} value={formType}>
              <option>Equipment</option>
              <option>Software</option>
            </select>
          </label>
          <label className="form-field" htmlFor="request-title">
            Title
            <input className="text-input" id="request-title" maxLength={200} onChange={(event) => setFormTitle(event.target.value)} required value={formTitle} />
          </label>
          <label className="form-field" htmlFor="request-description">
            Description
            <textarea className="text-area" id="request-description" maxLength={20000} onChange={(event) => setFormDescription(event.target.value)} required value={formDescription} />
          </label>
          <div className="form-actions">
            <button className="button button-primary" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Saving…' : editRequest ? 'Save changes' : 'Submit request'}
            </button>
            {editRequest && <button className="button button-secondary" onClick={resetForm} type="button">Cancel edit</button>}
          </div>
        </form>
      </details>

      <form className="filter-row" onSubmit={handleSearch}>
        <input aria-label="Search service requests" className="text-input" onChange={(event) => setSearchInput(event.target.value)} placeholder="Search title or description" value={searchInput} />
        <select aria-label="Filter by request type" className="select-input" onChange={(event) => { setPage(1); setRequestType(event.target.value) }} value={requestType}>
          <option value="">All types</option>
          <option>Equipment</option>
          <option>Software</option>
        </select>
        <select aria-label="Filter by request status" className="select-input" onChange={(event) => { setPage(1); setStatus(event.target.value) }} value={status}>
          <option value="">All statuses</option>
          {requestStatuses.map((value) => <option key={value}>{value}</option>)}
        </select>
        <select aria-label="Sort service requests by" className="select-input" onChange={(event) => { setPage(1); setSortBy(event.target.value) }} value={sortBy}>
          <option value="createdAt">Newest</option>
          <option value="updatedAt">Recently updated</option>
          <option value="title">Title</option>
          <option value="status">Status</option>
          <option value="requestType">Type</option>
        </select>
        <select aria-label="Sort order" className="select-input" onChange={(event) => { setPage(1); setSortOrder(event.target.value) }} value={sortOrder}>
          <option value="DESC">Descending</option>
          <option value="ASC">Ascending</option>
        </select>
        <button className="button button-secondary" type="submit">Search</button>
      </form>

      <RequestState isLoading={isLoading} empty={!isLoading && !errorMessage && requests.length === 0} emptyMessage="No service requests match these filters." />
      {!isLoading && requests.length > 0 && (
        <>
          <DataTable columns={columns} rows={requests} />
          <Pagination onPageChange={setPage} page={pagination.page} totalPages={pagination.totalPages} />
        </>
      )}

      {selectedRequest && (
        <section className="panel detail-section">
          <div className="panel-heading">
            <div>
              <h2>Request SR-{selectedRequest.id}</h2>
              <p>{selectedRequest.title}</p>
            </div>
            <button className="text-button" onClick={() => setSelectedRequest(null)} type="button">Close</button>
          </div>
          <div className="detail-meta">
            <div><span>Type</span><strong>{selectedRequest.requestType}</strong></div>
            <div><span>Status</span><StatusBadge status={selectedRequest.status} /></div>
            <div><span>Requester</span><strong>{selectedRequest.requester?.fullName || `User ${selectedRequest.requesterId}`}</strong></div>
          </div>
          <p className="ticket-description">{selectedRequest.description}</p>
          {selectedRequest.approvals?.length > 0 && (
            <div className="detail-section">
              <h3>Approval progress</h3>
              <ul className="simple-list">
                {selectedRequest.approvals.map((approval) => (
                  <li key={approval.id}>
                    <span>{approval.approver?.fullName || 'Approver'} · <StatusBadge status={approval.status} /></span>
                    <span>{approval.comments || 'No comments'}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </>
  )
}

export default ServiceRequestsPage
