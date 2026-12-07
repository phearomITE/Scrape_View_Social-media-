import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Save, Loader2 } from 'lucide-react';

export default function EditMetricsModal({ post, onClose, onSave }) {
  const [form, setForm] = useState({
    creator: '',
    contentType: '',
    caption: '',
    views: 0,
    likes: 0,
    comments: 0,
    shares: 0,
    saves: 0
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (post) {
      setForm({
        creator: post.creator || '',
        contentType: post.contentType || 'Video',
        caption: post.caption || '',
        views: Number(post.views || 0),
        likes: Number(post.likes || 0),
        comments: Number(post.comments || 0),
        shares: Number(post.shares || 0),
        saves: Number(post.saves || 0)
      });
    }
  }, [post]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!post || saving) return;
    setSaving(true);
    try {
      await onSave(post.id, {
        ...form,
        views: Number(form.views) || 0,
        likes: Number(form.likes) || 0,
        comments: Number(form.comments) || 0,
        shares: Number(form.shares) || 0,
        saves: Number(form.saves) || 0
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {post && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl dark:border-white/10 dark:bg-[#0e121d]"
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-white/[0.07]">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Edit Post Metrics
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Adjust login-restricted metrics and save directly to Cloudflare D1
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Creator
                  </span>
                  <input
                    type="text"
                    value={form.creator}
                    onChange={(e) => setForm({ ...form, creator: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                </label>

                <label className="block">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Content Type
                  </span>
                  <input
                    type="text"
                    value={form.contentType}
                    onChange={(e) => setForm({ ...form, contentType: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  Caption / Title
                </span>
                <textarea
                  rows={2}
                  value={form.caption}
                  onChange={(e) => setForm({ ...form, caption: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                />
              </label>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { key: 'views', label: 'Views' },
                  { key: 'likes', label: 'Likes' },
                  { key: 'comments', label: 'Comments' },
                  { key: 'shares', label: 'Shares' },
                  { key: 'saves', label: 'Saves' }
                ].map((field) => (
                  <label key={field.key} className="block">
                    <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {field.label}
                    </span>
                    <input
                      type="number"
                      min="0"
                      value={form[field.key]}
                      onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-mono-num text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-white/10 dark:bg-white/[0.04] dark:text-white"
                    />
                  </label>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200/80 pt-4 dark:border-white/[0.07]">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/[0.06]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-indigo-400 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
