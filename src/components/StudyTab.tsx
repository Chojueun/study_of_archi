import React, { useState, useMemo, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, XCircle, AlertCircle, ChevronRight, RefreshCw, Send, Star, Image as ImageIcon, Bookmark, BookmarkCheck, BookmarkPlus, Filter, Search, Zap, Target, PenTool, Library } from 'lucide-react';
import { evaluateAnswer, EvaluationResult } from '../services/gemini';
import { scoreAnswerLocally } from '../services/localScorer';
import { RichTextWithTerms } from './TermTooltip';
import { GlossaryItem, IncorrectNote, Question, TocNode, TocVolume } from '../types';

interface StudyTabProps {
  toc: TocNode[];
  questions: Question[];
  glossary: GlossaryItem[];
  onAddNote: (note: IncorrectNote) => void;
  savedNotes: IncorrectNote[];
  starredQuestionIds: Array<string | number>;
  onToggleStarred: (questionId: string | number) => void;
  masteredQuestionIds: Array<string | number>;
  onToggleMastered: (questionId: string | number) => void;
  selectedCategory?: string;
  jumpQuestionId: string | number | null;
  onConsumedJump: () => void;
}

export default function StudyTab({
  toc,
  questions,
  glossary,
  onAddNote,
  savedNotes,
  starredQuestionIds,
  onToggleStarred,
  masteredQuestionIds,
  onToggleMastered,
  selectedCategory: initialCategory = 'all',
  jumpQuestionId,
  onConsumedJump,
}: StudyTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory);

  useEffect(() => {
    setSelectedCategory(initialCategory);
  }, [initialCategory]);
  const [selectedVolume, setSelectedVolume] = useState<TocVolume | 'all'>('all');
  const [selectedChapter, setSelectedChapter] = useState<string>('all');
  const [minFrequency, setMinFrequency] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [onlyStarred, setOnlyStarred] = useState<boolean>(false);
  const [onlyIncorrect, setOnlyIncorrect] = useState<boolean>(false);
  const [excludeMastered, setExcludeMastered] = useState<boolean>(true);
  const [isSmartSort, setIsSmartSort] = useState<boolean>(false);
  
  const filteredQuestions = useMemo(() => {
    const s = searchTerm.trim().toLowerCase();
    return questions.filter(q => {
      const byCategory = selectedCategory === 'all' || q.category === selectedCategory;
      const byFreq = q.frequency >= minFrequency;
      const byVolume = selectedVolume === 'all' || q.volume === selectedVolume;
      const byChapter = selectedChapter === 'all' || q.chapter === selectedChapter;
      const byStarred = !onlyStarred || starredQuestionIds.includes(q.id);
      const byIncorrect = !onlyIncorrect || savedNotes.some(n => n.questionId === q.id);
      const byMastered = !excludeMastered || !masteredQuestionIds.includes(q.id);
      const bySearch =
        !s ||
        q.question.toLowerCase().includes(s) ||
        q.expectedAnswer.toLowerCase().includes(s) ||
        (q.keywordsRequired ?? []).some(k => k.toLowerCase().includes(s)) ||
        (q.keywordsOptional ?? []).some(k => k.toLowerCase().includes(s)) ||
        (q.keywords ?? []).some(k => k.toLowerCase().includes(s));

      return byCategory && byFreq && byVolume && byChapter && byStarred && byIncorrect && byMastered && bySearch;
    });

    if (isSmartSort) {
      return result.sort((a, b) => {
        const noteA = savedNotes.find(n => n.questionId === a.id);
        const noteB = savedNotes.find(n => n.questionId === b.id);
        
        // 1. 복습 주기가 지난 것 우선
        if (noteA && noteB) {
          const dueA = new Date(noteA.nextReviewDate).getTime();
          const dueB = new Date(noteB.nextReviewDate).getTime();
          if (dueA !== dueB) return dueA - dueB;
        } else if (noteA) return -1;
        else if (noteB) return 1;

        // 2. 중요도(출제 빈도) 우선
        if (b.frequency !== a.frequency) return b.frequency - a.frequency;

        return 0;
      });
    }

    return result;
  }, [questions, selectedCategory, selectedVolume, selectedChapter, minFrequency, searchTerm, onlyStarred, onlyIncorrect, excludeMastered, isSmartSort, starredQuestionIds, masteredQuestionIds, savedNotes]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userAnswer, setUserAnswer] = useState('');
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [result, setResult] = useState<EvaluationResult | null>(null);
  const [showExpected, setShowExpected] = useState(false);
  const [showHint, setShowHint] = useState(false);

  React.useEffect(() => {
    setCurrentIndex(0);
    setUserAnswer('');
    setResult(null);
    setShowExpected(false);
    setShowHint(false);
  }, [filteredQuestions]);

  React.useEffect(() => {
    if (!jumpQuestionId) return;
    const idx = filteredQuestions.findIndex(q => q.id === jumpQuestionId);
    if (idx >= 0) {
      setCurrentIndex(idx);
      setUserAnswer('');
      setResult(null);
      setShowExpected(false);
      setShowHint(false);
    }
    onConsumedJump();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jumpQuestionId]);

  const currentQuestion = filteredQuestions[currentIndex];
  const isStarred = currentQuestion ? starredQuestionIds.includes(currentQuestion.id) : false;
  const isMastered = currentQuestion ? masteredQuestionIds.includes(currentQuestion.id) : false;

  const handleSubmit = async () => {
    if (!userAnswer.trim() || !currentQuestion) return;
    
    setIsEvaluating(true);
    setResult(null);
    setShowExpected(false);
    
    try {
      // 1) 로컬 1차 채점(빠름/무료)
      const local = scoreAnswerLocally(currentQuestion, userAnswer);

      // 2) 확실하면 로컬 결과를 바로 사용
      if (!local.shouldEscalateToAI) {
        setResult(local.evaluation);
        return;
      }

      // 3) 애매/수식/기준 부족이면 AI 재채점
      const aiResult = await evaluateAnswer(
        currentQuestion.question,
        currentQuestion.expectedAnswer,
        userAnswer
      );

      // 로컬 근거를 앞에 붙여 사용자가 어떤 부분이 부족했는지 즉시 파악 가능
      setResult({
        status: aiResult.status,
        feedback: `${local.evaluation.feedback}\n\n---\nAI 재채점 결과:\n${aiResult.feedback}`,
      });
    } catch (error) {
      alert("채점 중 오류가 발생했습니다.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleNext = () => {
    if (currentIndex < filteredQuestions.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setUserAnswer('');
      setResult(null);
      setShowExpected(false);
      setShowHint(false);
    }
  };

  const handleRetry = () => {
    setUserAnswer('');
    setResult(null);
    setShowExpected(false);
    setShowHint(false);
  };

  const handleSaveToNote = () => {
    if (!currentQuestion || !result) return;
    
    const newNote: IncorrectNote = {
      id: Date.now().toString(),
      questionId: currentQuestion.id,
      userAnswer,
      feedback: result.feedback,
      userMemo: '',
      dateAdded: new Date().toISOString(),
      nextReviewDate: new Date(Date.now() + 86400000).toISOString(), // Tomorrow
    };
    onAddNote(newNote);
    alert('오답노트에 추가되었습니다. (기본 복습일: 내일)');
  };

  const categories = ['all', ...Array.from(new Set(questions.map(q => q.category)))];
  const volumes: Array<'all' | TocVolume> = ['all', ...Array.from(new Set(questions.map(q => q.volume).filter(Boolean))) as TocVolume[]];

  const chaptersForVolume = useMemo(() => {
    if (selectedVolume === 'all') return ['all'];
    const volumeNode = toc.find(t => t.volume === selectedVolume);
    if (!volumeNode) return ['all'];
    return ['all', ...volumeNode.chapters.map(c => c.chapter)];
  }, [toc, selectedVolume]);

  const isAlreadySaved = currentQuestion && savedNotes.some(n => n.questionId === currentQuestion.id);

  if (!currentQuestion) {
    return (
      <div className="text-center py-20">
        <p className="text-slate-500">조건에 맞는 문제가 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Search & Filters */}
      <section className="glass-card p-6 sm:p-8 rounded-[2.5rem] space-y-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-indigo-500 transition-colors" />
            <input
              type="text"
              placeholder="문제나 키워드로 검색..."
              className="w-full pl-11 pr-4 py-3.5 bg-slate-50/50 border border-slate-100 rounded-2xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex gap-2 p-1 bg-slate-100/50 rounded-2xl">
            <FilterButton 
              active={onlyIncorrect} 
              onClick={() => setOnlyIncorrect(!onlyIncorrect)}
              icon={<AlertCircle className="w-4 h-4" />}
              label="Review"
            />
            <FilterButton 
              active={onlyStarred} 
              onClick={() => setOnlyStarred(!onlyStarred)}
              icon={<Star className="w-4 h-4" />}
              label="Starred"
            />
            <FilterButton 
              active={isSmartSort} 
              onClick={() => setIsSmartSort(!isSmartSort)}
              icon={<Zap className="w-4 h-4" />}
              label="Smart"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <select
            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            <option value="all">모든 분야</option>
            {categories.filter(c => c !== 'all').map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          
          <select
            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            value={selectedVolume}
            onChange={(e) => {
              setSelectedVolume(e.target.value as any);
              setSelectedChapter('all');
            }}
          >
            <option value="all">모든 권</option>
            {volumes.filter(v => v !== 'all').map(v => <option key={v} value={v}>{v}권</option>)}
          </select>

          <select
            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-40"
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            disabled={selectedVolume === 'all'}
          >
            <option value="all">모든 챕터</option>
            {chaptersForVolume.filter(c => c !== 'all').map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <button
            onClick={() => setExcludeMastered(!excludeMastered)}
            className={`w-full px-4 py-3 rounded-xl border text-xs font-black transition-all flex items-center justify-center gap-2 ${
              excludeMastered 
                ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-100' 
                : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-200'
            }`}
          >
            <Target className="w-4 h-4" />
            정복 제외
          </button>
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div className="flex items-center gap-3">
             <div className="bg-slate-900 text-white px-4 py-1.5 rounded-full text-xs font-black tracking-widest">
               {currentIndex + 1} / {filteredQuestions.length}
             </div>
             <div className="hidden sm:block h-1 w-24 bg-slate-100 rounded-full overflow-hidden">
               <motion.div 
                 className="h-full bg-indigo-600"
                 initial={{ width: 0 }}
                 animate={{ width: `${((currentIndex + 1) / filteredQuestions.length) * 100}%` }}
               />
             </div>
          </div>
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => setCurrentIndex(Math.floor(Math.random() * filteredQuestions.length))}
            className="text-[11px] font-black uppercase tracking-widest text-slate-400 hover:text-indigo-600 transition-colors"
          >
            Shuffle Questions
          </motion.button>
        </div>
      </section>

      {/* Main Question Display */}
      <AnimatePresence mode="wait">
        <motion.div 
          key={currentQuestion.id}
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -30, scale: 0.98 }}
          transition={{ duration: 0.4, ease: "circOut" }}
          className="relative"
        >
          {/* Decorative Glow */}
          <div className="absolute -inset-4 bg-gradient-to-br from-indigo-500/10 to-violet-500/10 blur-3xl -z-10 rounded-[3rem]" />
          
          <div className="glass-card overflow-hidden rounded-[2.5rem] border-white/40 shadow-2xl shadow-indigo-100/20">
            <div className="p-8 sm:p-12">
              <div className="flex flex-wrap justify-between items-center gap-6 mb-10">
                <div className="flex gap-2">
                  <span className="px-4 py-1.5 bg-indigo-600 text-white text-[11px] font-black uppercase tracking-widest rounded-full shadow-lg shadow-indigo-100">
                    {currentQuestion.category}
                  </span>
                  {currentQuestion.volume && (
                    <span className="px-4 py-1.5 bg-slate-900 text-white text-[11px] font-black uppercase tracking-widest rounded-full">
                      V{currentQuestion.volume} {currentQuestion.chapter ? `· CH${currentQuestion.chapter}` : ''}
                    </span>
                  )}
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className={`w-2 h-2 rounded-full ${i < currentQuestion.frequency ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]' : 'bg-slate-200'}`} />
                  ))}
                </div>
              </div>

              <h2 className="text-3xl sm:text-4xl font-black text-slate-800 leading-[1.2] mb-12 tracking-tight">
                {currentQuestion.question}
              </h2>

              <div className="space-y-8">
                {/* Answer Inputs (Conceptual Overhaul) */}
                <div className="relative group">
                  {currentQuestion.kind === "단답" && currentQuestion.question.includes("(") ? (
                    <div className="p-8 bg-slate-50/50 rounded-[2rem] border border-slate-100/50">
                       <div className="flex items-center gap-3 mb-6 text-slate-400">
                         <PenTool className="w-4 h-4" />
                         <span className="text-xs font-black uppercase tracking-widest">Fill in the blanks</span>
                       </div>
                       <div className="text-slate-700 text-xl font-medium leading-relaxed">
                        {currentQuestion.question.split(/(\(\d+\))/g).map((part, i) => {
                          const match = part.match(/\((\d+)\)/);
                          if (match) {
                            const num = match[1];
                            const answers = userAnswer.split(";").map(s => s.trim());
                            const val = answers[parseInt(num) - 1] || "";
                            return (
                              <input
                                key={i}
                                type="text"
                                value={val}
                                onChange={(e) => {
                                  const newAnswers = [...answers];
                                  const idx = parseInt(num) - 1;
                                  while (newAnswers.length <= idx) newAnswers.push("");
                                  newAnswers[idx] = e.target.value;
                                  setUserAnswer(newAnswers.join("; "));
                                }}
                                className="mx-2 px-4 py-1 w-32 border-b-4 border-indigo-200 focus:border-indigo-500 bg-transparent outline-none text-center font-bold text-indigo-700 transition-colors"
                                placeholder={num}
                              />
                            );
                          }
                          return <span key={i}>{part}</span>;
                        })}
                       </div>
                    </div>
                  ) : (
                    <div className="relative">
                       {currentQuestion.options && (
                         <div className="flex flex-wrap gap-2 mb-4 p-4 bg-slate-50/50 rounded-3xl border border-slate-100">
                           <span className="w-full text-[10px] font-black uppercase tracking-widest text-slate-400 mb-1">Pick options</span>
                           {currentQuestion.options.map((opt, i) => (
                             <motion.button
                               key={i}
                               whileHover={{ scale: 1.05 }}
                               whileTap={{ scale: 0.95 }}
                               onClick={() => {
                                 const sep = currentQuestion.kind === "순서" ? " -> " : "; ";
                                 setUserAnswer(p => p ? p + sep + opt : opt);
                               }}
                               className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:border-indigo-400 hover:text-indigo-600 transition-all shadow-sm"
                             >
                               {opt}
                             </motion.button>
                           ))}
                         </div>
                       )}
                       <textarea
                        value={userAnswer}
                        onChange={(e) => setUserAnswer(e.target.value)}
                        placeholder="이곳에 정답을 작성하세요..."
                        className="w-full min-h-[180px] p-8 text-xl font-medium text-slate-800 bg-slate-50/50 border-2 border-slate-100 rounded-[2rem] focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all outline-none resize-none"
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-6">
                  <div className="flex gap-4">
                    <ActionButton 
                      active={isStarred} 
                      onClick={() => onToggleStarred(currentQuestion.id)}
                      icon={<Star className={`w-5 h-5 ${isStarred ? 'fill-current' : ''}`} />}
                      color="amber"
                    />
                    <ActionButton 
                      active={isMastered} 
                      onClick={() => onToggleMastered(currentQuestion.id)}
                      icon={<Target className={`w-5 h-5 ${isMastered ? 'fill-current' : ''}`} />}
                      color="emerald"
                    />
                    <ActionButton 
                      active={showHint} 
                      onClick={() => setShowHint(!showHint)}
                      icon={<ImageIcon className="w-5 h-5" />}
                      color="indigo"
                    />
                  </div>
                  
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleSubmit}
                    disabled={isEvaluating || !userAnswer.trim()}
                    className="px-10 py-5 bg-slate-900 text-white rounded-3xl font-black uppercase tracking-widest text-sm shadow-xl shadow-slate-200 hover:bg-indigo-600 transition-all disabled:opacity-50 disabled:grayscale flex items-center gap-3"
                  >
                    {isEvaluating ? <RefreshCw className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    <span>Submit Answer</span>
                  </motion.button>
                </div>
              </div>
            </div>

            {/* Hint Panel */}
            <AnimatePresence>
              {showHint && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="bg-indigo-50/50 border-t border-indigo-100 overflow-hidden"
                >
                  <div className="p-8 sm:p-12">
                    <h4 className="text-xs font-black uppercase tracking-widest text-indigo-400 mb-6 flex items-center gap-2">
                       <Library className="w-4 h-4" /> Reference Materials
                    </h4>
                    <div className="space-y-6">
                      {currentQuestion.imageUrl && (
                        <img src={currentQuestion.imageUrl} className="rounded-3xl border-4 border-white shadow-xl max-w-full" alt="Hint" />
                      )}
                      {currentQuestion.keywords && (
                        <div className="flex flex-wrap gap-2">
                          {currentQuestion.keywords.map(k => (
                            <span key={k} className="px-4 py-2 bg-white text-indigo-600 text-xs font-black rounded-xl border border-indigo-100">#{k}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Evaluation Results */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`rounded-[2.5rem] border-2 p-8 sm:p-12 ${
              result.status === 'CORRECT' ? 'bg-emerald-50 border-emerald-100 text-emerald-900' :
              result.status === 'PARTIAL' ? 'bg-amber-50 border-amber-100 text-amber-900' :
              'bg-rose-50 border-rose-100 text-rose-900'
            }`}
          >
            <div className="flex flex-col sm:flex-row gap-8">
              <div className="p-6 bg-white rounded-3xl shadow-sm h-fit">
                 {result.status === 'CORRECT' && <CheckCircle className="w-12 h-12 text-emerald-500" />}
                 {result.status === 'PARTIAL' && <AlertCircle className="w-12 h-12 text-amber-500" />}
                 {result.status === 'INCORRECT' && <XCircle className="w-12 h-12 text-rose-500" />}
              </div>
              <div className="flex-1 space-y-6">
                <div className="flex justify-between items-start">
                  <h3 className="text-2xl font-black tracking-tight">
                    {result.status === 'CORRECT' ? 'PERFECT SCORE!' : 
                     result.status === 'PARTIAL' ? 'ALMOST THERE' : 'KEEP GOING'}
                  </h3>
                  <button
                    onClick={handleSaveToNote}
                    disabled={isAlreadySaved}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${
                      isAlreadySaved ? 'bg-slate-100 border-slate-200 text-slate-400' : 'bg-white border-rose-200 text-rose-600 hover:bg-rose-600 hover:text-white'
                    }`}
                  >
                    {isAlreadySaved ? 'Saved to Note' : 'Add to Mistakes'}
                  </button>
                </div>
                
                <p className="text-lg leading-relaxed font-medium">
                  <RichTextWithTerms text={result.feedback} glossary={glossary} />
                </p>

                <div className="pt-6 border-t border-current/10 space-y-4">
                  <button 
                    onClick={() => setShowExpected(!showExpected)}
                    className="text-xs font-black uppercase tracking-widest opacity-60 hover:opacity-100"
                  >
                    {showExpected ? '- Hide Solution' : '+ View Solution'}
                  </button>
                  {showExpected && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-white/40 p-6 rounded-3xl text-sm font-bold">
                       <RichTextWithTerms text={currentQuestion.expectedAnswer} glossary={glossary} />
                    </motion.div>
                  )}
                </div>

                <div className="flex gap-4 pt-6">
                  <button onClick={handleRetry} className="px-6 py-3 bg-white/50 hover:bg-white rounded-2xl text-xs font-black uppercase tracking-widest transition-colors">Retry</button>
                  <button onClick={handleNext} className="flex-1 px-6 py-3 bg-slate-900 text-white rounded-2xl text-xs font-black uppercase tracking-widest transition-colors shadow-lg shadow-slate-200 flex items-center justify-center gap-2">
                    Next Question <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function FilterButton({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-black uppercase tracking-widest transition-all ${
        active 
          ? 'bg-white text-indigo-600 shadow-sm shadow-indigo-100' 
          : 'text-slate-400 hover:text-slate-600 hover:bg-white/30'
      }`}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function ActionButton({ active, onClick, icon, color }: any) {
  const colors: any = {
    amber: active ? 'bg-amber-100 text-amber-600 border-amber-200' : 'bg-slate-50 text-slate-400 border-slate-100 hover:border-amber-200 hover:text-amber-500',
    emerald: active ? 'bg-emerald-100 text-emerald-600 border-emerald-200' : 'bg-slate-50 text-slate-400 border-slate-100 hover:border-emerald-200 hover:text-emerald-500',
    indigo: active ? 'bg-indigo-100 text-indigo-600 border-indigo-200' : 'bg-slate-50 text-slate-400 border-slate-100 hover:border-indigo-200 hover:text-indigo-500'
  };
  return (
    <motion.button
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`p-4 rounded-3xl border-2 transition-all ${colors[color]}`}
    >
      {icon}
    </motion.button>
  );
}
