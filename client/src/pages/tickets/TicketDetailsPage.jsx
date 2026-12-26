import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import useAuth from '../../hooks/useAuth.js'
import referenceService from '../../services/referenceService.js'
import ticketService from '../../services/ticketService.js'

const transitions = {
  Open: ['Assigned', 'In Progress', 'Resolved'],
  Assigned: ['In Progress', 'Waiting for User', 'Resolved'],
  'In Progress': ['Waiting for User', 'Resolved'],
  'Waiting for User': ['In Progress', 'Resolved'],
  Resolved: ['Closed', 'Reopened'],
  Closed: ['Reopened'],
  Reopened: ['Assigned', 'In Progress'],
}

const slaStatusLabels = {
  on_track: 'On track',
  met: 'Met',
  missed: 'Missed',
  not_configured: 'Not configured',
}

const formatMinutes = (minutes) => {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return remainingMinutes ? `${hours} hr ${remainingMinutes} min` : `${hours} hr`
}

const describeSla = (milestone) => {
  if (milestone.status === 'not_configured') return 'No policy configured'
  if (milestone.status === 'met') {
    return `Met ${new Date(milestone.completedAt).toLocaleString()}`
  }
  if (milestone.status === 'missed' && milestone.completedAt) {
    return `Missed · completed ${new Date(milestone.completedAt).toLocaleString()}`
  }
  if (milestone.currentlyOverdue) {
    return `Overdue by ${formatMinutes(milestone.minutesOverdue)}`
  }
  if (milestone.status === 'missed') return 'Missed before ticket completion'
  return `Due in ${formatMinutes(milestone.minutesRemaining)}`
}

function TicketDetailsPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const roles = user.roles.map((role) => role.name)
  const [ticket, setTicket] = useState(null)
  const [history, setHistory] = useState([])
  const [attachments, setAttachments] = useState([])
  const [teams, setTeams] = useState([])
  const [technicians, setTechnicians] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [actionError, setActionError] = useState('')
  const [comment, setComment] = useState('')
  const [isInternal, setIsInternal] = useState(false)
  const [teamId, setTeamId] = useState('')
  const [technicianId, setTechnicianId] = useState('')
  const [selectedFile, setSelectedFile] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [status, setStatus] = useState('')
  const [assetIdInput, setAssetIdInput] = useState('')
  const [surveyRating, setSurveyRating] = useState('5')
  const [surveyFeedback, setSurveyFeedback] = useState('')

  const canLoadAssignmentData = roles.some((role) => ['Admin', 'Team Lead'].includes(role))

  const fetchTicketData = useCallback(async () => Promise.all([
      ticketService.get(id),
      ticketService.getHistory(id),
      ticketService.getAttachments(id),
    ]), [id])

  const applyTicketData = ([ticketResult, historyResult, attachmentResult]) => {
    setTicket(ticketResult.ticket)
    setAssetIdInput(ticketResult.ticket.assetId ? String(ticketResult.ticket.assetId) : '')
    setHistory(historyResult.history)
    setAttachments(attachmentResult.attachments)
    setEditTitle(ticketResult.ticket.title)
    setEditDescription(ticketResult.ticket.description)
  }

  const loadTicket = useCallback(async () => {
    applyTicketData(await fetchTicketData())
  }, [fetchTicketData])

  useEffect(() => {
    let isMounted = true
    Promise.all([
      fetchTicketData(),
      ...(canLoadAssignmentData
        ? [
          referenceService.listSupportTeams(),
          referenceService.listUsers({ page: 1, limit: 100, role: 'Technician', isActive: true }),
        ]
        : []),
    ])
      .then((results) => {
        if (isMounted) {
          applyTicketData(results[0])
          if (canLoadAssignmentData) {
            setTeams(results[1].teams)
            setTechnicians(results[2].users)
          }
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Ticket details could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [canLoadAssignmentData, fetchTicketData])

  const activeAssignment = useMemo(
    () => ticket?.assignments?.find((assignment) => !assignment.unassignedAt),
    [ticket],
  )

  const isRequester = ticket?.requesterId === user.id
  const isAssignedTechnician = ticket?.assignments?.some(
    (assignment) => assignment.technicianId === user.id && !assignment.unassignedAt,
  )
  const isAssignedTeamLead = roles.includes('Team Lead')
    && Boolean(activeAssignment?.teamId)
    && teams.some((team) => team.id === activeAssignment.teamId)
  const canEdit = roles.includes('Admin')
    || isAssignedTeamLead
    || (roles.includes('Employee') && isRequester && ticket?.status === 'Open')
  const canAssign = roles.includes('Admin') || roles.includes('Team Lead')
  const canChangeStatus = roles.includes('Admin')
    || isAssignedTechnician
    || isAssignedTeamLead
    || (roles.includes('Employee') && isRequester && ['Resolved', 'Closed'].includes(ticket?.status))
  const availableTransitions = ticket
    ? transitions[ticket.status].filter((nextStatus) => (
      roles.includes('Admin')
      || isAssignedTechnician
      || isAssignedTeamLead
      || (
        nextStatus === 'Reopened'
        && roles.includes('Employee')
        && isRequester
        && ['Resolved', 'Closed'].includes(ticket.status)
      )
    ))
    : []

  const runAction = async (action) => {
    setIsSubmitting(true)
    setActionError('')
    try {
      await action()
      await loadTicket()
    } catch (error) {
      setActionError(error.response?.data?.message || 'The requested action could not be completed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleComment = (event) => {
    event.preventDefault()
    runAction(async () => {
      await ticketService.addComment(id, { message: comment.trim(), isInternal })
      setComment('')
    })
  }

  const handleSurvey = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setActionError('')
    try {
      await ticketService.submitSurvey(id, {
        rating: Number(surveyRating),
        feedback: surveyFeedback.trim() || null,
      })
      setSurveyFeedback('')
      await loadTicket()
    } catch (error) {
      setActionError(error.response?.data?.message || 'Survey feedback could not be submitted.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAssign = (event) => {
    event.preventDefault()
    const assignment = {}
    if (teamId) assignment.teamId = Number(teamId)
    if (technicianId) assignment.technicianId = Number(technicianId)
    runAction(() => ticketService.assign(id, assignment))
  }

  const handleStatus = (event) => {
    event.preventDefault()
    if (status) runAction(() => ticketService.updateStatus(id, status))
  }

  const handleUpdate = (event) => {
    event.preventDefault()
    runAction(() => ticketService.update(id, {
      title: editTitle.trim(),
      description: editDescription.trim(),
    }))
  }

  const handleAssetLink = (event) => {
    event.preventDefault()
    const assetId = Number(assetIdInput)
    if (!Number.isSafeInteger(assetId) || assetId <= 0) {
      setActionError('Enter a valid asset ID.')
      return
    }
    runAction(() => ticketService.update(id, { assetId }))
  }

  const handleAssetUnlink = () => {
    runAction(() => ticketService.update(id, { assetId: null }))
  }

  const handleUpload = (event) => {
    event.preventDefault()
    if (selectedFile) {
      runAction(() => ticketService.uploadAttachment(id, selectedFile))
      setSelectedFile(null)
    }
  }

  const handleDownload = async (attachment) => {
    try {
      const blob = await ticketService.downloadAttachment(id, attachment.id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = attachment.originalName
      link.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      setActionError(error.response?.data?.message || 'Attachment could not be downloaded.')
    }
  }

  if (isLoading) return <RequestState isLoading />
  if (errorMessage) return <p className="form-error" role="alert">{errorMessage}</p>
  if (!ticket) return <p className="empty-state">Ticket not found.</p>

  return (
    <>
      <PageHeader
        description={ticket.title}
        eyebrow={ticket.ticketNumber}
        title="Ticket details"
        action={<Link className="button button-secondary" to="/tickets">Back to tickets</Link>}
      />

      {actionError && <p className="form-error" role="alert">{actionError}</p>}

      <section className="panel detail-summary">
        <div className="detail-meta">
          <div><span>Status</span><StatusBadge status={ticket.status} /></div>
          <div><span>Priority</span><strong>{ticket.priority}</strong></div>
          <div><span>Category</span><strong>{ticket.category?.name || '—'}</strong></div>
          <div><span>Requester</span><strong>{ticket.requester?.fullName || `User ${ticket.requesterId}`}</strong></div>
          <div><span>Related asset</span><strong>{ticket.asset?.name || 'None'}</strong></div>
          <div><span>Created</span><strong>{new Date(ticket.createdAt).toLocaleString()}</strong></div>
        </div>
        <p className="ticket-description">{ticket.description}</p>
        {activeAssignment && (
          <p className="muted-copy">
            Assigned to {activeAssignment.technician?.fullName || 'a support technician'}
            {activeAssignment.team?.name ? ` · ${activeAssignment.team.name}` : ''}
          </p>
        )}
      </section>

      {ticket.sla && (
        <section className="panel detail-section">
          <h2>SLA tracking</h2>
          <div className="detail-meta">
            {[
              ['Response', ticket.sla.response],
              ['Resolution', ticket.sla.resolution],
            ].map(([label, milestone]) => (
              <div key={label}>
                <span>{label}</span>
                <StatusBadge status={slaStatusLabels[milestone.status] || milestone.status} />
                <strong>{describeSla(milestone)}</strong>
                {milestone.dueAt && (
                  <small>Deadline: {new Date(milestone.dueAt).toLocaleString()}</small>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {ticket.escalations && (
        <section className="panel detail-section">
          <h2>Escalation history</h2>
          {ticket.escalations.length === 0
            ? <p className="empty-state">No escalations recorded.</p>
            : (
              <ul className="simple-list">
                {ticket.escalations.map((escalation) => (
                  <li key={escalation.id}>
                    <span>Level {escalation.escalationLevel} · {escalation.reason}</span>
                    <time>{new Date(escalation.escalatedAt).toLocaleString()}</time>
                    {escalation.resolvedAt && (
                      <time>Resolved {new Date(escalation.resolvedAt).toLocaleString()}</time>
                    )}
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}

      {ticket.survey && (
        <section className="panel detail-section">
          <h2>Ticket satisfaction</h2>
          <p>Rating: {ticket.survey.rating} / 5</p>
          <p>{ticket.survey.feedback || 'No written feedback was provided.'}</p>
          <time>Submitted {new Date(ticket.survey.submittedAt).toLocaleString()}</time>
        </section>
      )}

      {roles.includes('Employee')
        && isRequester
        && ['Resolved', 'Closed'].includes(ticket.status)
        && !ticket.survey && (
          <section className="panel detail-section">
            <h2>Rate your support experience</h2>
            <form className="form-layout" onSubmit={handleSurvey}>
              <label className="form-field" htmlFor="ticket-survey-rating">
                Rating
                <select
                  className="select-input"
                  id="ticket-survey-rating"
                  onChange={(event) => setSurveyRating(event.target.value)}
                  value={surveyRating}
                >
                  <option value="5">5 — Excellent</option>
                  <option value="4">4 — Good</option>
                  <option value="3">3 — Okay</option>
                  <option value="2">2 — Poor</option>
                  <option value="1">1 — Very poor</option>
                </select>
              </label>
              <label className="form-field" htmlFor="ticket-survey-feedback">
                Feedback (optional)
                <textarea
                  className="text-area"
                  id="ticket-survey-feedback"
                  maxLength={5000}
                  onChange={(event) => setSurveyFeedback(event.target.value)}
                  value={surveyFeedback}
                />
              </label>
              <button className="button button-primary" disabled={isSubmitting} type="submit">
                Submit feedback
              </button>
            </form>
          </section>
      )}

      {canEdit && (
        <section className="panel detail-section">
          <h2>Update ticket details</h2>
          <form className="form-layout" onSubmit={handleUpdate}>
            <label className="form-field" htmlFor="edit-ticket-title">
              Title
              <input
                className="text-input"
                id="edit-ticket-title"
                maxLength={200}
                onChange={(event) => setEditTitle(event.target.value)}
                required
                value={editTitle}
              />
            </label>
            <label className="form-field" htmlFor="edit-ticket-description">
              Description
              <textarea
                className="text-area"
                id="edit-ticket-description"
                maxLength={20000}
                onChange={(event) => setEditDescription(event.target.value)}
                required
                value={editDescription}
              />
            </label>
            <button className="button button-secondary" disabled={isSubmitting} type="submit">
              Save changes
            </button>
          </form>
        </section>
      )}

      {canEdit && (
        <section className="panel detail-section">
          <h2>Link an asset</h2>
          {ticket.asset ? (
            <div className="assignment-card">
              <p>Linked asset: <strong>{ticket.asset.assetTag} · {ticket.asset.name}</strong></p>
              <button className="button button-secondary" disabled={isSubmitting} onClick={handleAssetUnlink} type="button">
                Unlink asset
              </button>
            </div>
          ) : (
            <form className="filter-row" onSubmit={handleAssetLink}>
              <label className="form-field" htmlFor="linked-asset-id">
                Asset ID
                <input
                  className="text-input"
                  id="linked-asset-id"
                  min="1"
                  onChange={(event) => setAssetIdInput(event.target.value)}
                  required
                  step="1"
                  type="number"
                  value={assetIdInput}
                />
              </label>
              <button className="button button-secondary" disabled={isSubmitting} type="submit">
                Link asset
              </button>
            </form>
          )}
          <p className="field-hint">The backend checks asset existence and your ticket update permission before saving the link.</p>
        </section>
      )}

      {canAssign && (
        <section className="panel detail-section">
          <h2>Assign ticket</h2>
          <form className="filter-row" onSubmit={handleAssign}>
            <select
              aria-label="Support team"
              className="select-input"
              onChange={(event) => setTeamId(event.target.value)}
              value={teamId}
            >
              <option value="">Choose team (optional)</option>
              {teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
            </select>
            <select
              aria-label="Technician"
              className="select-input"
              onChange={(event) => setTechnicianId(event.target.value)}
              value={technicianId}
            >
              <option value="">Choose technician (optional)</option>
              {technicians.map((technician) => (
                <option key={technician.id} value={technician.id}>{technician.fullName}</option>
              ))}
            </select>
            <button
              className="button button-secondary"
              disabled={isSubmitting || (!teamId && !technicianId)}
              type="submit"
            >
              Assign
            </button>
          </form>
        </section>
      )}

      {canChangeStatus && availableTransitions.length > 0 && (
        <section className="panel detail-section">
          <h2>Change status</h2>
          <form className="filter-row" onSubmit={handleStatus}>
            <select
              aria-label="New ticket status"
              className="select-input"
              onChange={(event) => setStatus(event.target.value)}
              value={status}
            >
              <option value="">Choose a status</option>
              {availableTransitions.map((nextStatus) => <option key={nextStatus}>{nextStatus}</option>)}
            </select>
            <button className="button button-secondary" disabled={isSubmitting || !status} type="submit">
              Update status
            </button>
          </form>
        </section>
      )}

      <section className="panel detail-section">
        <h2>Comments</h2>
        <ul className="comment-list">
          {(ticket.comments || []).map((item) => (
            <li key={item.id}>
              <div className="comment-heading">
                <strong>{item.author?.fullName || 'Helpdesk user'}</strong>
                <time>{new Date(item.createdAt).toLocaleString()}</time>
                {item.isInternal && <span className="internal-label">Internal note</span>}
              </div>
              <p>{item.message}</p>
            </li>
          ))}
        </ul>
        <form className="form-layout" onSubmit={handleComment}>
          <label className="form-field" htmlFor="ticket-comment">
            Add a comment
            <textarea
              className="text-area"
              id="ticket-comment"
              maxLength={20000}
              onChange={(event) => setComment(event.target.value)}
              required
              value={comment}
            />
          </label>
          {roles.some((role) => ['Technician', 'Team Lead', 'Admin'].includes(role)) && (
            <label className="checkbox-field">
              <input
                checked={isInternal}
                onChange={(event) => setIsInternal(event.target.checked)}
                type="checkbox"
              />
              Add as an internal support note
            </label>
          )}
          <button className="button button-primary" disabled={isSubmitting} type="submit">
            Add comment
          </button>
        </form>
      </section>

      <section className="panel detail-section">
        <h2>Attachments</h2>
        {attachments.length === 0
          ? <p className="empty-state">No attachments on this ticket.</p>
          : (
            <ul className="simple-list">
              {attachments.map((attachment) => (
                <li key={attachment.id}>
                  <span>{attachment.originalName} · {(attachment.fileSize / 1024).toFixed(1)} KB</span>
                  <button className="text-button" onClick={() => handleDownload(attachment)} type="button">
                    Download
                  </button>
                </li>
              ))}
            </ul>
          )}
        <form className="filter-row upload-form" onSubmit={handleUpload}>
          <input
            aria-label="Select attachment"
            onChange={(event) => setSelectedFile(event.target.files?.[0] || null)}
            type="file"
          />
          <button className="button button-secondary" disabled={isSubmitting || !selectedFile} type="submit">
            Upload file
          </button>
          <span className="field-hint">One file, up to 10 MB.</span>
        </form>
      </section>

      <section className="panel detail-section">
        <h2>Status history</h2>
        {history.length === 0
          ? <p className="empty-state">No status changes recorded.</p>
          : (
            <ul className="simple-list">
              {history.map((entry) => (
                <li key={entry.id}>
                  <span>
                    {entry.oldStatus || 'Created'} → {entry.newStatus}
                    {entry.changedByUser?.fullName ? ` · ${entry.changedByUser.fullName}` : ''}
                  </span>
                  <time>{new Date(entry.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
      </section>
    </>
  )
}

export default TicketDetailsPage
