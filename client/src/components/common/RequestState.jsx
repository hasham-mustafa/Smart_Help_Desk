function RequestState({ isLoading, error, empty, emptyMessage = 'Nothing to show yet.' }) {
  if (isLoading) {
    return <p className="loading-state" role="status">Loading…</p>
  }

  if (error) {
    return <p className="form-error" role="alert">{error}</p>
  }

  if (empty) {
    return <p className="empty-state">{emptyMessage}</p>
  }

  return null
}

export default RequestState
