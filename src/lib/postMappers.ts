/**
 * Chuyển bản ghi posts (database) sang các kiểu hiển thị của FE.
 *  - post_type = 'news'     -> NewsItem        (mục "Sự Kiện & Tin Tức")
 *  - post_type = 'research' -> ResearchArticle (mục "Thư Viện - Nghiên Cứu & Cẩm Nang")
 */
import type { NewsItem, Post, ResearchArticle } from '../types';
import { NEWS_EVENTS, RESEARCH_ARTICLES } from '../data/mockData';

const RESEARCH_CATEGORIES: ResearchArticle['category'][] = ['Nghiên cứu & Báo cáo', 'Cẩm nang PCCC', 'Cảnh báo An ninh'];

function displayDate(p: Post, fallback?: string): string {
  const iso = p.published_at || p.created_at;
  return iso ? new Date(iso).toLocaleDateString('vi-VN') : fallback || '';
}

function summaryOf(p: Post): string {
  if (p.excerpt) return p.excerpt;
  const text = (p.content || '').replace(/\s+/g, ' ').trim();
  return text.length > 160 ? `${text.slice(0, 160)}...` : text;
}

function isVisible(p: Post): boolean {
  return p.published !== false;
}

export function isResearchPost(p: Post): boolean {
  return p.post_type === 'research';
}

export function postToNewsItem(p: Post): NewsItem {
  // Bài cũ tạo trước khi có cột sections: lấy phần mở rộng từ dữ liệu FE gốc nếu trùng tiêu đề
  const matched =
    !p.sections?.length ? NEWS_EVENTS.find((n) => n.title.trim().toLowerCase() === p.title.trim().toLowerCase()) : undefined;
  return {
    id: String(p.id),
    title: p.title,
    date: displayDate(p, matched?.date),
    category: p.category || matched?.category || 'Sự Kiện & Tin Tức',
    summary: summaryOf(p),
    content: p.content || matched?.content || '',
    imageUrl: p.cover_image || matched?.imageUrl || '/images/training.jpg',
    isFeatured: !!p.is_featured,
    author: p.author || matched?.author || 'Ban Biên Tập Lâm Sơn Động',
    readTime: p.read_time || matched?.readTime || '5 phút đọc',
    sections: p.sections?.length ? p.sections : matched?.sections || [],
  };
}

export function postToResearchArticle(p: Post): ResearchArticle {
  // ResearchArticle.category là union cố định trong types; nhãn tùy chỉnh vẫn được hiển thị nguyên văn
  const category = (p.category || RESEARCH_CATEGORIES[0]) as ResearchArticle['category'];
  return {
    id: String(p.id),
    category,
    title: p.title,
    date: displayDate(p),
    summary: summaryOf(p),
    readTime: p.read_time || '5 phút đọc',
    author: p.author || 'Ban Biên Tập Lâm Sơn Động',
    imageUrl: p.cover_image || '/images/training.jpg',
    content: p.content,
    sections: p.sections || [],
  };
}

/** Tin tức từ DB; nếu chưa có dữ liệu DB (posts === undefined) dùng dữ liệu FE gốc. */
export function newsFromPosts(posts?: Post[]): NewsItem[] {
  if (posts === undefined) return NEWS_EVENTS;
  return posts.filter((p) => isVisible(p) && !isResearchPost(p)).map(postToNewsItem);
}

/** Bài thư viện nghiên cứu từ DB; fallback về dữ liệu FE gốc khi DB chưa có bài nào. */
export function researchFromPosts(posts?: Post[]): ResearchArticle[] {
  const list = (posts || []).filter((p) => isVisible(p) && isResearchPost(p)).map(postToResearchArticle);
  return list.length > 0 ? list : RESEARCH_ARTICLES;
}
