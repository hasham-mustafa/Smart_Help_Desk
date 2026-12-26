import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import ticketService from '../../services/ticketService.js'

const statusOptions = [
  'Open',
  'Assigned',
  'In Progress',
  'Waiting for User',
  'Resolved',
  'Closed',
  'Reopened',
]
const priorityOptions = ['Low', 'Medium', 'High', 'Critical']

function TicketsPage() {
  const [tickets, setTickets] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortOrder, setSortOrder] = useState('DESC')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    ticketService.list({
      page,
      limit: 20,
      status: status || undefined,
      priority: priority || undefined,
      search: search || undefined,
      sortBy,
      sortOrder,
    })
      .then((result) => {
        if (isMounted) {
          setTickets(result.tickets)
          setPagination(result.pagination)
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Tickets could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [page, priority, search, sortBy, sortOrder, status])

  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  const columns = [
    {
      key: 'ticketNumber',
      label: 'Ticket',
      render: (ticket) => <Link to={`/tickets/${ticket.id}`}>{ticket.ticketNumber}</Link>,
    },
    { key: 'title', label: 'Title' },
    {
      key: 'status',
      label: 'Status',
      render: (ticket) => <StatusBadge status={ticket.status} />,
    },
    { key: 'priority', label: 'Priority' },
    { key: 'category', label: 'Category', render: (ticket) => ticket.category?.name || '—' },
    {
      key: 'createdAt',
      label: 'Created',
      render: (ticket) => new Date(ticket.createdAt).toLocaleDateString(),
    },
  ]

  return (
    <>
      <PageHeader
        description="Search and track tickets you are permitted to view."
        eyebrow="SUPPORT"
        title="Tickets"
        action={<Link className="button button-primary" to="/tickets/new">Create ticket</Link>}
      />

      <form className="filter-row" onSubmit={handleSearch}>
        <input
          aria-label="Search tickets"
          className="text-input"
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search ticket number or text"
          value={searchInput}
        />
        <select
          aria-label="Filter by status"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setStatus(event.target.value)
          }}
          value={status}
        >
          <option value="">All statuses</option>
          {statusOptions.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select
          aria-label="Filter by priority"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setPriority(event.target.value)
          }}
          value={priority}
        >
          <option value="">All priorities</option>
          {priorityOptions.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select
          aria-label="Sort tickets by"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setSortBy(event.target.value)
          }}
          value={sortBy}
        >
          <option value="createdAt">Created</option>
          <option value="updatedAt">Recently updated</option>
          <option value="ticketNumber">Ticket number</option>
          <option value="title">Title</option>
          <option value="status">Status</option>
          <option value="priority">Priority</option>
        </select>
        <select
          aria-label="Sort order"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setSortOrder(event.target.value)
          }}
          value={sortOrder}
        >
          <option value="DESC">Descending</option>
          <option value="ASC">Ascending</option>
        </select>
        <button className="button button-secondary" type="submit">Search</button>
      </form>

      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      <RequestState isLoading={isLoading} empty={!isLoading && !errorMessage && tickets.length === 0} emptyMessage="No tickets match these filters." />
      {!isLoading && !errorMessage && tickets.length > 0 && (
        <>
          <p className="result-count">{pagination.total} ticket{pagination.total === 1 ? '' : 's'}</p>
          <DataTable columns={columns} rows={tickets} />
          <Pagination
            onPageChange={setPage}
            page={pagination.page}
            totalPages={pagination.totalPages}
          />
        </>
      )}
    </>
  )
}

export default TicketsPage
