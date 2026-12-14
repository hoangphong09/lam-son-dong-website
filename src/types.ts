export interface NavItem {
  title: string;
  href: string;
  badge?: string;
  children?: {
    title: string;
    description: string;
    href: string;
    iconName?: string;
  }[];
}

export interface HeroSlide {
  id: string;
  tag: string;
  title: string;
  description: string;
  imageUrl: string;
  ctaText: string;
  secondaryCtaText?: string;
  category: string;
  duration?: number;
}

export interface Certification {
  id: string;
  title: string;
  code: string;
  description: string;
  organization: string;
  iconType: 'shield-check' | 'award' | 'flame' | 'badge-check' | 'globe-lock';
}

export interface StatItem {
  value: string;
  label: string;
  description: string;
  iconName: string;
}

export interface ProvinceLocation {
  id: string;
  name: string;
  region: 'Bắc' | 'Trung' | 'Nam';
  guardCount: string;
  targetCount: string;
  hotline: string;
  address: string;
}

export interface ServiceItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  imageUrl: string;
  summary: string;
  description: string;
  targetAudience: string[];
  features: string[];
  workflow: string[];
  guarantee: string;
}

export interface SolutionCategory {
  id: string;
  name: string;
  solutions: {
    id: string;
    title: string;
    description: string;
    keySpecs: string[];
    tag: string;
  }[];
}

export interface CaseStudy {
  id: string;
  title: string;
  client: string;
  sector: string;
  imageUrl: string;
  challenge: string;
  solution: string;
  result: string;
  readTime: string;
  summary?: string;
  period?: string;
  guardCount?: string;
}

export interface ResearchArticle {
  id: string;
  category: 'Nghiên cứu & Báo cáo' | 'Cẩm nang PCCC' | 'Cảnh báo An ninh';
  title: string;
  date: string;
  summary: string;
  readTime: string;
  author: string;
  imageUrl: string;
  content?: string;
  sections?: {
    heading: string;
    body: string;
  }[];
}

export interface NewsItem {
  id: string;
  title: string;
  date: string;
  category: string;
  summary: string;
  imageUrl: string;
  isFeatured?: boolean;
  content?: string;
  author?: string;
  readTime?: string;
  sections?: {
    heading: string;
    body: string;
  }[];
}

export interface ClientPartner {
  name: string;
  type: 'Quốc tế' | 'Trong nước';
  logoPlaceholder: string;
  industry: string;
}

export interface RiskAssessmentAnswers {
  facilityType: string;
  areaSize: string;
  shiftRequirement: string;
  currentIssues: string[];
  staffCount: string;
}

export interface StatMetric {
  id: string | number;
  title: string;
  numeric_value: string | number;
  unit?: string;
  suffix?: string;
  description: string;
  display_order: number;
  is_active?: boolean;
  created_at?: string;
}

export interface QuoteRequest {
  id: string;
  client_name?: string;
  phone?: string;
  email?: string;
  service_needed?: string;
  message?: string;
  status: 'new' | 'contacted' | 'closed' | 'processing' | 'completed' | 'cancelled';
  created_at: string;
  // Additional / alias fields for backwards compatibility with calculator modal
  source?: 'quote_calculator' | 'consultation_form' | 'direct' | 'risk_assessment_demo';
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  companyName?: string;
  company_name?: string;
  jobTitle?: string;
  region?: string;
  serviceType?: string;
  targetType?: string;
  guards24h?: number;
  guards12h?: number;
  totalEstimate?: number;
  estimatedPriceFormatted?: string;
  options?: string[];
  notes?: string;
}

export type QuoteOptionCategory = 'service_type' | 'target_objective' | 'pricing_tier';

export interface QuoteOption {
  id: string | number;
  category: QuoteOptionCategory | string;
  label: string;
  value: string;
  price_estimate: number;
  description?: string;
  is_active?: boolean;
  display_order: number;
  created_at?: string;
}

export interface BreakingNewsItem {
  id: string | number;
  title: string;
  link?: string;
  is_active: boolean;
  display_order: number;
  created_at?: string;
}

export interface RecruitmentPosition {
  id: string | number;
  title: string;
  slug: string;
  badge?: string;
  salary_range: string;
  quantity?: string;
  location: string;
  work_type?: string;
  description: string;
  requirements?: string;
  benefits?: string;
  deadline?: string;
  is_active?: boolean;
  display_order?: number;
  image_url?: string;
  created_at?: string;
  updated_at?: string;
}

export interface RecruitmentApplication {
  id?: string | number;
  full_name: string;
  phone: string;
  birth_year?: string;
  position_applied: string;
  experience?: string;
  notes?: string;
  resume_url?: string;
  status?: 'new' | 'contacted' | 'interview_scheduled' | 'hired' | 'rejected';
  created_at?: string;
}

export type PostType = 'news' | 'research';
export type PostSource = 'admin' | 'bot' | 'seed';

export interface PostSection {
  heading: string;
  body: string;
}

/** Bản ghi bảng public.posts (tin tức & sự kiện + thư viện nghiên cứu). */
export interface Post {
  id?: string | number;
  title: string;
  slug: string;
  content: string;
  excerpt?: string | null;
  cover_image?: string | null;
  category?: string | null;
  post_type?: PostType;
  sections?: PostSection[];
  read_time?: string | null;
  tags?: string[];
  is_featured?: boolean;
  published?: boolean;
  published_at?: string | null;
  author?: string | null;
  source?: PostSource;
  seo_title?: string | null;
  seo_description?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type BotTopicStatus = 'pending' | 'processing' | 'done' | 'failed' | 'skipped';

export interface BotTopic {
  id: number;
  topic: string;
  post_type: PostType;
  category?: string | null;
  keywords: string[];
  notes?: string | null;
  status: BotTopicStatus;
  priority: number;
  post_id?: number | null;
  last_error?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface BotRun {
  id: number;
  status: 'running' | 'success' | 'failed' | 'skipped';
  trigger: 'cron' | 'manual' | 'cli';
  topic_id?: number | null;
  post_id?: number | null;
  model?: string | null;
  message?: string | null;
  started_at: string;
  finished_at?: string | null;
}

export interface BotSettings {
  id: number;
  enabled: boolean;
  auto_publish: boolean;
  posts_per_run: number;
  default_author: string;
  default_post_type: PostType;
  tone?: string | null;
  updated_at?: string;
}
