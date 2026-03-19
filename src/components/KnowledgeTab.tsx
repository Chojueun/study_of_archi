import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Book, ChevronRight, Play, Search, Hash, Star, Target, Info } from 'lucide-react';
import { StudyNote, Question, GlossaryItem } from '../types';
import { RichTextWithTerms } from './TermTooltip';

interface KnowledgeTabProps {
  studyNotes: StudyNote[];
  questions: Question[];
  glossary: GlossaryItem[];
  starredQuestionIds: Array<string | number>;
  masteredQuestionIds: Array<string | number>;
  onOpenQuestion: (id: string | number) => void;
}

export default function KnowledgeTab({
  studyNotes,
  questions,
  glossary,
  starredQuestionIds,
  masteredQuestionIds,
  onOpenQuestion
}: KnowledgeTabProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedVolume, setSelectedVolume] = useState<'all' | 'Ⅰ' | 'Ⅱ' | 'Ⅲ' | 'Ⅳ' | 'Ⅴ'>('all');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const filteredNotes = useMemo(() => {
    const s = searchTerm.trim().toLowerCase();
    return studyNotes.filter(n => {
      const byVolume = selectedVolume === 'all' || n.volume === selectedVolume;
      const bySearch = !s ||
        n.title.toLowerCase().includes(s) ||
        n.content.toLowerCase().includes(s);
      return byVolume && bySearch;
    }).sort((a, b) => {
        if (a.volume !== b.volume) return a.volume.localeCompare(b.volume);
        return a.chapter.localeCompare(b.chapter);
    });
  }, [studyNotes, searchTerm, selectedVolume]);

  const selectedNote = useMemo(() => 
    selectedNoteId ? studyNotes.find(n => n.id === selectedNoteId) : null
  , [selectedNoteId, studyNotes]);

  const relatedQuestions = useMemo(() => {
    if (!selectedNote?.relatedQuestionIds?.length) return [];
    return questions.filter(q => selectedNote.relatedQuestionIds?.includes(q.id));
  }, [selectedNote, questions]);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {!selectedNote ? (
        <>
          {/* Filters Area */}
          <div className="glass-card p-2 rounded-[2.5rem] border-white/40 shadow-xl shadow-slate-200/50">
            <div className="flex flex-col md:flex-row gap-2">
              <div className="relative flex-1 group">
                <Search className="absolute left-6 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
                <input
                  type="text"
                  placeholder="Search theory, terms, or chapters..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-14 pr-6 py-4 bg-white/50 border border-slate-100 rounded-[2rem] text-sm focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all placeholder:text-slate-300 font-medium"
                />
              </div>
              <div className="flex flex-wrap gap-1.5 p-1.5 bg-slate-100/50 rounded-[2rem]">
                {(['all', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ', 'Ⅴ'] as const).map(v => (
                  <FilterButton
                    key={v}
                    active={selectedVolume === v}
                    onClick={() => setSelectedVolume(v)}
                    label={v === 'all' ? 'All Vols' : `Vol ${v}`}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Notes Grid */}
          <div className="grid gap-6 sm:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {filteredNotes.map((n, idx) => (
                <motion.button
                  key={n.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: idx * 0.03 }}
                  onClick={() => setSelectedNoteId(n.id)}
                  className="text-left glass-card p-8 rounded-[2.5rem] border-2 border-white/40 hover:border-indigo-200/50 hover:shadow-2xl hover:shadow-indigo-100/50 transition-all group relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50/50 rounded-full -mr-16 -mt-16 blur-3xl group-hover:bg-indigo-100/50 transition-colors" />
                  
                  <div className="flex items-center gap-3 mb-6">
                    <span className="px-3 py-1 rounded-full bg-slate-900 text-white text-[10px] font-black uppercase tracking-widest">
                      Vol {n.volume} · Ch {n.chapter}
                    </span>
                    {n.relatedQuestionIds && n.relatedQuestionIds.length > 0 && (
                      <span className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                        <Hash className="w-3 h-3" />
                        {n.relatedQuestionIds.length} Qs
                      </span>
                    )}
                  </div>
                  
                  <h3 className="text-xl font-black text-slate-800 mb-4 group-hover:text-indigo-600 transition-colors leading-tight tracking-tight">
                    {n.title}
                  </h3>
                  
                  <p className="text-slate-500 text-sm line-clamp-2 mb-6 font-medium leading-relaxed">
                    {n.content}
                  </p>
                  
                  <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-indigo-500 opacity-0 group-hover:opacity-100 translate-x-[-10px] group-hover:translate-x-0 transition-all">
                    Explore Deeply <ChevronRight className="w-4 h-4" />
                  </div>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>

          {filteredNotes.length === 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center py-32 glass-card rounded-[3rem] border-white/40"
            >
              <div className="bg-slate-50 w-24 h-24 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner">
                <Info className="w-10 h-10 text-slate-300" />
              </div>
              <h3 className="text-3xl font-black text-slate-800 mb-4 tracking-tight">No results found</h3>
              <p className="text-slate-400 font-medium max-w-xs mx-auto">Try searching for different keywords or volume.</p>
            </motion.div>
          )}
        </>
      ) : (
        <motion.div
           initial={{ opacity: 0, y: 20 }}
           animate={{ opacity: 1, y: 0 }}
           className="space-y-8"
        >
          {/* Header */}
          <div className="flex items-center gap-6">
            <button
               onClick={() => setSelectedNoteId(null)}
               className="p-4 bg-white rounded-[1.5rem] border border-slate-100 shadow-sm hover:shadow-md hover:bg-slate-50 transition-all group"
            >
              <ChevronRight className="w-6 h-6 rotate-180 text-slate-400 group-hover:text-indigo-600 transition-colors" />
            </button>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="px-3 py-1 bg-indigo-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full">
                  Volume {selectedNote.volume} · Chapter {selectedNote.chapter}
                </span>
              </div>
              <h2 className="text-4xl font-black text-slate-900 tracking-tight leading-none">{selectedNote.title}</h2>
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2 space-y-8">
              {/* Main Content */}
              <div className="glass-card p-10 sm:p-14 rounded-[3.5rem] border-white/60 shadow-2xl shadow-slate-100 leading-relaxed overflow-hidden relative">
                <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500" />
                <div className="prose prose-slate prose-lg max-w-none prose-headings:font-black prose-p:text-slate-600 prose-p:leading-[1.8]">
                  <RichTextWithTerms 
                    text={selectedNote.content} 
                    glossary={glossary} 
                    className="whitespace-pre-wrap font-medium"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-8 sticky top-8">
              {/* Related Questions Sidebar */}
              <div className="glass-card rounded-[3rem] border-white/60 shadow-xl shadow-slate-100 overflow-hidden">
                <div className="bg-slate-900 px-8 py-5 flex items-center gap-3">
                  <Play className="w-4 h-4 text-indigo-400 fill-current" />
                  <h4 className="text-[11px] font-black uppercase tracking-[0.2em] text-white">Practice Lab</h4>
                </div>
                <div className="divide-y divide-slate-100/50">
                  {relatedQuestions.length > 0 ? (
                    relatedQuestions.map(q => {
                      const isStarred = starredQuestionIds.includes(q.id);
                      const isMastered = masteredQuestionIds.includes(q.id);
                      return (
                        <button
                          key={q.id}
                          onClick={() => onOpenQuestion(q.id)}
                          className="w-full text-left p-8 hover:bg-indigo-50/30 transition-all group flex gap-4"
                        >
                          <div className="flex flex-col gap-2 pt-1 shrink-0">
                            {isStarred ? (
                                <Star className="w-4 h-4 text-amber-500 fill-current" />
                            ) : (
                                <Star className="w-4 h-4 text-slate-200" />
                            )}
                            {isMastered && <Target className="w-4 h-4 text-emerald-500" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-800 line-clamp-2 group-hover:text-indigo-600 transition-colors leading-relaxed mb-2">
                              {q.question}
                            </p>
                            <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">Question ID · {q.id}</span>
                          </div>
                          <ChevronRight className="w-5 h-5 text-slate-200 group-hover:text-indigo-400 group-hover:translate-x-1 transition-all self-center" />
                        </button>
                      );
                    })
                  ) : (
                    <div className="p-12 text-center">
                      <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                        <Book className="w-6 h-6 text-slate-200" />
                      </div>
                      <p className="text-xs font-bold text-slate-300 uppercase tracking-widest">No related questions</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function FilterButton({ active, onClick, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`px-5 py-2.5 rounded-[1.5rem] text-[11px] font-black uppercase tracking-widest transition-all ${
        active 
          ? 'bg-white text-indigo-600 shadow-sm shadow-indigo-100' 
          : 'text-slate-400 hover:text-slate-600 hover:bg-white/30'
      }`}
    >
      <span>{label}</span>
    </button>
  );
}
