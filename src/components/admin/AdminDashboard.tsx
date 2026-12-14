import React, { useState, useEffect } from 'react';
import {
  Post,
  getPosts,
  createPost,
  updatePost,
  deletePost,
  getHeroSlides,
  saveHeroSlides,
  getQuoteRequests,
  updateQuoteRequest,
  deleteQuoteRequest,
  getStats,
  saveStat,
  deleteStat,
  toggleStatVisibility,
  reorderStats,
  getQuoteOptions,
  saveQuoteOption,
  deleteQuoteOption,
  toggleQuoteOptionVisibility,
  reorderQuoteOptions,
  resetQuoteOptionsToDefault,
  getBreakingNews,
  createBreakingNews,
  updateBreakingNews,
  deleteBreakingNews,
  toggleBreakingNewsActive,
  resetBreakingNewsToDefault,
  RecruitmentPosition,
  RecruitmentApplication,
  getRecruitmentPositions,
  createRecruitmentPosition,
  updateRecruitmentPosition,
  deleteRecruitmentPosition,
  toggleRecruitmentPositionActive,
  getRecruitmentApplications,
  updateRecruitmentApplicationStatus,
  deleteRecruitmentApplication,
  subscribeToRealtimeCMS,
  checkSupabaseHealth,
} from '../../lib/supabase';
import { SUPABASE_SETUP_SQL } from '../../lib/setupSql';
import { HeroSlide, QuoteRequest, StatMetric, QuoteOption, QuoteOptionCategory, BreakingNewsItem } from '../../types';
import { PostModal } from './PostModal';
import { HeroSlideModal } from './HeroSlideModal';
import { StatModal } from './StatModal';
import { QuoteOptionModal } from './QuoteOptionModal';
import { BreakingNewsModal } from './BreakingNewsModal';
import { RecruitmentPositionModal } from './RecruitmentPositionModal';
import { ScheduleManager } from './ScheduleManager';
import {
  Shield,
  FileText,
  LayoutTemplate,
  Briefcase,
  Inbox,
  Database,
  Plus,
  Search,
  RefreshCw,
  CalendarClock,
  Edit2,
  Trash2,
  ExternalLink,
  LogOut,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  Eye,
  EyeOff,
  Phone,
  Mail,
  Building,
  Clock,
  Filter,
  BarChart3,
  ArrowUp,
  ArrowDown,
  Calendar,
  User,
  PhoneCall,
  Hash,
  AlertCircle,
  SlidersHorizontal,
  Layers,
  Tag,
  DollarSign,
  RotateCcw,
  BellRing,
  Link2,
  ChevronUp,
  ChevronDown,
  Users,
  MapPin,
  X,
} from 'lucide-react';

