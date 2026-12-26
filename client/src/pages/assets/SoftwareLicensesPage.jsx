import { useEffect, useState } from 'react'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import referenceService from '../../services/referenceService.js'
import softwareLicenseService from '../../services/softwareLicenseService.js'

const blankLicense = {
  softwareName: '',
  licenseKey: '',
  totalSeats: '',
  expiryDate: '',
  renewalCost: '',
  isActive: true,
}

function SoftwareLicensesPage() {
  const [licenses, setLicenses] = useState([])
  const [expiringLicenses, setExpiringLicenses] = useState([])
  const [employees, setEmployees] = useState([])
  const [allocations, setAllocations] = useState([])
  const [selectedLicenseId, setSelectedLicenseId] = useState('')
  const [allocationUserId, setAllocationUserId] = useState('')
  const [licenseForm, setLicenseForm] = useState(blankLicense)
  const [editingLicense, setEditingLicense] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    Promise.all([
      softwareLicenseService.list(),
      softwareLicenseService.getExpiring(30),
      referenceService.listUsers({ page: 1, limit: 100, role: 'Employee', isActive: true }),
    ])
      .then((results) => {
        if (isMounted) {
          setLicenses(results[0].licenses)
          setExpiringLicenses(results[1].licenses)
          setEmployees(results[2].users)
        }
      })
      .catch((error) => {
        if (isMounted) setErrorMessage(error.response?.data?.message || 'License data could not be loaded.')
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [])

  const reloadLicenses = async () => {
    const [licenseResult, expiringResult] = await Promise.all([
      softwareLicenseService.list(),
      softwareLicenseService.getExpiring(30),
    ])
    setLicenses(licenseResult.licenses)
    setExpiringLicenses(expiringResult.licenses)
  }

  const loadAllocationHistory = async (licenseId) => {
    setSelectedLicenseId(String(licenseId))
    setErrorMessage('')
    try {
      const result = await softwareLicenseService.getAllocationHistory(licenseId)
      setAllocations(result.allocations)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Allocation history could not be loaded.')
    }
  }

  const handleCreateLicense = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    const input = {
      softwareName: licenseForm.softwareName.trim(),
      licenseKey: licenseForm.licenseKey,
      totalSeats: Number(licenseForm.totalSeats),
      expiryDate: licenseForm.expiryDate || null,
      renewalCost: licenseForm.renewalCost === '' ? null : Number(licenseForm.renewalCost),
      isActive: licenseForm.isActive,
    }
    try {
      await softwareLicenseService.create(input)
      setLicenseForm(blankLicense)
      await reloadLicenses()
      setSuccessMessage('Software license created. The license key is not returned by the API.')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Software license could not be created.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleUpdateLicense = async (license, event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const input = {
      softwareName: formData.get('softwareName').trim(),
      totalSeats: Number(formData.get('totalSeats')),
      expiryDate: formData.get('expiryDate') || null,
      renewalCost: formData.get('renewalCost') === '' ? null : Number(formData.get('renewalCost')),
      isActive: formData.get('isActive') === 'on',
    }

    const replacementKey = formData.get('licenseKey').trim()
    if (replacementKey) input.licenseKey = replacementKey

    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await softwareLicenseService.update(license.id, input)
      await reloadLicenses()
      setSuccessMessage(`${license.softwareName} was updated. License keys remain hidden.`)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'License details could not be updated.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startEditingLicense = (license) => {
    setEditingLicense(license)
    setSuccessMessage('')
    setErrorMessage('')
  }

  const handleAllocate = async (event) => {
    event.preventDefault()
    if (!selectedLicenseId || !allocationUserId) return
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await softwareLicenseService.allocate({
        licenseId: Number(selectedLicenseId),
        userId: Number(allocationUserId),
      })
      await loadAllocationHistory(selectedLicenseId)
      setSuccessMessage('License allocated to the employee.')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'License could not be allocated.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRelease = async (allocation) => {
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await softwareLicenseService.releaseAllocation(allocation.id)
      await loadAllocationHistory(selectedLicenseId)
      setSuccessMessage('Allocation released; its history has been preserved.')
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Allocation could not be released.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const licenseColumns = [
    { key: 'softwareName', label: 'Software' },
    { key: 'totalSeats', label: 'Seats' },
    { key: 'expiryDate', label: 'Expiry date', render: (license) => license.expiryDate || 'No expiry date' },
    { key: 'isActive', label: 'Status', render: (license) => <StatusBadge status={license.isActive ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (license) => (
        <div className="inline-actions">
          <button className="text-button" onClick={() => startEditingLicense(license)} type="button">
            Edit details
          </button>
          <button className="text-button" onClick={() => loadAllocationHistory(license.id)} type="button">
            Allocation history
          </button>
        </div>
      ),
    },
  ]

  if (isLoading) return <RequestState isLoading />

  return (
    <>
      <PageHeader
        description="Track seat capacity and expiration without displaying stored license keys."
        eyebrow="SOFTWARE"
        title="Software licenses"
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}

      <details className="panel expandable-form">
        <summary>Add a software license</summary>
        <form className="form-layout" onSubmit={handleCreateLicense}>
          <label className="form-field" htmlFor="software-name">
            Software name
            <input className="text-input" id="software-name" maxLength={150} onChange={(event) => setLicenseForm((current) => ({ ...current, softwareName: event.target.value }))} required value={licenseForm.softwareName} />
          </label>
          <label className="form-field" htmlFor="license-key">
            License key
            <input autoComplete="new-password" className="text-input" id="license-key" maxLength={255} onChange={(event) => setLicenseForm((current) => ({ ...current, licenseKey: event.target.value }))} required type="password" value={licenseForm.licenseKey} />
          </label>
          <div className="form-grid">
            <label className="form-field" htmlFor="license-seats">
              Total seats
              <input className="text-input" id="license-seats" min="1" onChange={(event) => setLicenseForm((current) => ({ ...current, totalSeats: event.target.value }))} required type="number" value={licenseForm.totalSeats} />
            </label>
            <label className="form-field" htmlFor="license-expiry">
              Expiration date
              <input className="text-input" id="license-expiry" onChange={(event) => setLicenseForm((current) => ({ ...current, expiryDate: event.target.value }))} type="date" value={licenseForm.expiryDate} />
            </label>
            <label className="form-field" htmlFor="license-cost">
              Renewal cost
              <input className="text-input" id="license-cost" min="0" onChange={(event) => setLicenseForm((current) => ({ ...current, renewalCost: event.target.value }))} step="0.01" type="number" value={licenseForm.renewalCost} />
            </label>
          </div>
          <label className="checkbox-field">
            <input checked={licenseForm.isActive} onChange={(event) => setLicenseForm((current) => ({ ...current, isActive: event.target.checked }))} type="checkbox" />
            License is active
          </label>
          <button className="button button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Saving…' : 'Save license'}
          </button>
        </form>
      </details>

      <section className="panel detail-section">
        <h2>All licenses</h2>
        <DataTable columns={licenseColumns} emptyMessage="No software licenses recorded." rows={licenses} />
      </section>

      {editingLicense && (
        <section className="panel detail-section">
          <h2>Update {editingLicense.softwareName}</h2>
          <p className="field-hint">The stored license key is never returned. Enter a replacement only if it must change.</p>
          <form className="form-layout" onSubmit={(event) => handleUpdateLicense(editingLicense, event)}>
            <label className="form-field" htmlFor="edit-software-name">
              Software name
              <input className="text-input" defaultValue={editingLicense.softwareName} id="edit-software-name" maxLength={150} name="softwareName" required />
            </label>
            <label className="form-field" htmlFor="edit-license-key">
              Replacement license key (optional)
              <input autoComplete="new-password" className="text-input" id="edit-license-key" maxLength={255} name="licenseKey" type="password" />
            </label>
            <div className="form-grid">
              <label className="form-field" htmlFor="edit-license-seats">
                Total seats
                <input className="text-input" defaultValue={editingLicense.totalSeats} id="edit-license-seats" min="1" name="totalSeats" required type="number" />
              </label>
              <label className="form-field" htmlFor="edit-license-expiry">
                Expiration date
                <input className="text-input" defaultValue={editingLicense.expiryDate || ''} id="edit-license-expiry" name="expiryDate" type="date" />
              </label>
              <label className="form-field" htmlFor="edit-license-cost">
                Renewal cost
                <input className="text-input" defaultValue={editingLicense.renewalCost ?? ''} id="edit-license-cost" min="0" name="renewalCost" step="0.01" type="number" />
              </label>
            </div>
            <label className="checkbox-field">
              <input defaultChecked={editingLicense.isActive} name="isActive" type="checkbox" />
              License is active
            </label>
            <div className="form-actions">
              <button className="button button-primary" disabled={isSubmitting} type="submit">Save changes</button>
              <button className="button button-secondary" onClick={() => setEditingLicense(null)} type="button">Cancel</button>
            </div>
          </form>
        </section>
      )}

      <section className="panel detail-section">
        <h2>Expiring in the next 30 days</h2>
        <DataTable
          columns={[
            { key: 'softwareName', label: 'Software' },
            { key: 'expiryDate', label: 'Expires' },
            { key: 'totalSeats', label: 'Seats' },
          ]}
          emptyMessage="No active licenses are expiring in this period."
          rows={expiringLicenses}
        />
      </section>

      {selectedLicenseId && (
        <section className="panel detail-section">
          <h2>License allocation history</h2>
          <p className="field-hint">
            Active seats: {allocations.filter((allocation) => !allocation.revokedAt).length}
            {' / '}
            {licenses.find((license) => String(license.id) === selectedLicenseId)?.totalSeats ?? '—'}
          </p>
          <form className="filter-row" onSubmit={handleAllocate}>
            <select
              aria-label="Select employee"
              className="select-input"
              onChange={(event) => setAllocationUserId(event.target.value)}
              value={allocationUserId}
            >
              <option value="">Choose employee</option>
              {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.fullName}</option>)}
            </select>
            <button className="button button-secondary" disabled={isSubmitting || !allocationUserId} type="submit">
              Allocate seat
            </button>
          </form>
          <DataTable
            columns={[
              { key: 'user', label: 'Employee', render: (allocation) => allocation.user?.fullName || `User ${allocation.userId}` },
              { key: 'allocatedAt', label: 'Allocated', render: (allocation) => new Date(allocation.allocatedAt).toLocaleString() },
              { key: 'revokedAt', label: 'Released', render: (allocation) => allocation.revokedAt ? new Date(allocation.revokedAt).toLocaleString() : 'Active' },
              {
                key: 'action',
                label: 'Action',
                render: (allocation) => allocation.revokedAt
                  ? '—'
                  : <button className="text-button danger-text" disabled={isSubmitting} onClick={() => handleRelease(allocation)} type="button">Release</button>,
              },
            ]}
            emptyMessage="No allocations recorded for this license."
            rows={allocations}
          />
        </section>
      )}
    </>
  )
}

export default SoftwareLicensesPage
