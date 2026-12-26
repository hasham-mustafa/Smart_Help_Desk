import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import useAuth from '../../hooks/useAuth.js'
import referenceService from '../../services/referenceService.js'
import reportService from '../../services/reportService.js'

const statusOptions = [
  'Open',
  'Assigned',
  'In Progress',
  'Waiting for User',
  'Resolved',
  'Closed',
  'Reopened',
]
const priorities = ['Low', 'Medium', 'High', 'Critical']

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function ReportsPage() {
  const { user } = useAuth()
  const roles = useMemo(() => user.roles.map((role) => role.name), [user.roles])
  const isTechnician = roles.includes('Technician')
  const canViewOrganizationReports = roles.some((role) => ['Admin', 'Team Lead'].includes(role))
  const [technicians, setTechnicians] = useState([])
  const [selectedTechnician, setSelectedTechnician] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [priority, setPriority] = useState('')
  const [status, setStatus] = useState('')
  const [filters, setFilters] = useState({})
  const [reports, setReports] = useState({})
  const [errors, setErrors] = useState([])
  const [loadedReportKey, setLoadedReportKey] = useState('')
  const reportKey = JSON.stringify({
    filters,
    selectedTechnician,
    isTechnician,
    canViewOrganizationReports,
  })
  const isLoading = loadedReportKey !== reportKey

  useEffect(() => {
    if (!canViewOrganizationReports || isTechnician) return undefined
    let isMounted = true
    const loadTechnicians = async () => {
      try {
        let members
        if (roles.includes('Team Lead')) {
          const result = await referenceService.listSupportTeams()
          members = result.teams.flatMap((team) => team.members)
        } else {
          let page = 1
          let totalPages = 1
          members = []
          do {
            const result = await referenceService.listUsers({
              page,
              limit: 100,
              role: 'Technician',
              isActive: true,
            })
            members.push(...result.users)
            totalPages = result.pagination.totalPages
            page += 1
          } while (page <= totalPages)
        }
        const uniqueTechnicians = [...new Map(
          members
            .filter((member) => {
              const roleNames = (member.roles || []).map((role) => (
                typeof role === 'string' ? role : role.name
              ))
              return member.isActive && roleNames.includes('Technician')
            })
            .map((member) => [member.id, member]),
        ).values()]
        if (isMounted) setTechnicians(uniqueTechnicians)
      } catch {
        if (isMounted) setErrors(['Technician options could not be loaded.'])
      }
    }
    loadTechnicians()
    return () => {
      isMounted = false
    }
  }, [canViewOrganizationReports, isTechnician, roles])

  const productivityParams = useMemo(() => (
    isTechnician
      ? {
          startDate: filters.startDate,
          endDate: filters.endDate,
        }
      : {
          startDate: filters.startDate,
          endDate: filters.endDate,
          technicianId: selectedTechnician || undefined,
        }
  ), [filters, isTechnician, selectedTechnician])

  useEffect(() => {
    let isMounted = true
    const requests = [
      ['aging', reportService.getTicketAging(filters)],
    ]
    if (canViewOrganizationReports) {
      requests.push(['sla', reportService.getSlaCompliance(filters)])
      requests.push(['recurring', reportService.getRecurringFailures(filters)])
      requests.push(['satisfaction', reportService.getSatisfactionSummary({
        startDate: filters.startDate,
        endDate: filters.endDate,
      })])
    }
    if (isTechnician || selectedTechnician) {
      requests.push(['productivity', reportService.getTechnicianProductivity(productivityParams)])
    }

    Promise.allSettled(requests.map(([, request]) => request))
      .then((results) => {
        if (!isMounted) return
        const nextReports = {}
        const nextErrors = []
        results.forEach((result, index) => {
          const [name] = requests[index]
          if (result.status === 'fulfilled') {
            nextReports[name] = result.value.report
          } else {
            nextErrors.push(
              result.reason.response?.data?.message || `${name} report could not be loaded.`,
            )
          }
        })
        setReports(nextReports)
        setErrors(nextErrors)
        setLoadedReportKey(reportKey)
      })
    return () => {
      isMounted = false
    }
  }, [canViewOrganizationReports, filters, isTechnician, productivityParams, reportKey, selectedTechnician])

  const handleFilter = (event) => {
    event.preventDefault()
    setFilters({
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      priority: priority || undefined,
      status: status || undefined,
    })
  }

  const handleCsv = async (kind) => {
    try {
      const blob = kind === 'aging'
        ? await reportService.getTicketAgingCsv(filters)
        : await reportService.getSlaComplianceCsv(filters)
      downloadBlob(blob, kind === 'aging' ? 'ticket-aging.csv' : 'sla-compliance.csv')
    } catch (error) {
      setErrors((current) => [
        ...current,
        error.response?.data?.message || 'CSV export could not be generated.',
      ])
    }
  }

  const agingColumns = [
    { key: 'ticketNumber', label: 'Ticket', render: (ticket) => <Link to={`/tickets/${ticket.id}`}>{ticket.ticketNumber}</Link> },
    { key: 'title', label: 'Title' },
    { key: 'status', label: 'Status', render: (ticket) => <StatusBadge status={ticket.status} /> },
    { key: 'priority', label: 'Priority' },
    { key: 'createdAt', label: 'Created', render: (ticket) => new Date(ticket.createdAt).toLocaleDateString() },
    { key: 'ageDays', label: 'Age (days)' },
    { key: 'technician', label: 'Technician', render: (ticket) => ticket.assignments?.[0]?.technician?.fullName || 'Unassigned' },
    { key: 'team', label: 'Team', render: (ticket) => ticket.assignments?.[0]?.team?.name || '—' },
  ]

  return (
    <>
      <PageHeader
        description="Operational reports calculated from tickets, assignments, timestamps, and SLA deadlines."
        eyebrow="ANALYTICS"
        title="Reports"
        action={<button className="button button-secondary" onClick={() => window.print()} type="button">Print reports</button>}
      />
      {errors.map((error, index) => <p className="form-error" key={`${index}-${error}`} role="alert">{error}</p>)}

      <form className="filter-row report-filters" onSubmit={handleFilter}>
        {canViewOrganizationReports && !isTechnician && (
          <select
            aria-label="Select technician"
            className="select-input"
            onChange={(event) => setSelectedTechnician(event.target.value)}
            value={selectedTechnician}
          >
            <option value="">Choose technician</option>
            {technicians.map((technician) => (
              <option key={technician.id} value={technician.id}>{technician.fullName}</option>
            ))}
          </select>
        )}
        <label className="form-field" htmlFor="report-start-date">
          From
          <input className="text-input" id="report-start-date" onChange={(event) => setStartDate(event.target.value)} type="date" value={startDate} />
        </label>
        <label className="form-field" htmlFor="report-end-date">
          To
          <input className="text-input" id="report-end-date" onChange={(event) => setEndDate(event.target.value)} type="date" value={endDate} />
        </label>
        <select aria-label="Filter reports by priority" className="select-input" onChange={(event) => setPriority(event.target.value)} value={priority}>
          <option value="">All priorities</option>
          {priorities.map((item) => <option key={item}>{item}</option>)}
        </select>
        <select aria-label="Filter reports by status" className="select-input" onChange={(event) => setStatus(event.target.value)} value={status}>
          <option value="">All statuses</option>
          {statusOptions.map((item) => <option key={item}>{item}</option>)}
        </select>
        <button className="button button-secondary" type="submit">Apply filters</button>
      </form>

      {isLoading && <RequestState isLoading />}

      {!isLoading && reports.productivity && (
        <section className="panel detail-section">
          <h2>Technician productivity · {reports.productivity.technician.fullName}</h2>
          <div className="metric-grid">
            {Object.entries(reports.productivity.metrics).map(([label, value]) => (
              <article className="metric-card" key={label}>
                <p>{label.replace(/([A-Z])/g, ' $1')}</p>
                <strong>{value === null ? '—' : value}</strong>
              </article>
            ))}
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { name: 'Resolved within SLA', value: reports.productivity.metrics.resolvedWithinSla },
                { name: 'Resolved outside SLA', value: reports.productivity.metrics.resolvedOutsideSla },
              ]}>
                <CartesianGrid stroke="#e9edf4" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="value" fill="#2155cd" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {!isLoading && reports.aging && (
        <section className="panel detail-section report-section">
          <div className="panel-heading">
            <div>
              <h2>Ticket aging</h2>
              <p>{reports.aging.total} visible tickets · older than 7 days are highlighted in the export</p>
            </div>
            <button className="button button-secondary" onClick={() => handleCsv('aging')} type="button">Export CSV</button>
          </div>
          {reports.aging.tickets.length === 0
            ? <p className="empty-state">No tickets match these filters.</p>
            : <DataTable columns={agingColumns} rows={reports.aging.tickets} />}
          {reports.aging.truncated && <p className="field-hint">Only the first 5,000 matching tickets are included.</p>}
        </section>
      )}

      {!isLoading && reports.sla && (
        <section className="panel detail-section report-section">
          <div className="panel-heading">
            <div>
              <h2>SLA compliance</h2>
              <p>Response and resolution are calculated separately; pending milestones are excluded from compliance percentages.</p>
            </div>
            <button className="button button-secondary" onClick={() => handleCsv('sla')} type="button">Export CSV</button>
          </div>
          <div className="chart-container">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={[
                { name: 'Response', ...reports.sla.response },
                { name: 'Resolution', ...reports.sla.resolution },
              ]}>
                <CartesianGrid stroke="#e9edf4" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="met" stackId="sla" fill="#18865b" />
                <Bar dataKey="missed" stackId="sla" fill="#c64343" />
                <Bar dataKey="pending" stackId="sla" fill="#d08a17" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p>Tickets examined: {reports.sla.totalTickets} · SLA milestones: {reports.sla.totalConfiguredMilestones}</p>
          <p>
            Response compliance: {reports.sla.response.compliancePercent ?? '—'}%
            {' · '}
            Resolution compliance: {reports.sla.resolution.compliancePercent ?? '—'}%
          </p>
          {reports.sla.truncated && <p className="field-hint">Only the first 10,000 tickets are included.</p>}
        </section>
      )}

      {!isLoading && reports.satisfaction && (
        <section className="panel detail-section report-section">
          <h2>Customer satisfaction</h2>
          <p>
            {reports.satisfaction.totalResponses} responses
            {' · '}
            Average rating: {reports.satisfaction.averageRating ?? '—'} / 5
          </p>
          {reports.satisfaction.totalResponses === 0
            ? <p className="empty-state">No survey responses match this period.</p>
            : (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reports.satisfaction.distribution}>
                    <CartesianGrid stroke="#e9edf4" strokeDasharray="4 4" vertical={false} />
                    <XAxis dataKey="rating" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#18865b" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
        </section>
      )}

      {!isLoading && reports.recurring && (
        <section className="panel detail-section report-section">
          <h2>Recurring failures</h2>
          <p>Only repeat category, asset, or matching-title groups are listed. No incidents are synthesized.</p>
          {reports.recurring.categories.length === 0
            && reports.recurring.assets.length === 0
            && reports.recurring.repeatedTitles.length === 0
            ? <p className="empty-state">No repeated incidents found in the selected range.</p>
            : (
              <div className="dashboard-panels">
                {[
                  ['Categories', reports.recurring.categories.map((row) => ({ name: row.category, count: row.incidentCount }))],
                  ['Assets', reports.recurring.assets.map((row) => ({ name: row.assetTag, count: row.incidentCount }))],
                  ['Repeated ticket titles', reports.recurring.repeatedTitles.map((row) => ({ name: row.problem, count: row.incidentCount }))],
                ].map(([title, data]) => (
                  data.length > 0 && (
                    <section className="panel chart-panel" key={title}>
                      <h3>{title}</h3>
                      <div className="chart-container">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={data}>
                            <CartesianGrid stroke="#e9edf4" strokeDasharray="4 4" vertical={false} />
                            <XAxis dataKey="name" hide={data.length > 5} />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Bar dataKey="count" fill="#2155cd" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </section>
                  )
                ))}
              </div>
            )}
          {reports.recurring.truncated && <p className="field-hint">Only the first 10,000 tickets are included.</p>}
        </section>
      )}
    </>
  )
}

export default ReportsPage
