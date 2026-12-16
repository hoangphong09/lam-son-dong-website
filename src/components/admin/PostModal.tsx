import React, { useState, useEffect } from 'react';
import { Post, generateSlug } from '../../lib/supabase';
import type { PostSection, PostType } from '../../types';
import { X, Save, RefreshCw, AlertCircle, Plus, Trash2 } from 'lucide-react';
import { PostImageUploader } from './PostImageUploader';
import { toLocalInput } from './ScheduleManager';

interface PostModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (postData: Partial<Post>) => Promise<void>;
  postToEdit?: Post | null;
}

const NEWS_CATEGORY_PRESETS = [
  'Tin tức & Sự kiện',
  'Hoạt động nội bộ',
  'Huấn luyện & Đào tạo',
  'Cộng Đồng & Thiện Nguyện',
  'Hợp tác đối tác',
  'An ninh công nghệ 4.0',
];

const RESEARCH_CATEGORY_PRESETS = [
  'Nghiên cứu & Báo cáo',
  'Cẩm nang PCCC',
  'Cảnh báo An ninh',
  'Cẩm nang An ninh',
  'An ninh công nghệ 4.0',
];

const CATEGORY_PRESETS = NEWS_CATEGORY_PRESETS;

export const PostModal: React.FC<PostModalProps> = ({
  isOpen,
  onClose,
  onSave,
  postToEdit,
}) => {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState(CATEGORY_PRESETS[0]);
  const [excerpt, setExcerpt] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [content, setContent] = useState('');
  const [published, setPublished] = useState(true);
  const [author, setAuthor] = useState('Ban Biên Tập Lâm Sơn Động');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [autoSlug, setAutoSlug] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [postType, setPostType] = useState<PostType>('news');
  const [readTime, setReadTime] = useState('5 phút đọc');
  const [isFeatured, setIsFeatured] = useState(false);
  const [sections, setSections] = useState<PostSection[]>([]);
  const [scheduledAt, setScheduledAt] = useState('');

  const categoryOptions = (() => {
    const presets = postType === 'research' ? RESEARCH_CATEGORY_PRESETS : NEWS_CATEGORY_PRESETS;
    return category && !presets.includes(category) ? [category, ...presets] : presets;
  })();

  const updateSection = (idx: number, patch: Partial<PostSection>) =>
    setSections((prev) => prev.map((sec, i) => (i === idx ? { ...sec, ...patch } : sec)));

  useEffect(() => {
    setErrorMessage(null);
    if (postToEdit) {
      setTitle(postToEdit.title || '');
      setSlug(postToEdit.slug || '');
      setCategory(postToEdit.category || CATEGORY_PRESETS[0]);
      setExcerpt(postToEdit.excerpt || '');
      setCoverImage(postToEdit.cover_image || '');
      setContent(postToEdit.content || '');
      setPublished(postToEdit.published !== false);
      setAuthor(postToEdit.author || 'Ban Biên Tập Lâm Sơn Động');
      setPostType(postToEdit.post_type === 'research' ? 'research' : 'news');
      setReadTime(postToEdit.read_time || '5 phút đọc');
      setIsFeatured(!!postToEdit.is_featured);
      setSections(Array.isArray(postToEdit.sections) ? postToEdit.sections : []);
      setScheduledAt(toLocalInput(postToEdit.scheduled_at));
      setAutoSlug(false);
    } else {
      setTitle('');
      setSlug('');
      setCategory(CATEGORY_PRESETS[0]);
      setExcerpt('');
      setCoverImage('');
      setContent('');
      setPublished(true);
      setAuthor('Ban Biên Tập Lâm Sơn Động');
      setPostType('news');
      setReadTime('5 phút đọc');
      setIsFeatured(false);
      setSections([]);
      setScheduledAt('');
      setAutoSlug(true);
    }
  }, [postToEdit, isOpen]);

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    if (autoSlug) {
      setSlug(generateSlug(val));
    }
  };

  const handleGenerateSlug = () => {
    setSlug(generateSlug(title));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || isUploadingImage) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await onSave({
        title: title.trim(),
        slug: slug.trim() || generateSlug(title),
        category,
        excerpt: excerpt.trim(),
        cover_image: coverImage.trim(),
        content: content.trim(),
        published,
        author: author.trim() || 'Ban Biên Tập Lâm Sơn Động',
        post_type: postType,
        scheduled_at: !published && scheduledAt ? new Date(scheduledAt).toISOString() : null,
        read_time: readTime.trim() || null,
        is_featured: isFeatured,
        sections: sections
          .map((sec) => ({ heading: sec.heading.trim(), body: sec.body.trim() }))
          .filter((sec) => sec.heading || sec.body),
      });
      onClose();
    } catch (err: any) {
      console.error('Error submitting post:', err);
      setErrorMessage(err.message || 'Lỗi khi lưu bài viết. Vui lòng thử lại.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/65 backdrop-blur-xs overflow-y-auto">
      <div 
        className="bg-white border border-slate-200 w-full max-w-3xl shadow-2xl text-slate-900 relative my-auto max-h-[92vh] flex flex-col rounded-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 sm:px-8 py-5 border-b border-slate-200 bg-slate-50/90 flex items-center justify-between shrink-0">
          <div>
            <h2 className="text-lg sm:text-xl md:text-2xl font-bold uppercase tracking-tight text-slate-900 font-['Plus_Jakarta_Sans']">
              {postToEdit ? 'Chỉnh sửa bài viết' : 'Soạn thảo bài viết mới'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Đóng"
            className="w-9 h-9 sm:w-10 sm:h-10 border border-slate-200 bg-white hover:bg-slate-100 text-slate-500 hover:text-slate-900 flex items-center justify-center transition-all rounded-lg shadow-2xs cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="p-6 sm:p-8 overflow-y-auto space-y-6 flex-1">
          {errorMessage && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-800 text-xs">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-mono">
                <span className="font-bold">Lỗi cập nhật: </span>
                <span>{errorMessage}</span>
              </div>
            </div>
          )}
          {/* Title */}
          <div>
            <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
              Tiêu đề bài viết <span className="text-amber-700">*</span>
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={handleTitleChange}
              placeholder="Nhập tiêu đề sự kiện, diễn tập, hợp tác an ninh..."
              className="w-full px-4 py-3 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-sm sm:text-base focus:outline-hidden transition-all placeholder:text-slate-400 font-medium rounded-lg"
            />
          </div>

          {/* Post type */}
          <div className="grid grid-cols-2 gap-3">
            {([
              ['news', 'Tin tức & Sự kiện', 'Hiển thị ở mục "Sự Kiện & Tin Tức"'],
              ['research', 'Thư viện / Cẩm nang', 'Hiển thị ở mục "Thư Viện - Nghiên Cứu"'],
            ] as [PostType, string, string][]).map(([value, label, hint]) => (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setPostType(value);
                  const presets = value === 'research' ? RESEARCH_CATEGORY_PRESETS : NEWS_CATEGORY_PRESETS;
                  if (!presets.includes(category)) setCategory(presets[0]);
                }}
                className={`p-3 text-left border rounded-lg transition-all cursor-pointer ${
                  postType === value ? 'border-amber-600 bg-amber-50' : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                }`}
              >
                <span className="block text-xs sm:text-sm font-bold text-slate-900">{label}</span>
                <span className="block text-[11px] text-slate-500 mt-0.5">{hint}</span>
              </button>
            ))}
          </div>

          {/* Slug & Category */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold">
                  Đường dẫn (Slug)
                </label>
                <button
                  type="button"
                  onClick={handleGenerateSlug}
                  className="text-xs font-mono text-amber-700 hover:underline flex items-center gap-1.5 font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Tạo từ tiêu đề
                </button>
              </div>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setAutoSlug(false);
                }}
                placeholder="duong-dan-bai-viet-seo"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-800 text-xs sm:text-sm font-mono focus:outline-hidden transition-all rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
                Chuyên mục
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs sm:text-sm font-mono focus:outline-hidden transition-all rounded-lg cursor-pointer"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cover Image Upload via Supabase Storage (Drag & Drop + File Picker) */}
          <PostImageUploader
            currentImageUrl={coverImage}
            onImageChange={setCoverImage}
            onUploadStateChange={setIsUploadingImage}
          />

          {/* Excerpt / Tóm tắt */}
          <div>
            <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
              Tóm tắt ngắn (Excerpt)
            </label>
            <textarea
              rows={2}
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              placeholder="Tóm tắt ngắn 1-2 câu hiển thị ngoài trang chủ và thẻ tin tức..."
              className="w-full p-4 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs sm:text-sm font-normal leading-relaxed focus:outline-hidden transition-all placeholder:text-slate-400 resize-none rounded-lg"
            />
          </div>

          {/* Full Content */}
          <div>
            <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
              Nội dung bài viết chi tiết <span className="text-amber-700">*</span>
            </label>
            <textarea
              rows={7}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Nhập nội dung chi tiết bài viết, các bước thực hiện, diễn biến sự kiện, tuyên bố của lãnh đạo..."
              className="w-full p-4 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs sm:text-sm font-normal leading-relaxed focus:outline-hidden transition-all placeholder:text-slate-400 rounded-lg"
            />
          </div>

          {/* Sections */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold">
                Các mục nội dung (tùy chọn)
              </label>
              <button
                type="button"
                onClick={() => setSections((prev) => [...prev, { heading: `${prev.length + 1}. `, body: '' }])}
                className="text-xs font-mono text-amber-700 hover:underline flex items-center gap-1.5 font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Thêm mục
              </button>
            </div>
            {sections.length === 0 && (
              <p className="text-[11px] text-slate-500">
                Chia bài thành các mục có tiêu đề (giống các bài mẫu trên website). Để trống nếu chỉ dùng phần nội dung chính.
              </p>
            )}
            {sections.map((sec, idx) => (
              <div key={idx} className="p-3 border border-slate-200 rounded-lg bg-slate-50 space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => updateSection(idx, { heading: e.target.value })}
                    placeholder="Tiêu đề mục, ví dụ: 1. Quy trình phản ứng nhanh"
                    className="flex-1 px-3 py-2 bg-white border border-slate-300 focus:border-amber-600 text-xs sm:text-sm font-semibold focus:outline-hidden rounded-md"
                  />
                  <button
                    type="button"
                    onClick={() => setSections((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Xóa mục"
                    className="px-2.5 border border-slate-200 bg-white hover:bg-red-50 hover:border-red-300 text-slate-500 hover:text-red-700 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={sec.body}
                  onChange={(e) => updateSection(idx, { body: e.target.value })}
                  placeholder="Nội dung mục..."
                  className="w-full p-3 bg-white border border-slate-300 focus:border-amber-600 text-xs sm:text-sm leading-relaxed focus:outline-hidden rounded-md"
                />
              </div>
            ))}
          </div>

          {/* Read time & featured */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            <div>
              <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
                Thời gian đọc
              </label>
              <input
                type="text"
                value={readTime}
                onChange={(e) => setReadTime(e.target.value)}
                placeholder="5 phút đọc"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs sm:text-sm font-mono focus:outline-hidden rounded-lg"
              />
            </div>
            <label className="flex items-center gap-3 pt-2 sm:pt-8 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="w-4 h-4 accent-amber-600"
              />
              <span className="text-xs sm:text-sm font-mono font-bold text-slate-800">Đánh dấu bài nổi bật</span>
            </label>
          </div>

          {/* Author & Publish Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 pt-3 border-t border-slate-200">
            <div>
              <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
                Tác giả / Ban đăng tin
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs sm:text-sm font-mono focus:outline-hidden rounded-lg"
              />
            </div>

            <div className="flex items-center gap-3.5 pt-2 sm:pt-6">
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-12 h-6 bg-slate-200 border border-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#c5a059]"></div>
              </label>
              <span className="text-xs sm:text-sm font-mono font-bold text-slate-800">
                {published ? (
                  <span className="text-emerald-700">Xuất bản công khai</span>
                ) : scheduledAt ? (
                  <span className="text-blue-700">Hẹn giờ tự đăng</span>
                ) : (
                  <span className="text-amber-800">Lưu bản nháp</span>
                )}
              </span>
            </div>
          </div>

          {!published && (
            <div className="p-4 bg-blue-50/60 border border-blue-200 rounded-lg">
              <label className="block text-xs sm:text-sm font-mono uppercase tracking-wider text-slate-800 font-bold mb-2">
                Hẹn giờ đăng (tùy chọn)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 focus:border-amber-600 text-xs sm:text-sm rounded-lg"
                />
                {scheduledAt && (
                  <button type="button" onClick={() => setScheduledAt('')} className="text-xs text-slate-600 hover:underline cursor-pointer">
                    Bỏ hẹn giờ
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-600 mt-2">
                Bài sẽ tự xuất bản khi tới thời điểm này. Để trống nếu chỉ muốn lưu nháp.
              </p>
            </div>
          )}

          {/* Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3.5">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 sm:py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs sm:text-sm font-mono font-bold uppercase tracking-wider transition-all rounded-lg cursor-pointer"
            >
              Hủy bỏ
            </button>
            <button
              type="submit"
              disabled={isSubmitting || isUploadingImage}
              className="px-6 sm:px-7 py-2.5 sm:py-3 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 font-black text-xs sm:text-sm uppercase tracking-widest transition-all disabled:opacity-50 flex items-center gap-2 rounded-lg shadow-sm hover:shadow-md cursor-pointer"
            >
              {isSubmitting ? (
                <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
              ) : isUploadingImage ? (
                <span className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Save className="w-4 h-4 text-slate-950" />
              )}
              <span>
                {isSubmitting
                  ? 'Đang xử lý...'
                  : isUploadingImage
                  ? 'Đang tải ảnh...'
                  : postToEdit
                  ? 'Lưu thay đổi'
                  : 'Đăng bài viết'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