interface AdminDashboardProps {
  user: any;
  onLogout: () => void;
  onBackToHome: () => void;
  onHeroSlidesUpdated?: (slides: HeroSlide[]) => void;
  onStatsUpdated?: (stats: StatMetric[]) => void;
  onBreakingNewsUpdated?: (items: BreakingNewsItem[]) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  onLogout,
  onBackToHome,
  onHeroSlidesUpdated,
  onStatsUpdated,
  onBreakingNewsUpdated,
}) => {
  // Navigation tabs for business management
  type AdminTab = 'quotes' | 'posts' | 'hero' | 'breaking-news' | 'stats' | 'quote-settings' | 'recruitment' | 'schedule' | 'sql-setup';

  const getInitialTab = (): AdminTab => {
    const path = window.location.pathname;
    const hash = window.location.hash;
    if (path === '/admin/posts' || hash === '#admin/posts' || hash.includes('tab=posts')) return 'posts';
    if (path === '/admin/hero' || hash === '#admin/hero' || hash.includes('tab=hero')) return 'hero';
    if (path === '/admin/breaking-news' || hash === '#admin/breaking-news' || hash.includes('tab=breaking-news')) return 'breaking-news';
    if (path === '/admin/stats' || hash === '#admin/stats' || hash.includes('tab=stats')) return 'stats';
    if (path === '/admin/recruitment' || hash === '#admin/recruitment' || hash.includes('tab=recruitment')) return 'recruitment';
    if (path === '/admin/schedule' || hash === '#admin/schedule' || hash.includes('tab=schedule')) return 'schedule';
    if (path === '/admin/sql-setup' || hash === '#admin/sql-setup' || hash.includes('tab=sql-setup')) return 'sql-setup';
    if (path === '/admin/quote-settings' || path === '/admin/pricing' || hash.includes('tab=quote-settings') || hash.includes('tab=pricing')) return 'quote-settings';
    return 'quotes';
  };

  const [activeTab, setActiveTab] = useState<AdminTab>(getInitialTab);

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    if (tab === 'quotes') {
      window.history.replaceState(null, '', '#admin/quote-requests');
    } else if (tab === 'quote-settings') {
      window.history.replaceState(null, '', '#admin/quote-settings');
    } else if (tab === 'breaking-news') {
      window.history.replaceState(null, '', '#admin/breaking-news');
    } else if (tab === 'recruitment') {
      window.history.replaceState(null, '', '#admin/recruitment');
    } else if (tab === 'sql-setup') {
      window.history.replaceState(null, '', '#admin/sql-setup');
    } else {
      window.history.replaceState(null, '', `#admin/${tab}`);
    }
  };

  // Breaking News state (TIN NHANH 24/7)
  const [breakingNews, setBreakingNews] = useState<BreakingNewsItem[]>([]);
  const [isLoadingBreakingNews, setIsLoadingBreakingNews] = useState(true);
  const [breakingNewsSearchTerm, setBreakingNewsSearchTerm] = useState('');
  const [breakingNewsStatusFilter, setBreakingNewsStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [editingBreakingNews, setEditingBreakingNews] = useState<BreakingNewsItem | null>(null);
  const [isBreakingNewsModalOpen, setIsBreakingNewsModalOpen] = useState(false);
  const [deletingBreakingNewsId, setDeletingBreakingNewsId] = useState<string | number | null>(null);
  const [breakingNewsNotice, setBreakingNewsNotice] = useState<string | null>(null);

  // Stats state (HIỆU QUẢ THỰC TẾ)
  const [stats, setStats] = useState<StatMetric[]>([]);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [statSearchTerm, setStatSearchTerm] = useState('');
  const [editingStat, setEditingStat] = useState<StatMetric | null>(null);
  const [isStatModalOpen, setIsStatModalOpen] = useState(false);
  const [deletingStatId, setDeletingStatId] = useState<string | number | null>(null);
  const [statNotice, setStatNotice] = useState<string | null>(null);

  // Quote Requests state (YÊU CẦU BÁO GIÁ)
  const [quoteRequests, setQuoteRequests] = useState<QuoteRequest[]>([]);
  const [isLoadingQuotes, setIsLoadingQuotes] = useState(true);
  const [quoteSearchTerm, setQuoteSearchTerm] = useState('');
  const [quoteStatusFilter, setQuoteStatusFilter] = useState<string>('all');
  const [quoteDateFilter, setQuoteDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');
  const [viewingQuote, setViewingQuote] = useState<QuoteRequest | null>(null);
  const [deletingQuoteId, setDeletingQuoteId] = useState<string | null>(null);

  // Quote Options state (CẤU HÌNH BÁO GIÁ & GÓI DỊCH VỤ)
  const [quoteOptions, setQuoteOptions] = useState<QuoteOption[]>([]);
  const [isLoadingQuoteOptions, setIsLoadingQuoteOptions] = useState(true);
  const [quoteOptionSearchTerm, setQuoteOptionSearchTerm] = useState('');
  const [quoteOptionCategoryFilter, setQuoteOptionCategoryFilter] = useState<'all' | QuoteOptionCategory>('all');
  const [editingQuoteOption, setEditingQuoteOption] = useState<QuoteOption | null>(null);
  const [isQuoteOptionModalOpen, setIsQuoteOptionModalOpen] = useState(false);
  const [deletingQuoteOptionId, setDeletingQuoteOptionId] = useState<string | number | null>(null);
  const [quoteOptionNotice, setQuoteOptionNotice] = useState<string | null>(null);

  // Posts state
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [postSearchTerm, setPostSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [postNotice, setPostNotice] = useState<string | null>(null);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [deletingPostId, setDeletingPostId] = useState<string | number | null>(null);
  const [previewPost, setPreviewPost] = useState<Post | null>(null);

  // Hero section state
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>([]);
  const [isLoadingHero, setIsLoadingHero] = useState(true);
  const [editingSlide, setEditingSlide] = useState<HeroSlide | null>(null);
  const [isHeroModalOpen, setIsHeroModalOpen] = useState(false);

  // Recruitment CMS state (TUYỂN DỤNG & ỨNG VIÊN)
  const [recruitmentPositions, setRecruitmentPositions] = useState<RecruitmentPosition[]>([]);
  const [recruitmentApplications, setRecruitmentApplications] = useState<RecruitmentApplication[]>([]);
  const [isLoadingRecruitment, setIsLoadingRecruitment] = useState(true);
  const [recruitmentSubTab, setRecruitmentSubTab] = useState<'positions' | 'applications'>('positions');
  const [editingPosition, setEditingPosition] = useState<RecruitmentPosition | null>(null);
  const [isPositionModalOpen, setIsPositionModalOpen] = useState(false);
  const [deletingPositionId, setDeletingPositionId] = useState<string | number | null>(null);
  const [deletingApplicationId, setDeletingApplicationId] = useState<string | number | null>(null);
  const [recruitmentNotice, setRecruitmentNotice] = useState<string | null>(null);
  const [recruitmentSearchTerm, setRecruitmentSearchTerm] = useState('');
  const [applicationStatusFilter, setApplicationStatusFilter] = useState<'all' | 'new' | 'contacted' | 'interview_scheduled' | 'hired' | 'rejected'>('all');
  const [copiedSql, setCopiedSql] = useState(false);
  const [dbHealth, setDbHealth] = useState<{ isConnected: boolean; hasTables: boolean }>({ isConnected: true, hasTables: true });
  const [showDbBanner, setShowDbBanner] = useState(true);

  // Check Supabase database tables health on mount
  useEffect(() => {
    checkSupabaseHealth().then((health) => {
      setDbHealth(health);
    });
  }, []);

  // Listen to hash changes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === '#admin/stats') setActiveTab('stats');
      else if (hash === '#admin/quote-requests' || hash === '#admin/quotes') setActiveTab('quotes');
      else if (hash === '#admin/quote-settings' || hash === '#admin/quote-options' || hash === '#admin/pricing') setActiveTab('quote-settings');
      else if (hash === '#admin/recruitment') setActiveTab('recruitment');
      else if (hash === '#admin/sql-setup') setActiveTab('sql-setup');
      else if (hash === '#admin/schedule') setActiveTab('schedule');
      else if (hash === '#admin/breaking-news') setActiveTab('breaking-news');
      else if (hash === '#admin/posts') setActiveTab('posts');
      else if (hash === '#admin/hero') setActiveTab('hero');
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Fetch Stats (HIỆU QUẢ THỰC TẾ)
  const loadStats = async () => {
    setIsLoadingStats(true);
    setStatNotice(null);
    try {
      const data = await getStats();
      setStats(data || []);
      if (onStatsUpdated) onStatsUpdated(data || []);
    } catch (err: any) {
      console.error(err);
      setStatNotice('Không thể tải dữ liệu chỉ số. Vui lòng thử lại.');
    } finally {
      setIsLoadingStats(false);
    }
  };

  // Fetch Quote Requests
  const loadQuoteRequests = async () => {
    setIsLoadingQuotes(true);
    try {
      const quotes = await getQuoteRequests();
      setQuoteRequests(quotes);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingQuotes(false);
    }
  };

  // Fetch Posts
  const loadPosts = async () => {
    setIsLoadingPosts(true);
    setPostNotice(null);
    try {
      const { data } = await getPosts();
      setPosts(data || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsLoadingPosts(false);
    }
  };

  // Fetch Hero Slides
  const loadHeroSlides = async () => {
    setIsLoadingHero(true);
    try {
      const slides = await getHeroSlides();
      setHeroSlides(slides);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingHero(false);
    }
  };

  // Fetch Quote Options (CẤU HÌNH BÁO GIÁ)
  const loadQuoteOptions = async () => {
    setIsLoadingQuoteOptions(true);
    setQuoteOptionNotice(null);
    try {
      const data = await getQuoteOptions();
      setQuoteOptions(data || []);
    } catch (err: any) {
      console.error(err);
      setQuoteOptionNotice('Lỗi khi tải danh sách tùy chọn báo giá.');
    } finally {
      setIsLoadingQuoteOptions(false);
    }
  };

  // Fetch Breaking News (TIN NHANH 24/7)
  const loadBreakingNews = async () => {
    setIsLoadingBreakingNews(true);
    setBreakingNewsNotice(null);
    try {
      const data = await getBreakingNews();
      setBreakingNews(data || []);
      if (onBreakingNewsUpdated) onBreakingNewsUpdated(data || []);
    } catch (err: any) {
      console.error(err);
      setBreakingNewsNotice('Không thể tải danh sách tin nhanh. Vui lòng thử lại.');
    } finally {
      setIsLoadingBreakingNews(false);
    }
  };

  // Fetch Recruitment CMS Data
  const loadRecruitmentData = async () => {
    setIsLoadingRecruitment(true);
    setRecruitmentNotice(null);
    try {
      const [positions, apps] = await Promise.all([
        getRecruitmentPositions(false),
        getRecruitmentApplications(),
      ]);
      setRecruitmentPositions(positions || []);
      setRecruitmentApplications(apps || []);
    } catch (err: any) {
      console.error(err);
      setRecruitmentNotice('Không thể tải dữ liệu tuyển dụng. Vui lòng thử lại.');
    } finally {
      setIsLoadingRecruitment(false);
    }
  };

  useEffect(() => {
    // Initial load of all CMS entities
    loadStats();
    loadQuoteRequests();
    loadQuoteOptions();
    loadBreakingNews();
    loadPosts();
    loadHeroSlides();
    loadRecruitmentData();

    // Supabase Realtime Synchronization across all connected devices and browser sessions
    const unsubscribeRealtime = subscribeToRealtimeCMS({
      onPostsChange: () => {
        loadPosts();
      },
      onBreakingNewsChange: () => {
        loadBreakingNews();
      },
      onStatsChange: () => {
        loadStats();
      },
      onHeroSlidesChange: () => {
        loadHeroSlides();
      },
      onQuoteRequestsChange: () => {
        loadQuoteRequests();
      },
      onQuoteOptionsChange: () => {
        loadQuoteOptions();
      },
      onRecruitmentPositionsChange: () => {
        loadRecruitmentData();
      },
      onRecruitmentApplicationsChange: () => {
        loadRecruitmentData();
      },
    });

    // Multi-device / Tab Focus Consistency
    const handleRevalidate = () => {
      loadStats();
      loadQuoteRequests();
      loadQuoteOptions();
      loadBreakingNews();
      loadPosts();
      loadHeroSlides();
      loadRecruitmentData();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        handleRevalidate();
      }
    };

    window.addEventListener('focus', handleRevalidate);
    window.addEventListener('online', handleRevalidate);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      unsubscribeRealtime();
      window.removeEventListener('focus', handleRevalidate);
      window.removeEventListener('online', handleRevalidate);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // RECRUITMENT HANDLERS
  const handleSavePosition = async (positionData: Partial<RecruitmentPosition>) => {
    try {
      if (editingPosition?.id) {
        const res = await updateRecruitmentPosition(editingPosition.id, positionData);
        if (res.error) return { success: false, error: res.error };
      } else {
        const res = await createRecruitmentPosition(positionData as any);
        if (res.error) return { success: false, error: res.error };
      }
      await loadRecruitmentData();
      setIsPositionModalOpen(false);
      setEditingPosition(null);
      setRecruitmentNotice('Lưu vị trí tuyển dụng thành công!');
      setTimeout(() => setRecruitmentNotice(null), 3000);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Lỗi lưu vị trí tuyển dụng' };
    }
  };

  const handleTogglePosition = async (id: string | number, currentActive: boolean) => {
    try {
      await toggleRecruitmentPositionActive(id, !currentActive);
      await loadRecruitmentData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePosition = async (id: string | number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa vị trí tuyển dụng này?')) return;
    setDeletingPositionId(id);
    try {
      await deleteRecruitmentPosition(id);
      await loadRecruitmentData();
      setRecruitmentNotice('Đã xóa vị trí tuyển dụng.');
      setTimeout(() => setRecruitmentNotice(null), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingPositionId(null);
    }
  };

  const handleUpdateApplicationStatus = async (
    id: string | number,
    status: RecruitmentApplication['status']
  ) => {
    try {
      await updateRecruitmentApplicationStatus(id, status);
      await loadRecruitmentData();
      setRecruitmentNotice('Đã cập nhật trạng thái hồ sơ ứng viên.');
      setTimeout(() => setRecruitmentNotice(null), 2500);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteApplication = async (id: string | number) => {
    if (!confirm('Bạn có chắc chắn muốn xóa hồ sơ ứng viên này?')) return;
    setDeletingApplicationId(id);
    try {
      await deleteRecruitmentApplication(id);
      await loadRecruitmentData();
      setRecruitmentNotice('Đã xóa hồ sơ ứng viên.');
      setTimeout(() => setRecruitmentNotice(null), 2500);
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingApplicationId(null);
    }
  };

  // BREAKING NEWS HANDLERS
  const handleSaveBreakingNews = async (newsData: Partial<BreakingNewsItem>) => {
    try {
      if (newsData.id) {
        const res = await updateBreakingNews(newsData.id, newsData);
        if (res.error) return { success: false, error: res.error };
      } else {
        const res = await createBreakingNews({
          title: newsData.title || '',
          link: newsData.link || '',
          is_active: newsData.is_active !== false,
          display_order: Number(newsData.display_order) || (breakingNews.length + 1),
        });
        if (res.error) return { success: false, error: res.error };
      }
      await loadBreakingNews();
      setIsBreakingNewsModalOpen(false);
      setEditingBreakingNews(null);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Lỗi xử lý dữ liệu tin nhanh' };
    }
  };

  const handleToggleBreakingNews = async (id: string | number, currentActive: boolean) => {
    try {
      await toggleBreakingNewsActive(id, !currentActive);
      await loadBreakingNews();
    } catch (err) {
      console.warn('Lỗi khi bật/tắt tin nhanh:', err);
    }
  };

  const handleConfirmDeleteBreakingNews = async () => {
    if (!deletingBreakingNewsId) return;
    try {
      await deleteBreakingNews(deletingBreakingNewsId);
      setDeletingBreakingNewsId(null);
      await loadBreakingNews();
    } catch (err) {
      console.warn('Lỗi khi xóa tin nhanh:', err);
    }
  };

  const handleReorderBreakingNews = async (id: string | number, direction: 'up' | 'down') => {
    const sorted = [...breakingNews].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
    const index = sorted.findIndex((b) => String(b.id) === String(id));
    if (index === -1) return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const currentItem = sorted[index];
    const targetItem = sorted[targetIndex];
    const tempOrder = currentItem.display_order;
    currentItem.display_order = targetItem.display_order;
    targetItem.display_order = tempOrder;

    setBreakingNews([...sorted]);
    try {
      await Promise.all([
        updateBreakingNews(currentItem.id, { display_order: currentItem.display_order }),
        updateBreakingNews(targetItem.id, { display_order: targetItem.display_order }),
      ]);
      await loadBreakingNews();
    } catch (err) {
      console.warn('Lỗi đổi thứ tự tin nhanh:', err);
    }
  };

  const handleResetBreakingNews = async () => {
    if (window.confirm('Bạn có chắc chắn muốn khôi phục danh sách Tin Nhanh về dữ liệu mặc định hệ thống?')) {
      const res = await resetBreakingNewsToDefault();
      setBreakingNews(res);
      if (onBreakingNewsUpdated) onBreakingNewsUpdated(res);
    }
  };

  // QUOTE OPTIONS HANDLERS
  const handleSaveQuoteOption = async (optionData: Partial<QuoteOption>) => {
    const res = await saveQuoteOption(optionData);
    if (res.success) {
      await loadQuoteOptions();
      setIsQuoteOptionModalOpen(false);
      setEditingQuoteOption(null);
    }
    return res;
  };

  const handleConfirmDeleteQuoteOption = async () => {
    if (!deletingQuoteOptionId) return;
    await deleteQuoteOption(deletingQuoteOptionId);
    setDeletingQuoteOptionId(null);
    await loadQuoteOptions();
  };

  const handleToggleQuoteOption = async (id: string | number, currentActive: boolean) => {
    await toggleQuoteOptionVisibility(id, !currentActive);
    await loadQuoteOptions();
  };

  const handleMoveQuoteOptionOrder = async (opt: QuoteOption, direction: 'up' | 'down') => {
    const sorted = [...quoteOptions].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
    const currentIndex = sorted.findIndex((s) => String(s.id) === String(opt.id));
    if (currentIndex === -1) return;
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const temp = sorted[currentIndex];
    sorted[currentIndex] = sorted[targetIndex];
    sorted[targetIndex] = temp;

    sorted.forEach((item, idx) => {
      item.display_order = idx + 1;
    });

    setQuoteOptions([...sorted]);
    await reorderQuoteOptions(sorted);
  };

  const handleResetQuoteOptions = async () => {
    if (window.confirm('Khôi phục danh mục tùy chọn báo giá về cấu hình tiêu chuẩn ban đầu của hệ thống?')) {
      const res = await resetQuoteOptionsToDefault();
      setQuoteOptions(res);
    }
  };

  // STATS HANDLERS
  const handleSaveStat = async (statData: Partial<StatMetric>) => {
    const res = await saveStat(statData);
    if (res.success) {
      await loadStats();
      setIsStatModalOpen(false);
      setEditingStat(null);
    }
    return res;
  };

  const handleConfirmDeleteStat = async () => {
    if (!deletingStatId) return;
    await deleteStat(deletingStatId);
    setDeletingStatId(null);
    await loadStats();
  };

  const handleToggleStat = async (id: string | number, currentActive: boolean) => {
    await toggleStatVisibility(id, !currentActive);
    await loadStats();
  };

  const handleMoveStatOrder = async (stat: StatMetric, direction: 'up' | 'down') => {
    const sorted = [...stats].sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));
    const currentIndex = sorted.findIndex((s) => String(s.id) === String(stat.id));
    if (currentIndex === -1) return;
    const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    // Swap positions
    const temp = sorted[currentIndex];
    sorted[currentIndex] = sorted[targetIndex];
    sorted[targetIndex] = temp;

    // Re-assign display_order sequentially 1..n
    sorted.forEach((item, idx) => {
      item.display_order = idx + 1;
    });

    setStats([...sorted]);
    await reorderStats(sorted);
    if (onStatsUpdated) onStatsUpdated(sorted);
  };

  // QUOTE REQUEST HANDLERS
  const handleUpdateQuoteStatus = async (id: string, status: QuoteRequest['status'], notes?: string) => {
    await updateQuoteRequest(id, { status, ...(notes !== undefined ? { notes } : {}) });
    await loadQuoteRequests();
    if (viewingQuote && viewingQuote.id === id) {
      setViewingQuote((prev) => (prev ? { ...prev, status, ...(notes !== undefined ? { notes } : {}) } : null));
    }
  };

  const handleConfirmDeleteQuote = async () => {
    if (!deletingQuoteId) return;
    await deleteQuoteRequest(deletingQuoteId);
    setDeletingQuoteId(null);
    if (viewingQuote && viewingQuote.id === deletingQuoteId) {
      setViewingQuote(null);
    }
    await loadQuoteRequests();
  };

  // POST HANDLERS
  const handleSavePost = async (postData: Partial<Post>) => {
    try {
      if (editingPost && editingPost.id) {
        const res = await updatePost(editingPost.id, postData);
        if (res.error) throw new Error(res.error);
      } else {
        const res = await createPost(postData as any);
        if (res.error) throw new Error(res.error);
      }
      await loadPosts();
      setEditingPost(null);
      setPostNotice('Đã lưu bài viết thành công vào hệ thống!');
      setTimeout(() => setPostNotice(null), 3500);
    } catch (err: any) {
      console.error('Lỗi khi lưu bài viết:', err);
      setPostNotice(`Lỗi lưu bài viết: ${err.message || 'Lỗi thao tác'}`);
      throw err;
    }
  };

  const handleConfirmDeletePost = async () => {
    if (!deletingPostId) return;
    try {
      const res = await deletePost(deletingPostId);
      if (res.error) throw new Error(res.error);
      setDeletingPostId(null);
      await loadPosts();
      setPostNotice('Đã xóa bài viết thành công khỏi cơ sở dữ liệu.');
      setTimeout(() => setPostNotice(null), 3500);
    } catch (err: any) {
      console.error('Lỗi khi xóa bài viết:', err);
      setPostNotice(`Lỗi xóa bài viết: ${err.message || 'Lỗi kết nối'}`);
    }
  };

  // HERO SLIDE HANDLERS
  const handleSaveHeroSlide = async (updatedSlide: HeroSlide) => {
    const nextSlides = heroSlides.map((s) => (s.id === updatedSlide.id ? updatedSlide : s));
    setHeroSlides(nextSlides);
    await saveHeroSlides(nextSlides);
    if (onHeroSlidesUpdated) {
      onHeroSlidesUpdated(nextSlides);
    }
    setEditingSlide(null);
  };

  // Filter Stats
  const filteredStats = stats.filter((st) => {
    const s = statSearchTerm.toLowerCase();
    return (
      (st.title && st.title.toLowerCase().includes(s)) ||
      (st.numeric_value && String(st.numeric_value).toLowerCase().includes(s)) ||
      (st.description && st.description.toLowerCase().includes(s)) ||
      (st.unit && st.unit.toLowerCase().includes(s))
    );
  }).sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));

  // Filter Quotes
  const filteredQuotes = quoteRequests.filter((q) => {
    const s = quoteSearchTerm.toLowerCase();
    const matchesSearch =
      (q.client_name && q.client_name.toLowerCase().includes(s)) ||
      (q.contactName && q.contactName.toLowerCase().includes(s)) ||
      (q.phone && q.phone.toLowerCase().includes(s)) ||
      (q.contactPhone && q.contactPhone.toLowerCase().includes(s)) ||
      (q.email && q.email.toLowerCase().includes(s)) ||
      (q.contactEmail && q.contactEmail.toLowerCase().includes(s)) ||
      (q.company_name && q.company_name.toLowerCase().includes(s)) ||
      (q.companyName && q.companyName.toLowerCase().includes(s)) ||
      (q.service_needed && q.service_needed.toLowerCase().includes(s)) ||
      (q.serviceType && q.serviceType.toLowerCase().includes(s)) ||
      (q.message && q.message.toLowerCase().includes(s));

    let matchesStatus = true;
    if (quoteStatusFilter !== 'all') {
      if (quoteStatusFilter === 'contacted') {
        matchesStatus = q.status === 'contacted' || q.status === 'processing';
      } else if (quoteStatusFilter === 'closed') {
        matchesStatus = q.status === 'closed' || q.status === 'completed';
      } else {
        matchesStatus = q.status === quoteStatusFilter;
      }
    }

    let matchesDate = true;
    if (quoteDateFilter !== 'all' && q.created_at) {
      const qDate = new Date(q.created_at).getTime();
      const now = Date.now();
      const diffMs = now - qDate;
      if (quoteDateFilter === 'today') {
        matchesDate = diffMs <= 24 * 60 * 60 * 1000;
      } else if (quoteDateFilter === 'week') {
        matchesDate = diffMs <= 7 * 24 * 60 * 60 * 1000;
      } else if (quoteDateFilter === 'month') {
        matchesDate = diffMs <= 30 * 24 * 60 * 60 * 1000;
      }
    }

    return matchesSearch && matchesStatus && matchesDate;
  });

  // Filter Quote Options (CẤU HÌNH BÁO GIÁ)
  const filteredQuoteOptions = quoteOptions
    .filter((opt) => {
      const s = quoteOptionSearchTerm.toLowerCase();
      const matchesSearch =
        opt.label.toLowerCase().includes(s) ||
        opt.value.toLowerCase().includes(s) ||
        (opt.description && opt.description.toLowerCase().includes(s));
      const matchesCat = quoteOptionCategoryFilter === 'all' || opt.category === quoteOptionCategoryFilter;
      return matchesSearch && matchesCat;
    })
    .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0));

  // Filter Posts
  const filteredPosts = posts.filter((p) => {
    const matchesSearch =
      p.title.toLowerCase().includes(postSearchTerm.toLowerCase()) ||
      (p.slug && p.slug.toLowerCase().includes(postSearchTerm.toLowerCase())) ||
      (p.excerpt && p.excerpt.toLowerCase().includes(postSearchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const uniqueCategories = Array.from(new Set(posts.map((p) => p.category).filter(Boolean)));

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 selection:bg-[#c5a059] selection:text-black font-['Be_Vietnam_Pro'] antialiased">
      {/* Top Admin Header Bar */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand & Title */}
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900 font-['Plus_Jakarta_Sans']">
                Quản Trị Website
              </span>
              <span className="hidden sm:inline-block text-xs font-semibold bg-amber-100 text-amber-950 px-2 py-0.5 rounded-full border border-amber-300">
                Bảo Vệ Lâm Sơn Động
              </span>
            </div>
            <p className="text-xs text-slate-500 font-normal hidden sm:block mt-0.5">
              Tài khoản: <span className="text-slate-700 font-medium">{user?.email || 'admin@lamsondong.com'}</span>
            </p>
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onBackToHome}
              className="px-3.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-slate-900 border border-slate-300 text-xs font-medium transition-all flex items-center gap-1.5 rounded-lg"
              title="Quay lại xem trang chủ"
            >
              <ExternalLink className="w-3.5 h-3.5 text-amber-700" />
              <span>Xem Trang Chủ</span>
            </button>

            <button
              onClick={onLogout}
              className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-medium transition-all flex items-center gap-1.5 rounded-lg"
              title="Đăng xuất khỏi hệ thống quản trị"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Tab Navigation - Clean, Friendly, Non-tech */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-2 border-t border-slate-200 text-xs overflow-x-auto py-1.5">
          {/* TAB 1: YÊU CẦU BÁO GIÁ */}
          <button
            onClick={() => switchTab('quotes')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'quotes'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Khách Hàng & Báo Giá</span>
            {quoteRequests.filter(q => q.status === 'new').length > 0 ? (
              <span className="text-[11px] bg-red-600 text-white font-bold px-2 py-0.5 rounded-full animate-pulse">
                {quoteRequests.filter(q => q.status === 'new').length} mới
              </span>
            ) : (
              <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
                {quoteRequests.length}
              </span>
            )}
          </button>

          {/* TAB 2: BÀI VIẾT & TIN TỨC */}
          <button
            onClick={() => switchTab('posts')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'posts'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Tin Tức & Bài Viết</span>
            <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
              {posts.length}
            </span>
          </button>

          {/* TAB 3: BANNER TRANG CHỦ */}
          <button
            onClick={() => switchTab('hero')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'hero'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Banner Trang Chủ</span>
            <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
              {heroSlides.length}
            </span>
          </button>

          {/* TAB 4: THÔNG BÁO CHẠY CHỮ */}
          <button
            onClick={() => switchTab('breaking-news')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'breaking-news'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Dòng Tin Nhanh 24/7</span>
            {breakingNews.filter((b) => b.is_active !== false).length > 0 && (
              <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-semibold">
                {breakingNews.filter((b) => b.is_active !== false).length} đang bật
              </span>
            )}
          </button>

          {/* TAB 5: SỐ LIỆU NĂNG LỰC */}
          <button
            onClick={() => switchTab('stats')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'stats'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Số Liệu Nổi Bật</span>
            <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
              {stats.length}
            </span>
          </button>

          {/* TAB 6: CÀI ĐẶT BÁO GIÁ */}
          <button
            onClick={() => switchTab('quote-settings')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'quote-settings'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Cài Đặt Bảng Giá</span>
            <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
              {quoteOptions.length}
            </span>
          </button>

          {/* TAB 7: TUYỂN DỤNG & ỨNG VIÊN (CAREERS CMS) */}
          <button
            onClick={() => switchTab('recruitment')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'recruitment'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Tuyển Dụng & Hồ Sơ</span>
            {recruitmentApplications.filter((a) => a.status === 'new').length > 0 ? (
              <span className="text-[10px] bg-red-600 text-white font-bold px-2 py-0.5 rounded-full animate-pulse">
                {recruitmentApplications.filter((a) => a.status === 'new').length} hồ sơ mới
              </span>
            ) : (
              <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
                {recruitmentPositions.length} vị trí
              </span>
            )}
          </button>

          {/* TAB: LỊCH ĐĂNG BÀI TỰ ĐỘNG */}
          <button
            onClick={() => switchTab('schedule')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <CalendarClock className="w-3.5 h-3.5 text-amber-700" />
            <span>Lịch Đăng Bài</span>
            {posts.filter((p) => p.published === false && p.scheduled_at).length > 0 && (
              <span className="text-[11px] text-slate-500 bg-slate-200/80 px-1.5 py-0.2 rounded-full font-normal">
                {posts.filter((p) => p.published === false && p.scheduled_at).length} chờ đăng
              </span>
            )}
          </button>

          {/* TAB 8: PHÂN QUYỀN RLS & STORAGE SQL */}
          <button
            onClick={() => switchTab('sql-setup')}
            className={`py-2 px-3.5 rounded-lg font-semibold flex items-center gap-2 transition-all shrink-0 cursor-pointer ${
              activeTab === 'sql-setup'
                ? 'bg-amber-100/90 text-amber-950 border border-amber-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <Database className="w-3.5 h-3.5 text-amber-700" />
            <span>RLS & Storage SQL</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Supabase Database Connection / Initialization Status Banner */}
        {!dbHealth.hasTables && showDbBanner && (
          <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-fadeIn shadow-2xs">
            <div className="flex items-start sm:items-center gap-2.5 text-amber-950">
              <Database className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <strong>Database chưa sẵn sàng:</strong> Supabase chưa có đủ bảng / cột theo schema mới. Vào tab <em>RLS &amp; Storage SQL</em>, sao chép script và chạy trong Supabase SQL Editor. Khi chưa chạy, các thao tác lưu sẽ báo lỗi.
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => {
                  setActiveTab('sql-setup');
                  window.location.hash = '#admin/sql-setup';
                }}
                className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                Khởi tạo bảng bằng SQL (1-Click)
              </button>
              <button
                onClick={() => setShowDbBanner(false)}
                className="p-1.5 text-amber-800 hover:text-amber-950 hover:bg-amber-100 rounded-lg cursor-pointer"
                title="Đóng thông báo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
        
        {/* ========================================================= */}
        {/* TAB 1: HIỆU QUẢ THỰC TẾ (KEY STATS MANAGEMENT)            */}
        {/* ========================================================= */}
        {activeTab === 'stats' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                  Số Liệu Năng Lực & Uy Tín
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Các chỉ số năng lực nổi bật xuất hiện ở trang chủ (Ví dụ: 15+ Năm Kinh Nghiệm, 500+ Nhân Sự, 100% Hài Lòng).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadStats}
                  className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg transition-colors cursor-pointer"
                  title="Tải lại dữ liệu"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingStats ? 'animate-spin text-amber-700' : ''}`} />
                </button>

                <button
                  onClick={() => {
                    setEditingStat(null);
                    setIsStatModalOpen(true);
                  }}
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Số Liệu Mới</span>
                </button>
              </div>
            </div>

            {/* Action & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={statSearchTerm}
                  onChange={(e) => setStatSearchTerm(e.target.value)}
                  placeholder="Tìm kiếm số liệu theo tiêu đề, giá trị..."
                  className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs rounded-lg focus:outline-hidden"
                />
              </div>

              <div className="text-xs text-slate-600">
                Tổng cộng: <strong className="text-slate-900">{stats.length}</strong> chỉ số
                {' • '}<span className="text-emerald-700 font-semibold">{stats.filter(s => s.is_active !== false).length} đang hiển thị trang chủ</span>
              </div>
            </div>

            {statNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                <span>{statNotice}</span>
              </div>
            )}

            {/* Stats Table / List */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                    <tr>
                      <th className="py-3.5 px-4 text-center w-24">Thứ Tự</th>
                      <th className="py-3.5 px-4 w-40">Giá Trị & Đơn Vị</th>
                      <th className="py-3.5 px-4">Tiêu Đề Chỉ Số</th>
                      <th className="py-3.5 px-4">Mô Tả Năng Lực</th>
                      <th className="py-3.5 px-4 text-center w-32">Hiển Thị</th>
                      <th className="py-3.5 px-4 text-right w-28">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoadingStats ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500">
                          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                          Đang tải dữ liệu chỉ số...
                        </td>
                      </tr>
                    ) : filteredStats.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500 font-mono">
                          Chưa có chỉ số nào được tạo. Nhấn "Thêm Chỉ Số Mới" để tạo chỉ số đầu tiên!
                        </td>
                      </tr>
                    ) : (
                      filteredStats.map((st, index) => (
                        <tr key={st.id || index} className="hover:bg-slate-50 transition-colors">
                          {/* Order & Reorder Controls */}
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-mono font-bold text-slate-800 text-xs">
                              <span>#{st.display_order}</span>
                              <div className="flex flex-col ml-1">
                                <button
                                  type="button"
                                  disabled={index === 0}
                                  onClick={() => handleMoveStatOrder(st, 'up')}
                                  className="text-slate-400 hover:text-amber-800 disabled:opacity-20 transition-colors"
                                  title="Di chuyển lên trên"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={index === filteredStats.length - 1}
                                  onClick={() => handleMoveStatOrder(st, 'down')}
                                  className="text-slate-400 hover:text-amber-800 disabled:opacity-20 transition-colors"
                                  title="Di chuyển xuống dưới"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </td>

                          {/* Numeric Value & Unit */}
                          <td className="py-3 px-4">
                            <div className="flex items-baseline gap-1 font-mono font-black text-slate-900 text-base">
                              <span>{st.numeric_value}</span>
                              <span className="text-amber-700 text-sm font-bold">
                                {st.unit || st.suffix || ''}
                              </span>
                            </div>
                          </td>

                          {/* Title */}
                          <td className="py-3 px-4 font-bold text-slate-900">
                            {st.title}
                          </td>

                          {/* Description */}
                          <td className="py-3 px-4 text-slate-600 max-w-md line-clamp-2">
                            {st.description || '—'}
                          </td>

                          {/* Visibility Toggle */}
                          <td className="py-3 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleStat(st.id, st.is_active !== false)}
                              className={`px-2.5 py-1 rounded font-mono font-bold text-[11px] border inline-flex items-center gap-1.5 transition-all ${
                                st.is_active !== false
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                  : 'bg-slate-100 text-slate-500 border-slate-300 hover:bg-slate-200'
                              }`}
                              title="Bấm để bật / tắt hiển thị trên website"
                            >
                              {st.is_active !== false ? (
                                <>
                                  <Eye className="w-3 h-3 text-emerald-600" />
                                  <span>Hiển thị</span>
                                </>
                              ) : (
                                <>
                                  <EyeOff className="w-3 h-3 text-slate-400" />
                                  <span>Tạm ẩn</span>
                                </>
                              )}
                            </button>
                          </td>

                          {/* Action Buttons */}
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => {
                                  setEditingStat(st);
                                  setIsStatModalOpen(true);
                                }}
                                className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded"
                                title="Chỉnh sửa chỉ số"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => setDeletingStatId(st.id)}
                                className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded"
                                title="Xóa chỉ số"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: YÊU CẦU BÁO GIÁ (QUOTE REQUESTS & LEADS)             */}
        {/* ========================================================= */}
        {activeTab === 'quotes' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                  Khách Hàng & Yêu Cầu Báo Giá
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Danh sách khách hàng để lại thông tin cần tư vấn hoặc báo giá dịch vụ bảo vệ trên website. Bấm vào số điện thoại để gọi trực tiếp.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadQuoteRequests}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Tải lại danh sách"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingQuotes ? 'animate-spin text-amber-700' : ''}`} />
                  <span>Làm mới</span>
                </button>

                <button
                  onClick={() => switchTab('quote-settings')}
                  className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Mở cấu hình các mức giá và tùy chọn"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-700" />
                  <span>Cài đặt bảng giá</span>
                </button>
              </div>
            </div>

            {/* Email Forwarding Notification Banner */}
            <div className="bg-amber-50/80 border border-amber-200 text-amber-950 px-4 py-3 rounded-xl text-xs flex items-center justify-between gap-3 shadow-2xs">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong>Hòm thư nhận thông báo:</strong> Mọi yêu cầu báo giá mới trên web đều được gửi đồng thời về: <code className="bg-white px-1.5 py-0.5 rounded border border-amber-300 font-bold text-amber-900">congtybaovelamsondong@gmail.com</code>
                </span>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 shrink-0 hidden sm:inline-block">
                ● Tự động 24/7
              </span>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                {/* Search box */}
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={quoteSearchTerm}
                    onChange={(e) => setQuoteSearchTerm(e.target.value)}
                    placeholder="Tìm theo tên khách, số điện thoại, email, dịch vụ..."
                    className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs rounded-lg focus:outline-hidden"
                  />
                </div>

                {/* Status Filter */}
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={quoteStatusFilter}
                    onChange={(e) => setQuoteStatusFilter(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg focus:outline-hidden font-medium"
                  >
                    <option value="all">Tất cả trạng thái</option>
                    <option value="new">Mới nhận (Chờ xử lý)</option>
                    <option value="contacted">Đã liên hệ / Đang tư vấn</option>
                    <option value="closed">Đã chốt / Ký hợp đồng</option>
                    <option value="cancelled">Đã hủy / Spam</option>
                  </select>
                </div>

                {/* Date Filter */}
                <div className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={quoteDateFilter}
                    onChange={(e) => setQuoteDateFilter(e.target.value as any)}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg focus:outline-hidden font-medium"
                  >
                    <option value="all">Tất cả thời gian</option>
                    <option value="today">Hôm nay (24h qua)</option>
                    <option value="week">7 ngày gần nhất</option>
                    <option value="month">30 ngày qua</option>
                  </select>
                </div>
              </div>

              {/* Counter badges */}
              <div className="flex items-center gap-2 text-xs">
                <span className="px-2.5 py-1 bg-amber-100 text-amber-950 border border-amber-300 rounded-lg font-semibold">
                  {quoteRequests.filter(q => q.status === 'new').length} Mới
                </span>
                <span className="px-2.5 py-1 bg-blue-50 text-blue-900 border border-blue-200 rounded-lg font-semibold">
                  {quoteRequests.filter(q => q.status === 'contacted' || q.status === 'processing').length} Đã liên hệ
                </span>
                <span className="px-2.5 py-1 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-lg font-semibold">
                  {quoteRequests.filter(q => q.status === 'closed' || q.status === 'completed').length} Đã chốt
                </span>
                <span className="text-slate-500 ml-1">
                  (Tổng {filteredQuotes.length} yêu cầu)
                </span>
              </div>
            </div>

            {/* Table of Quote Requests */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                    <tr>
                      <th className="py-3.5 px-4 w-32">Thời Gian</th>
                      <th className="py-3.5 px-4">Khách Hàng & Liên Hệ</th>
                      <th className="py-3.5 px-4">Dịch Vụ Yêu Cầu</th>
                      <th className="py-3.5 px-4 max-w-xs">Ghi Chú Khách</th>
                      <th className="py-3.5 px-4 w-40">Trạng Thái</th>
                      <th className="py-3.5 px-4 text-right w-44">Thao Tác Nhanh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoadingQuotes ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500">
                          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                          Đang tải danh sách yêu cầu báo giá...
                        </td>
                      </tr>
                    ) : filteredQuotes.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-500 font-mono">
                          Không tìm thấy yêu cầu báo giá nào phù hợp với bộ lọc hiện tại.
                        </td>
                      </tr>
                    ) : (
                      filteredQuotes.map((q) => {
                        const name = q.client_name || q.contactName || 'Khách hàng ẩn';
                        const phone = q.phone || q.contactPhone || '—';
                        const email = q.email || q.contactEmail;
                        const service = q.service_needed || q.serviceType || 'Dịch vụ An Ninh';
                        const company = q.company_name || q.companyName;

                        return (
                          <tr key={q.id} className="hover:bg-slate-50 transition-colors">
                            {/* Timestamp */}
                            <td className="py-3 px-4 text-slate-500 font-mono text-[11px] whitespace-nowrap">
                              {new Date(q.created_at).toLocaleDateString('vi-VN', {
                                hour: '2-digit',
                                minute: '2-digit',
                                day: '2-digit',
                                month: '2-digit',
                                year: 'numeric'
                              })}
                            </td>

                            {/* Client & Contact Info */}
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 text-xs sm:text-sm">{name}</div>
                              <div className="flex items-center gap-3 mt-0.5">
                                {phone !== '—' && (
                                  <a 
                                    href={`tel:${phone}`} 
                                    className="text-[11px] text-amber-800 font-mono font-bold flex items-center gap-1 hover:underline"
                                    title="Bấm để gọi trực tiếp"
                                  >
                                    <Phone className="w-3 h-3 text-amber-700" />
                                    {phone}
                                  </a>
                                )}
                                {email && (
                                  <a 
                                    href={`mailto:${email}`} 
                                    className="text-[11px] text-slate-500 flex items-center gap-1 hover:text-slate-800 hover:underline"
                                    title="Bấm để gửi email"
                                  >
                                    <Mail className="w-3 h-3" />
                                    {email}
                                  </a>
                                )}
                              </div>
                              {company && (
                                <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                                  <Building className="w-3 h-3" /> {company}
                                </div>
                              )}
                            </td>

                            {/* Service Needed */}
                            <td className="py-3 px-4">
                              <span className="font-semibold text-slate-900 line-clamp-1">
                                {service}
                              </span>
                              {q.region && (
                                <span className="text-[10px] text-slate-500 font-mono block">
                                  Khu vực: {q.region}
                                </span>
                              )}
                            </td>

                            {/* Client Note Preview */}
                            <td className="py-3 px-4 max-w-xs">
                              <p className="text-slate-600 line-clamp-2 italic text-[11px]">
                                {q.message || '— Không có ghi chú thêm —'}
                              </p>
                              {q.notes && (
                                <span className="inline-block mt-1 text-[10px] font-mono bg-amber-50 text-amber-900 border border-amber-200 px-1.5 py-0.5 rounded">
                                  Ghi chú nội bộ: {q.notes}
                                </span>
                              )}
                            </td>

                            {/* Status Selector */}
                            <td className="py-3 px-4">
                              <select
                                value={q.status}
                                onChange={(e) => handleUpdateQuoteStatus(q.id, e.target.value as any)}
                                className={`text-[11px] font-mono font-bold px-2.5 py-1.5 rounded border transition-colors ${
                                  q.status === 'new'
                                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                                    : q.status === 'contacted' || q.status === 'processing'
                                    ? 'bg-blue-50 text-blue-900 border-blue-300'
                                    : q.status === 'closed' || q.status === 'completed'
                                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                    : 'bg-slate-100 text-slate-600 border-slate-300'
                                }`}
                              >
                                <option value="new">Mới nhận</option>
                                <option value="contacted">Đã liên hệ</option>
                                <option value="closed">Đã chốt / Ký HĐ</option>
                                <option value="cancelled">Hủy / Spam</option>
                              </select>
                            </td>

                            {/* Quick Actions */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {/* Fast 1-click status transition */}
                                {q.status === 'new' && (
                                  <button
                                    onClick={() => handleUpdateQuoteStatus(q.id, 'contacted')}
                                    className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 rounded font-mono text-[10px] font-bold"
                                    title="Đánh dấu đã gọi điện liên hệ khách"
                                  >
                                    Đã liên hệ
                                  </button>
                                )}
                                {(q.status === 'contacted' || q.status === 'processing') && (
                                  <button
                                    onClick={() => handleUpdateQuoteStatus(q.id, 'closed')}
                                    className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded font-mono text-[10px] font-bold"
                                    title="Đánh dấu đã chốt hợp đồng thành công"
                                  >
                                    Đã chốt
                                  </button>
                                )}

                                <button
                                  onClick={() => setViewingQuote(q)}
                                  className="p-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-black border border-slate-200 rounded"
                                  title="Xem toàn bộ hồ sơ báo giá"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>

                                <button
                                  onClick={() => setDeletingQuoteId(q.id)}
                                  className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded"
                                  title="Xóa yêu cầu spam"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2.5: CẤU HÌNH BÁO GIÁ & GÓI DỊCH VỤ (QUOTE SETTINGS)   */}
        {/* ========================================================= */}
        {activeTab === 'quote-settings' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                  Cài Đặt Bảng Giá & Tùy Chọn Tính Phí
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tùy chỉnh danh mục loại hình mục tiêu, các gói ca trực và đơn giá ước tính để khách hàng tự dự toán chi phí trên website.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetQuoteOptions}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 rounded-lg transition-colors cursor-pointer"
                  title="Khôi phục lại danh sách tùy chọn mặc định ban đầu"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Khôi phục mặc định</span>
                </button>

                <button
                  onClick={() => {
                    setEditingQuoteOption(null);
                    setIsQuoteOptionModalOpen(true);
                  }}
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold flex items-center gap-1.5 rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Tùy Chọn Mới</span>
                </button>
              </div>
            </div>

            {/* Top Filter & Actions Bar */}
            <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
              <div className="flex flex-wrap items-center gap-3 flex-1">
                {/* Search input */}
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={quoteOptionSearchTerm}
                    onChange={(e) => setQuoteOptionSearchTerm(e.target.value)}
                    placeholder="Tìm kiếm tùy chọn theo nhãn, mã value, mô tả..."
                    className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs rounded focus:outline-hidden"
                  />
                  {quoteOptionSearchTerm && (
                    <button
                      onClick={() => setQuoteOptionSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                    >
                      ×
                    </button>
                  )}
                </div>

                {/* Category Filter */}
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={quoteOptionCategoryFilter}
                    onChange={(e) => setQuoteOptionCategoryFilter(e.target.value as any)}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded focus:outline-hidden font-medium"
                  >
                    <option value="all">Tất cả danh mục ({quoteOptions.length})</option>
                    <option value="target_objective">
                      1. Loại hình mục tiêu ({quoteOptions.filter((o) => o.category === 'target_objective').length})
                    </option>
                    <option value="pricing_tier">
                      2. Ca trực & Đơn giá ({quoteOptions.filter((o) => o.category === 'pricing_tier').length})
                    </option>
                    <option value="service_type">
                      3. Gói dịch vụ kèm ({quoteOptions.filter((o) => o.category === 'service_type').length})
                    </option>
                  </select>
                </div>

                {/* Refresh button */}
                <button
                  onClick={loadQuoteOptions}
                  className="p-2 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-600 hover:text-slate-900 rounded transition-colors"
                  title="Tải lại danh sách"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoadingQuoteOptions ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetQuoteOptions}
                  className="px-3 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-mono font-bold flex items-center gap-1.5 rounded transition-colors"
                  title="Khôi phục các tùy chọn mặc định chuẩn từ nhà máy"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Khôi Phục Mặc Định</span>
                </button>

                <button
                  onClick={() => {
                    setEditingQuoteOption(null);
                    setIsQuoteOptionModalOpen(true);
                  }}
                  className="px-4 py-2 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 text-xs font-black uppercase tracking-wider flex items-center gap-2 rounded shadow transition-all"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Tùy Chọn Mới</span>
                </button>
              </div>
            </div>

            {/* Quick Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="bg-white p-4 border border-slate-200 rounded shadow-2xs">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 font-bold block mb-1">
                  Tổng tùy chọn
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-['Plus_Jakarta_Sans'] text-slate-900">
                    {quoteOptions.length}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">mục</span>
                </div>
              </div>

              <div className="bg-white p-4 border border-slate-200 rounded shadow-2xs">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-700 font-bold block mb-1">
                  Đang kích hoạt
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-['Plus_Jakarta_Sans'] text-emerald-800">
                    {quoteOptions.filter((o) => o.is_active !== false).length}
                  </span>
                  <span className="text-[11px] text-emerald-600 font-mono">hiển thị công khai</span>
                </div>
              </div>

              <div className="bg-white p-4 border border-slate-200 rounded shadow-2xs">
                <span className="text-[10px] font-mono uppercase tracking-wider text-blue-700 font-bold block mb-1">
                  Mục tiêu bảo vệ
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-['Plus_Jakarta_Sans'] text-blue-900">
                    {quoteOptions.filter((o) => o.category === 'target_objective').length}
                  </span>
                  <span className="text-[11px] text-blue-600 font-mono">loại hình</span>
                </div>
              </div>

              <div className="bg-white p-4 border border-slate-200 rounded shadow-2xs">
                <span className="text-[10px] font-mono uppercase tracking-wider text-amber-700 font-bold block mb-1">
                  Ca trực & Gói kèm
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold font-['Plus_Jakarta_Sans'] text-amber-900">
                    {quoteOptions.filter((o) => o.category !== 'target_objective').length}
                  </span>
                  <span className="text-[11px] text-amber-700 font-mono">đơn vị / gói</span>
                </div>
              </div>
            </div>

            {/* Notice Alert if any */}
            {quoteOptionNotice && (
              <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 text-xs rounded flex items-center justify-between">
                <span>{quoteOptionNotice}</span>
                <button
                  onClick={() => setQuoteOptionNotice(null)}
                  className="text-amber-700 font-bold text-sm"
                >
                  ×
                </button>
              </div>
            )}

            {/* Quote Options Table */}
            <div className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 font-mono uppercase tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4 text-center w-24">Thứ Tự</th>
                      <th className="py-3.5 px-4 w-44">Phân Loại</th>
                      <th className="py-3.5 px-4">Tiêu Đề & Mã Định Danh</th>
                      <th className="py-3.5 px-4 text-right w-44">Đơn Giá Dự Toán</th>
                      <th className="py-3.5 px-4">Mô Tả Nghiệp Vụ</th>
                      <th className="py-3.5 px-4 text-center w-32">Hiển Thị</th>
                      <th className="py-3.5 px-4 text-right w-28">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {isLoadingQuoteOptions ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-500 font-mono">
                          <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                          Đang tải dữ liệu cấu hình tùy chọn báo giá...
                        </td>
                      </tr>
                    ) : filteredQuoteOptions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-500 font-mono">
                          <div className="max-w-sm mx-auto space-y-2">
                            <p>Không tìm thấy tùy chọn nào phù hợp với bộ lọc.</p>
                            <button
                              onClick={() => {
                                setQuoteOptionSearchTerm('');
                                setQuoteOptionCategoryFilter('all');
                              }}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs"
                            >
                              Xóa bộ lọc tìm kiếm
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredQuoteOptions.map((opt, index) => {
                        const formatPrice = (val: number) => {
                          return new Intl.NumberFormat('vi-VN', {
                            style: 'currency',
                            currency: 'VND',
                          }).format(val);
                        };

                        const categoryMeta = {
                          target_objective: {
                            label: 'Loại Mục Tiêu',
                            color: 'bg-blue-50 text-blue-900 border-blue-200',
                          },
                          pricing_tier: {
                            label: 'Ca Trực / Đơn Giá',
                            color: 'bg-amber-50 text-amber-900 border-amber-300',
                          },
                          service_type: {
                            label: 'Gói Dịch Vụ Kèm',
                            color: 'bg-emerald-50 text-emerald-900 border-emerald-300',
                          },
                        }[opt.category] || {
                          label: opt.category,
                          color: 'bg-slate-50 text-slate-800 border-slate-200',
                        };

                        return (
                          <tr key={opt.id || index} className="hover:bg-slate-50 transition-colors">
                            {/* Order & Reorder Controls */}
                            <td className="py-3 px-4 text-center">
                              <div className="inline-flex items-center gap-1 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded font-mono font-bold text-slate-800 text-xs">
                                <span>#{opt.display_order}</span>
                                <div className="flex flex-col ml-1">
                                  <button
                                    type="button"
                                    disabled={index === 0}
                                    onClick={() => handleMoveQuoteOptionOrder(opt, 'up')}
                                    className="text-slate-400 hover:text-amber-800 disabled:opacity-20 transition-colors"
                                    title="Di chuyển lên trên"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={index === filteredQuoteOptions.length - 1}
                                    onClick={() => handleMoveQuoteOptionOrder(opt, 'down')}
                                    className="text-slate-400 hover:text-amber-800 disabled:opacity-20 transition-colors"
                                    title="Di chuyển xuống dưới"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </td>

                            {/* Category Badge */}
                            <td className="py-3 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold border uppercase tracking-wider ${categoryMeta.color}`}
                              >
                                {categoryMeta.label}
                              </span>
                            </td>

                            {/* Label & Value */}
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900 text-xs">{opt.label}</div>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                <span className="font-mono text-[10px] px-1.5 py-0.2 bg-slate-100 text-slate-600 border border-slate-200 rounded">
                                  value: {opt.value}
                                </span>
                              </div>
                            </td>

                            {/* Price Estimate */}
                            <td className="py-3 px-4 text-right">
                              {Number(opt.price_estimate) > 0 ? (
                                <span className="font-mono font-bold text-amber-800 text-xs">
                                  {formatPrice(Number(opt.price_estimate))}
                                </span>
                              ) : (
                                <span className="font-mono text-slate-400 text-[11px] italic">
                                  0 đ (Mặc định)
                                </span>
                              )}
                            </td>

                            {/* Description */}
                            <td className="py-3 px-4 text-slate-600 max-w-xs">
                              <p className="line-clamp-2 text-[11px] leading-relaxed">
                                {opt.description || '—'}
                              </p>
                            </td>

                            {/* Visibility Toggle */}
                            <td className="py-3 px-4 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleQuoteOption(opt.id, opt.is_active !== false)}
                                className={`px-2.5 py-1 rounded font-mono font-bold text-[11px] border inline-flex items-center gap-1.5 transition-all ${
                                  opt.is_active !== false
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-slate-100 text-slate-500 border-slate-300 hover:bg-slate-200'
                                }`}
                                title="Bấm để bật / tắt hiển thị trên form báo giá"
                              >
                                {opt.is_active !== false ? (
                                  <>
                                    <Eye className="w-3 h-3 text-emerald-600" />
                                    <span>Hiển thị</span>
                                  </>
                                ) : (
                                  <>
                                    <EyeOff className="w-3 h-3 text-slate-400" />
                                    <span>Tạm ẩn</span>
                                  </>
                                )}
                              </button>
                            </td>

                            {/* Action Buttons */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingQuoteOption(opt);
                                    setIsQuoteOptionModalOpen(true);
                                  }}
                                  className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded"
                                  title="Chỉnh sửa tùy chọn"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeletingQuoteOptionId(opt.id)}
                                  className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded"
                                  title="Xóa tùy chọn"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2.8: TIN NHANH (BREAKING NEWS TICKER)                   */}
        {/* ========================================================= */}
        {activeTab === 'breaking-news' && (
          <div className="space-y-6">
            {/* Header & Quick stats */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                  Dòng Tin Nhanh 24/7 (Đầu Trang Web)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Các câu thông báo quan trọng chạy ngang trên đầu trang chủ (khuyến mãi, thông báo an ninh, tuyển dụng). Bạn có thể bật/tắt hiển thị ngay lập tức.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleResetBreakingNews}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold flex items-center gap-1.5 rounded-lg transition-colors cursor-pointer"
                  title="Khôi phục danh sách thông báo mẫu"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span className="hidden sm:inline">Khôi phục mẫu</span>
                </button>

                <button
                  onClick={() => {
                    setEditingBreakingNews(null);
                    setIsBreakingNewsModalOpen(true);
                  }}
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Bản Tin Mới</span>
                </button>
              </div>
            </div>

            {breakingNewsNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                <span>{breakingNewsNotice}</span>
              </div>
            )}

            {/* Filter toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={breakingNewsSearchTerm}
                  onChange={(e) => setBreakingNewsSearchTerm(e.target.value)}
                  placeholder="Tìm theo nội dung bản tin..."
                  className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs rounded-lg focus:outline-hidden"
                />
              </div>

              <div className="flex items-center gap-2 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400" />
                <span className="text-slate-500">Lọc theo:</span>
                <select
                  value={breakingNewsStatusFilter}
                  onChange={(e) => setBreakingNewsStatusFilter(e.target.value as any)}
                  className="px-3 py-1.5 bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg focus:outline-hidden font-medium"
                >
                  <option value="all">Tất cả ({breakingNews.length})</option>
                  <option value="active">Đang bật ({breakingNews.filter((b) => b.is_active !== false).length})</option>
                  <option value="inactive">Tạm dừng ({breakingNews.filter((b) => b.is_active === false).length})</option>
                </select>
              </div>
            </div>

            {/* Breaking News Table */}
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
                      <th className="py-3 px-4 w-24 text-center">Thứ Tự</th>
                      <th className="py-3 px-4">Nội Dung Bản Tin Nhanh</th>
                      <th className="py-3 px-4 w-52">Đường Dẫn Chi Tiết</th>
                      <th className="py-3 px-4 w-32 text-center">Trạng Thái</th>
                      <th className="py-3 px-4 w-28 text-right">Thao Tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {isLoadingBreakingNews ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-500 font-mono">
                          <div className="flex items-center justify-center gap-2">
                            <div className="w-4 h-4 border-2 border-amber-600 border-t-transparent rounded-full animate-spin"></div>
                            <span>Đang tải danh sách tin nhanh...</span>
                          </div>
                        </td>
                      </tr>
                    ) : breakingNews.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-500">
                          <BellRing className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                          <p className="font-mono text-xs text-slate-600">Chưa có bản tin nhanh nào trong hệ thống</p>
                          <button
                            onClick={() => {
                              setEditingBreakingNews(null);
                              setIsBreakingNewsModalOpen(true);
                            }}
                            className="mt-3 px-3 py-1.5 bg-[#c5a059] text-slate-950 font-mono text-xs uppercase font-bold rounded"
                          >
                            + Thêm bản tin đầu tiên
                          </button>
                        </td>
                      </tr>
                    ) : (
                      breakingNews
                        .filter((item) => {
                          const matchesSearch = item.title.toLowerCase().includes(breakingNewsSearchTerm.toLowerCase()) ||
                            (item.link || '').toLowerCase().includes(breakingNewsSearchTerm.toLowerCase());
                          const matchesStatus =
                            breakingNewsStatusFilter === 'all' ||
                            (breakingNewsStatusFilter === 'active' && item.is_active !== false) ||
                            (breakingNewsStatusFilter === 'inactive' && item.is_active === false);
                          return matchesSearch && matchesStatus;
                        })
                        .sort((a, b) => (Number(a.display_order) || 0) - (Number(b.display_order) || 0))
                        .map((item, idx, arr) => (
                          <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                            {/* Order & Reorder arrows */}
                            <td className="py-3 px-4 text-center">
                              <div className="flex items-center justify-center gap-1">
                                <span className="font-mono font-bold text-slate-700 w-5">
                                  {item.display_order || idx + 1}
                                </span>
                                <div className="flex flex-col">
                                  <button
                                    disabled={idx === 0}
                                    onClick={() => handleReorderBreakingNews(item.id, 'up')}
                                    className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20 hover:bg-slate-100 rounded"
                                    title="Di chuyển lên"
                                  >
                                    <ChevronUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    disabled={idx === arr.length - 1}
                                    onClick={() => handleReorderBreakingNews(item.id, 'down')}
                                    className="p-0.5 text-slate-400 hover:text-slate-800 disabled:opacity-20 hover:bg-slate-100 rounded"
                                    title="Di chuyển xuống"
                                  >
                                    <ChevronDown className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </td>

                            {/* Content */}
                            <td className="py-3 px-4">
                              <div className="flex items-start gap-2.5">
                                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0 mt-1.5"></span>
                                <div>
                                  <p className="font-medium text-slate-900 leading-snug font-sans">
                                    {item.title}
                                  </p>
                                  <span className="text-[10px] font-mono text-slate-400 mt-0.5 block">
                                    Mã ID: {item.id}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Link */}
                            <td className="py-3 px-4">
                              {item.link ? (
                                <a
                                  href={item.link}
                                  target={item.link.startsWith('http') ? '_blank' : '_self'}
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-amber-800 hover:text-amber-950 font-mono text-[11px] underline max-w-[200px] truncate"
                                  title={item.link}
                                >
                                  <Link2 className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{item.link}</span>
                                </a>
                              ) : (
                                <span className="text-slate-400 font-mono text-[11px] italic">
                                  Mở popup chi tiết
                                </span>
                              )}
                            </td>

                            {/* Active Status */}
                            <td className="py-3 px-4 text-center">
                              <button
                                onClick={() => handleToggleBreakingNews(item.id, item.is_active !== false)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase transition-colors ${
                                  item.is_active !== false
                                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                    : 'bg-slate-200 text-slate-600 hover:bg-slate-300'
                                }`}
                                title="Bấm để bật / tắt hiển thị"
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    item.is_active !== false ? 'bg-emerald-600 animate-pulse' : 'bg-slate-400'
                                  }`}
                                ></span>
                                <span>{item.is_active !== false ? 'Hiển thị' : 'Đang ẩn'}</span>
                              </button>
                            </td>

                            {/* Actions */}
                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => {
                                    setEditingBreakingNews(item);
                                    setIsBreakingNewsModalOpen(true);
                                  }}
                                  className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded transition-colors"
                                  title="Chỉnh sửa bản tin"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => setDeletingBreakingNewsId(item.id)}
                                  className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded transition-colors"
                                  title="Xóa bản tin"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'posts' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                  Quản Lý Bài Viết & Tin Tức
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Đăng tải bài viết tin tức hoạt động, cẩm nang an ninh và giới thiệu các phương án bảo vệ chuyên nghiệp.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={loadPosts}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Tải lại danh sách"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingPosts ? 'animate-spin text-amber-700' : ''}`} />
                  <span>Làm mới</span>
                </button>

                <button
                  onClick={() => {
                    setEditingPost(null);
                    setIsPostModalOpen(true);
                  }}
                  className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Bài Viết Mới</span>
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 border border-slate-200 rounded-xl shadow-xs">
              <div className="flex flex-1 items-center gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={postSearchTerm}
                    onChange={(e) => setPostSearchTerm(e.target.value)}
                    placeholder="Tìm kiếm bài viết theo tiêu đề, nội dung..."
                    className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs rounded-lg focus:outline-hidden"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="px-3 py-2 bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg focus:outline-hidden font-medium"
                  >
                    <option value="all">Tất cả chuyên mục</option>
                    {uniqueCategories.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="text-xs text-slate-600">
                Tổng cộng: <strong className="text-slate-900">{posts.length}</strong> bài viết
              </div>
            </div>

            {postNotice && (
              <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 text-xs rounded-lg flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
                <span>{postNotice}</span>
              </div>
            )}

            {/* Posts Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {isLoadingPosts ? (
                <div className="col-span-full py-12 text-center text-slate-500">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-amber-600" />
                  Đang tải danh sách bài viết...
                </div>
              ) : filteredPosts.length === 0 ? (
                <div className="col-span-full py-12 text-center text-slate-500 font-mono">
                  Không tìm thấy bài viết nào phù hợp.
                </div>
              ) : (
                filteredPosts.map((post) => (
                  <div
                    key={post.id}
                    className="bg-white border border-slate-200 rounded shadow-xs overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow group"
                  >
                    <div>
                      <div className="h-44 bg-slate-100 overflow-hidden relative">
                        <img
                          src={post.cover_image}
                          alt={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute top-2.5 left-2.5 bg-white/90 backdrop-blur-xs text-amber-900 text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded border border-amber-200">
                          {post.category || 'Tin tức'}
                        </div>
                        <div className="absolute top-2.5 right-2.5 flex gap-1">
                          <span className="bg-slate-900/80 text-white text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded">
                            {post.post_type === 'research' ? 'Thư viện' : 'Tin tức'}
                          </span>
                          {post.published === false && post.scheduled_at && (
                            <span className="bg-blue-600 text-white text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded">
                              Hẹn {new Date(post.scheduled_at).toLocaleDateString('vi-VN')}
                            </span>
                          )}
                          {post.published === false && !post.scheduled_at && (
                            <span className="bg-amber-500 text-slate-950 text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded">
                              Nháp
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center gap-2 text-[11px] font-mono text-slate-500">
                          <span>
                            {new Date(post.published_at || post.created_at || Date.now()).toLocaleDateString('vi-VN')}
                          </span>
                          <span>•</span>
                          <span>{post.author || 'Ban Biên Tập'}</span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm line-clamp-2 group-hover:text-amber-800 transition-colors">
                          {post.title}
                        </h3>
                        <p className="text-xs text-slate-600 line-clamp-2 font-light">
                          {post.excerpt}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 pt-2 border-t border-slate-100 flex items-center justify-between">
                      <button
                        onClick={() => setPreviewPost(post)}
                        className="text-xs font-mono font-bold text-amber-800 hover:text-amber-900 flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Xem trước</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingPost(post);
                            setIsPostModalOpen(true);
                          }}
                          className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded text-xs"
                          title="Chỉnh sửa bài viết"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeletingPostId(post.id)}
                          className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded text-xs"
                          title="Xóa bài viết"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: BANNER HERO                                         */}
        {/* ========================================================= */}
        {activeTab === 'hero' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Section */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                  Banner Trình Chiếu Đầu Trang Chủ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Các hình ảnh lớn xuất hiện ở phần đầu trang web. Bạn có thể thay đổi hình ảnh, tiêu đề và nút kêu gọi hành động.
                </p>
              </div>

              <button
                onClick={loadHeroSlides}
                className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer self-start sm:self-auto"
                title="Tải lại slides"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingHero ? 'animate-spin text-amber-700' : ''}`} />
                <span>Làm mới</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {heroSlides.map((slide, index) => (
                <div
                  key={slide.id}
                  className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="h-48 bg-slate-100 overflow-hidden relative">
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-2.5 left-2.5 bg-slate-900/80 text-amber-300 text-xs font-semibold px-2.5 py-1 rounded-md">
                        Banner 0{index + 1}
                      </div>
                    </div>

                    <div className="p-5 space-y-2">
                      <div className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                        {slide.subtitle}
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">
                        {slide.title}
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {slide.description}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <span className="text-xs text-slate-600">
                      Nút bấm: <strong className="text-slate-900">{slide.ctaText}</strong>
                    </span>

                    <button
                      onClick={() => {
                        setEditingSlide(slide);
                        setIsHeroModalOpen(true);
                      }}
                      className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-amber-700" />
                      <span>Chỉnh Sửa Banner</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 7: TUYỂN DỤNG & HỒ SƠ ỨNG VIÊN (CAREERS CMS)           */}
        {/* ========================================================= */}
        {activeTab === 'recruitment' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Top Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 border border-slate-200 rounded-xl shadow-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans']">
                    Quản Lý Tuyển Dụng & Hồ Sơ Ứng Viên
                  </h2>
                  <span className="text-[10px] font-mono font-bold bg-amber-100 text-amber-900 px-2 py-0.5 rounded border border-amber-300">
                    CAREERS CMS
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Đăng tin tuyển dụng nhân viên an ninh, quản lý lịch phỏng vấn và duyệt hồ sơ ứng viên trực tuyến
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  onClick={loadRecruitmentData}
                  className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  title="Tải lại dữ liệu tuyển dụng"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRecruitment ? 'animate-spin text-amber-700' : ''}`} />
                  <span>Làm mới</span>
                </button>

                <button
                  onClick={() => {
                    setEditingPosition(null);
                    setIsPositionModalOpen(true);
                  }}
                  className="px-4 py-2 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm Vị Trí Mới</span>
                </button>
              </div>
            </div>

            {/* Notice Alert */}
            {recruitmentNotice && (
              <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{recruitmentNotice}</span>
              </div>
            )}

            {/* Sub-tab Switcher: Positions vs Applications */}
            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <button
                onClick={() => setRecruitmentSubTab('positions')}
                className={`px-4 py-2 rounded-xl text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                  recruitmentSubTab === 'positions'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Briefcase className="w-3.5 h-3.5 text-amber-400" />
                <span>Vị Trí Đang Tuyển ({recruitmentPositions.length})</span>
              </button>

              <button
                onClick={() => setRecruitmentSubTab('applications')}
                className={`px-4 py-2 rounded-xl text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                  recruitmentSubTab === 'applications'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span>Hồ Sơ Ứng Viên ({recruitmentApplications.length})</span>
                {recruitmentApplications.filter((a) => a.status === 'new').length > 0 && (
                  <span className="bg-red-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-bold">
                    {recruitmentApplications.filter((a) => a.status === 'new').length} mới
                  </span>
                )}
              </button>
            </div>

            {/* SUB-TAB 1: JOB POSITIONS */}
            {recruitmentSubTab === 'positions' && (
              <div className="space-y-4">
                {isLoadingRecruitment ? (
                  <div className="p-12 text-center text-slate-400 text-xs">
                    <RefreshCw className="w-6 h-6 animate-spin text-amber-700 mx-auto mb-2" />
                    Đang tải dữ liệu vị trí tuyển dụng...
                  </div>
                ) : recruitmentPositions.length === 0 ? (
                  <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-500 text-xs space-y-3">
                    <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
                    <p>Chưa có vị trí tuyển dụng nào trong hệ thống.</p>
                    <button
                      onClick={() => {
                        setEditingPosition(null);
                        setIsPositionModalOpen(true);
                      }}
                      className="px-4 py-2 bg-[#c5a059] text-slate-950 font-bold rounded-lg text-xs uppercase"
                    >
                      Tạo vị trí đầu tiên
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {recruitmentPositions.map((pos) => (
                      <div
                        key={pos.id}
                        className={`bg-white border rounded-2xl p-5 sm:p-6 flex flex-col justify-between transition-all shadow-xs ${
                          pos.is_active !== false
                            ? 'border-slate-200 hover:border-amber-400'
                            : 'border-slate-200 bg-slate-50/60 opacity-75'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900">
                              {pos.badge || 'Tuyển liên tục'}
                            </span>
                            <span
                              className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                                pos.is_active !== false
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {pos.is_active !== false ? 'Đang mở tuyển' : 'Tạm dừng'}
                            </span>
                          </div>

                          <h3 className="font-bold text-slate-950 text-base leading-snug">
                            {pos.title}
                          </h3>

                          {pos.image_url && (
                            <div className="h-28 w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200 relative group">
                              <img
                                src={pos.image_url}
                                alt={pos.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                              <div className="absolute top-2 left-2 bg-slate-900/80 backdrop-blur-xs text-[10px] font-mono text-white px-2 py-0.5 rounded">
                                Banner tuyển dụng
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5 text-xs text-slate-600 font-mono">
                            <div className="flex items-center gap-1.5 text-amber-900 font-bold">
                              <DollarSign className="w-3.5 h-3.5 text-amber-700" />
                              <span>{pos.salary_range}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-slate-500" />
                              <span>{pos.location}</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Clock className="w-3.5 h-3.5 text-slate-500" />
                              <span>{pos.work_type || 'Theo ca'}</span>
                            </div>
                          </div>

                          <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                            {pos.description}
                          </p>
                        </div>

                        <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-xs font-mono text-slate-700 select-none">
                            <input
                              type="checkbox"
                              checked={pos.is_active !== false}
                              onChange={() => handleTogglePosition(pos.id, pos.is_active !== false)}
                              className="w-4 h-4 text-amber-600 rounded border-slate-300"
                            />
                            <span>{pos.is_active !== false ? 'Bật hiển thị' : 'Đang ẩn'}</span>
                          </label>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setEditingPosition(pos);
                                setIsPositionModalOpen(true);
                              }}
                              className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>Sửa</span>
                            </button>
                            <button
                              onClick={() => handleDeletePosition(pos.id)}
                              disabled={deletingPositionId === pos.id}
                              className="p-1.5 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg text-xs cursor-pointer disabled:opacity-50"
                              title="Xóa vị trí"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SUB-TAB 2: CANDIDATE APPLICATIONS */}
            {recruitmentSubTab === 'applications' && (
              <div className="space-y-4">
                {/* Filter bar */}
                <div className="bg-white p-4 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Filter className="w-4 h-4 text-slate-500" />
                    <span className="font-bold text-slate-700">Trạng thái:</span>
                    <select
                      value={applicationStatusFilter}
                      onChange={(e) => setApplicationStatusFilter(e.target.value as any)}
                      className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-medium text-slate-800"
                    >
                      <option value="all">Tất cả ({recruitmentApplications.length})</option>
                      <option value="new">Mới nhận ({recruitmentApplications.filter((a) => a.status === 'new').length})</option>
                      <option value="contacted">Đã liên hệ</option>
                      <option value="interview_scheduled">Hẹn phỏng vấn</option>
                      <option value="hired">Đã tuyển dụng</option>
                      <option value="rejected">Từ chối</option>
                    </select>
                  </div>

                  <div className="text-xs text-slate-500 font-mono">
                    Tổng cộng: <strong>{recruitmentApplications.length}</strong> hồ sơ ứng tuyển
                  </div>
                </div>

                {isLoadingRecruitment ? (
                  <div className="p-12 text-center text-slate-400 text-xs">
                    <RefreshCw className="w-6 h-6 animate-spin text-amber-700 mx-auto mb-2" />
                    Đang tải danh sách ứng viên...
                  </div>
                ) : recruitmentApplications.length === 0 ? (
                  <div className="bg-white p-12 text-center rounded-xl border border-slate-200 text-slate-500 text-xs">
                    Chưa có hồ sơ ứng viên nào được nộp trực tuyến.
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-700 uppercase font-mono tracking-wider font-bold">
                          <tr>
                            <th className="p-3.5">Họ và Tên</th>
                            <th className="p-3.5">Điện thoại</th>
                            <th className="p-3.5">Vị trí ứng tuyển</th>
                            <th className="p-3.5">Năm sinh / Kinh nghiệm</th>
                            <th className="p-3.5">Trạng thái</th>
                            <th className="p-3.5">Ngày nộp</th>
                            <th className="p-3.5 text-right">Tác vụ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {recruitmentApplications
                            .filter((app) => applicationStatusFilter === 'all' || app.status === applicationStatusFilter)
                            .map((app) => (
                              <tr key={app.id} className="hover:bg-slate-50/70 transition-colors">
                                <td className="p-3.5 font-bold text-slate-900">
                                  {app.full_name}
                                </td>
                                <td className="p-3.5 font-mono">
                                  <a href={`tel:${app.phone}`} className="text-amber-800 hover:underline font-bold">
                                    {app.phone}
                                  </a>
                                </td>
                                <td className="p-3.5 text-slate-800 font-medium">
                                  {app.position_applied}
                                </td>
                                <td className="p-3.5 text-slate-600">
                                  <div>Năm sinh: {app.birth_year || 'Chưa rõ'}</div>
                                  <div className="text-[11px] text-slate-500">{app.experience || app.notes || 'Không có ghi chú'}</div>
                                </td>
                                <td className="p-3.5">
                                  <select
                                    value={app.status || 'new'}
                                    onChange={(e) => handleUpdateApplicationStatus(app.id!, e.target.value as any)}
                                    className={`px-2 py-1 rounded text-xs font-mono font-bold border ${
                                      app.status === 'new'
                                        ? 'bg-red-50 text-red-700 border-red-200'
                                        : app.status === 'interview_scheduled'
                                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                                        : app.status === 'hired'
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                        : 'bg-slate-100 text-slate-700 border-slate-200'
                                    }`}
                                  >
                                    <option value="new">Mới nhận</option>
                                    <option value="contacted">Đã liên hệ</option>
                                    <option value="interview_scheduled">Hẹn phỏng vấn</option>
                                    <option value="hired">Đã tuyển dụng</option>
                                    <option value="rejected">Từ chối</option>
                                  </select>
                                </td>
                                <td className="p-3.5 text-slate-500 font-mono text-[11px]">
                                  {app.created_at ? new Date(app.created_at).toLocaleDateString('vi-VN') : '2026'}
                                </td>
                                <td className="p-3.5 text-right">
                                  <button
                                    onClick={() => handleDeleteApplication(app.id!)}
                                    disabled={deletingApplicationId === app.id}
                                    className="p-1.5 text-red-600 hover:bg-red-50 rounded border border-transparent hover:border-red-200 cursor-pointer disabled:opacity-50"
                                    title="Xóa hồ sơ"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 8: PHÂN QUYỀN RLS & STORAGE SQL SETUP                  */}
        {/* ========================================================= */}
        {activeTab === 'schedule' && (
          <ScheduleManager
            posts={posts}
            onPostsChanged={loadPosts}
            onEditPost={(post) => {
              setEditingPost(post);
              setIsPostModalOpen(true);
            }}
          />
        )}

        {activeTab === 'sql-setup' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Box */}
            <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Database className="w-5 h-5 text-amber-700" />
                    <h2 className="text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans'] uppercase">
                      Cấu Hình Phân Quyền Admin (RLS) & Supabase Storage
                    </h2>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
                    Đoạn script SQL này thiết lập toàn diện các chính sách Row Level Security (RLS) và Storage Buckets (<code>content-media</code> & <code>post-images</code>) để bảo vệ toàn bộ dữ liệu dự án.
                  </p>
                </div>

                <button
                  onClick={() => {
                    const sql = (document.getElementById('cms-sql-code') as HTMLTextAreaElement)?.value;
                    if (sql && navigator.clipboard) {
                      navigator.clipboard.writeText(sql);
                      setCopiedSql(true);
                      setTimeout(() => setCopiedSql(false), 2500);
                    }
                  }}
                  className="px-5 py-2.5 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer self-start sm:self-auto shrink-0"
                >
                  <Copy className="w-4 h-4" />
                  <span>{copiedSql ? 'Đã Sao Chép SQL!' : 'Sao Chép Toàn Bộ SQL'}</span>
                </button>
              </div>

              {/* Steps Guide */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 text-xs">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="font-mono font-bold text-amber-800">BƯỚC 1:</span>
                  <p className="text-slate-600">Đăng nhập tài khoản Supabase Dashboard và mở dự án của bạn.</p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="font-mono font-bold text-amber-800">BƯỚC 2:</span>
                  <p className="text-slate-600">Chọn menu <strong>SQL Editor</strong> ở thanh bên trái và tạo câu truy vấn mới.</p>
                </div>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
                  <span className="font-mono font-bold text-amber-800">BƯỚC 3:</span>
                  <p className="text-slate-600">Dán toàn bộ mã bên dưới và bấm nút <strong>RUN</strong> để áp dụng ngay.</p>
                </div>
              </div>
            </div>

            {/* SQL Code Box */}
            <div className="bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-lg">
              <div className="p-3.5 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400 font-mono">
                <span>supabase/schema.sql + supabase/seed.sql (PostgreSQL)</span>
                <span className="text-emerald-400">RLS Policies + Storage Buckets</span>
              </div>
              <textarea
                id="cms-sql-code"
                readOnly
                rows={18}
                value={SUPABASE_SETUP_SQL}
                className="w-full p-4 bg-slate-950 text-amber-200/90 font-mono text-xs focus:outline-none resize-none leading-relaxed"
              />
            </div>
          </div>
        )}

      </main>

      {/* ========================================================= */}
      {/* ALL MODALS                                                */}
      {/* ========================================================= */}

      {/* 1. Stat Modal (Create/Edit) */}
      <StatModal
        isOpen={isStatModalOpen}
        onClose={() => {
          setIsStatModalOpen(false);
          setEditingStat(null);
        }}
        onSave={handleSaveStat}
        stat={editingStat}
      />

      {/* 2. Post Modal */}
      <PostModal
        isOpen={isPostModalOpen}
        onClose={() => {
          setIsPostModalOpen(false);
          setEditingPost(null);
        }}
        onSave={handleSavePost}
        postToEdit={editingPost}
      />

      {/* 3. Hero Slide Modal */}
      <HeroSlideModal
        isOpen={isHeroModalOpen}
        onClose={() => {
          setIsHeroModalOpen(false);
          setEditingSlide(null);
        }}
        onSave={handleSaveHeroSlide}
        slide={editingSlide}
      />

      {/* 4.5. Quote Option Modal (Create/Edit) */}
      <QuoteOptionModal
        isOpen={isQuoteOptionModalOpen}
        onClose={() => {
          setIsQuoteOptionModalOpen(false);
          setEditingQuoteOption(null);
        }}
        onSave={handleSaveQuoteOption}
        option={editingQuoteOption}
      />

      {/* 4.6. Breaking News Modal (Create/Edit) */}
      <BreakingNewsModal
        isOpen={isBreakingNewsModalOpen}
        onClose={() => {
          setIsBreakingNewsModalOpen(false);
          setEditingBreakingNews(null);
        }}
        onSave={handleSaveBreakingNews}
        newsItem={editingBreakingNews}
        defaultOrder={breakingNews.length + 1}
      />

      {/* 4.7. Delete Breaking News Modal */}
      {deletingBreakingNewsId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-red-200 p-6 max-w-md w-full space-y-4 shadow-xl text-slate-900 rounded">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold uppercase tracking-tight text-base font-['Plus_Jakarta_Sans']">
                Xác nhận xóa bản tin nhanh
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed font-sans">
              Hành động này sẽ xóa vĩnh viễn bản tin này khỏi danh sách và ngừng chạy trên thanh thông báo trang chủ. Bạn có chắc chắn muốn tiếp tục?
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeletingBreakingNewsId(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-mono uppercase"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDeleteBreakingNews}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs font-mono uppercase tracking-wider rounded"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Delete Stat Modal */}
      {deletingStatId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-red-200 p-6 max-w-md w-full space-y-4 shadow-xl text-slate-900 rounded">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold uppercase tracking-tight text-base font-['Plus_Jakarta_Sans']">
                Xác nhận xóa chỉ số thống kê
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Hành động này sẽ xóa vĩnh viễn chỉ số này khỏi cơ sở dữ liệu và bảng "Hiệu Quả Thực Tế" trên trang chủ.
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeletingStatId(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-mono uppercase"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDeleteStat}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs font-mono uppercase tracking-wider rounded"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Delete Post Modal */}
      {deletingPostId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-red-200 p-6 max-w-md w-full space-y-4 shadow-xl text-slate-900 rounded">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold uppercase tracking-tight text-base font-['Plus_Jakarta_Sans']">
                Xác nhận xóa bài viết
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Hành động này sẽ xóa vĩnh viễn bài viết khỏi hệ thống. Bạn có chắc chắn muốn tiếp tục?
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeletingPostId(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-mono uppercase"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDeletePost}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs font-mono uppercase tracking-wider rounded"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Delete Quote Request Modal */}
      {deletingQuoteId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-red-200 p-6 max-w-md w-full space-y-4 shadow-xl text-slate-900 rounded">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold uppercase tracking-tight text-base font-['Plus_Jakarta_Sans']">
                Xác nhận xóa yêu cầu báo giá
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Hành động này sẽ xóa vĩnh viễn yêu cầu báo giá này khỏi danh sách quản lý.
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeletingQuoteId(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-mono uppercase"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDeleteQuote}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs font-mono uppercase tracking-wider rounded"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8.5. Delete Quote Option Modal */}
      {deletingQuoteOptionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-red-200 p-6 max-w-md w-full space-y-4 shadow-xl text-slate-900 rounded">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold uppercase tracking-tight text-base font-['Plus_Jakarta_Sans']">
                Xác nhận xóa tùy chọn báo giá
              </h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Hành động này sẽ xóa tùy chọn này khỏi cơ sở dữ liệu và không còn hiển thị trên biểu mẫu báo giá khách hàng.
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                onClick={() => setDeletingQuoteOptionId(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-mono uppercase"
              >
                Hủy bỏ
              </button>
              <button
                onClick={handleConfirmDeleteQuoteOption}
                className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white font-bold text-xs font-mono uppercase tracking-wider rounded"
              >
                Xác nhận xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Viewing Quote Detail Modal */}
      {viewingQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 p-6 max-w-xl w-full space-y-4 shadow-2xl text-slate-900 rounded-sm max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <span className="text-[10px] font-mono text-amber-800 font-bold uppercase">
                  Chi tiết yêu cầu báo giá • {viewingQuote.id}
                </span>
                <h3 className="font-bold text-slate-900 text-lg">
                  {viewingQuote.client_name || viewingQuote.contactName || 'Khách hàng'}
                </h3>
              </div>
              <button
                onClick={() => setViewingQuote(null)}
                className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs rounded"
              >
                Đóng
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <span className="text-slate-500 font-mono block text-[11px]">Số điện thoại:</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-bold text-amber-800 text-sm font-mono">
                    {viewingQuote.phone || viewingQuote.contactPhone}
                  </span>
                  {(viewingQuote.phone || viewingQuote.contactPhone) && (
                    <a
                      href={`tel:${viewingQuote.phone || viewingQuote.contactPhone}`}
                      className="p-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded"
                      title="Bấm gọi ngay"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <span className="text-slate-500 font-mono block text-[11px]">Email:</span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-medium text-slate-800">
                    {viewingQuote.email || viewingQuote.contactEmail || 'Chưa cung cấp'}
                  </span>
                  {(viewingQuote.email || viewingQuote.contactEmail) && (
                    <a
                      href={`mailto:${viewingQuote.email || viewingQuote.contactEmail}`}
                      className="p-1 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded"
                      title="Gửi email"
                    >
                      <Mail className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <span className="text-slate-500 font-mono block text-[11px]">Doanh nghiệp:</span>
                <span className="font-medium text-slate-800">
                  {viewingQuote.company_name || viewingQuote.companyName || 'Cá nhân'}
                </span>
              </div>

              <div>
                <span className="text-slate-500 font-mono block text-[11px]">Khu vực / Tỉnh thành:</span>
                <span className="font-medium text-slate-800">
                  {viewingQuote.region || 'Toàn quốc'}
                </span>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded space-y-2 text-xs">
              <div>
                <span className="font-bold text-slate-700">Dịch vụ yêu cầu:</span>{' '}
                <span className="text-slate-900 font-semibold">
                  {viewingQuote.service_needed || viewingQuote.serviceType}
                </span>
              </div>

              {viewingQuote.targetType && viewingQuote.targetType !== (viewingQuote.service_needed || viewingQuote.serviceType) && (
                <div>
                  <span className="font-bold text-slate-700">Loại mục tiêu:</span>{' '}
                  <span className="text-slate-900">{viewingQuote.targetType}</span>
                </div>
              )}

              {viewingQuote.message && (
                <div>
                  <span className="font-bold text-slate-700">Ghi chú từ khách:</span>
                  <p className="text-slate-800 italic mt-0.5 bg-white p-2.5 rounded border border-slate-200">
                    {viewingQuote.message}
                  </p>
                </div>
              )}
            </div>

            {/* Status Selector in Modal */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Trạng thái xử lý:</label>
              <select
                value={viewingQuote.status}
                onChange={(e) => handleUpdateQuoteStatus(viewingQuote.id, e.target.value as any)}
                className="w-full p-2 bg-slate-50 border border-slate-300 rounded text-xs font-mono font-bold text-slate-800"
              >
                <option value="new">Mới nhận</option>
                <option value="contacted">Đã liên hệ / Đang tư vấn</option>
                <option value="closed">Đã chốt / Ký hợp đồng</option>
                <option value="cancelled">Hủy / Spam</option>
              </select>
            </div>

            {/* Internal CRM notes */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Ghi chú nội bộ chăm sóc khách hàng (Lưu tự động khi rời ô):
              </label>
              <textarea
                rows={3}
                defaultValue={viewingQuote.notes || ''}
                onBlur={(e) => handleUpdateQuoteStatus(viewingQuote.id, viewingQuote.status, e.target.value)}
                placeholder="Nhập tiến độ gọi điện thoại, lịch hẹn khảo sát thực địa, báo giá gửi khách..."
                className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded text-xs text-slate-900 focus:bg-white focus:outline-hidden"
              />
            </div>
          </div>
        </div>
      )}

      {/* 10. Quick Preview Modal for Posts */}
      {previewPost && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl text-slate-900 relative rounded-sm">
            <div className="h-56 bg-slate-100 overflow-hidden relative">
              <img
                src={previewPost.cover_image}
                alt={previewPost.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute top-4 left-4 bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1 rounded">
                {previewPost.category || 'Tin tức'}
              </div>
            </div>
            <div className="p-6 sm:p-8 space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold uppercase tracking-tight font-['Plus_Jakarta_Sans'] text-slate-900">
                {previewPost.title}
              </h2>
              <div className="flex items-center gap-4 text-xs font-mono text-slate-500 pb-2 border-b border-slate-200">
                <span>Slug: /{previewPost.slug}</span>
                <span>•</span>
                <span>Tác giả: {previewPost.author || 'Ban Biên Tập'}</span>
              </div>
              <p className="text-xs font-bold text-amber-800 uppercase tracking-wider">
                {previewPost.excerpt}
              </p>
              <div className="text-xs sm:text-sm text-slate-700 font-light leading-relaxed whitespace-pre-line">
                {previewPost.content}
              </div>
              <div className="pt-4 border-t border-slate-200 flex justify-end">
                <button
                  onClick={() => setPreviewPost(null)}
                  className="px-5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-mono text-xs uppercase font-bold transition-all rounded"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
