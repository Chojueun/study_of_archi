import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { Calendar, Clock, Trash2, Edit3, Save, AlertCircle, Play } from 'lucide-react';
import { RichTextWithTerms } from './TermTooltip';
import { GlossaryItem, IncorrectNote, Question } from '../types';

interface NotesTabProps {
  questions: Question[];
  glossary: GlossaryItem[];
  notes: IncorrectNote[];
  onUpdate: (note: IncorrectNote) => void;
  onDelete: (id: string) => void;
  starredQuestionIds: Array<string | number>;
  onOpenQuestion: (questionId: string | number) => void;
}

export default function NotesTab({ questions, glossary, notes, onUpdate, onDelete, starredQuestionIds, onOpenQuestion }: NotesTabProps) {
  const [filter, setFilter] = useState<'all' | 'review_today'>('all');
  const [showOnlyStarred, setShowOnlyStarred] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMemo, setEditMemo] = useState('');
  const [editDate, setEditDate] = useState('');

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const filteredNotes = useMemo(() => {
    let result = [...notes];
    if (filter === 'review_today') {
      result = result.filter(n => new Date(n.nextReviewDate) <= new Date());
    }
    if (showOnlyStarred) {
      result = result.filter(n => starredQuestionIds.includes(n.questionId));
    }
    // Sort by date added descending
    return result.sort((a, b) => new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime());
  }, [notes, filter, showOnlyStarred, starredQuestionIds]);

  const startEdit = (note: IncorrectNote) => {
    setEditingId(note.id);
    setEditMemo(note.userMemo || '');
    setEditDate(note.nextReviewDate.split('T')[0]);
  };

  const saveEdit = (note: IncorrectNote) => {
    onUpdate({
      ...note,
      userMemo: editMemo,
      nextReviewDate: new Date(editDate).toISOString()
    });
    setEditingId(null);
  };

  if (notes.length === 0) {
    return (
      <div className="text-center py-20 bg-white rounded-2xl border border-slate-200">
        <div className="bg-slate-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
          <Clock className="w-8 h-8 text-slate-400" />
        </div>
        <h3 className="text-lg font-medium text-slate-800 mb-2">오답노트가 비어있습니다</h3>
        <p className="text-slate-500">학습 중 틀린 문제를 오답노트에 추가해보세요.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            filter === 'all' ? 'bg-slate-800 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          전체 보기
        </button>
        <button
          onClick={() => setFilter('review_today')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            filter === 'review_today' ? 'bg-rose-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          <AlertCircle className="w-4 h-4" />
          복습 필요
        </button>
        <button
          onClick={() => setShowOnlyStarred(v => !v)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            showOnlyStarred ? 'bg-amber-500 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          별표만
        </button>
      </div>

      <div className="space-y-4">
        {filteredNotes.map(note => {
          const question = questions.find(q => q.id === note.questionId);
          if (!question) return null;

          const isReviewNeeded = new Date(note.nextReviewDate) <= new Date();
          const isEditing = editingId === note.id;

          return (
            <motion.div
              key={note.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`bg-white rounded-2xl border overflow-hidden ${
                isReviewNeeded ? 'border-rose-200 shadow-sm' : 'border-slate-200'
              }`}
            >
              {isReviewNeeded && (
                <div className="bg-rose-50 px-4 py-2 border-b border-rose-100 flex items-center gap-2 text-rose-700 text-sm font-medium">
                  <AlertCircle className="w-4 h-4" />
                  오늘 복습이 필요한 문제입니다!
                </div>
              )}
              
              <div className="p-5 sm:p-6">
                <div className="flex justify-between items-start mb-4">
                  <span className="inline-block px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 rounded-md">
                    {question.category}
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => onOpenQuestion(question.id)}
                      className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-md transition-colors"
                      title="다시 풀기"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                    {!isEditing && (
                      <button onClick={() => startEdit(note)} className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors">
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={() => onDelete(note.id)} className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <h3 className="text-lg font-medium text-slate-800 mb-4">{question.question}</h3>
                
                <div className="space-y-3 mb-6">
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                    <p className="text-xs font-medium text-slate-500 mb-1">나의 답안:</p>
                    <p className="text-sm text-slate-700">{note.userAnswer}</p>
                  </div>
                  <div className="bg-amber-50 p-3 rounded-lg border border-amber-100">
                    <p className="text-xs font-medium text-amber-700 mb-1">AI 피드백:</p>
                    <p className="text-sm text-amber-800">
                      <RichTextWithTerms text={note.feedback} glossary={glossary} className="whitespace-pre-wrap" />
                    </p>
                  </div>
                </div>

                {isEditing ? (
                  <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-100 space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">나만의 오답 메모 (틀린 이유 등)</label>
                      <textarea
                        value={editMemo}
                        onChange={(e) => setEditMemo(e.target.value)}
                        className="w-full p-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                        rows={3}
                        placeholder="왜 틀렸는지, 무엇을 외워야 하는지 적어보세요."
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">다음 복습일</label>
                      <input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full p-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button onClick={() => setEditingId(null)} className="px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-200 rounded-lg">
                        취소
                      </button>
                      <button onClick={() => saveEdit(note)} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg">
                        <Save className="w-4 h-4" />
                        저장
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-100">
                    {note.userMemo ? (
                      <div className="flex-1">
                        <p className="text-xs font-medium text-slate-500 mb-1">나의 메모:</p>
                        <p className="text-sm text-slate-700">{note.userMemo}</p>
                      </div>
                    ) : (
                      <div className="flex-1 text-sm text-slate-400 italic">메모가 없습니다.</div>
                    )}
                    <div className="flex items-center gap-1.5 text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg shrink-0">
                      <Calendar className="w-4 h-4" />
                      다음 복습: {new Date(note.nextReviewDate).toLocaleDateString()}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
