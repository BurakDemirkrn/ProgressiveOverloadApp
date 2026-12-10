import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { TRANSLATIONS, type Language, type Translations } from '../constants/i18n';
import { THEMES, type ThemeColors, type ThemeMode } from '../constants/theme';
import {
  ApiError,
  getUser,
  wakeUpServer,
  type StartedTemplateExercise,
  type StartedWorkoutSession,
  type UserProfile,
} from '../services/api';
import {
  clearStoredActiveWorkout,
  clearStoredUserId,
  getStoredActiveWorkout,
  getStoredLanguage,
  getStoredTheme,
  getStoredUserId,
  setStoredActiveWorkout,
  setStoredLanguage,
  setStoredTheme,
  setStoredUserId,
  type PersistedActiveWorkout,
  type PersistedExerciseBlock,
} from '../services/storage';

let initSeq = 0;
function makeInitKey(prefix: string): string {
  initSeq += 1;
  return `${prefix}-${Date.now()}-${initSeq}`;
}

export function buildInitialExerciseBlocks(
  exercises: StartedTemplateExercise[]
): PersistedExerciseBlock[] {
  return exercises.map((ex) => {
    const count = Math.max(1, ex.defaultsets || 3);
    const defaultWeight = ex.last_log ? String(ex.last_log.weight) : '';
    return {
      key: makeInitKey('ex'),
      exerciseId: ex.exercisesid,
      exerciseName: ex.exercisesname,
      subCategoryName: ex.subcategoryname,
      isCustom: ex.is_custom,
      minRep: Math.max(1, ex.defaultminrep || 8),
      maxRep: Math.max(1, ex.defaultmaxrep || 12),
      lastLog: ex.last_log,
      sets: Array.from({ length: count }, (_, idx) => ({
        key: makeInitKey('set'),
        logId: null,
        setNo: idx + 1,
        weight: idx === 0 ? defaultWeight : '',
        rep: '',
        rir: '',
        isDirty: false,
        plan: null,
      })),
    };
  });
}

