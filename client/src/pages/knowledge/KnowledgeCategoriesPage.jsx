import { useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import knowledgeService from '../../services/knowledgeService.js'

function KnowledgeCategoriesPage() {
  const [categories, setCategories] = useState([])
  const [name, setName] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadCategories = async () => {
    const result = await knowledgeService.listCategories()
    setCategories(result.categories)
  }

  useEffect(() => {
    let isMounted = true
    knowledgeService.listCategories()
      .then((result) => {
        if (isMounted) setCategories(result.categories)
      })
      .catch((error) => {
        if (isMounted) setErrorMessage(error.response?.data?.message || 'Categories could not be loaded.')
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [])

  const resetForm = () => {
    setEditingId(null)
    setName('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      if (editingId) {
        await knowledgeService.updateCategory(editingId, { name: name.trim() })
        setSuccessMessage('Knowledge category updated.')
      } else {
        await knowledgeService.createCategory({ name: name.trim() })
        setSuccessMessage('Knowledge category created.')
      }
      await loadCategories()
      resetForm()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Category could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const startEditing = (category) => {
    setEditingId(category.id)
    setName(category.name)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const handleDelete = async (category) => {
    if (!window.confirm(`Delete "${category.name}"?`)) return
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await knowledgeService.removeCategory(category.id)
      await loadCategories()
      setSuccessMessage('Knowledge category deleted.')
      if (editingId === category.id) resetForm()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Category could not be deleted.')
    }
  }

  return (
    <>
      <PageHeader
        description="Manage article categories. Categories in use cannot be removed."
        eyebrow="KNOWLEDGE SETTINGS"
        title="Knowledge categories"
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}
      <form className="panel form-layout category-form" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit category' : 'Create category'}</h2>
        <label className="form-field" htmlFor="knowledge-category-name">
          Name
          <input className="text-input" id="knowledge-category-name" maxLength={100} onChange={(event) => setName(event.target.value)} required value={name} />
        </label>
        <div className="form-actions">
          <button className="button button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Saving…' : editingId ? 'Save category' : 'Create category'}
          </button>
          {editingId && <button className="button button-secondary" onClick={resetForm} type="button">Cancel edit</button>}
        </div>
      </form>
      <section className="panel detail-section">
        <h2>Existing categories</h2>
        <RequestState isLoading={isLoading} empty={!isLoading && categories.length === 0} emptyMessage="No knowledge categories exist yet." />
        {!isLoading && (
          <ul className="category-list">
            {categories.map((category) => (
              <li key={category.id}>
                <strong>{category.name}</strong>
                <div className="inline-actions">
                  <button className="text-button" onClick={() => startEditing(category)} type="button">Edit</button>
                  <button className="text-button danger-text" onClick={() => handleDelete(category)} type="button">Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}

export default KnowledgeCategoriesPage
