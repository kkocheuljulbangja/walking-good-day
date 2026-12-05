export type Trail = {
  id: string
  route_no?: number
  name: string
  area: string
  distance: string
  minutes: number
  features: string[]
  description: string
  route_idx?: string
  data_status?: 'example' | 'live'
  data_source?: string
  operation_info?: string
  source_url?: string
  latitude?: number
  longitude?: number
  updated_at?: string
  duration_text?: string
}
export type TrailResponse = {
  trails: Trail[]
  updated_at?: string
  message?: string
}