interface AppContextValue {
  isHydrated: boolean;
  themeMode: ThemeMode;
  colors: ThemeColors;
  language: Language;
  t: Translations;
  userId: number | null;
  userProfile: UserProfile | null;
  serverAwake: boolean;
  activeWorkoutState: PersistedActiveWorkout | null;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  toggleTheme: () => Promise<void>;
  setLanguage: (lang: Language) => Promise<void>;
  toggleLanguage: () => Promise<void>;
  saveUserSession: (profile: UserProfile) => Promise<void>;
  setUserProfile: (profile: UserProfile | null) => void;
  startActiveWorkout: (session: StartedWorkoutSession) => Promise<void>;
  updateActiveWorkoutBlocks: (
    updater:
      | PersistedExerciseBlock[]
      | ((prev: PersistedExerciseBlock[]) => PersistedExerciseBlock[])
  ) => void;
  clearActiveWorkout: () => Promise<void>;
  refreshUserProfile: () => Promise<UserProfile | null>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isHydrated, setIsHydrated] = useState(false);
  const [themeMode, setThemeModeState] = useState<ThemeMode>('dark');
  const [language, setLanguageState] = useState<Language>('tr');
  const [userId, setUserId] = useState<number | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [serverAwake, setServerAwake] = useState(false);
  const [activeWorkoutState, setActiveWorkoutState] =
    useState<PersistedActiveWorkout | null>(null);

  useEffect(() => {
    let isMounted = true;

    // Wake up Render free-tier backend in the background on launch
    void wakeUpServer().then((ok) => {
      if (isMounted && ok) {
        setServerAwake(true);
      }
    });

    async function hydrate() {
      try {
        const [storedUserId, storedTheme, storedLanguage, storedWorkout] =
          await Promise.all([
            getStoredUserId(),
            getStoredTheme(),
            getStoredLanguage(),
            getStoredActiveWorkout(),
          ]);

        if (!isMounted) {
          return;
        }

        if (storedUserId !== null) {
          setUserId(storedUserId);
          if (
            storedWorkout &&
            (storedWorkout.session.workout.usersid === 0 ||
              storedWorkout.session.workout.usersid === storedUserId)
          ) {
            setActiveWorkoutState(storedWorkout);
          }

          // Prefetch user profile in background; clear local ID only if backend confirms 404
          void getUser(storedUserId)
            .then((profile) => {
              if (isMounted) {
                setUserProfile(profile);
                setServerAwake(true);
              }
            })
            .catch(async (error: unknown) => {
              if (error instanceof ApiError && error.status === 404) {
                await Promise.all([clearStoredUserId(), clearStoredActiveWorkout()]);
                if (isMounted) {
                  setUserId(null);
                  setUserProfile(null);
                  setActiveWorkoutState(null);
                }
              }
            });
        }
        if (storedTheme) {
          setThemeModeState(storedTheme);
        }
        if (storedLanguage) {
          setLanguageState(storedLanguage);
        }
      } finally {
        if (isMounted) {
          setIsHydrated(true);
        }
      }
    }

    void hydrate();

    return () => {
      isMounted = false;
    };
  }, []);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await setStoredTheme(mode);
  }, []);

  const toggleTheme = useCallback(async () => {
    const next: ThemeMode = themeMode === 'dark' ? 'light' : 'dark';
    await setThemeMode(next);
  }, [themeMode, setThemeMode]);

  const setLanguage = useCallback(async (lang: Language) => {
    setLanguageState(lang);
    await setStoredLanguage(lang);
  }, []);

  const toggleLanguage = useCallback(async () => {
    const next: Language = language === 'tr' ? 'en' : 'tr';
    await setLanguage(next);
  }, [language, setLanguage]);

  const saveUserSession = useCallback(async (profile: UserProfile) => {
    await setStoredUserId(profile.id);
    setUserId(profile.id);
    setUserProfile(profile);
  }, []);

  const startActiveWorkout = useCallback(async (session: StartedWorkoutSession) => {
    const nextState: PersistedActiveWorkout = {
      session,
      startedAt: Date.now(),
      blocks: buildInitialExerciseBlocks(session.exercises),
    };
    setActiveWorkoutState(nextState);
    await setStoredActiveWorkout(nextState);
  }, []);

  const updateActiveWorkoutBlocks = useCallback(
    (
      updater:
        | PersistedExerciseBlock[]
        | ((prev: PersistedExerciseBlock[]) => PersistedExerciseBlock[])
    ) => {
      setActiveWorkoutState((prev) => {
        if (!prev) {
          return prev;
        }
        const nextBlocks =
          typeof updater === 'function' ? updater(prev.blocks) : updater;
        const nextState: PersistedActiveWorkout = {
          ...prev,
          blocks: nextBlocks,
        };
        void setStoredActiveWorkout(nextState);
        return nextState;
      });
    },
    []
  );

  const clearActiveWorkout = useCallback(async () => {
    setActiveWorkoutState(null);
    await clearStoredActiveWorkout();
  }, []);

  const refreshUserProfile = useCallback(async (): Promise<UserProfile | null> => {
    if (userId === null) {
      return null;
    }
    const fetched = await getUser(userId);
    setUserProfile(fetched);
    return fetched;
  }, [userId]);

  const value = useMemo<AppContextValue>(
    () => ({
      isHydrated,
      themeMode,
      colors: THEMES[themeMode],
      language,
      t: TRANSLATIONS[language],
      userId,
      userProfile,
      serverAwake,
      activeWorkoutState,
      setThemeMode,
      toggleTheme,
      setLanguage,
      toggleLanguage,
      saveUserSession,
      setUserProfile,
      startActiveWorkout,
      updateActiveWorkoutBlocks,
      clearActiveWorkout,
      refreshUserProfile,
    }),
    [
      isHydrated,
      themeMode,
      language,
      userId,
      userProfile,
      serverAwake,
      activeWorkoutState,
      setThemeMode,
      toggleTheme,
      setLanguage,
      toggleLanguage,
      saveUserSession,
      startActiveWorkout,
      updateActiveWorkoutBlocks,
      clearActiveWorkout,
      refreshUserProfile,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return context;
}
