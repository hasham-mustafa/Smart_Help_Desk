import { useEffect, useState } from 'react'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import userRegistrationService from '../../services/userRegistrationService.js'

function PendingRegistrationsPage() {
  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 })
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [approvingId, setApprovingId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    userRegistrationService.listPending({ page, limit: 20 })
      .then((result) => {
        if (!isMounted) return
        setUsers(result.users)
        setPagination(result.pagination)
        setErrorMessage('')
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(
            error.response?.data?.message || 'Pending employee registrations could not be loaded.',
          )
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [page, refreshKey])

  const handleApprove = async (user) => {
    setApprovingId(user.id)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await userRegistrationService.approve(user.id)
      setSuccessMessage(`${user.fullName} has been approved and can now sign in.`)
      setIsLoading(true)
      setRefreshKey((key) => key + 1)
    } catch (error) {
      setErrorMessage(
        error.response?.data?.message || 'The employee registration could not be approved.',
      )
    } finally {
      setApprovingId(null)
    }
  }

  const handlePageChange = (nextPage) => {
    setIsLoading(true)
    setPage(nextPage)
  }

  const columns = [
    { key: 'fullName', label: 'Employee' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    {
      key: 'createdAt',
      label: 'Requested',
      render: (user) => new Date(user.createdAt).toLocaleString(),
    },
    {
      key: 'roles',
      label: 'Requested role',
      render: (user) => user.roles.map((role) => role.name).join(', ') || 'Employee',
    },
    {
      key: 'approval',
      label: 'Action',
      render: (user) => (
        <button
          className="button button-primary"
          disabled={approvingId !== null}
          onClick={() => handleApprove(user)}
          type="button"
        >
          {approvingId === user.id ? 'Approving…' : 'Approve'}
        </button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Pending employee registrations"
        description="Review employee account requests. Approval allows sign-in but does not grant elevated roles."
      />
      <section className="panel detail-section">
        {successMessage && <p className="success-message" role="status">{successMessage}</p>}
        <RequestState isLoading={isLoading} error={errorMessage} />
        {!isLoading && !errorMessage && (
          <>
            <DataTable
              columns={columns}
              emptyMessage="There are no employee registrations waiting for approval."
              rows={users}
            />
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

export default PendingRegistrationsPage
