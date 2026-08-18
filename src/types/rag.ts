export interface Source {
  id: string
  name: string
  type: 'Datasheet' | 'Catalog' | 'Manual' | 'Web'
  url?: string
  page?: string
  uploadedAt?: string
}

export interface Evidence {
  id: string
  attributeName: string
  rawText: string
  confidence: string
  source: Source
  page?: string
}

export interface ProductAttribute {
  name: string
  value: string
  unit: string
  confidence: string
  evidence: string
  page: string
  status: 'Verified' | 'Review' | 'Incomplete'
}

export interface Product {
  id: string
  sku: string
  name: string
  manufacturer: string
  category: string
  description?: string
  iqScore: number
  completeness: number
  confidence: number
  sourceCoverage: number
  status: 'Validated' | 'Needs review' | 'Investigate'
  attributes: ProductAttribute[]
}

export interface ValidationIssue {
  id: string
  type: string
  product: string
  attribute: string
  sourceAValue: string
  sourceBValue: string
  recommendation: string
  reasoning: string
  confidence: string
  tone: 'rose' | 'amber' | 'blue'
}

export interface Document {
  id: string
  name: string
  type: string
  productsReferenced: string
  status: 'Indexed' | 'Processing' | 'Failed'
  uploadDate: string
}
