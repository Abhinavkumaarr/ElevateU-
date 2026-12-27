export interface UserPublic {
  id: number
  username: string
  first_name: string
  last_name: string
  full_name: string
  field_of_interest: string
  department: string
  year_of_study: number | null
  bio: string | null
  avatar: string | null
  campus_verified: boolean
  date_joined: string
}

export interface UserProfileDetail extends UserPublic {
  followers_count: number
  following_count: number
  posts_count: number
  achievements_count: number
  is_following: boolean
}

export interface UserPrivate extends UserPublic {
  email: string
}

export interface AuthTokens {
  access: string
  refresh: string
}

export interface AuthResponse extends AuthTokens {
  user: UserPrivate
  message?: string
}

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Post {
  id: number
  user: UserPublic
  title: string
  description: string
  category: string
  image: string | null
  created_at: string
  updated_at: string
  like_count: number
  comment_count: number
  is_liked_by_user: boolean
}

export interface Comment {
  id: number
  user: UserPublic
  post: number
  text: string
  created_at: string
  updated_at: string | null
}

export interface Achievement {
  id: number
  author: UserPublic
  title: string
  description: string
  category: string
  date_achieved: string | null
  proof_url: string | null
  created_at: string
}

export interface Skill {
  id: number
  user: UserPublic
  name: string
  category: 'technical' | 'soft' | 'creative' | 'academic' | 'leadership'
  level: number
  endorsements: number
  created_at: string
  updated_at: string
}

export interface Endorsement {
  id: number
  endorser: UserPublic
  endorsed_user: UserPublic
  skill: string
  created_at: string
}

export interface CampusEvent {
  id: number
  title: string
  description: string
  category: string
  organizer: UserPublic
  start_at: string
  end_at: string | null
  location: string
  capacity: number | null
  image: string | null
  image_url: string | null
  is_published: boolean
  attendees_count: number
  is_registered: boolean
  created_at: string
  updated_at: string
}

export interface ScoringWeights {
  like: number
  comment: number
  follow: number
}

export interface LeaderboardEntry {
  id: number
  rank: number
  user: UserPublic
  field: string
  period: string
  score: number
  total_likes: number
  total_comments: number
  total_follows: number
  updated_at: string
}

export interface LeaderboardResponse {
  count?: number
  field: string
  period: string
  weights: ScoringWeights
  results: LeaderboardEntry[]
}

export interface NotificationItem {
  id: number
  actor: UserPublic | null
  notification_type: 'like' | 'comment' | 'follow' | 'endorsement' | 'event' | 'system'
  message: string
  target_post: number | null
  target_event: number | null
  is_read: boolean
  created_at: string
}
