import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../../components/common/PageHeader.jsx'
import RequestState from '../../components/common/RequestState.jsx'
import assetService from '../../services/assetService.js'
import referenceService from '../../services/referenceService.js'

const emptyAsset = {
  assetTag: '',
  name: '',
  serialNumber: '',
  manufacturer: '',
  model: '',
  categoryId: '',
  status: 'Purchased',
  purchaseDate: '',
  warrantyExpiry: '',
  purchaseCost: '',
  qrCodeValue: '',
}

function AssetFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isEditing = Boolean(id)
  const [asset, setAsset] = useState(emptyAsset)
  const [categories, setCategories] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    let isMounted = true
    const requests = [referenceService.listAssetCategories()]
    if (isEditing) requests.push(assetService.get(id))

    Promise.all(requests)
      .then((results) => {
        if (!isMounted) return
        setCategories(results[0].categories)
        if (isEditing) {
          const record = results[1].asset
          setAsset({
            assetTag: record.assetTag || '',
            name: record.name || '',
            serialNumber: record.serialNumber || '',
            manufacturer: record.manufacturer || '',
            model: record.model || '',
            categoryId: String(record.categoryId),
            status: record.status,
            purchaseDate: record.purchaseDate || '',
            warrantyExpiry: record.warrantyExpiry || '',
            purchaseCost: record.purchaseCost ?? '',
            qrCodeValue: record.qrCodeValue || '',
          })
        }
      })
      .catch((error) => {
        if (isMounted) {
          setErrorMessage(error.response?.data?.message || 'Asset form data could not be loaded.')
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false)
      })

    return () => {
      isMounted = false
    }
  }, [id, isEditing])

  const changeField = (field) => (event) => {
    setAsset((current) => ({ ...current, [field]: event.target.value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)
    const input = {
      assetTag: asset.assetTag.trim(),
      name: asset.name.trim(),
      categoryId: Number(asset.categoryId),
      status: asset.status,
      serialNumber: asset.serialNumber.trim() || null,
      manufacturer: asset.manufacturer.trim() || null,
      model: asset.model.trim() || null,
      purchaseDate: asset.purchaseDate || null,
      warrantyExpiry: asset.warrantyExpiry || null,
      purchaseCost: asset.purchaseCost === '' ? null : Number(asset.purchaseCost),
    }
    if (!isEditing || asset.qrCodeValue.trim()) {
      input.qrCodeValue = asset.qrCodeValue.trim() || null
    }

    try {
      const result = isEditing
        ? await assetService.update(id, input)
        : await assetService.create(input)
      navigate(`/assets/${result.asset.id}`)
    } catch (error) {
      setErrorMessage(error.response?.data?.message || 'Asset could not be saved.')
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading) return <RequestState isLoading />
  if (errorMessage && !categories.length) return <p className="form-error" role="alert">{errorMessage}</p>

  return (
    <>
      <PageHeader
        description="Only fields supported by the current Asset model are shown."
        eyebrow="INVENTORY"
        title={isEditing ? 'Edit asset' : 'Add asset'}
        action={<Link className="button button-secondary" to="/assets">Back to assets</Link>}
      />

      {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      <form className="panel form-layout" onSubmit={handleSubmit}>
        <label className="form-field" htmlFor="asset-tag">
          Asset tag
          <input className="text-input" id="asset-tag" maxLength={100} onChange={changeField('assetTag')} required value={asset.assetTag} />
        </label>
        <label className="form-field" htmlFor="asset-name">
          Name
          <input className="text-input" id="asset-name" maxLength={150} onChange={changeField('name')} required value={asset.name} />
        </label>
        <label className="form-field" htmlFor="asset-category">
          Category
          <select className="select-input" id="asset-category" onChange={changeField('categoryId')} required value={asset.categoryId}>
            <option value="">Choose category</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name} · {category.type}</option>)}
          </select>
        </label>
        <label className="form-field" htmlFor="asset-serial">
          Serial number
          <input className="text-input" id="asset-serial" maxLength={150} onChange={changeField('serialNumber')} value={asset.serialNumber} />
        </label>
        <label className="form-field" htmlFor="asset-manufacturer">
          Manufacturer
          <input className="text-input" id="asset-manufacturer" maxLength={100} onChange={changeField('manufacturer')} value={asset.manufacturer} />
        </label>
        <label className="form-field" htmlFor="asset-model">
          Model
          <input className="text-input" id="asset-model" maxLength={100} onChange={changeField('model')} value={asset.model} />
        </label>
        <label className="form-field" htmlFor="asset-status">
          Lifecycle status
          <select className="select-input" id="asset-status" onChange={changeField('status')} value={asset.status}>
            {['Purchased', 'In Use', 'Repair', 'Retired', 'Disposed'].map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label className="form-field" htmlFor="asset-purchase-date">
          Purchase date
          <input className="text-input" id="asset-purchase-date" onChange={changeField('purchaseDate')} type="date" value={asset.purchaseDate} />
        </label>
        <label className="form-field" htmlFor="asset-warranty">
          Warranty expiry
          <input className="text-input" id="asset-warranty" onChange={changeField('warrantyExpiry')} type="date" value={asset.warrantyExpiry} />
        </label>
        <label className="form-field" htmlFor="asset-cost">
          Purchase cost
          <input className="text-input" id="asset-cost" min="-9999999999.99" onChange={changeField('purchaseCost')} step="0.01" type="number" value={asset.purchaseCost} />
        </label>
        <label className="form-field" htmlFor="asset-qr">
          Existing QR identifier (optional)
          <input className="text-input" id="asset-qr" maxLength={255} onChange={changeField('qrCodeValue')} value={asset.qrCodeValue} />
        </label>
        <div className="form-actions">
          <button className="button button-primary" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Saving…' : isEditing ? 'Save changes' : 'Create asset'}
          </button>
          <Link className="button button-secondary" to="/assets">Cancel</Link>
        </div>
      </form>
    </>
  )
}

export default AssetFormPage
