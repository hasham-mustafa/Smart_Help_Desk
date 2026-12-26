import approvalService from './approvalService.js'
import assetService from './assetService.js'
import notificationService from './notificationService.js'
import reportService from './reportService.js'
import serviceRequestService from './serviceRequestService.js'
import ticketService from './ticketService.js'
import referenceService from './referenceService.js'
import softwareLicenseService from './softwareLicenseService.js'

const countTickets = async (filters = {}) => {
  const result = await ticketService.list({ page: 1, limit: 1, ...filters })
  return result.pagination.total
}

const countAssets = async (filters = {}) => {
  const result = await assetService.list({ page: 1, limit: 1, ...filters })
  return result.pagination.total
}

const countRequests = async (user, filters = {}) => {
  const listRequests = user.roles.some((role) => ['Admin', 'Asset Manager'].includes(role.name))
    ? serviceRequestService.list
    : serviceRequestService.listMine
  const result = await listRequests({ page: 1, limit: 1, ...filters })
  return result.pagination.total
}

const getRole = (user) => {
  const roleNames = user.roles.map((role) => role.name)
  return ['Admin', 'Asset Manager', 'Team Lead', 'Technician', 'Employee']
    .find((role) => roleNames.includes(role)) || 'Employee'
}

const getEmployeeDashboard = async (user) => {
  const [open, inProgress, resolved, pendingRequests, notifications] = await Promise.all([
    countTickets({ status: 'Open' }),
    countTickets({ status: 'In Progress' }),
    countTickets({ status: 'Resolved' }),
    countRequests(user, { status: 'Pending' }),
    notificationService.list({ page: 1, limit: 5 }),
  ])
  return {
    title: 'Employee dashboard',
    description: 'Track your support tickets and service requests.',
    metrics: [
      { label: 'Open tickets', value: open },
      { label: 'In progress', value: inProgress },
      { label: 'Resolved', value: resolved },
      { label: 'Pending requests', value: pendingRequests },
    ],
    activity: notifications.notifications,
  }
}

const getTechnicianDashboard = async () => {
  const result = await reportService.getTechnicianProductivity()
  const productivity = result.report.metrics
  return {
    title: 'Technician dashboard',
    description: 'Review your assigned workload, resolution time, and SLA results.',
    metrics: [
      { label: 'Tickets assigned in range', value: productivity.assignedTickets },
      { label: 'Resolved tickets', value: productivity.resolvedTickets },
      { label: 'Current workload', value: productivity.currentWorkload },
      { label: 'Pending tickets', value: productivity.pendingTickets },
      { label: 'Average resolution (hours)', value: productivity.averageResolutionHours ?? '—' },
      { label: 'Resolved within SLA', value: productivity.resolvedWithinSla },
      { label: 'Resolved outside SLA', value: productivity.resolvedOutsideSla },
    ],
    chart: [
      { name: 'Within SLA', value: productivity.resolvedWithinSla },
      { name: 'Outside SLA', value: productivity.resolvedOutsideSla },
    ],
  }
}

const getTeamLeadDashboard = async () => {
  const [open, assigned, inProgress, resolved] = await Promise.all([
    countTickets({ status: 'Open' }),
    countTickets({ status: 'Assigned' }),
    countTickets({ status: 'In Progress' }),
    countTickets({ status: 'Resolved' }),
  ])
  return {
    title: 'Team lead dashboard',
    description: 'Review tickets visible to your support teams and unassigned queue.',
    metrics: [
      { label: 'Open tickets', value: open },
      { label: 'Assigned tickets', value: assigned },
      { label: 'In progress', value: inProgress },
      { label: 'Resolved', value: resolved },
    ],
  }
}

const countAssetsWithWarrantyExpiringSoon = async () => {
  const today = new Date()
  const start = today.toISOString().slice(0, 10)
  const endDate = new Date(today)
  endDate.setUTCDate(endDate.getUTCDate() + 30)
  const end = endDate.toISOString().slice(0, 10)
  let page = 1
  let totalPages = 1
  let count = 0

  do {
    const result = await assetService.list({ page, limit: 100 })
    count += result.assets.filter((asset) => (
      asset.warrantyExpiry
      && asset.warrantyExpiry >= start
      && asset.warrantyExpiry <= end
    )).length
    totalPages = result.pagination.totalPages
    page += 1
  } while (page <= totalPages)

  return count
}

const getAssetManagerDashboard = async () => {
  const [total, available, inUse, repair, warrantyExpiring, expiringLicenses] = await Promise.all([
    countAssets(),
    countAssets({ status: 'Purchased' }),
    countAssets({ status: 'In Use' }),
    countAssets({ status: 'Repair' }),
    countAssetsWithWarrantyExpiringSoon(),
    softwareLicenseService.getExpiring(30),
  ])
  return {
    title: 'Asset manager dashboard',
    description: 'Monitor inventory, assignments, maintenance, and license renewals.',
    metrics: [
      { label: 'Total assets', value: total },
      { label: 'Available', value: available },
      { label: 'In use', value: inUse },
      { label: 'Under repair', value: repair },
      { label: 'Warranties expiring soon', value: warrantyExpiring },
      { label: 'Licenses expiring soon', value: expiringLicenses.licenses.length },
    ],
  }
}

const getAdminDashboard = async (user) => {
  const [tickets, openTickets, assets, repairAssets, pendingRequests, approvals, users, notifications] = (
    await Promise.all([
      countTickets(),
      countTickets({ status: 'Open' }),
      countAssets(),
      countAssets({ status: 'Repair' }),
      countRequests(user, { status: 'Pending' }),
      approvalService.listPending(),
      referenceService.listUsers({ page: 1, limit: 1 }),
      notificationService.list({ page: 1, limit: 5 }),
    ])
  )

  return {
    title: 'Admin dashboard',
    description: 'System overview based on current helpdesk records.',
    metrics: [
      { label: 'All tickets', value: tickets },
      { label: 'Open tickets', value: openTickets },
      { label: 'Total assets', value: assets },
      { label: 'Assets under repair', value: repairAssets },
      { label: 'Pending requests', value: pendingRequests },
      { label: 'Pending approvals', value: approvals.pagination.total },
      { label: 'Users', value: users.pagination.total },
    ],
    activity: notifications.notifications,
    chart: [
      { name: 'Open', value: openTickets },
      { name: 'In progress', value: await countTickets({ status: 'In Progress' }) },
      { name: 'Resolved', value: await countTickets({ status: 'Resolved' }) },
      { name: 'Waiting', value: await countTickets({ status: 'Waiting for User' }) },
    ],
  }
}

const getDashboard = (user) => {
  const role = getRole(user)
  if (role === 'Admin') return getAdminDashboard(user)
  if (role === 'Asset Manager') return getAssetManagerDashboard()
  if (role === 'Team Lead') return getTeamLeadDashboard()
  if (role === 'Technician') return getTechnicianDashboard()
  return getEmployeeDashboard(user)
}

export default {
  getDashboard,
}
