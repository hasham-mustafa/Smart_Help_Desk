const statusClassNames = {
  Open: 'status-open',
  Assigned: 'status-assigned',
  'In Progress': 'status-progress',
  'Waiting for User': 'status-waiting',
  Resolved: 'status-resolved',
  Closed: 'status-closed',
  Reopened: 'status-reopened',
  Pending: 'status-pending',
  Approved: 'status-approved',
  Rejected: 'status-rejected',
  Fulfilled: 'status-fulfilled',
  Cancelled: 'status-cancelled',
  Purchased: 'status-purchased',
  'In Use': 'status-in-use',
  Repair: 'status-repair',
  Retired: 'status-retired',
  Disposed: 'status-disposed',
}

function StatusBadge({ status }) {
  return (
    <span className={`status-badge ${statusClassNames[status] || 'status-neutral'}`}>
      {status || 'Unknown'}
    </span>
  )
}

export default StatusBadge
