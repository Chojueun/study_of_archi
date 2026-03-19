import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, PenTool, Library, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import StudyTab from './components/StudyTab';
import NotesTab from './components/NotesTab';
import KnowledgeTab from './components/KnowledgeTab';
import { IncorrectNote } from './types';
import { AppDataProvider, useAppData } from './state/AppDataContext';

export default function App() {
  return (
    <AppDataProvider>
      <AppShell />
    </AppDataProvider>
  );
}

function AppShell() {
  const [activeTab, setActiveTab] = useState('study');
  const [dashboardSubject, setDashboardSubject] = useState<string | null>(null);
  const { toc, questions, glossary, studyNotes, incorrectNotes: notes, setIncorrectNotes: setNotes, starredQuestionIds, toggleStarred, masteredQuestionIds, toggleMastered, isSyncEnabled, lastSyncAt, lastSyncSource, lastSyncError, syncNow } = useAppData();
  const [jumpQuestionId, setJumpQuestionId] = useState<string | number | null>(null);

  useEffect(() => {
    // 오답노트는 AppDataProvider에서 로드/관리
  }, []);

  const saveNotes = (newNotes: IncorrectNote[]) => {
    setNotes(newNotes);
  };

  const handleAddNote = (note: IncorrectNote) => {
    if (!notes.find(n => n.questionId === note.questionId)) {
      saveNotes([note, ...notes]);
    }
  };

  const handleUpdateNote = (updated: IncorrectNote) => {
    saveNotes(notes.map(n => n.id === updated.id ? updated : n));
  };

  const handleDeleteNote = (id: string) => {
    saveNotes(notes.filter(n => n.id !== id));
  };

  const reviewCount = notes.filter(n => new Date(n.nextReviewDate) <= new Date()).length;

  const categories = useMemo(() => {
    const counts: Record<string, { total: number; starred: number; mastered: number }> = {};
    questions.forEach(q => {
      if (!counts[q.category]) counts[q.category] = { total: 0, starred: 0, mastered: 0 };
      counts[q.category].total++;
      if (starredQuestionIds.includes(q.id)) counts[q.category].starred++;
      if (masteredQuestionIds.includes(q.id)) counts[q.category].mastered++;
    });
    return counts;
  }, [questions, starredQuestionIds, masteredQuestionIds]);

  return (
    <div className="min-h-screen bg-[#fdfdff] text-slate-900 selection:bg-indigo-100 selection:text-indigo-900 flex flex-col">
      {/* Header */}
      <header className="glass-header h-16 sm:h-20 flex items-center">
        <div className="max-w-5xl mx-auto px-4 w-full flex items-center justify-between">
          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => { setActiveTab('study'); setDashboardSubject(null); }}
            className="flex items-center gap-3"
          >
            <div className="bg-gradient-to-br from-indigo-500 to-indigo-700 p-2.5 rounded-2xl shadow-lg shadow-indigo-200 rotate-3">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-black text-slate-800 tracking-tight hidden sm:block">ARCHI MASTER</h1>
          </motion.button>
          
          <nav className="flex items-center gap-1 sm:gap-4 bg-slate-100/50 p-1 rounded-2xl border border-slate-200/50">
            <TabButton 
              active={activeTab === 'study'} 
              onClick={() => { setActiveTab('study'); }} 
              icon={<BookOpen className="w-4 h-4" />} 
              label="학습" 
            />
            <TabButton 
              active={activeTab === 'notes'} 
              onClick={() => setActiveTab('notes')} 
              icon={<PenTool className="w-4 h-4" />} 
              label="오답" 
              badge={reviewCount}
            />
            <TabButton 
              active={activeTab === 'glossary'} 
              onClick={() => setActiveTab('glossary')} 
              icon={<Library className="w-4 h-4" />} 
              label="노트" 
            />
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div className="flex flex-wrap items-center gap-3">
            {isSyncEnabled ? (
              <>
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-[11px] font-bold text-slate-500 shadow-sm">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Synced: {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Waiting"}
                </div>
                <span className={`px-2.5 py-1 rounded-full border text-[10px] font-black uppercase tracking-widest ${
                  lastSyncSource === 'googleSheet' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' :
                  lastSyncSource === 'appsScript' ? 'bg-indigo-50 border-indigo-200 text-indigo-700' :
                  'bg-amber-50 border-amber-200 text-amber-700'
                }`}>
                  {lastSyncSource === 'sample' ? 'Local' : lastSyncSource}
                </span>
              </>
            ) : (
              <span className="text-xs font-bold text-slate-400">Offline Mode</span>
            )}
          </div>
          {isSyncEnabled && (
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => syncNow().catch(() => alert("Failed to Sync"))}
              className="text-xs font-black uppercase tracking-widest px-4 py-2 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100 hover:bg-indigo-700 transition-colors"
            >
              Sync Now
            </motion.button>
          )}
        </div>

        {activeTab === 'study' && !dashboardSubject && (
          <div className="space-y-12 animate-in fade-in slide-in-from-bottom-6 duration-700 fill-mode-both">
            <div className="relative group p-1">
              <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500 to-violet-600 rounded-[2.5rem] blur opacity-25 group-hover:opacity-40 transition duration-1000 group-hover:duration-200"></div>
              <div className="relative bg-indigo-950 rounded-[2rem] p-8 sm:p-12 text-white shadow-2xl overflow-hidden min-h-[300px] flex items-center">
                 <div className="relative z-10 max-w-lg">
                   <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.2 }}
                   >
                     <h2 className="text-4xl sm:text-5xl font-black mb-4 leading-tight">건축기사 필승 공략,<br/><span className="text-indigo-400">학습의 정수</span>를 경험하세요.</h2>
                     <p className="text-indigo-100/60 text-lg font-medium">분야별 정복도를 확인하고 효율적인 학습 세션을 시작하세요.</p>
                   </motion.div>
                 </div>
                 <div className="absolute top-1/2 -right-20 -translate-y-1/2 w-80 h-80 bg-indigo-500/20 rounded-full blur-3xl animate-pulse" />
                 <BookOpen className="absolute -right-8 -bottom-8 w-64 h-64 text-indigo-900 opacity-20 rotate-12 animate-float" />
              </div>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {Object.entries(categories).map(([name, stats], idx) => {
                const progress = Math.round((stats.mastered / stats.total) * 100);
                return (
                  <motion.button
                    key={name}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 * idx }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setDashboardSubject(name)}
                    className="glass-card p-6 rounded-3xl group relative overflow-hidden"
                  >
                    <div className="relative z-10 flex flex-col justify-between h-full">
                      <div>
                        <div className="flex justify-between items-start mb-6">
                           <h3 className="text-2xl font-black text-slate-800 tracking-tight group-hover:text-indigo-600 transition-colors">{name}</h3>
                           <div className="bg-indigo-50 text-indigo-600 w-10 h-10 flex items-center justify-center rounded-2xl font-black text-sm">
                             {idx + 1}
                           </div>
                        </div>
                        <div className="space-y-4">
                          <div className="flex justify-between items-center">
                             <span className="text-[11px] font-black uppercase text-slate-400 tracking-widest">Mastery</span>
                             <span className="text-sm font-black text-indigo-600">{progress}%</span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden p-[2px]">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${progress}%` }}
                              transition={{ duration: 1.5, delay: 0.5, ease: "circOut" }}
                              className="h-full bg-indigo-600 rounded-full shadow-[0_0_8px_rgba(79,70,229,0.4)]" 
                            />
                          </div>
                        </div>
                      </div>
                      <div className="mt-8 flex items-center justify-between">
                        <div className="flex gap-4">
                          <StatItem label="Q" value={stats.total} color="slate" />
                          <StatItem label="★" value={stats.starred} color="amber" />
                          <StatItem label="✓" value={stats.mastered} color="emerald" />
                        </div>
                        <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center -rotate-45 group-hover:rotate-0 transition-transform duration-300">
                          <ChevronRight className="w-5 h-5 text-white" />
                        </div>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'study' && dashboardSubject && (
          <StudyTab
            toc={toc}
            questions={questions}
            glossary={glossary}
            onAddNote={handleAddNote}
            savedNotes={notes}
            starredQuestionIds={starredQuestionIds}
            onToggleStarred={toggleStarred}
            masteredQuestionIds={masteredQuestionIds}
            onToggleMastered={toggleMastered}
            selectedCategory={dashboardSubject || 'all'}
            jumpQuestionId={jumpQuestionId}
            onConsumedJump={() => setJumpQuestionId(null)}
          />
        )}
        {activeTab === 'notes' && (
          <NotesTab
            questions={questions}
            glossary={glossary}
            notes={notes}
            onUpdate={handleUpdateNote}
            onDelete={handleDeleteNote}
            starredQuestionIds={starredQuestionIds}
            onOpenQuestion={(questionId) => {
              setJumpQuestionId(questionId);
              setActiveTab('study');
            }}
          />
        )}
        {activeTab === 'glossary' && (
          <KnowledgeTab 
            studyNotes={studyNotes}
            questions={questions}
            glossary={glossary}
            starredQuestionIds={starredQuestionIds}
            masteredQuestionIds={masteredQuestionIds}
            onOpenQuestion={(id) => {
              setJumpQuestionId(id);
              setActiveTab('study');
            }}
          />
        )}
      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label, badge }: any) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-xl text-sm font-bold transition-all duration-300 ${
        active 
          ? 'bg-white text-indigo-600 shadow-sm shadow-indigo-100/50 translate-y-[-1px]' 
          : 'text-slate-500 hover:text-slate-800 hover:bg-white/50'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
      {badge > 0 && (
        <span className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500 text-[10px] font-black text-white ring-2 ring-white shadow-sm">
          {badge}
        </span>
      )}
    </button>
  );
}

function StatItem({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: any = {
    slate: 'bg-slate-50 text-slate-500 border-slate-100',
    amber: 'bg-amber-50 text-amber-600 border-amber-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100'
  };
  
  return (
    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-black ${colors[color] || colors.slate}`}>
      <span className="opacity-60">{label}</span>
      <span>{value}</span>
    </div>
  );
}
