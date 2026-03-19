import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { glossaryData } from "../data/glossary";
import { sampleQuestions } from "../data/questions";
import { tocData } from "../data/toc";
import { GlossaryItem, IncorrectNote, Question, StudyNote, TocNode, UserState } from "../types";
import { loadAppDataCache, saveAppDataCache, syncApi } from "../services/sync";

export interface AppDataState {
  toc: TocNode[];
  questions: Question[];
  glossary: GlossaryItem[];
  studyNotes: StudyNote[];
  incorrectNotes: IncorrectNote[];
  setIncorrectNotes: (notes: IncorrectNote[]) => void;
  starredQuestionIds: Array<string | number>;
  toggleStarred: (questionId: string | number) => void;
  masteredQuestionIds: Array<string | number>;
  toggleMastered: (questionId: string | number) => void;
  isSyncEnabled: boolean;
  lastSyncAt?: string;
  lastSyncSource?: "googleSheet" | "appsScript" | "cache" | "sample";
  lastSyncError?: string;
  syncNow: () => Promise<void>;
}

const AppDataContext = createContext<AppDataState | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [toc, setToc] = useState<TocNode[]>(tocData);
  const [questions, setQuestions] = useState<Question[]>(sampleQuestions);
  const [glossary, setGlossary] = useState<GlossaryItem[]>(glossaryData);
  const [studyNotes, setStudyNotes] = useState<StudyNote[]>([]);
  const [incorrectNotes, setIncorrectNotesState] = useState<IncorrectNote[]>([]);
  const [starredQuestionIds, setStarredQuestionIds] = useState<Array<string | number>>([]);
  const [masteredQuestionIds, setMasteredQuestionIds] = useState<Array<string | number>>([]);
  const [lastSyncAt, setLastSyncAt] = useState<string | undefined>(undefined);
  const [lastSyncSource, setLastSyncSource] = useState<AppDataState["lastSyncSource"]>("sample");
  const [lastSyncError, setLastSyncError] = useState<string | undefined>(undefined);
  const [userStateUpdatedAt, setUserStateUpdatedAt] = useState<string>(() => {
    return localStorage.getItem("userStateUpdatedAt") || new Date(0).toISOString();
  });

  const isSyncEnabled = useMemo(() => {
    return Boolean((import.meta as any).env?.VITE_SYNC_API_BASE || (import.meta as any).env?.VITE_GOOGLE_SHEET);
  }, []);

  // 오답노트(로컬) 로드
  useEffect(() => {
    const saved = localStorage.getItem("incorrectNotes");
    if (saved) {
      try {
        setIncorrectNotesState(JSON.parse(saved));
      } catch {}
    }
  }, []);

  // 별표(로컬) 로드
  useEffect(() => {
    const saved = localStorage.getItem("starredQuestionIds");
    if (saved) {
      try {
        setStarredQuestionIds(JSON.parse(saved));
      } catch {}
    }
  }, []);

  // 마스터(로컬) 로드
  useEffect(() => {
    const saved = localStorage.getItem("masteredQuestionIds");
    if (saved) {
      try {
        setMasteredQuestionIds(JSON.parse(saved));
      } catch {}
    }
  }, []);

  // 캐시 로드(질문/용어/목차/학습노트)
  useEffect(() => {
    const cached = loadAppDataCache();
    if (!cached) return;
    if (cached.toc?.length) setToc(cached.toc);
    if (cached.questions?.length) setQuestions(cached.questions);
    if (cached.glossary?.length) setGlossary(cached.glossary);
    if (cached.studyNotes?.length) setStudyNotes(cached.studyNotes);
    if (cached.updatedAt) setLastSyncAt(cached.updatedAt);
    setLastSyncSource("cache");
  }, []);

  const setIncorrectNotes = (notes: IncorrectNote[]) => {
    setIncorrectNotesState(notes);
    localStorage.setItem("incorrectNotes", JSON.stringify(notes));
    // 기기 동기화: Apps Script userState로 저장(토큰 설정 시)
    if ((import.meta as any).env?.VITE_SYNC_API_BASE && navigator.onLine) {
      const userId = ((import.meta as any).env?.VITE_USER_ID as string | undefined) || "default";
      const updatedAt = new Date().toISOString();
      setUserStateUpdatedAt(updatedAt);
      localStorage.setItem("userStateUpdatedAt", updatedAt);
      syncApi.pushUserState({ userId, starredQuestionIds, masteredQuestionIds, incorrectNotes: notes }).catch(() => {});
    }
  };

  const toggleStarred = (questionId: string | number) => {
    setStarredQuestionIds(prev => {
      const next = prev.includes(questionId) ? prev.filter(id => id !== questionId) : [questionId, ...prev];
      localStorage.setItem("starredQuestionIds", JSON.stringify(next));
      // 기기 동기화
      if ((import.meta as any).env?.VITE_SYNC_API_BASE && navigator.onLine) {
         const userId = ((import.meta as any).env?.VITE_USER_ID as string | undefined) || "default";
         syncApi.pushUserState({ userId, starredQuestionIds: next, masteredQuestionIds, incorrectNotes }).catch(() => {});
      }
      return next;
    });
  };

  const toggleMastered = (questionId: string | number) => {
    setMasteredQuestionIds(prev => {
      const next = prev.includes(questionId) ? prev.filter(id => id !== questionId) : [questionId, ...prev];
      localStorage.setItem("masteredQuestionIds", JSON.stringify(next));
      // 기기 동기화
      if ((import.meta as any).env?.VITE_SYNC_API_BASE && navigator.onLine) {
         const userId = ((import.meta as any).env?.VITE_USER_ID as string | undefined) || "default";
         syncApi.pushUserState({ userId, starredQuestionIds, masteredQuestionIds: next, incorrectNotes }).catch(() => {});
      }
      return next;
    });
  };

  const syncNow = async () => {
    if (!isSyncEnabled) return;
    setLastSyncError(undefined);
    let bundle: any = null;
    try {
      bundle = await syncApi.pullBundle();
    } catch (e: any) {
      const msg = e?.message ? String(e.message) : "동기화에 실패했습니다.";
      setLastSyncError(msg);
      return;
    }
    if (!bundle) {
      setLastSyncError("동기화 설정이 없거나, 데이터를 가져오지 못했습니다.");
      return;
    }

    if (bundle.toc) setToc(bundle.toc);
    if (bundle.questions) setQuestions(bundle.questions);
    if (bundle.glossary) setGlossary(bundle.glossary);
    if (bundle.studyNotes) setStudyNotes(bundle.studyNotes);
    // userState(별표/오답)도 함께 pull (Apps Script 토큰이 있으면)
    const remoteUserState = await syncApi.pullUserState().catch(() => null);
    if (remoteUserState) {
      // MVP 충돌 정책: remote updatedAt이 더 최신이면 remote를 채택, 아니면 local 유지
      const local: UserState = {
        userId: remoteUserState.userId,
        starredQuestionIds,
        masteredQuestionIds,
        incorrectNotes,
        updatedAt: userStateUpdatedAt,
      };
      const remoteTime = new Date(remoteUserState.updatedAt).getTime();
      const localTime = new Date(local.updatedAt).getTime();
      if (remoteTime >= localTime) {
        setStarredQuestionIds(remoteUserState.starredQuestionIds || []);
        setMasteredQuestionIds(remoteUserState.masteredQuestionIds || []); // Populate masteredQuestionIds
        setIncorrectNotesState(remoteUserState.incorrectNotes || []);
        localStorage.setItem("starredQuestionIds", JSON.stringify(remoteUserState.starredQuestionIds || []));
        localStorage.setItem("masteredQuestionIds", JSON.stringify(remoteUserState.masteredQuestionIds || [])); // Save to local storage
        localStorage.setItem("incorrectNotes", JSON.stringify(remoteUserState.incorrectNotes || []));
        setUserStateUpdatedAt(remoteUserState.updatedAt);
        localStorage.setItem("userStateUpdatedAt", remoteUserState.updatedAt);
      }
    }

    saveAppDataCache({
      toc: bundle.toc ?? toc,
      questions: bundle.questions ?? questions,
      glossary: bundle.glossary ?? glossary,
      studyNotes: bundle.studyNotes ?? studyNotes,
    });
    setLastSyncAt(new Date().toISOString());
    setLastSyncSource(bundle.__source === "googleSheet" ? "googleSheet" : bundle.__source === "appsScript" ? "appsScript" : undefined);
  };

  // 앱 시작 시 1회 동기화 시도(캐시가 있더라도 최신화)
  useEffect(() => {
    if (!isSyncEnabled) return;
    if (!navigator.onLine) return;
    syncNow().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSyncEnabled]);

  const value: AppDataState = {
    toc,
    questions,
    glossary,
    studyNotes,
    incorrectNotes,
    setIncorrectNotes,
    starredQuestionIds,
    toggleStarred,
    masteredQuestionIds, // Expose masteredQuestionIds
    toggleMastered,     // Expose toggleMastered
    isSyncEnabled,
    lastSyncAt,
    lastSyncSource,
    lastSyncError,
    syncNow,
  };

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataState {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used within AppDataProvider");
  return ctx;
}

