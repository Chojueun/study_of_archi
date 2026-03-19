import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, XCircle, AlertCircle, ChevronRight, RefreshCw, Send, Star, Image as ImageIcon, Bookmark, BookmarkCheck, BookmarkPlus, Filter, Search } from 'lucide-react';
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
  jumpQuestionId: string | number | null;
  onConsumedJump: () => void;
}

export default function StudyTab({ toc, questions, glossary, onAddNote, savedNotes, starredQuestionIds, onToggleStarred, jumpQuestionId, onConsumedJump }: StudyTabProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedVolume, setSelectedVolume] = useState<TocVolume | 'all'>('all');
  const [selectedChapter, setSelectedChapter] = useState<string>('all');
  const [minFrequency, setMinFrequency] = useState<number>(1);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [onlyStarred, setOnlyStarred] = useState<boolean>(false);
  const [onlyIncorrect, setOnlyIncorrect] = useState<boolean>(false);
  
  const filteredQuestions = useMemo(() => {
    const s = searchTerm.trim().toLowerCase();
    return questions.filter(q => {
      const byCategory = selectedCategory === 'all' || q.category === selectedCategory;
      const byFreq = q.frequency >= minFrequency;
      const byVolume = selectedVolume === 'all' || q.volume === selectedVolume;
      const byChapter = selectedChapter === 'all' || q.chapter === selectedChapter;
      const byStarred = !onlyStarred || starredQuestionIds.includes(q.id);
      const byIncorrect = !onlyIncorrect || savedNotes.some(n => n.questionId === q.id);
      const bySearch =
        !s ||
        q.question.toLowerCase().includes(s) ||
        q.expectedAnswer.toLowerCase().includes(s) ||
        (q.keywordsRequired ?? []).some(k => k.toLowerCase().includes(s)) ||
        (q.keywordsOptional ?? []).some(k => k.toLowerCase().includes(s)) ||
        (q.keywords ?? []).some(k => k.toLowerCase().includes(s));

      return byCategory && byFreq && byVolume && byChapter && byStarred && byIncorrect && bySearch;
    });
  }, [questions, selectedCategory, selectedVolume, selectedChapter, minFrequency, searchTerm, onlyStarred, onlyIncorrect, starredQuestionIds, savedNotes]);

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
    <div className="space-y-6">
      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-slate-400" />
          <span className="font-medium text-slate-700">필터:</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="문제/키워드 검색..."
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>

          <select
            value={selectedVolume}
            onChange={(e) => {
              const v = e.target.value as any;
              setSelectedVolume(v);
              setSelectedChapter('all');
            }}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5"
          >
            <option value="all">전체 권(Ⅰ~Ⅹ)</option>
            {volumes.filter(v => v !== 'all').map(v => (
              <option key={v} value={v}>{v}</option>
            ))}
          </select>

          <select
            value={selectedChapter}
            onChange={(e) => setSelectedChapter(e.target.value)}
            disabled={selectedVolume === 'all'}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 disabled:opacity-60"
          >
            <option value="all">전체 챕터</option>
            {chaptersForVolume.filter(c => c !== 'all').map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select 
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5"
          >
            <option value="all">모든 영역</option>
            {categories.filter(c => c !== 'all').map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          
          <select 
            value={minFrequency}
            onChange={(e) => setMinFrequency(Number(e.target.value))}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5"
          >
            <option value={1}>모든 빈출도</option>
            <option value={3}>⭐⭐⭐ 이상</option>
            <option value={4}>⭐⭐⭐⭐ 이상</option>
            <option value={5}>⭐⭐⭐⭐⭐ (핵심)</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyStarred(v => !v)}
            className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
              onlyStarred ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            별표만
          </button>
          <button
            type="button"
            onClick={() => setOnlyIncorrect(v => !v)}
            className={`px-3 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
              onlyIncorrect ? "bg-rose-50 border-rose-200 text-rose-800" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            오답만
          </button>
        </div>
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium text-slate-500 bg-slate-100 px-3 py-1.5 rounded-full">
            {currentIndex + 1} / {filteredQuestions.length}
          </div>
          {filteredQuestions.length > 1 && (
            <button
              onClick={() => {
                const next = Math.floor(Math.random() * filteredQuestions.length);
                setCurrentIndex(next);
                setUserAnswer('');
                setResult(null);
                setShowExpected(false);
                setShowHint(false);
              }}
              className="text-sm font-medium px-3 py-1.5 rounded-lg bg-slate-900 text-white hover:bg-slate-800"
            >
              랜덤 1문제
            </button>
          )}
        </div>
      </div>

      {/* Progress */}
      <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
        <motion.div 
          className="bg-indigo-600 h-full rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${((currentIndex + 1) / filteredQuestions.length) * 100}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>

      {/* Question Card */}
      <motion.div 
        key={currentQuestion.id}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden"
      >
        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap justify-between items-start gap-4 mb-4">
            <div className="flex flex-wrap gap-2 items-center">
              <span className="inline-block px-3 py-1 text-xs font-semibold tracking-wide text-indigo-700 uppercase bg-indigo-50 rounded-full">
                {currentQuestion.category}
              </span>
              {currentQuestion.volume && (
                <span className="inline-block px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 rounded-full border border-slate-200">
                  {currentQuestion.volume}-{currentQuestion.chapter ?? "--"} {currentQuestion.sectionTitle ?? ""}
                </span>
              )}
              <span className="inline-block px-2.5 py-1 text-xs font-semibold text-emerald-700 bg-emerald-50 rounded-full border border-emerald-100">
                {currentQuestion.kind ?? "서술"}
              </span>
            </div>
            <div className="flex text-amber-400">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className={`w-4 h-4 ${i < currentQuestion.frequency ? 'fill-current' : 'text-slate-200'}`} />
              ))}
            </div>
          </div>
          
          <h2 className="text-xl sm:text-2xl font-semibold text-slate-800 leading-snug mb-6">
            {currentQuestion.question}
          </h2>

          <div className="flex justify-end mb-4">
            <button
              type="button"
              onClick={() => onToggleStarred(currentQuestion.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium border transition-colors ${
                isStarred ? "bg-amber-50 border-amber-200 text-amber-800" : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {isStarred ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
              {isStarred ? "별표됨" : "별표"}
            </button>
          </div>

          {(currentQuestion.imageUrl || currentQuestion.keywords) && (
            <div className="mb-6">
              <button 
                onClick={() => setShowHint(!showHint)}
                className="flex items-center gap-2 text-sm font-medium text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
              >
                <ImageIcon className="w-4 h-4" />
                {showHint ? '힌트/자료 숨기기' : '힌트/자료 보기'}
              </button>
              
              <AnimatePresence>
                {showHint && (
                  <motion.div 
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-4 overflow-hidden"
                  >
                    {currentQuestion.imageUrl && (
                      <img 
                        src={currentQuestion.imageUrl} 
                        alt="참고 자료" 
                        className="w-full max-w-md rounded-xl border border-slate-200 mb-4"
                        referrerPolicy="no-referrer"
                      />
                    )}
                    {currentQuestion.keywords && (
                      <div className="flex flex-wrap gap-2">
                        {currentQuestion.keywords.map((kw, i) => (
                          <span key={i} className="px-2.5 py-1 bg-slate-100 text-slate-600 text-xs font-medium rounded-md border border-slate-200">
                            #{kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <div className="space-y-4">
            {currentQuestion.kind === "단답" && currentQuestion.question.includes("(") ? (
              <div className="p-6 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                <p className="text-sm font-medium text-slate-500 mb-2">빈칸에 알맞은 답을 입력하세요:</p>
                <div className="text-slate-800 leading-relaxed text-lg">
                  {currentQuestion.question.split(/(\(\d+\))/g).map((part, i) => {
                    const match = part.match(/\((\d+)\)/);
                    if (match) {
                      const num = match[1];
                      // userAnswer를 "정답1; 정답2" 식으로 관리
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
                          placeholder={`(${num})`}
                          className="mx-1 px-2 py-1 w-24 border-b-2 border-indigo-300 focus:border-indigo-600 bg-transparent outline-none text-center font-bold text-indigo-700"
                        />
                      );
                    }
                    return <span key={i}>{part}</span>;
                  })}
                </div>
              </div>
            ) : (
              <>
                {(currentQuestion.kind === "분류" || currentQuestion.kind === "순서" || currentQuestion.kind === "나열") && currentQuestion.options && (
                  <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-200 rounded-t-xl border-b-0">
                    <span className="text-xs font-bold text-slate-400 w-full mb-1">보기 (클릭하여 입력):</span>
                    {currentQuestion.options.map((opt, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          const separator = (currentQuestion.kind === "순서") ? " -> " : "; ";
                          setUserAnswer(prev => prev ? `${prev}${separator}${opt}` : opt);
                        }}
                        className="px-2 py-1 bg-white border border-slate-200 rounded text-xs font-medium hover:bg-indigo-50 hover:border-indigo-200 transition-colors"
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}
                <textarea
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  disabled={isEvaluating || result !== null}
                  placeholder={
                    currentQuestion.kind === "계산"
                      ? "풀이 과정(핵심 식)과 최종 답을 작성해주세요."
                      : currentQuestion.kind === "순서"
                        ? "시공 순서를 입력하세요. (보기 클릭 또는 직접 입력)"
                        : currentQuestion.kind === "분류"
                          ? "항목을 구분하여 작성하세요. (예: 공통가설: A, B; 직접가설: C, D)"
                          : "답안을 작성해주세요. (핵심 키워드 위주로 작성해도 문맥을 파악합니다)"
                  }
                  className={`w-full min-h-[160px] p-4 text-slate-700 bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all resize-y disabled:opacity-60 disabled:cursor-not-allowed ${
                    (currentQuestion.kind === "분류" || currentQuestion.kind === "순서") && currentQuestion.options ? "rounded-b-xl" : "rounded-xl"
                  }`}
                />
              </>
            )}

            {currentQuestion.kind === "계산" && (currentQuestion.formulaExpected || currentQuestion.units) && (
              <div className="text-xs text-slate-500 bg-slate-100 border border-slate-200 rounded-xl p-3">
                {currentQuestion.formulaExpected && (
                  <div className="mb-1">
                    <span className="font-semibold text-slate-600">기대 식:</span> {currentQuestion.formulaExpected}
                  </div>
                )}
                {currentQuestion.units && (
                  <div>
                    <span className="font-semibold text-slate-600">단위:</span> {currentQuestion.units}
                  </div>
                )}
              </div>
            )}
            
            {!result && (
              <div className="flex justify-end">
                <button
                  onClick={handleSubmit}
                  disabled={isEvaluating || !userAnswer.trim()}
                  className="flex items-center gap-2 px-6 py-3 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-100 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isEvaluating ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>채점 중...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-5 h-5" />
                      <span>답안 제출</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.div>

      {/* Result Area */}
      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, height: 0, y: 20 }}
            animate={{ opacity: 1, height: 'auto', y: 0 }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className={`p-6 sm:p-8 rounded-2xl border mb-6 ${
              result.status === 'CORRECT' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
              result.status === 'PARTIAL' ? 'bg-amber-50 border-amber-200 text-amber-800' :
              'bg-rose-50 border-rose-200 text-rose-800'
            }`}>
              <div className="flex items-start gap-4 mb-4">
                <div className="mt-1">
                  {result.status === 'CORRECT' && <CheckCircle className="w-6 h-6 text-emerald-500" />}
                  {result.status === 'PARTIAL' && <AlertCircle className="w-6 h-6 text-amber-500" />}
                  {result.status === 'INCORRECT' && <XCircle className="w-6 h-6 text-rose-500" />}
                </div>
                <div className="flex-1">
                  <div className="flex justify-between items-start gap-4">
                    <h3 className="text-lg font-bold mb-2">
                      {result.status === 'CORRECT' ? '정답입니다!' :
                       result.status === 'PARTIAL' ? '부분 점수 (보완 필요)' : '오답입니다'}
                    </h3>
                    
                    {(result.status === 'INCORRECT' || result.status === 'PARTIAL') && (
                      <button
                        onClick={handleSaveToNote}
                        disabled={isAlreadySaved}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                          isAlreadySaved 
                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed' 
                            : 'bg-white/60 hover:bg-white text-rose-700 shadow-sm border border-rose-200/50'
                        }`}
                      >
                        <BookmarkPlus className="w-4 h-4" />
                        {isAlreadySaved ? '오답노트 저장됨' : '오답노트 추가'}
                      </button>
                    )}
                  </div>
                  <p className="text-sm leading-relaxed opacity-90 whitespace-pre-wrap mt-2">
                    <RichTextWithTerms text={result.feedback} glossary={glossary} className="whitespace-pre-wrap" />
                  </p>
                </div>
              </div>

              <div className="mt-6 pt-6 border-t border-current/10">
                <button 
                  onClick={() => setShowExpected(!showExpected)}
                  className="text-sm font-semibold underline underline-offset-4 opacity-80 hover:opacity-100 transition-opacity"
                >
                  {showExpected ? '모범 답안 숨기기' : '모범 답안 확인하기'}
                </button>
                
                <AnimatePresence>
                  {showExpected && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-4 p-4 bg-white/50 rounded-xl"
                    >
                      <p className="text-sm font-medium opacity-70 mb-1">모범 답안 및 채점 기준:</p>
                      <p className="text-sm font-medium">
                        <RichTextWithTerms text={currentQuestion.expectedAnswer} glossary={glossary} className="whitespace-pre-wrap" />
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex justify-between items-center">
              <button
                onClick={handleRetry}
                className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-200 rounded-xl transition-colors"
              >
                다시 풀기
              </button>
              
              <button
                onClick={handleNext}
                disabled={currentIndex === filteredQuestions.length - 1}
                className="flex items-center gap-2 px-6 py-3 bg-slate-900 text-white font-medium rounded-xl hover:bg-slate-800 focus:ring-4 focus:ring-slate-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>다음 문제</span>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
