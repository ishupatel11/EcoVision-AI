export type UserRole = 'admin' | 'moderator' | 'company' | 'user'

export interface BadgeItem {
  slug: string
  name: string
  description: string
  icon: string
  unlocked_at?: string
}

export interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  is_read: boolean
  link?: string
  created_at: string
}

export interface User {
  id: string
  email: string
  username: string
  full_name: string
  phone?: string
  role: UserRole
  is_active: boolean
  is_verified: boolean
  company_name?: string
  owner_name?: string
  business_type?: string
  gst_number?: string
  registration_number?: string
  business_license_url?: string
  pollution_certificate_url?: string
  verification_status?: 'pending_verification' | 'approved' | 'rejected' | 'suspended' | 'documents_requested'
  verification_notes?: string
  rejection_reason?: string
  suspension_reason?: string
  city?: string
  state?: string
  country: string
  address?: string
  website?: string
  accepted_categories?: string[]
  green_points: number
  eco_score: number
  total_detections: number
  total_co2_saved: number
  recycling_rate: number
  badges?: BadgeItem[]
  avatar_url?: string
  bio?: string
  dark_mode_preference?: boolean
  language_preference?: string
  notification_settings?: Record<string, boolean>
  created_at: string
}

export interface BoundingBox {
  x1: number
  y1: number
  x2: number
  y2: number
  x1_px?: number
  y1_px?: number
  x2_px?: number
  y2_px?: number
  class_name: string
  category: string
  display_name: string
  confidence: number
  color_code: ColorCode
  is_recyclable: boolean
}

export type ColorCode = 'GREEN' | 'YELLOW' | 'RED' | 'BLUE'

export type WasteCategory =
  | 'plastic_bottle' | 'paper' | 'cardboard' | 'glass' | 'metal'
  | 'food_waste' | 'organic_waste' | 'battery' | 'e_waste' | 'clothes'
  | 'wood' | 'rubber' | 'medicine_waste' | 'mask' | 'tetrapack'
  | 'can' | 'bottle_cap' | 'plastic_bag' | 'styrofoam'
  | 'electronic_component' | 'hazardous_waste' | 'none' | 'unknown'

export interface XAIExplanation {
  reasoning: string
  heatmap_b64?: string
  key_regions: Array<{ x1: number; y1: number; x2: number; y2: number; importance: string }>
  confidence_breakdown: {
    primary_class: string
    confidence: number
    interpretation: 'high' | 'medium' | 'low'
  }
  possible_mistakes: string[]
  feature_importance: string
}

export interface CircularEconomyInfo {
  category: string
  display_name: string
  recycle_how: string
  reuse_ideas: string[]
  diy_ideas: string[]
  estimated_value_inr: number
  carbon_saved_ton: number
  carbon_saved_kg?: number
  environmental_impact: string
  is_recyclable: boolean
}

export interface ModelInfo {
  loaded: boolean
  model_file: string | null
  model_type?: string
  is_custom_trained?: boolean
  head_nc?: number
  original_names_count?: number
  active_names_count?: number
  names_mismatch_repaired?: boolean
  trained_epoch?: number
  confidence_threshold?: number
  iou_threshold?: number
  supported_categories?: string[]
  missing_categories?: string[]
  supported_raw_classes?: string[]
  warning?: string | null
  e_waste_note?: string | null
  clip_loaded?: boolean
  clip_model_id?: string
  database_type?: string
  openrouter_configured?: boolean
}

export interface Detection {
  id: string
  user_id?: string
  image_url: string
  thumbnail_url?: string
  annotated_image_url?: string
  object_name: string
  waste_category: WasteCategory
  confidence_score: number
  color_code: ColorCode
  is_recyclable: boolean
  recyclability_reason?: string
  disposal_method?: string
  recycling_instructions?: string
  bounding_boxes?: BoundingBox[]
  xai_explanation?: XAIExplanation
  estimated_value?: number
  carbon_saved?: number
  environmental_impact?: string
  reuse_ideas?: string
  diy_ideas?: string
  latitude?: number
  longitude?: number
  city?: string
  state?: string
  country?: string
  device_type?: string
  source?: string
  status: 'pending' | 'processed' | 'failed'
  green_points_awarded: number
  created_at: string
  detected?: boolean
  no_detection_reason?: string | null
  no_detection_message?: string | null
  processing_time_ms?: number | null
  model_info?: ModelInfo | null
  saved_to_db?: boolean
  matched_companies?: Array<{
    requirement_id: string
    company_name: string
    waste_category: string
    price_per_ton?: number
    city?: string
  }>
}

export interface DetectionListItem {
  id: string
  object_name: string
  waste_category: WasteCategory
  confidence_score: number
  color_code: ColorCode
  is_recyclable: boolean
  thumbnail_url?: string
  city?: string
  green_points_awarded: number
  carbon_saved?: number
  created_at: string
}

export interface DetectionList {
  items: DetectionListItem[]
  total: number
  page: number
  per_page: number
  pages: number
}

export interface FacilityRequirement {
  id: string
  waste_category: string
  waste_type_title: string
  quantity_required_ton: number
  price_per_ton: number
  currency: string
  pickup_available: boolean
  description?: string | null
}

export interface RecyclingCenter {
  id: string
  name: string
  address: string
  latitude: number
  longitude: number
  city: string
  state?: string
  country?: string
  center_type: string
  facility_kind?: 'depot' | 'company'
  is_verified?: boolean
  gst_verified?: boolean
  accepted_categories: string[]
  phone?: string
  website?: string
  opening_hours?: Record<string, string>
  rating?: number
  distance_km: number | null
  hours?: string
  ecoScoreMultiplier?: string
  acceptedTypes?: string[]
  status?: string
  pickup_available?: boolean
  top_price_per_ton?: number | null
  primary_requirement_id?: string | null
  active_requirements?: FacilityRequirement[]
}

export interface AnalyticsOverview {
  total_detections: number
  recyclable_count: number
  recycling_rate: number
  total_co2_saved_ton: number
  total_recycling_value_inr: number
  unique_users: number
  detections_today: number
}

export interface UserDashboardMetrics {
  today_scans: number
  weekly_scans: number
  monthly_scans: number
  total_scans: number
  total_co2_saved_ton: number
  total_green_points: number
  eco_score: number
  recycling_rate: number
  most_recycled_material: string
  ai_accuracy: number
  badges: BadgeItem[]
}

export interface WasteTrend {
  period: string
  total: number
  recyclable: number
  avg_confidence: number
  co2_saved: number
}

export interface LeaderboardEntry {
  rank: number
  user_id: string
  username: string
  full_name: string
  avatar_url?: string
  green_points: number
  eco_score: number
  badges_count: number
  total_detections: number
  total_co2_saved: number
  city?: string
}

export interface VideoFrameDetection {
  x1_norm: number
  y1_norm: number
  x2_norm: number
  y2_norm: number
  class_name: string
  category: string
  display_name: string
  confidence: number
  color_code: ColorCode
  is_recyclable: boolean
}

export interface Token {
  access_token: string
  refresh_token: string
  token_type: string
  user: User
}
