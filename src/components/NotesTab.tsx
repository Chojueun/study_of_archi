import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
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

  const filteredNotes = useMemo(() => {
    let result = [...notes];
    if (filter === 'review_today') {
      result = result.filter(n => new Date(n.nextReviewDate) <= new Date());
    }
    if (showOnlyStarred) {
      result = result.filter(n => starredQuestionIds.includes(n.questionId));
    }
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
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="text-center py-32 glass-card rounded-[3rem] border-white/40"
      >
        <div className="bg-slate-50 w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner">
          <Clock className="w-10 h-10 text-slate-300" />
        </div>
        <h3 className="text-3xl font-black text-slate-800 mb-4 tracking-tight">Your mistake note is empty</h3>
        <p className="text-slate-400 font-medium max-w-xs mx-auto">Mastered questions? Let's add some challenging ones to review later.</p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100/50 rounded-2xl w-fit">
        <FilterButton 
          active={filter === 'all'} 
          onClick={() => setFilter('all')}
          label="All Mistakes"
        />
        <FilterButton 
          active={filter === 'review_today'} 
          onClick={() => setFilter('review_today')}
          icon={<AlertCircle className="w-4 h-4" />}
          label="Review Today"
        />
        <FilterButton 
          active={showOnlyStarred} 
          onClick={() => setShowOnlyStarred(!showOnlyStarred)}
          label="Starred Only"
        />
      </div>

      <div className="grid gap-6">
        <AnimatePresence mode="popLayout">
          {filteredNotes.map((note, idx) => {
            const question = questions.find(q => q.id === note.questionId);
            if (!question) return null;

            const isReviewNeeded = new Date(note.nextReviewDate) <= new Date();
            const isEditing = editingId === note.id;

            return (
              <motion.div
                key={note.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ delay: idx * 0.05 }}
                className={`glass-card rounded-[2.5rem] overflow-hidden group border-2 transition-colors ${
                  isReviewNeeded ? 'border-rose-100/50' : 'border-white/40'
                }`}
              >
                {isReviewNeeded && (
                  <div className="bg-rose-500/10 px-8 py-3 flex items-center gap-3 text-rose-600 text-[10px] font-black uppercase tracking-widest border-b border-rose-100/30">
                    <AlertCircle className="w-4 h-4" />
                    Review needed today
                  </div>
                )}
                
                <div className="p-8 sm:p-10">
                  <div className="flex justify-between items-start mb-6">
                    <div className="flex gap-2">
                       <span className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full">
                        {question.category}
                      </span>
                      {isReviewNeeded && (
                        <span className="px-3 py-1 bg-rose-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full">
                          Due
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <ActionButton icon={<Play className="w-4 h-4" />} onClick={() => onOpenQuestion(question.id)} color="emerald" title="Retry" />
                      {!isEditing && <ActionButton icon={<Edit3 className="w-4 h-4" />} onClick={() => startEdit(note)} color="indigo" title="Edit" />}
                      <ActionButton icon={<Trash2 className="w-4 h-4" />} onClick={() => onDelete(note.id)} color="rose" title="Delete" />
                    </div>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-8 leading-tight tracking-tight">
                    {question.question}
                  </h3>
                  
                  <div className="grid sm:grid-cols-2 gap-4 mb-8">
                    <div className="bg-slate-50/50 p-6 rounded-3xl border border-slate-100/50">
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-3">Your Answer</p>
                      <p className="text-slate-700 font-medium">{note.userAnswer}</p>
                    </div>
                    <div className="bg-amber-50/50 p-6 rounded-3xl border border-amber-100/50">
                      <p className="text-[10px] font-black uppercase tracking-widest text-amber-500 mb-3">AI Feedback</p>
                      <div className="text-amber-900/80 font-medium text-sm leading-relaxed">
                        <RichTextWithTerms text={note.feedback} glossary={glossary} />
                      </div>
                    </div>
                  </div>

                  {isEditing ? (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="bg-white/60 p-8 rounded-[2rem] border border-indigo-100 space-y-6"
                    >
                      <div className="space-y-4">
                        <div>
                          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Personal Study Note</label>
                          <textarea
                            value={editMemo}
                            onChange={(e) => setEditMemo(e.target.value)}
                            className="w-full p-4 text-sm bg-white border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none resize-none"
                            rows={3}
                            placeholder="Write down why you missed this..."
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Next Review Schedule</label>
                          <input
                            type="date"
                            value={editDate}
                            onChange={(e) => setEditDate(e.target.value)}
                            className="w-full p-4 text-sm bg-white border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-3">
                        <button onClick={() => setEditingId(null)} className="px-6 py-2.5 text-xs font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-colors">Cancel</button>
                        <button onClick={() => saveEdit(note)} className="flex items-center gap-2 px-8 py-2.5 bg-indigo-600 text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-all">
                          <Save className="w-4 h-4" /> Save Changes
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 pt-8 border-t border-slate-100/50">
                      <div className="flex-1">
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">My Note</p>
                        <p className="text-slate-600 font-medium italic">{note.userMemo || "No personal notes yet."}</p>
                      </div>
                      <div className="flex items-center gap-3 px-5 py-2.5 bg-slate-900 rounded-2xl text-[11px] font-black text-white shadow-xl shadow-slate-100">
                        <Calendar className="w-4 h-4 text-indigo-400" />
                        Next: {new Date(note.nextReviewDate).toLocaleDateString()}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </div>
  );
}

function FilterButton({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
        active 
          ? 'bg-white text-indigo-600 shadow-sm shadow-indigo-100' 
          : 'text-slate-400 hover:text-slate-600 hover:bg-white/30'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function ActionButton({ icon, onClick, color, title }: any) {
  const colors: any = {
    indigo: 'text-indigo-400 hover:text-indigo-600 hover:bg-indigo-50',
    rose: 'text-rose-400 hover:text-rose-600 hover:bg-rose-50',
    emerald: 'text-emerald-400 hover:text-emerald-600 hover:bg-emerald-50'
  };
  return (
    <button 
      onClick={onClick} 
      className={`p-2.5 rounded-xl transition-all ${colors[color]}`}
      title={title}
    >
      {icon}
    </button>
  );
}
