import React, { useEffect, useState } from 'react';
import { Bot, Play, Plus, RefreshCw, RotateCcw, Save, Trash2, AlertCircle, CheckCircle2, Zap } from 'lucide-react';
import type { BotRun, BotSettings, BotTopic, PostType } from '../../types';
import {
  createBotTopic,
  deleteBotTopic,
  getBotRuns,
  getBotSettings,
  getBotTopics,
  saveBotSettings,
  triggerBotRun,
  updateBotTopic,
} from '../../lib/botApi';
import { subscribeToTable } from '../../lib/supabase';

interface BotManagerProps {
  onPostsChanged?: () => void;
}

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  pending: { label: 'Chờ viết', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  processing: { label: 'Đang viết', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  done: { label: 'Đã đăng', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  failed: { label: 'Lỗi', cls: 'bg-red-50 text-red-800 border-red-200' },
  skipped: { label: 'Bỏ qua', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  running: { label: 'Đang chạy', cls: 'bg-blue-50 text-blue-800 border-blue-200' },
  success: { label: 'Thành công', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

const TRIGGER_LABEL: Record<string, string> = { cron: 'Tự động', manual: 'Thủ công', cli: 'Dòng lệnh' };

const inputCls =
  'w-full px-3 py-2 bg-slate-50 border border-slate-300 focus:border-amber-600 focus:bg-white text-slate-900 text-xs sm:text-sm focus:outline-hidden rounded-lg';

function Badge({ status }: { status: string }) {
  const s = STATUS_LABEL[status] || { label: status, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
  return <span className={`text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border ${s.cls}`}>{s.label}</span>;
}

export const BotManager: React.FC<BotManagerProps> = ({ onPostsChanged }) => {
  const [settings, setSettings] = useState<BotSettings | null>(null);
  const [topics, setTopics] = useState<BotTopic[]>([]);
  const [runs, setRuns] = useState<BotRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [running, setRunning] = useState<number | 'queue' | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [newTopic, setNewTopic] = useState({
    topic: '',
    post_type: 'research' as PostType,
    category: '',
    keywords: '',
    notes: '',
    priority: 0,
  });

  const loadAll = async () => {
    setLoading(true);
    const [s, t, r] = await Promise.all([getBotSettings(), getBotTopics(), getBotRuns()]);
    setSettings(s.data);
    setTopics(t.data);
    setRuns(r.data);
    const err = s.error || t.error || r.error;
    if (err) setNotice({ ok: false, text: err });
    setLoading(false);
  };

  useEffect(() => {
    loadAll();
    const unsubRuns = subscribeToTable('bot_runs', () => getBotRuns().then((r) => setRuns(r.data)));
    const unsubTopics = subscribeToTable('bot_topics', () => getBotTopics().then((t) => setTopics(t.data)));
    return () => {
      unsubRuns();
      unsubTopics();
    };
  }, []);

  const flash = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const handleSaveSettings = async () => {
    if (!settings) return;
    setSavingSettings(true);
    const res = await saveBotSettings(settings);
    setSavingSettings(false);
    if (res.error) return flash(false, res.error);
    setSettings(res.data);
    flash(true, 'Đã lưu cấu hình bot.');
  };

  const handleRun = async (topicId?: number) => {
    setRunning(topicId ?? 'queue');
    setNotice({ ok: true, text: 'Bot đang viết bài, thường mất 20-60 giây...' });
    const res = await triggerBotRun(topicId ? { topicId } : {});
    setRunning(null);
    flash(res.ok, res.message);
    loadAll();
    if (res.ok) onPostsChanged?.();
  };

  const handleAddTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopic.topic.trim()) return;
    const res = await createBotTopic({
      ...newTopic,
      keywords: newTopic.keywords.split(','),
    });
    if (res.error) return flash(false, res.error);
    setNewTopic({ ...newTopic, topic: '', keywords: '', notes: '' });
    flash(true, 'Đã thêm chủ đề vào hàng đợi.');
    loadAll();
  };

  const handleDeleteTopic = async (id: number) => {
    if (!window.confirm('Xóa chủ đề này khỏi hàng đợi?')) return;
    const res = await deleteBotTopic(id);
    if (res.error) return flash(false, res.error);
    loadAll();
  };

  const handleRequeue = async (id: number) => {
    const res = await updateBotTopic(id, { status: 'pending', last_error: null });
    if (res.error) return flash(false, res.error);
    loadAll();
  };

  const pendingCount = topics.filter((t) => t.status === 'pending').length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-amber-700" />
            <h2 className="text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans'] uppercase">Bot Tự Động Đăng Bài</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
            Bot dùng AI viết bài theo hàng đợi chủ đề bên dưới và đăng vào mục Tin tức / Thư viện. Lịch chạy tự động:
            mỗi ngày lúc 08:00 (giờ Việt Nam). Khi hết chủ đề, bot tự đề xuất chủ đề kiến thức mới không trùng bài cũ.
            Bot không được phép bịa sự kiện về công ty — với tin tức thật, hãy ghi rõ dữ kiện ở ô "Ghi chú dữ kiện".
          </p>
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={loadAll}
            className="px-3 py-2.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Làm mới
          </button>
          <button
            onClick={() => handleRun()}
            disabled={running !== null}
            className="px-5 py-2.5 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {running === 'queue' ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
            Chạy bot ngay
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-start gap-2.5 ${
            notice.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {notice.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings */}
        <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-4">
          <h3 className="text-sm font-bold uppercase text-slate-900">Cấu hình</h3>
          {!settings ? (
            <p className="text-xs text-slate-500">{loading ? 'Đang tải...' : 'Chưa có bảng bot_settings — hãy chạy lại supabase/schema.sql.'}</p>
          ) : (
            <>
              <label className="flex items-center justify-between gap-3 text-xs sm:text-sm cursor-pointer">
                <span className="font-semibold text-slate-800">Bật chạy tự động hằng ngày</span>
                <input
                  type="checkbox"
                  checked={settings.enabled}
                  onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
                  className="w-4 h-4 accent-amber-600"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-xs sm:text-sm cursor-pointer">
                <span className="font-semibold text-slate-800">
                  Tự xuất bản
                  <span className="block text-[11px] font-normal text-slate-500">Tắt: bài lưu dạng nháp để duyệt trước</span>
                </span>
                <input
                  type="checkbox"
                  checked={settings.auto_publish}
                  onChange={(e) => setSettings({ ...settings, auto_publish: e.target.checked })}
                  className="w-4 h-4 accent-amber-600"
                />
              </label>
              <div>
                <label className="block text-[11px] font-mono uppercase font-bold text-slate-600 mb-1">Số bài mỗi lần chạy</label>
                <input
                  type="number"
                  min={1}
                  max={5}
                  value={settings.posts_per_run}
                  onChange={(e) => setSettings({ ...settings, posts_per_run: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase font-bold text-slate-600 mb-1">
                  Loại bài khi bot tự nghĩ chủ đề
                </label>
                <select
                  value={settings.default_post_type}
                  onChange={(e) => setSettings({ ...settings, default_post_type: e.target.value as PostType })}
                  className={inputCls}
                >
                  <option value="research">Thư viện / Cẩm nang</option>
                  <option value="news">Tin tức</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase font-bold text-slate-600 mb-1">Tác giả hiển thị</label>
                <input
                  type="text"
                  value={settings.default_author}
                  onChange={(e) => setSettings({ ...settings, default_author: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] font-mono uppercase font-bold text-slate-600 mb-1">Giọng văn</label>
                <textarea
                  rows={3}
                  value={settings.tone || ''}
                  onChange={(e) => setSettings({ ...settings, tone: e.target.value })}
                  className={inputCls}
                />
              </div>
              <button
                onClick={handleSaveSettings}
                disabled={savingSettings}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                Lưu cấu hình
              </button>
            </>
          )}
        </div>

        {/* Topics */}
        <div className="lg:col-span-2 bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold uppercase text-slate-900">Hàng đợi chủ đề</h3>
            <span className="text-[11px] font-mono text-slate-500">{pendingCount} chủ đề chờ viết</span>
          </div>

          <form onSubmit={handleAddTopic} className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <input
              type="text"
              required
              value={newTopic.topic}
              onChange={(e) => setNewTopic({ ...newTopic, topic: e.target.value })}
              placeholder="Chủ đề bài viết, ví dụ: Kinh nghiệm bảo vệ kho hàng dịp Tết"
              className={inputCls}
            />
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={newTopic.post_type}
                onChange={(e) => setNewTopic({ ...newTopic, post_type: e.target.value as PostType })}
                className={inputCls}
              >
                <option value="research">Thư viện / Cẩm nang</option>
                <option value="news">Tin tức</option>
              </select>
              <input
                type="text"
                value={newTopic.category}
                onChange={(e) => setNewTopic({ ...newTopic, category: e.target.value })}
                placeholder="Chuyên mục"
                className={inputCls}
              />
              <input
                type="text"
                value={newTopic.keywords}
                onChange={(e) => setNewTopic({ ...newTopic, keywords: e.target.value })}
                placeholder="Từ khóa, cách nhau dấu phẩy"
                className={inputCls}
              />
              <input
                type="number"
                value={newTopic.priority}
                onChange={(e) => setNewTopic({ ...newTopic, priority: Number(e.target.value) || 0 })}
                title="Ưu tiên (số lớn viết trước)"
                placeholder="Ưu tiên"
                className={inputCls}
              />
            </div>
            <textarea
              rows={2}
              value={newTopic.notes}
              onChange={(e) => setNewTopic({ ...newTopic, notes: e.target.value })}
              placeholder="Ghi chú dữ kiện (bắt buộc với tin tức thật): thời gian, địa điểm, số người, kết quả..."
              className={inputCls}
            />
            <button
              type="submit"
              className="px-4 py-2 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 text-xs font-bold uppercase rounded-lg flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Thêm chủ đề
            </button>
          </form>

          <div className="divide-y divide-slate-100 max-h-[480px] overflow-y-auto">
            {topics.length === 0 && <p className="py-6 text-center text-xs text-slate-500">Chưa có chủ đề nào.</p>}
            {topics.map((t) => (
              <div key={t.id} className="py-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge status={t.status} />
                    <span className="text-[10px] font-mono uppercase text-slate-500">
                      {t.post_type === 'news' ? 'Tin tức' : 'Thư viện'}
                      {t.category ? ` · ${t.category}` : ''}
                      {t.priority ? ` · ưu tiên ${t.priority}` : ''}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900">{t.topic}</p>
                  {t.notes && <p className="text-[11px] text-slate-500 line-clamp-2">Ghi chú: {t.notes}</p>}
                  {t.last_error && t.status === 'failed' && <p className="text-[11px] text-red-700">{t.last_error}</p>}
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {(t.status === 'failed' || t.status === 'skipped') && (
                    <button
                      onClick={() => handleRequeue(t.id)}
                      title="Đưa lại vào hàng đợi"
                      className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {t.status !== 'processing' && t.status !== 'done' && (
                    <button
                      onClick={() => handleRun(t.id)}
                      disabled={running !== null}
                      title="Viết bài này ngay"
                      className="p-2 border border-amber-300 bg-amber-50 rounded-lg hover:bg-amber-100 text-amber-800 cursor-pointer disabled:opacity-50"
                    >
                      {running === t.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteTopic(t.id)}
                    title="Xóa"
                    className="p-2 border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-300 text-slate-500 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Runs */}
      <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-3">
        <h3 className="text-sm font-bold uppercase text-slate-900">Lịch sử chạy gần đây</h3>
        {runs.length === 0 ? (
          <p className="text-xs text-slate-500">Bot chưa chạy lần nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200">
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Kích hoạt</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Kết quả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2 pr-3 whitespace-nowrap text-slate-600">{new Date(r.started_at).toLocaleString('vi-VN')}</td>
                    <td className="py-2 pr-3 text-slate-600">{TRIGGER_LABEL[r.trigger] || r.trigger}</td>
                    <td className="py-2 pr-3">
                      <Badge status={r.status} />
                    </td>
                    <td className="py-2 pr-3 text-slate-800">{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
