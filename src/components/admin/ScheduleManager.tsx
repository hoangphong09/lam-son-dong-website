import React, { useEffect, useState } from 'react';
import { CalendarClock, Send, RefreshCw, Edit2, XCircle, CheckCircle2, AlertCircle } from 'lucide-react';
import type { Post, PublishLogEntry } from '../../types';
import { getPublishLog, publishDuePostsNow, subscribeToTable, updatePost } from '../../lib/supabase';

interface ScheduleManagerProps {
  posts: Post[];
  onPostsChanged: () => void | Promise<void>;
  onEditPost: (post: Post) => void;
}

const TRIGGER_LABEL: Record<string, string> = { cron: 'Tự động', manual: 'Thủ công', cli: 'Dòng lệnh' };

/** ISO -> giá trị cho <input type="datetime-local"> theo giờ máy người dùng */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('vi-VN', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';

export const ScheduleManager: React.FC<ScheduleManagerProps> = ({ posts, onPostsChanged, onEditPost }) => {
  const [log, setLog] = useState<PublishLogEntry[]>([]);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState<string | number | null>(null);
  const [editingTime, setEditingTime] = useState<Record<string, string>>({});

  const scheduled = posts
    .filter((p) => p.published === false && p.scheduled_at)
    .sort((a, b) => new Date(a.scheduled_at!).getTime() - new Date(b.scheduled_at!).getTime());
  const drafts = posts.filter((p) => p.published === false && !p.scheduled_at);
  const now = Date.now();

  const loadLog = () => getPublishLog().then((r) => setLog(r.data));

  useEffect(() => {
    loadLog();
    return subscribeToTable('publish_log', () => {
      loadLog();
      onPostsChanged();
    });
  }, []);

  const flash = (ok: boolean, text: string) => {
    setNotice({ ok, text });
    setTimeout(() => setNotice(null), 6000);
  };

  const run = async (key: string | number, fn: () => Promise<string | null>, okText: string) => {
    setBusy(key);
    const err = await fn();
    setBusy(null);
    if (err) return flash(false, err);
    flash(true, okText);
    await onPostsChanged();
    loadLog();
  };

  const handlePublishDue = async () => {
    setBusy('due');
    const res = await publishDuePostsNow();
    setBusy(null);
    if (res.error) return flash(false, res.error);
    flash(true, res.data.length ? `Đã đăng ${res.data.length} bài: ${res.data.map((p) => p.title).join(' · ')}` : 'Chưa có bài nào đến hạn.');
    await onPostsChanged();
    loadLog();
  };

  const handlePublishNow = (p: Post) =>
    run(p.id!, async () => (await updatePost(p.id!, { published: true, scheduled_at: null })).error, `Đã đăng: ${p.title}`);

  const handleUnschedule = (p: Post) =>
    run(p.id!, async () => (await updatePost(p.id!, { scheduled_at: null })).error, 'Đã hủy lịch, bài chuyển về bản nháp.');

  const handleReschedule = (p: Post) => {
    const value = editingTime[String(p.id)];
    if (!value) return;
    return run(
      p.id!,
      async () => (await updatePost(p.id!, { scheduled_at: new Date(value).toISOString() })).error,
      'Đã đổi lịch đăng.'
    ).then(() => setEditingTime((m) => ({ ...m, [String(p.id)]: '' })));
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-amber-700" />
            <h2 className="text-lg font-bold text-slate-900 font-['Plus_Jakarta_Sans'] uppercase">Lịch Đăng Bài Tự Động</h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed max-w-3xl">
            Bài hẹn giờ sẽ tự xuất bản lên website khi tới thời điểm đã đặt (hệ thống kiểm tra mỗi 15 phút). Để hẹn giờ một
            bài: mở bài trong tab <em>Bài viết</em>, tắt "Xuất bản" và chọn "Hẹn giờ đăng".
          </p>
        </div>
        <button
          onClick={handlePublishDue}
          disabled={busy !== null}
          className="px-5 py-2.5 bg-[#c5a059] hover:bg-[#b8860b] text-slate-950 font-bold text-xs uppercase tracking-wider rounded-xl shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
        >
          {busy === 'due' ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Đăng bài đến hạn ngay
        </button>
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

      <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase text-slate-900">Bài chờ đăng</h3>
          <span className="text-[11px] font-mono text-slate-500">
            {scheduled.length} bài hẹn giờ · {drafts.length} bản nháp chưa hẹn giờ
          </span>
        </div>
        {scheduled.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">Chưa có bài nào được hẹn giờ.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {scheduled.map((p) => {
              const overdue = new Date(p.scheduled_at!).getTime() <= now;
              const key = String(p.id);
              return (
                <div key={key} className="py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase">
                      <span
                        className={`px-2 py-0.5 rounded border font-bold ${
                          overdue ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-blue-50 text-blue-800 border-blue-200'
                        }`}
                      >
                        {overdue ? 'Đến hạn' : 'Đã hẹn'} · {fmt(p.scheduled_at)}
                      </span>
                      <span className="text-slate-500">
                        {p.post_type === 'research' ? 'Thư viện' : 'Tin tức'} · {p.category}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-semibold text-slate-900">{p.title}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <input
                      type="datetime-local"
                      value={editingTime[key] ?? toLocalInput(p.scheduled_at)}
                      onChange={(e) => setEditingTime((m) => ({ ...m, [key]: e.target.value }))}
                      className="px-2 py-1.5 border border-slate-300 rounded-lg text-xs"
                    />
                    {editingTime[key] && editingTime[key] !== toLocalInput(p.scheduled_at) && (
                      <button
                        onClick={() => handleReschedule(p)}
                        disabled={busy !== null}
                        className="px-2.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold cursor-pointer"
                      >
                        Lưu giờ
                      </button>
                    )}
                    <button
                      onClick={() => onEditPost(p)}
                      title="Xem / sửa bài"
                      className="p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-600 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handlePublishNow(p)}
                      disabled={busy !== null}
                      title="Đăng ngay"
                      className="p-2 border border-emerald-300 bg-emerald-50 rounded-lg hover:bg-emerald-100 text-emerald-800 cursor-pointer disabled:opacity-50"
                    >
                      {busy === p.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => handleUnschedule(p)}
                      disabled={busy !== null}
                      title="Hủy lịch (giữ bản nháp)"
                      className="p-2 border border-slate-200 rounded-lg hover:bg-red-50 hover:border-red-300 text-slate-500 hover:text-red-700 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white p-5 border border-slate-200 rounded-2xl shadow-xs space-y-3">
        <h3 className="text-sm font-bold uppercase text-slate-900">Nhật ký đăng bài</h3>
        {log.length === 0 ? (
          <p className="text-xs text-slate-500">Chưa có lần đăng tự động nào.</p>
        ) : (
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left text-[10px] font-mono uppercase text-slate-500 border-b border-slate-200">
                <th className="py-2 pr-3">Thời gian</th>
                <th className="py-2 pr-3">Kích hoạt</th>
                <th className="py-2 pr-3">Bài đã đăng</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {log.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3 whitespace-nowrap text-slate-600">{fmt(l.created_at)}</td>
                  <td className="py-2 pr-3 text-slate-600">{TRIGGER_LABEL[l.trigger] || l.trigger}</td>
                  <td className="py-2 pr-3 text-slate-800">{l.published ? l.titles.join(' · ') : 'Không có bài đến hạn'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};
