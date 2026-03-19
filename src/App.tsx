import React, { useState, useEffect } from 'react';
import { BookOpen, PenTool, Library } from 'lucide-react';
import StudyTab from './components/StudyTab';
import NotesTab from './components/NotesTab';
import GlossaryTab from './components/GlossaryTab';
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
  const { toc, questions, glossary, incorrectNotes: notes, setIncorrectNotes: setNotes, starredQuestionIds, toggleStarred, isSyncEnabled, lastSyncAt, lastSyncSource, lastSyncError, syncNow } = useAppData();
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

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-lg font-bold text-slate-800 tracking-tight">건축기사 실기 마스터</h1>
          </div>
          
          <nav className="flex items-center gap-1 sm:gap-2">
            <TabButton 
              active={activeTab === 'study'} 
              onClick={() => setActiveTab('study')} 
              icon={<BookOpen className="w-4 h-4" />} 
              label="학습하기" 
            />
            <TabButton 
              active={activeTab === 'notes'} 
              onClick={() => setActiveTab('notes')} 
              icon={<PenTool className="w-4 h-4" />} 
              label="오답노트" 
              badge={reviewCount}
            />
            <TabButton 
              active={activeTab === 'glossary'} 
              onClick={() => setActiveTab('glossary')} 
              icon={<Library className="w-4 h-4" />} 
              label="용어/자료" 
            />
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto p-4 py-8">
        <div className="flex items-center justify-between mb-4">
          <div className="text-xs text-slate-500">
            {isSyncEnabled ? (
              <div className="flex flex-wrap items-center gap-2">
                <span>동기화: {lastSyncAt ? new Date(lastSyncAt).toLocaleString() : "대기 중"}</span>
                <span className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                  lastSyncSource === 'googleSheet' ? 'bg-green-50 border-green-200 text-green-700' :
                  lastSyncSource === 'appsScript' ? 'bg-blue-50 border-blue-200 text-blue-700' :
                  'bg-amber-50 border-amber-200 text-amber-700'
                }`}>
                  Source: {lastSyncSource === 'sample' ? 'Local Sample' : lastSyncSource}
                </span>
                {lastSyncError && <span className="text-rose-600 font-medium">| Error: {lastSyncError}</span>}
              </div>
            ) : (
              <span>동기화: 비활성화(설정 미비)</span>
            )}
          </div>
          {isSyncEnabled && (
            <button
              onClick={() => syncNow().catch(() => alert("동기화에 실패했습니다."))}
              className="text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50"
            >
              지금 동기화
            </button>
          )}
        </div>

        {activeTab === 'study' && (
          <StudyTab
            toc={toc}
            questions={questions}
            glossary={glossary}
            onAddNote={handleAddNote}
            savedNotes={notes}
            starredQuestionIds={starredQuestionIds}
            onToggleStarred={toggleStarred}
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
        {activeTab === 'glossary' && <GlossaryTab glossary={glossary} />}
      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label, badge }: any) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
      {badge > 0 && (
        <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
          {badge}
        </span>
      )}
    </button>
  );
}
