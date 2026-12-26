import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DataTable from '../../components/common/DataTable.jsx'
import PageHeader from '../../components/common/PageHeader.jsx'
import Pagination from '../../components/common/Pagination.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import StatusBadge from '../../components/common/StatusBadge.jsx'
import assetService from '../../services/assetService.js'
import referenceService from '../../services/referenceService.js'

const statuses = ['Purchased', 'In Use', 'Repair', 'Retired', 'Disposed']

function AssetsPage() {
  const [assets, setAssets] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 })
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [type, setType] = useState('')
  const [status, setStatus] = useState('')
  const [sortBy, setSortBy] = useState('createdAt')
  const [sortOrder, setSortOrder] = useState('DESC')
  const [lookupInput, setLookupInput] = useState('')
  const [lookupAsset, setLookupAsset] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [actionMessage, setActionMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    referenceService.listAssetCategories()
      .then((result) => {
        if (isMounted) setCategories(result.categories)
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Asset categories could not be loaded.')
        }
      })

    return () => {
      isMounted = false
    }
  }, [])

  useEffect(() => {
    let isMounted = true
    assetService.list({
      page,
      limit: 20,
      search: search || undefined,
      categoryId: categoryId || undefined,
      type: type || undefined,
      status: status || undefined,
      sortBy,
      sortOrder,
    })
      .then((result) => {
        if (isMounted) {
          setAssets(result.assets)
          setPagination(result.pagination)
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Assets could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [categoryId, page, search, sortBy, sortOrder, status, type])

  const handleSearch = (event) => {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  const handleLookup = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setActionMessage('')
    setLookupAsset(null)
    try {
      const result = await assetService.lookup(lookupInput.trim())
      setLookupAsset(result.asset)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'No asset matched that identifier.')
    }
  }

  const handleArchive = async (asset) => {
    const confirmed = window.confirm(`Archive ${asset.assetTag} (${asset.name}) from active inventory?`)
    if (!confirmed) return

    setErrorMessage('')
    setActionMessage('')
    try {
      await assetService.archive(asset.id)
      setActionMessage(`${asset.assetTag} was archived from active inventory.`)
      setAssets((current) => current.filter((item) => item.id !== asset.id))
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Asset could not be archived.')
    }
  }

  const columns = [
    {
      key: 'assetTag',
      label: 'Asset',
      render: (asset) => <Link to={`/assets/${asset.id}`}>{asset.assetTag}</Link>,
    },
    { key: 'name', label: 'Name' },
    { key: 'category', label: 'Category', render: (asset) => asset.category?.name || '—' },
    { key: 'status', label: 'Status', render: (asset) => <StatusBadge status={asset.status} /> },
    { key: 'serialNumber', label: 'Serial number' },
    {
      key: 'warrantyExpiry',
      label: 'Warranty expires',
      render: (asset) => asset.warrantyExpiry || '—',
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (asset) => (
        <div className="inline-actions">
          <Link className="text-button" to={`/assets/${asset.id}/edit`}>Edit</Link>
          <button className="text-button danger-text" onClick={() => handleArchive(asset)} type="button">
            Archive
          </button>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        description="Search inventory, maintain records, and look up assets by an existing identifier."
        eyebrow="INVENTORY"
        title="Assets"
        action={<Link className="button button-primary" to="/assets/new">Add asset</Link>}
      />

      <form className="lookup-panel" onSubmit={handleLookup}>
        <label className="form-field" htmlFor="asset-identifier">
          Asset tag or existing QR/barcode identifier
          <input
            className="text-input"
            id="asset-identifier"
            maxLength={255}
            onChange={(event) => setLookupInput(event.target.value)}
            required
            value={lookupInput}
          />
        </label>
        <button className="button button-secondary" type="submit">Look up asset</button>
      </form>

      {lookupAsset && (
        <p className="inline-notice">
          Match: <Link to={`/assets/${lookupAsset.id}`}>{lookupAsset.assetTag} · {lookupAsset.name}</Link>
        </p>
      )}
      {actionMessage && <p className="inline-notice" role="status">{actionMessage}</p>}
      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}

      <form className="filter-row" onSubmit={handleSearch}>
        <input
          aria-label="Search assets"
          className="text-input"
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search inventory"
          value={searchInput}
        />
        <select
          aria-label="Filter by category"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setCategoryId(event.target.value)
          }}
          value={categoryId}
        >
          <option value="">All categories</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
        <select
          aria-label="Filter by category type"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setType(event.target.value)
          }}
          value={type}
        >
          <option value="">All types</option>
          <option value="Hardware">Hardware</option>
          <option value="Software">Software</option>
        </select>
        <select
          aria-label="Filter by asset status"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setStatus(event.target.value)
          }}
          value={status}
        >
          <option value="">All statuses</option>
          {statuses.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select
          aria-label="Sort assets by"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setSortBy(event.target.value)
          }}
          value={sortBy}
        >
          <option value="createdAt">Added date</option>
          <option value="assetTag">Asset tag</option>
          <option value="name">Name</option>
          <option value="status">Status</option>
          <option value="purchaseDate">Purchase date</option>
          <option value="warrantyExpiry">Warranty expiry</option>
        </select>
        <select
          aria-label="Sort order"
          className="select-input"
          onChange={(event) => {
            setPage(1)
            setSortOrder(event.target.value)
          }}
          value={sortOrder}
        >
          <option value="DESC">Descending</option>
          <option value="ASC">Ascending</option>
        </select>
        <button className="button button-secondary" type="submit">Search</button>
      </form>

      <RequestState isLoading={isLoading} empty={!isLoading && !errorMessage && assets.length === 0} emptyMessage="No assets match these filters." />
      {!isLoading && assets.length > 0 && (
        <>
          <p className="result-count">{pagination.total} asset{pagination.total === 1 ? '' : 's'}</p>
          <DataTable columns={columns} rows={assets} />
          <Pagination onPageChange={setPage} page={pagination.page} totalPages={pagination.totalPages} />
        </>
      )}
    </>
  )
}

export default AssetsPage
