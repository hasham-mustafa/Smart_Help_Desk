import { useEffect, useState } from 'react'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import approvalService from '../../services/approvalService.js'

function ApprovalsPage() {
  const [approvals, setApprovals] = useState([])
  const [selectedApproval, setSelectedApproval] = useState(null)
  const [history, setHistory] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [requestType, setRequestType] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [reason, setReason] = useState('')
  const [comments, setComments] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    approvalService.listPending({
      page,
      limit: 20,
      requestType: requestType || undefined,
      search: search || undefined,
      sortBy,
      sortOrder: 'DESC',
    })
      .then((result) => {
        if (isMounted) {
          setApprovals(result.approvals)
          setPagination(result.pagination)
        }
      })
      .catch((error) => {
        if (isMounted) setErrorMessage(error.response?.data?.message || 'Pending approvals could not be loaded.')
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [page, requestType, search, sortBy])

  const reload = async () => {
    const result = await approvalService.listPending({
      page,
      limit: 20,
      requestType: requestType || undefined,
      search: search || undefined,
      sortBy,
      sortOrder: 'DESC',
    })
    setApprovals(result.approvals)
    setPagination(result.pagination)
  }

  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  const openApproval = async (approval) => {
    setErrorMessage('')
    try {
      const [detailResult, historyResult] = await Promise.all([
        approvalService.get(approval.id),
        approvalService.getHistory(approval.id),
      ])
      setSelectedApproval(detailResult.approval)
      setHistory(historyResult.history)
      setReason('')
      setComments('')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Approval details could not be loaded.')
    }
  }

  const handleDecision = async (decision) => {
    if (!selectedApproval) return
    if (decision === 'reject' && !reason.trim()) {
      setErrorMessage('Enter a reason before rejecting this request.')
      return
    }

    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      if (decision === 'approve') {
        await approvalService.approve(selectedApproval.id, { comments: comments.trim() || null })
        setSuccessMessage('Request approved.')
      } else {
        await approvalService.reject(selectedApproval.id, { reason: reason.trim() })
        setSuccessMessage('Request rejected.')
      }
      await reload()
      const [detailResult, historyResult] = await Promise.all([
        approvalService.get(selectedApproval.id),
        approvalService.getHistory(selectedApproval.id),
      ])
      setSelectedApproval(detailResult.approval)
      setHistory(historyResult.history)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'The approval decision could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const columns = [
    { key: 'request', label: 'Request', render: (approval) => approval.request?.title || `Request ${approval.requestId}` },
    { key: 'requester', label: 'Requester', render: (approval) => approval.request?.requester?.fullName || '—' },
    { key: 'requestType', label: 'Type', render: (approval) => approval.request?.requestType || '—' },
    { key: 'createdAt', label: 'Submitted', render: (approval) => new Date(approval.createdAt).toLocaleDateString() },
    { key: 'status', label: 'Status', render: (approval) => <StatusBadge status={approval.status} /> },
    { key: 'actions', label: 'Actions', render: (approval) => <button className="text-button" onClick={() => openApproval(approval)} type="button">Review</button> },
  ]

  return (
    <>
      <PageHeader
        description="Only approvals assigned to your authenticated account are shown."
        eyebrow="WORKFLOW"
        title="Pending approvals"
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}
      <form className="filter-row" onSubmit={handleSearch}>
        <input aria-label="Search pending approvals" className="text-input" maxLength={200} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search request title or description" value={searchInput} />
        <select aria-label="Filter approvals by request type" className="select-input" onChange={(event) => { setPage(1); setRequestType(event.target.value) }} value={requestType}>
          <option value="">All request types</option>
          <option>Equipment</option>
          <option>Software</option>
        </select>
        <select aria-label="Sort approvals by" className="select-input" onChange={(event) => { setPage(1); setSortBy(event.target.value) }} value={sortBy}>
          <option value="createdAt">Newest</option>
          <option value="requestTitle">Request title</option>
          <option value="requestType">Request type</option>
        </select>
        <button className="button button-secondary" type="submit">Search</button>
      </form>
      <RequestState isLoading={isLoading} empty={!isLoading && approvals.length === 0} emptyMessage="You have no pending approvals." />
      {!isLoading && approvals.length > 0 && (
        <>
          <DataTable columns={columns} rows={approvals} />
          <Pagination onPageChange={setPage} page={pagination.page} totalPages={pagination.totalPages} />
        </>
      )}

      {selectedApproval && (
        <section className="panel detail-section">
          <div className="panel-heading">
            <div>
              <h2>{selectedApproval.request?.title || `Approval ${selectedApproval.id}`}</h2>
              <p>{selectedApproval.request?.requestType} request · {selectedApproval.request?.requester?.fullName}</p>
            </div>
            <button className="text-button" onClick={() => setSelectedApproval(null)} type="button">Close</button>
          </div>
          <p className="ticket-description">{selectedApproval.request?.description}</p>
          <p><StatusBadge status={selectedApproval.status} /> · Request status: <StatusBadge status={selectedApproval.request?.status} /></p>

          {selectedApproval.status === 'Pending' && selectedApproval.request?.status === 'Pending' && (
            <div className="approval-actions">
              <label className="form-field" htmlFor="approval-comments">
                Approval comments (optional)
                <textarea className="text-area" id="approval-comments" maxLength={5000} onChange={(event) => setComments(event.target.value)} value={comments} />
              </label>
              <button className="button button-primary" disabled={isSubmitting} onClick={() => handleDecision('approve')} type="button">Approve request</button>
              <label className="form-field" htmlFor="rejection-reason">
                Rejection reason (required)
                <textarea className="text-area" id="rejection-reason" maxLength={5000} onChange={(event) => setReason(event.target.value)} required value={reason} />
              </label>
              <button className="button button-secondary" disabled={isSubmitting || !reason.trim()} onClick={() => handleDecision('reject')} type="button">Reject request</button>
            </div>
          )}

          <div className="detail-section">
            <h3>Approval history</h3>
            {history.length === 0
              ? <p className="empty-state">No decisions have been recorded.</p>
              : (
                <ul className="simple-list">
                  {history.map((item) => (
                    <li key={item.id}>
                      <span>{item.oldStatus || 'Created'} → {item.newStatus} · {item.changedByUser?.fullName || 'Approver'}</span>
                      <span>{item.comments || 'No comments'}</span>
                      <time>{new Date(item.createdAt).toLocaleString()}</time>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </section>
      )}
    </>
  )
}

export default ApprovalsPage
