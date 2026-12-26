import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import useAuth from '../../hooks/useAuth.js'
import knowledgeService from '../../services/knowledgeService.js'

function KnowledgePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const isAdmin = user.roles.some((role) => role.name === 'Admin')
  const [categories, setCategories] = useState([])
  const [articles, setArticles] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [categoryId, setCategoryId] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortOrder, setSortOrder] = useState('DESC')
  const [includeDrafts, setIncludeDrafts] = useState(isAdmin)
  const [selectedArticle, setSelectedArticle] = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [editingArticle, setEditingArticle] = useState(null)
  const [formCategoryId, setFormCategoryId] = useState('')
  const [formTitle, setFormTitle] = useState('')
  const [formContent, setFormContent] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [articleLoadError, setArticleLoadError] = useState(null)

  useEffect(() => {
    let isMounted = true
    knowledgeService.listCategories()
      .then((result) => {
        if (isMounted) setCategories(result.categories)
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Knowledge categories could not be loaded.')
        }
      })
    return () => {
      isMounted = false
    }
  }, [])

  const fetchArticles = useCallback(async () => {
    const params = {
      page,
      limit: 20,
      categoryId: categoryId || undefined,
      sortBy,
      sortOrder,
    }
    const result = search
      ? await knowledgeService.searchArticles({ ...params, q: search })
      : await knowledgeService.listArticles({ ...params, includeDrafts: isAdmin && includeDrafts })
    return result
  }, [categoryId, includeDrafts, isAdmin, page, search, sortBy, sortOrder])

  const loadArticles = useCallback(async () => {
    const result = await fetchArticles()
    setArticles(result.articles)
    setPagination(result.pagination)
  }, [fetchArticles])

  useEffect(() => {
    if (id) return undefined
    let isMounted = true
    fetchArticles()
      .then((result) => {
        if (isMounted) {
          setArticles(result.articles)
          setPagination(result.pagination)
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Knowledge articles could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [id, fetchArticles])

  useEffect(() => {
    if (!id) return undefined
    let isMounted = true
    Promise.all([
      knowledgeService.getArticle(id),
      knowledgeService.suggestArticles({ articleId: id, limit: 5 }),
    ])
      .then((results) => {
        if (isMounted) {
          setSelectedArticle(results[0].article)
          setSuggestions(results[1].articles)
        }
      })
      .catch((error) => {
        if (isMounted) {
          setArticleLoadError({
            id: String(id),
            message: error.response?.data?.message || 'Article could not be loaded.',
          })
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })
    return () => {
      isMounted = false
    }
  }, [id])

  const resetArticleForm = () => {
    setEditingArticle(null)
    setFormCategoryId('')
    setFormTitle('')
    setFormContent('')
  }

  const startEditing = (article) => {
    setEditingArticle(article)
    setFormCategoryId(String(article.categoryId))
    setFormTitle(article.title)
    setFormContent(article.content)
    setSuccessMessage('')
  }

  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  const handleSaveArticle = async (event) => {
    event.preventDefault()
    setIsSubmitting(true)
    setErrorMessage('')
    setSuccessMessage('')
    const input = {
      categoryId: Number(formCategoryId),
      title: formTitle.trim(),
      content: formContent.trim(),
    }
    try {
      if (editingArticle) {
        await knowledgeService.updateArticle(editingArticle.id, input)
        setSuccessMessage('Article updated.')
      } else {
        await knowledgeService.createArticle(input)
        setSuccessMessage('Draft article created. Publish it when it is ready.')
      }
      resetArticleForm()
      await loadArticles()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Article could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handlePublish = async (article) => {
    setErrorMessage('')
    setSuccessMessage('')
    try {
      if (article.isPublished) {
        await knowledgeService.unpublishArticle(article.id)
        setSuccessMessage('Article unpublished.')
      } else {
        await knowledgeService.publishArticle(article.id)
        setSuccessMessage('Article published.')
      }
      await loadArticles()
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Article publication status could not be changed.')
    }
  }

  if (id) {
    if (articleLoadError?.id === String(id)) {
      return <p className="form-error" role="alert">{articleLoadError.message}</p>
    }
    if (isLoading || String(selectedArticle?.id) !== String(id)) {
      return <RequestState isLoading />
    }

    return (
      <>
        <PageHeader
          description={selectedArticle.category?.name || 'Knowledge article'}
          eyebrow="KNOWLEDGE BASE"
          title={selectedArticle.title}
          action={<Link className="button button-secondary" to="/knowledge">Back to articles</Link>}
        />
        <article className="panel article-content">
          <div className="article-meta">
            <span>By {selectedArticle.author?.fullName || 'Helpdesk team'}</span>
            <time>{new Date(selectedArticle.updatedAt).toLocaleDateString()}</time>
          </div>
          <div className="article-body">{selectedArticle.content}</div>
        </article>
        <section className="panel detail-section">
          <h2>Suggested articles</h2>
          {suggestions.length === 0
            ? <p className="empty-state">No related published articles were found.</p>
            : (
              <ul className="category-list">
                {suggestions.map((article) => (
                  <li key={article.id}>
                    <div>
                      <Link to={`/knowledge/${article.id}`}>{article.title}</Link>
                      <p>{article.category?.name}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </section>
      </>
    )
  }

  const columns = [
    { key: 'title', label: 'Article', render: (article) => <Link to={`/knowledge/${article.id}`}>{article.title}</Link> },
    { key: 'category', label: 'Category', render: (article) => article.category?.name || '—' },
    { key: 'author', label: 'Author', render: (article) => article.author?.fullName || '—' },
    { key: 'updatedAt', label: 'Updated', render: (article) => new Date(article.updatedAt).toLocaleDateString() },
    ...(isAdmin && includeDrafts ? [{
      key: 'isPublished',
      label: 'Status',
      render: (article) => <StatusBadge status={article.isPublished ? 'Published' : 'Draft'} />,
    }, {
      key: 'actions',
      label: 'Actions',
      render: (article) => (
        <div className="inline-actions">
          <button className="text-button" onClick={() => startEditing(article)} type="button">Edit</button>
          <button className="text-button" onClick={() => handlePublish(article)} type="button">
            {article.isPublished ? 'Unpublish' : 'Publish'}
          </button>
        </div>
      ),
    }] : []),
  ]

  return (
    <>
      <PageHeader
        description="Search published help articles and discover related guidance."
        eyebrow="SELF SERVICE"
        title="Knowledge base"
        action={isAdmin && <Link className="button button-secondary" to="/knowledge-categories">Manage categories</Link>}
      />
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      {successMessage && <p className="inline-notice" role="status">{successMessage}</p>}

      {isAdmin && (
        <details className="panel expandable-form">
          <summary>{editingArticle ? 'Edit article' : 'Create article draft'}</summary>
          <form className="form-layout" onSubmit={handleSaveArticle}>
            <label className="form-field" htmlFor="article-category">
              Category
              <select className="select-input" id="article-category" onChange={(event) => setFormCategoryId(event.target.value)} required value={formCategoryId}>
                <option value="">Choose category</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </label>
            <label className="form-field" htmlFor="article-title">
              Title
              <input className="text-input" id="article-title" maxLength={200} onChange={(event) => setFormTitle(event.target.value)} required value={formTitle} />
            </label>
            <label className="form-field" htmlFor="article-content">
              Article content
              <textarea className="text-area long-text-area" id="article-content" maxLength={50000} onChange={(event) => setFormContent(event.target.value)} required value={formContent} />
            </label>
            <div className="form-actions">
              <button className="button button-primary" disabled={isSubmitting} type="submit">
                {isSubmitting ? 'Saving…' : editingArticle ? 'Save changes' : 'Save draft'}
              </button>
              {editingArticle && <button className="button button-secondary" onClick={resetArticleForm} type="button">Cancel edit</button>}
            </div>
          </form>
        </details>
      )}

      <form className="filter-row" onSubmit={handleSearch}>
        <input aria-label="Search knowledge articles" className="text-input" maxLength={200} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search title, article text, or category" value={searchInput} />
        <select aria-label="Filter by knowledge category" className="select-input" onChange={(event) => { setPage(1); setCategoryId(event.target.value) }} value={categoryId}>
          <option value="">All categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <select aria-label="Sort knowledge articles by" className="select-input" onChange={(event) => { setPage(1); setSortBy(event.target.value) }} value={sortBy}>
          <option value="createdAt">Newest</option>
          <option value="updatedAt">Recently updated</option>
          <option value="title">Title</option>
          <option value="categoryId">Category</option>
        </select>
        <select aria-label="Sort order" className="select-input" onChange={(event) => { setPage(1); setSortOrder(event.target.value) }} value={sortOrder}>
          <option value="DESC">Descending</option>
          <option value="ASC">Ascending</option>
        </select>
        {isAdmin && (
          <label className="checkbox-field">
            <input checked={includeDrafts} onChange={(event) => setIncludeDrafts(event.target.checked)} type="checkbox" />
            Include drafts when not searching
          </label>
        )}
        <button className="button button-secondary" type="submit">Search</button>
      </form>

      <RequestState isLoading={isLoading} empty={!isLoading && !errorMessage && articles.length === 0} emptyMessage="No articles match this search." />
      {!isLoading && articles.length > 0 && (
        <>
          <DataTable columns={columns} rows={articles} />
          <Pagination onPageChange={setPage} page={pagination.page} totalPages={pagination.totalPages} />
        </>
      )}
    </>
  )
}

export default KnowledgePage
