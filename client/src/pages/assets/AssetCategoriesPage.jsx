import { useEffect, useState } from 'react'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import referenceService from '../../services/referenceService.js'
import assetCategoryService from '../../services/assetCategoryService.js'

function AssetCategoriesPage() {
  const [categories, setCategories] = useState([])
  const [name, setName] = useState('')
  const [type, setType] = useState('Hardware')
  const [description, setDescription] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadCategories = async () => {
    const result = await referenceService.listAssetCategories()
    setCategories(result.categories)
  }

  useEffect(() => {
    let isMounted = true
    referenceService.listAssetCategories()
      .then((result) => {
        if (isMounted) setCategories(result.categories)
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Categories could not be loaded.')
        }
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
    setType('Hardware')
    setDescription('')
  }

  const startEditing = (category) => {
    setEditingId(category.id)
    setName(category.name)
    setType(category.type)
    setDescription(category.description || '')
    setErrorMessage('')
    setSuccessMessage('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    const input = {
      name: name.trim(),
      type,
      description: description.trim() || null,
    }

    try {
      if (editingId) {
        await assetCategoryService.update(editingId, input)
        setSuccessMessage('Category updated.')
      } else {
        await assetCategoryService.create(input)
        setSuccessMessage('Category created.')
      }
      await loadCategories()
      resetForm()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Category could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (category) => {
    if (!window.confirm(`Delete category "${category.name}"?`)) return

    setErrorMessage('')
    setSuccessMessage('')
    try {
      await assetCategoryService.remove(category.id)
      setSuccessMessage('Category deleted.')
      await loadCategories()
      if (editingId === category.id) resetForm()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Category could not be deleted.')
    }
  }

  return (
    <>
      <PageHeader
        description="Categories are shared by inventory assets. Categories in use cannot be deleted."
        eyebrow="INVENTORY SETTINGS"
        title="Asset categories"
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}

      <form className="panel form-layout category-form" onSubmit={handleSubmit}>
        <h2>{editingId ? 'Edit category' : 'Create category'}</h2>
        <label className="form-field" htmlFor="category-name">
          Name
          <input
            className="text-input"
            id="category-name"
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
          />
        </label>
        <label className="form-field" htmlFor="category-type">
          Type
          <select className="select-input" id="category-type" onChange={(event) => setType(event.target.value)} value={type}>
            <option>Hardware</option>
            <option>Software</option>
          </select>
        </label>
        <label className="form-field" htmlFor="category-description">
          Description
          <textarea className="text-area" id="category-description" onChange={(event) => setDescription(event.target.value)} value={description} />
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
        <RequestState isLoading={isLoading} empty={!isLoading && categories.length === 0} emptyMessage="No asset categories have been created." />
        {!isLoading && (
          <ul className="category-list">
            {categories.map((category) => (
              <li key={category.id}>
                <div>
                  <strong>{category.name}</strong>
                  <span>{category.type}</span>
                  {category.description && <p>{category.description}</p>}
                </div>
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

export default AssetCategoriesPage
