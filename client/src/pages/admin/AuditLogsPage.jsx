import { useEffect, useState } from 'react'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import auditLogService from '../../services/auditLogService.js'

const formatValues = (values) => values ? JSON.stringify(values, null, 2) : 'No values recorded.'

const columns = [
  {
    key: 'createdAt',
    label: 'Time',
    render: (row) => new Date(row.createdAt).toLocaleString(),
  },
  {
    key: 'actor',
    label: 'Actor',
    render: (row) => row.user?.fullName || 'System',
  },
  { key: 'action', label: 'Action' },
  {
    key: 'entity',
    label: 'Record',
    render: (row) => `${row.entityType} #${row.entityId}`,
  },
  {
    key: 'values',
    label: 'Recorded changes',
    render: (row) => (
      <details>
        <summary>View values</summary>
        <pre className="audit-values">{formatValues({
          old: row.oldValues,
          new: row.newValues,
        })}</pre>
      </details>
    ),
  },
  { key: 'ipAddress', label: 'IP address' },
]

function AuditLogsPage() {
  const [entries, setEntries] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 })
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ action: '', startDate: '', endDate: '' })
  const [appliedFilters, setAppliedFilters] = useState({})
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    auditLogService.list({ page, limit: 25, ...appliedFilters })
      .then((result) => {
        if (!isMounted) return
        setEntries(result.items)
        setPagination(result.pagination)
        setErrorMessage('')
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Audit log entries could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [appliedFilters, page])

  const handleFilter = (event) => {
    event.preventDefault()
    setIsLoading(true)
    setPage(1)
    setAppliedFilters({
      action: filters.action.trim() || undefined,
      startDate: filters.startDate || undefined,
      endDate: filters.endDate || undefined,
    })
  }

  const handlePageChange = (nextPage) => {
    setIsLoading(true)
    setPage(nextPage)
  }

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Audit logs"
        description="Read-only history of account, ticket, and asset changes."
      />
      <section className="panel detail-section">
        <form className="filter-bar" onSubmit={handleFilter}>
          <label className="form-field">
            Action contains
            <input
              className="text-input"
              maxLength={100}
              onChange={(event) => setFilters({ ...filters, action: event.target.value })}
              value={filters.action}
            />
          </label>
          <label className="form-field">
            From
            <input
              className="text-input"
              onChange={(event) => setFilters({ ...filters, startDate: event.target.value })}
              type="date"
              value={filters.startDate}
            />
          </label>
          <label className="form-field">
            Through
            <input
              className="text-input"
              onChange={(event) => setFilters({ ...filters, endDate: event.target.value })}
              type="date"
              value={filters.endDate}
            />
          </label>
          <button className="button button-secondary" type="submit">Apply filters</button>
        </form>
        <RequestState isLoading={isLoading} error={errorMessage} />
        {!isLoading && !errorMessage && (
          <>
            <DataTable columns={columns} rows={entries} emptyMessage="No audit events match these filters." />
            <Pagination
              onPageChange={handlePageChange}
              page={pagination.page}
              totalPages={pagination.totalPages}
            />
          </>
        )}
      </section>
    </>
  )
}

export default AuditLogsPage
