import { useEffect, useState, useMemo } from 'react';
import { useMemoStore } from '@/stores';
import { useTranslation } from '@/hooks';
import type { Memo } from '@/types';

export function NotesPage() {
    const { memos, loadMemos, addMemo, updateMemo, togglePin, deleteMemo } = useMemoStore();
    const [showForm, setShowForm] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newContent, setNewContent] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const { t } = useTranslation();

    useEffect(() => { loadMemos(); }, [loadMemos]);

    const filtered = useMemo(() => {
        let list = [...memos];
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase();
            list = list.filter(
                (m) =>
                    m.title.toLowerCase().includes(q) ||
                    m.content.toLowerCase().includes(q)
            );
        }
        return list.sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            return b.updatedAt.localeCompare(a.updatedAt);
        });
    }, [memos, searchQuery]);

    const handleAdd = async () => {
        if (!newTitle.trim()) return;
        await addMemo({ title: newTitle.trim(), content: newContent });
        setNewTitle('');
        setNewContent('');
        setShowForm(false);
    };

    const handleUpdate = async (id: string) => {
        await updateMemo(id, { title: newTitle.trim(), content: newContent });
        setNewTitle('');
        setNewContent('');
        setEditingId(null);
        setShowForm(false);
    };

    const startEdit = (memo: Memo) => {
        setNewTitle(memo.title);
        setNewContent(memo.content);
        setEditingId(memo.id);
        setShowForm(true);
    };

    const cancelEdit = () => {
        setNewTitle('');
        setNewContent('');
        setEditingId(null);
        setShowForm(false);
    };

    return (
        <div className="mx-auto max-w-lg px-4 pt-8" id="notes-page">
            {/* Header */}
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-surface-100">{t('notes.title')}</h1>
                    <p className="mt-1 text-sm text-surface-400">{memos.length}</p>
                </div>
                <button
                    onClick={() => { cancelEdit(); setShowForm(!showForm); }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white text-xl transition-all hover:bg-primary-500 active:scale-90"
                    id="add-memo-btn"
                >
                    {showForm ? '×' : '+'}
                </button>
            </div>

            {/* Search */}
            <div className="glass rounded-xl px-4 py-2.5 mb-4 flex items-center gap-2">
                <span className="text-surface-500">🔍</span>
                <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('notes.searchPlaceholder')}
                    className="w-full bg-transparent text-sm text-surface-100 placeholder-surface-500 outline-none"
                    id="memo-search"
                />
            </div>

            {/* Add/Edit form */}
            {showForm && (
                <div className="glass rounded-2xl p-4 mb-6 animate-scale-in space-y-3">
                    <input
                        type="text"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder={t('notes.titlePlaceholder')}
                        className="w-full rounded-xl bg-surface-800/60 px-4 py-3 text-surface-100 placeholder-surface-500 outline-none focus:ring-2 focus:ring-primary-500/40"
                        autoFocus
                        id="memo-title-input"
                    />
                    <textarea
                        value={newContent}
                        onChange={(e) => setNewContent(e.target.value)}
                        placeholder={t('notes.contentPlaceholder')}
                        rows={4}
                        className="w-full rounded-xl bg-surface-800/60 px-4 py-3 text-sm text-surface-100 placeholder-surface-500 outline-none resize-none focus:ring-2 focus:ring-primary-500/40"
                        id="memo-content-input"
                    />
                    <div className="flex gap-2">
                        {editingId && (
                            <button
                                onClick={cancelEdit}
                                className="flex-1 rounded-xl bg-surface-800 py-2.5 text-sm font-medium text-surface-400 transition-all hover:bg-surface-700"
                            >
                                {t('common.cancel')}
                            </button>
                        )}
                        <button
                            onClick={() => editingId ? handleUpdate(editingId) : handleAdd()}
                            className="flex-1 rounded-xl bg-primary-600 py-2.5 text-sm font-medium text-white transition-all hover:bg-primary-500"
                            id="memo-submit"
                        >
                            {editingId ? t('common.edit') : t('common.save')}
                        </button>
                    </div>
                </div>
            )}

            {/* Memo grid */}
            <div className="grid grid-cols-2 gap-3 stagger">
                {filtered.length === 0 ? (
                    <div className="col-span-2 glass rounded-2xl p-8 text-center text-surface-500">
                        <p className="text-3xl mb-2">📋</p>
                        <p>{searchQuery ? t('notes.noResult') : t('notes.empty')}</p>
                    </div>
                ) : (
                    filtered.map((memo) => (
                        <div
                            key={memo.id}
                            className="glass rounded-xl p-4 group cursor-pointer transition-all hover:bg-surface-800/40"
                            onClick={() => startEdit(memo)}
                        >
                            <div className="flex items-start justify-between gap-1 mb-2">
                                <h3 className="text-sm font-semibold text-surface-100 truncate flex-1">
                                    {memo.pinned && <span className="mr-1">📌</span>}
                                    {memo.title}
                                </h3>
                                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); togglePin(memo.id); }}
                                        className="text-xs p-1 hover:text-primary-400"
                                        title={memo.pinned ? t('notes.unpinLabel') : t('notes.pinLabel')}
                                    >
                                        {memo.pinned ? '📌' : '📍'}
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); deleteMemo(memo.id); }}
                                        className="text-xs p-1 hover:text-danger"
                                        title={t('common.delete')}
                                    >
                                        🗑
                                    </button>
                                </div>
                            </div>
                            <p className="text-xs text-surface-400 line-clamp-3 leading-relaxed">
                                {memo.content || t('notes.noContent')}
                            </p>
                            <p className="mt-2 text-[10px] text-surface-600">
                                {new Date(memo.updatedAt).toLocaleDateString('ko-KR')}
                            </p>
                        </div>
                    ))
                )}
            </div>
        </div>
    );
}
