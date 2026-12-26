import { useEffect, useState } from 'react'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import userManagementService from '../../services/userManagementService.js'

const pageSize = 20

const createSelections = (users) => Object.fromEntries(users.map((user) => [
  user.id,
  {
    roleId: String(user.roles?.[0]?.id || ''),
    departmentId: user.departmentId == null ? '' : String(user.departmentId),
  },
]))

function StaffManagementPage() {
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [departments, setDepartments] = useState([])
  const [selections, setSelections] = useState({})
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 })
  const [page, setPage] = useState(1)
  const [departmentForm, setDepartmentForm] = useState({ name: '', description: '' })
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [isCreatingDepartment, setIsCreatingDepartment] = useState(false)
  const [savingUserId, setSavingUserId] = useState(null)

  useEffect(() => {
    let isMounted = true

    Promise.all([
      userManagementService.listUsers({ page, limit: pageSize }),
      userManagementService.getManagementOptions(),
    ])
      .then(([userResult, options]) => {
        if (!isMounted) return
        setUsers(userResult.users)
        setPagination(userResult.pagination)
        setSelections(createSelections(userResult.users))
        setRoles(options.roles)
        setDepartments(options.departments)
      })
      .catch((error) => {
        if (isMounted) {
          setLoadError(error.response?.data?.message || 'Staff management data could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [page])

  const handleSelectionChange = (userId, field, value) => {
    setSelections((current) => ({
      ...current,
      [userId]: { ...current[userId], [field]: value },
    }))
  }

  const handlePageChange = (nextPage) => {
    setIsLoading(true)
    setLoadError('')
    setPage(nextPage)
  }

  const handleCreateDepartment = async (event) => {
    event.preventDefault()
    setIsCreatingDepartment(true)
    setActionError('')
    setSuccessMessage('')

    try {
      const result = await userManagementService.createDepartment(departmentForm)
      setDepartments((current) => (
        [...current, result.department].sort((left, right) => left.name.localeCompare(right.name))
      ))
      setDepartmentForm({ name: '', description: '' })
      setSuccessMessage(`Department "${result.department.name}" was created.`)
    } catch (error) {
      setActionError(error.response?.data?.message || 'The department could not be created.')
    } finally {
      setIsCreatingDepartment(false)
    }
  }

  const handleSaveStaff = async (user) => {
    const selection = selections[user.id]
    if (!selection?.roleId) {
      setActionError('Choose a role before saving this staff member.')
      return
    }

    setSavingUserId(user.id)
    setActionError('')
    setSuccessMessage('')
    try {
      const result = await userManagementService.updateRoleAndDepartment(user.id, {
        roleId: Number(selection.roleId),
        departmentId: selection.departmentId ? Number(selection.departmentId) : null,
      })
      setUsers((current) => current.map((item) => (
        item.id === user.id ? result.user : item
      )))
      setSelections((current) => ({
        ...current,
        [user.id]: {
          roleId: String(result.user.roles?.[0]?.id || ''),
          departmentId: result.user.departmentId == null ? '' : String(result.user.departmentId),
        },
      }))
      setSuccessMessage(`Role and department updated for ${user.fullName}.`)
    } catch (error) {
      setActionError(error.response?.data?.message || 'The staff assignment could not be saved.')
    } finally {
      setSavingUserId(null)
    }
  }

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (user) => (
        <div>
          <strong>{user.fullName}</strong>
          <br />
          <span>{user.email}</span>
        </div>
      ),
    },
    {
      key: 'currentRoles',
      label: 'Current role(s)',
      render: (user) => user.roles.map((role) => role.name).join(', ') || 'No role assigned',
    },
    {
      key: 'role',
      label: 'Assign role',
      render: (user) => (
        <select
          aria-label={`Role for ${user.fullName}`}
          className="select-input"
          onChange={(event) => handleSelectionChange(user.id, 'roleId', event.target.value)}
          value={selections[user.id]?.roleId || ''}
        >
          <option value="">Choose role</option>
          {roles.map((role) => (
            <option key={role.id} value={role.id}>{role.name}</option>
          ))}
        </select>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      render: (user) => (
        <select
          aria-label={`Department for ${user.fullName}`}
          className="select-input"
          onChange={(event) => handleSelectionChange(user.id, 'departmentId', event.target.value)}
          value={selections[user.id]?.departmentId || ''}
        >
          <option value="">No department</option>
          {departments.map((department) => (
            <option key={department.id} value={department.id}>{department.name}</option>
          ))}
        </select>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      render: (user) => (
        <button
          className="button button-primary"
          disabled={savingUserId !== null || !selections[user.id]?.roleId}
          onClick={() => handleSaveStaff(user)}
          type="button"
        >
          {savingUserId === user.id ? 'Saving…' : 'Save'}
        </button>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        description="Create departments and assign approved staff. Saving replaces the staff member's existing role assignments with the selected role."
        eyebrow="Administration"
        title="Staff and departments"
      />
      {actionError && <p className="form-error" role="alert">{actionError}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}

      <section className="panel detail-section">
        <h2>Create department</h2>
        <form className="form-layout" onSubmit={handleCreateDepartment}>
          <label className="form-field" htmlFor="department-name">
            Department name
            <input
              className="text-input"
              id="department-name"
              maxLength={100}
              onChange={(event) => setDepartmentForm((current) => (
                { ...current, name: event.target.value }
              ))}
              required
              value={departmentForm.name}
            />
          </label>
          <label className="form-field" htmlFor="department-description">
            Description (optional)
            <input
              className="text-input"
              id="department-description"
              maxLength={5000}
              onChange={(event) => setDepartmentForm((current) => (
                { ...current, description: event.target.value }
              ))}
              value={departmentForm.description}
            />
          </label>
          <div className="form-actions">
            <button
              className="button button-primary"
              disabled={isCreatingDepartment}
              type="submit"
            >
              {isCreatingDepartment ? 'Creating…' : 'Create department'}
            </button>
          </div>
        </form>
      </section>

      <section className="panel detail-section">
        <h2>Approved staff</h2>
        <p className="field-hint">
          You may assign any existing role, including Admin. Pending registrations are managed separately.
          Choose “No department” to clear a department assignment.
        </p>
        <RequestState isLoading={isLoading} error={loadError} />
        {!isLoading && !loadError && (
          <>
            <DataTable
              columns={columns}
              emptyMessage="No approved staff members were found."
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

export default StaffManagementPage
