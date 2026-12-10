import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Language } from '../constants/i18n';
import type { ThemeMode } from '../constants/theme';
import type {
  LastLogSummary,
  NextSetPlan,
  StartedWorkoutSession,
} from '../services/api';

const STORAGE_KEYS = {
  USER_ID: 'user_id',
  THEME: 'theme',
  LANGUAGE: 'language',
  ACTIVE_WORKOUT: 'active_workout_state',
} as const;

export interface PersistedDraftSet {
  key: string;
  logId: number | null;
  setNo: number;
  weight: string;
  rep: string;
  rir: string;
  isDirty: boolean;
  plan: NextSetPlan | null;
}

export interface PersistedExerciseBlock {
  key: string;
  exerciseId: number;
  exerciseName: string;
  subCategoryName: string;
  isCustom: boolean;
  minRep: number;
  maxRep: number;
  lastLog: LastLogSummary | null;
  sets: PersistedDraftSet[];
}

export interface PersistedActiveWorkout {
  session: StartedWorkoutSession;
  startedAt: number;
  blocks: PersistedExerciseBlock[];
}

export async function getStoredUserId(): Promise<number | null> {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.USER_ID);
  if (!value) {
    return null;
  }
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function setStoredUserId(userId: number): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.USER_ID, String(userId));
}

export async function clearStoredUserId(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.USER_ID);
}

export async function getStoredTheme(): Promise<ThemeMode | null> {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.THEME);
  if (value === 'dark' || value === 'light') {
    return value;
  }
  return null;
}

export async function setStoredTheme(theme: ThemeMode): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.THEME, theme);
}

export async function getStoredLanguage(): Promise<Language | null> {
  const value = await AsyncStorage.getItem(STORAGE_KEYS.LANGUAGE);
  if (value === 'tr' || value === 'en') {
    return value;
  }
  return null;
}

export async function setStoredLanguage(language: Language): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.LANGUAGE, language);
}

export async function getStoredActiveWorkout(): Promise<PersistedActiveWorkout | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_WORKOUT);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as PersistedActiveWorkout;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !parsed.session?.workout?.id ||
      typeof parsed.startedAt !== 'number' ||
      !Array.isArray(parsed.blocks)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setStoredActiveWorkout(
  state: PersistedActiveWorkout
): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEYS.ACTIVE_WORKOUT, JSON.stringify(state));
}

export async function clearStoredActiveWorkout(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.ACTIVE_WORKOUT);
}
