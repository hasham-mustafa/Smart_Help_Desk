import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import assetAssignmentService from '../../services/assetAssignmentService.js'
import assetMaintenanceService from '../../services/assetMaintenanceService.js'
import assetService from '../../services/assetService.js'
import referenceService from '../../services/referenceService.js'

function AssetDetailsPage() {
  const { id } = useParams()
  const [asset, setAsset] = useState(null)
  const [assignments, setAssignments] = useState([])
  const [maintenanceRecords, setMaintenanceRecords] = useState([])
  const [tickets, setTickets] = useState([])
  const [employees, setEmployees] = useState([])
  const [employeeId, setEmployeeId] = useState('')
  const [maintenanceType, setMaintenanceType] = useState('Preventive')
  const [description, setDescription] = useState('')
  const [maintenanceDate, setMaintenanceDate] = useState('')
  const [nextMaintenanceDate, setNextMaintenanceDate] = useState('')
  const [cost, setCost] = useState('')
  const [performedBy, setPerformedBy] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [actionMessage, setActionMessage] = useState('')

  const loadData = useCallback(async () => Promise.all([
    assetService.get(id),
    assetAssignmentService.getAssetHistory(id),
    assetMaintenanceService.getAssetHistory(id),
    assetService.getTickets(id),
    referenceService.listUsers({ page: 1, limit: 100, role: 'Employee', isActive: true }),
  ]), [id])

  const applyData = ([assetResult, assignmentResult, maintenanceResult, ticketResult, employeeResult]) => {
    setAsset(assetResult.asset)
    setAssignments(assignmentResult.assignments)
    setMaintenanceRecords(maintenanceResult.maintenanceRecords)
    setTickets(ticketResult.tickets)
    setEmployees(employeeResult.users)
  }

  useEffect(() => {
    let isMounted = true
    loadData()
      .then((results) => {
        if (isMounted) applyData(results)
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Asset details could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [loadData])

  const runAction = async (action, successMessage) => {
    setIsSubmitting(true)
    setErrorMessage('')
    setActionMessage('')
    try {
      await action()
      applyData(await loadData())
      setActionMessage(successMessage)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'The asset operation could not be completed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAssign = (event) => {
    event.preventDefault()
    if (!employeeId) return
    runAction(
      () => assetAssignmentService.assign({ assetId: Number(id), userId: Number(employeeId) }),
      'Asset assigned successfully.',
    )
    setEmployeeId('')
  }

  const handleReturn = (assignment) => runAction(
    () => assetAssignmentService.returnAsset(assignment.id),
    'Asset returned successfully.',
  )

  const handleMaintenance = (event) => {
    event.preventDefault()
    runAction(
      () => assetMaintenanceService.create({
        assetId: Number(id),
        maintenanceType,
        description: description.trim(),
        maintenanceDate,
        nextMaintenanceDate: nextMaintenanceDate || null,
        cost: cost === '' ? null : Number(cost),
        performedBy: performedBy.trim() || null,
      }),
      'Maintenance record added.',
    )
    setDescription('')
    setMaintenanceDate('')
    setNextMaintenanceDate('')
    setCost('')
    setPerformedBy('')
  }

  if (isLoading) return <RequestState isLoading />
  if (errorMessage && !asset) return <p className="form-error" role="alert">{errorMessage}</p>
  if (!asset) return <p className="empty-state">Asset not found.</p>

  const currentAssignment = assignments.find((assignment) => !assignment.returnedAt)
  const canAssign = asset.status === 'Purchased' && !currentAssignment

  return (
    <>
      <PageHeader
        description={`${asset.name} · ${asset.category?.name || 'Uncategorized'}`}
        eyebrow={asset.assetTag}
        title="Asset details"
        action={(
          <>
            <Link className="button button-secondary" to={`/assets/${asset.id}/edit`}>Edit asset</Link>
            <Link className="button button-secondary" to="/assets">Back to inventory</Link>
          </>
        )}
      />

      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {actionMessage && <p className="inline-notice" role="status">{actionMessage}</p>}

      <section className="panel detail-summary">
        <div className="detail-meta">
          <div><span>Status</span><StatusBadge status={asset.status} /></div>
          <div><span>Category type</span><strong>{asset.category?.type || '—'}</strong></div>
          <div><span>Serial number</span><strong>{asset.serialNumber || '—'}</strong></div>
          <div><span>Manufacturer / model</span><strong>{[asset.manufacturer, asset.model].filter(Boolean).join(' ') || '—'}</strong></div>
          <div><span>Purchase date</span><strong>{asset.purchaseDate || '—'}</strong></div>
          <div><span>Warranty expiry</span><strong>{asset.warrantyExpiry || '—'}</strong></div>
        </div>
      </section>

      <section className="panel detail-section">
        <h2>Asset assignment</h2>
        {currentAssignment ? (
          <div className="assignment-card">
            <p>
              Currently assigned to <strong>{currentAssignment.assignedUser?.fullName || 'employee'}</strong>
              {currentAssignment.assignedAt
                ? ` since ${new Date(currentAssignment.assignedAt).toLocaleDateString()}`
                : ''}
            </p>
            <button
              className="button button-secondary"
              disabled={isSubmitting}
              onClick={() => handleReturn(currentAssignment)}
              type="button"
            >
              Return asset
            </button>
          </div>
        ) : (
          <p className="empty-state">There is no active assignment.</p>
        )}
        {canAssign && (
          <form className="filter-row" onSubmit={handleAssign}>
            <select
              aria-label="Employee to receive asset"
              className="select-input"
              onChange={(event) => setEmployeeId(event.target.value)}
              required
              value={employeeId}
            >
              <option value="">Choose an active employee</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>{employee.fullName}</option>
              ))}
            </select>
            <button className="button button-secondary" disabled={isSubmitting || !employeeId} type="submit">
              Assign asset
            </button>
          </form>
        )}
        <DataTable
          columns={[
            { key: 'assignedUser', label: 'Employee', render: (row) => row.assignedUser?.fullName || '—' },
            { key: 'assignedAt', label: 'Assigned', render: (row) => row.assignedAt ? new Date(row.assignedAt).toLocaleDateString() : '—' },
            { key: 'returnedAt', label: 'Returned', render: (row) => row.returnedAt ? new Date(row.returnedAt).toLocaleDateString() : 'Current' },
            { key: 'assignedByUser', label: 'Recorded by', render: (row) => row.assignedByUser?.fullName || '—' },
          ]}
          emptyMessage="No assignment history."
          rows={assignments}
        />
      </section>

      <section className="panel detail-section">
        <h2>Maintenance history</h2>
        <DataTable
          columns={[
            { key: 'maintenanceDate', label: 'Date' },
            { key: 'maintenanceType', label: 'Type' },
            { key: 'description', label: 'Work performed' },
            { key: 'cost', label: 'Cost', render: (row) => row.cost == null ? '—' : row.cost },
            { key: 'performedBy', label: 'Performed by' },
          ]}
          emptyMessage="No maintenance has been recorded."
          rows={maintenanceRecords}
        />
        <form className="form-layout maintenance-form" onSubmit={handleMaintenance}>
          <h3>Record maintenance</h3>
          <label className="form-field" htmlFor="maintenance-type">
            Type
            <select className="select-input" id="maintenance-type" onChange={(event) => setMaintenanceType(event.target.value)} value={maintenanceType}>
              <option>Preventive</option>
              <option>Repair</option>
            </select>
          </label>
          <label className="form-field" htmlFor="maintenance-description">
            Description
            <textarea className="text-area" id="maintenance-description" maxLength={20000} onChange={(event) => setDescription(event.target.value)} required value={description} />
          </label>
          <div className="form-grid">
            <label className="form-field" htmlFor="maintenance-date">
              Maintenance date
              <input className="text-input" id="maintenance-date" onChange={(event) => setMaintenanceDate(event.target.value)} required type="date" value={maintenanceDate} />
            </label>
            <label className="form-field" htmlFor="next-maintenance-date">
              Next maintenance date
              <input className="text-input" id="next-maintenance-date" onChange={(event) => setNextMaintenanceDate(event.target.value)} type="date" value={nextMaintenanceDate} />
            </label>
            <label className="form-field" htmlFor="maintenance-cost">
              Cost
              <input className="text-input" id="maintenance-cost" min="0" onChange={(event) => setCost(event.target.value)} step="0.01" type="number" value={cost} />
            </label>
            <label className="form-field" htmlFor="performed-by">
              Performed by
              <input className="text-input" id="performed-by" maxLength={150} onChange={(event) => setPerformedBy(event.target.value)} value={performedBy} />
            </label>
          </div>
          <button className="button button-primary" disabled={isSubmitting} type="submit">Save maintenance record</button>
        </form>
      </section>

      <section className="panel detail-section">
        <h2>Tickets linked to this asset</h2>
        <p className="field-hint">Only tickets your account is allowed to view are returned.</p>
        <DataTable
          columns={[
            { key: 'ticketNumber', label: 'Ticket', render: (row) => <Link to={`/tickets/${row.id}`}>{row.ticketNumber}</Link> },
            { key: 'title', label: 'Title' },
            { key: 'status', label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
            { key: 'priority', label: 'Priority' },
          ]}
          emptyMessage="No linked tickets are visible to your account."
          rows={tickets}
        />
      </section>
    </>
  )
}

export default AssetDetailsPage
