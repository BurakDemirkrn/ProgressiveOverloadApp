export const API_BASE_URL = 'https://progressiveoverloadapp.onrender.com';

if (!API_BASE_URL.startsWith('https://')) {
  throw new Error('API_BASE_URL must use HTTPS');
}

const DEFAULT_TIMEOUT_MS = 60_000;
const CATEGORIES_CACHE_TTL_MS = 15 * 60 * 1000;
const EXERCISES_CACHE_TTL_MS = 5 * 60 * 1000;

let categoriesCache: { data: CategoryItem[]; expiresAt: number } | null = null;
let exercisesCache: { userId: number; data: ExerciseItem[]; expiresAt: number } | null = null;

export function invalidateExerciseCatalogCache(): void {
  exercisesCache = null;
}

function assertPositiveInt(value: number, label: string): number {
  if (!Number.isInteger(value) || value < 1) {
    throw new ApiError(`Invalid ${label}`, { status: 400 });
  }
  return value;
}

function sanitizeServerDetail(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 220);
}

export class ApiError extends Error {
  status: number | null;
  isTimeout: boolean;
  isNetworkError: boolean;

  constructor(
    message: string,
    options?: { status?: number | null; isTimeout?: boolean; isNetworkError?: boolean }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = options?.status ?? null;
    this.isTimeout = options?.isTimeout ?? false;
    this.isNetworkError = options?.isNetworkError ?? false;
  }
}

export interface HealthCheckResponse {
  status: string;
  message: string;
}

// ---------------------------------------------------------------------------
// Users (Backend returns lowercase column names via psycopg2 RealDictCursor)
// ---------------------------------------------------------------------------
interface RawUserProfile {
  id: number | string;
  firstname: string;
  surname: string;
  birthday: string;
  bodyweight: number | string;
}

export interface UserProfile {
  id: number;
  firstname: string;
  surname: string;
  birthday: string;
  bodyweight: number;
}

export interface UserCreatePayload {
  first_name: string;
  surname: string;
  birthday: string;
  body_weight: number;
}

export interface UserUpdatePayload {
  first_name?: string;
  surname?: string;
  birthday?: string;
  body_weight?: number;
}

// ---------------------------------------------------------------------------
// Categories & Exercises
// ---------------------------------------------------------------------------
interface RawCategoryItem {
  main_id: number | string;
  maincategoryname: string;
  sub_id: number | string;
  subcategoryname: string;
}

export interface CategoryItem {
  main_id: number;
  maincategoryname: string;
  sub_id: number;
  subcategoryname: string;
}

interface RawExerciseItem {
  id: number | string;
  categoryid: number | string;
  exercisesname: string;
  is_custom: boolean;
  subcategoryname?: string;
  maincategoryid?: number | string;
  userid?: number | string | null;
}

export interface ExerciseItem {
  id: number;
  categoryid: number;
  exercisesname: string;
  is_custom: boolean;
  subcategoryname: string;
  maincategoryid: number;
}

export interface ExerciseCreatePayload {
  user_id: number;
  category_id: number;
  exercise_name: string;
}

export interface ExerciseUpdatePayload {
  user_id: number;
  exercise_name?: string;
  category_id?: number;
}

export interface ExerciseDeleteResponse {
  deleted_exercise_id: number;
  removed_from_templates: number;
}

// ---------------------------------------------------------------------------
// Workout Templates
// ---------------------------------------------------------------------------
interface RawTemplateExerciseItem {
  id: number | string;
  exercisesid: number | string;
  exercisesname: string;
  is_custom: boolean;
  subcategoryname: string;
  exercisesorder: number | string;
  defaultsets: number | string;
  defaultminrep: number | string;
  defaultmaxrep: number | string;
}

export interface TemplateExerciseItem {
  id: number;
  exercisesid: number;
  exercisesname: string;
  is_custom: boolean;
  subcategoryname: string;
  exercisesorder: number;
  defaultsets: number;
  defaultminrep: number;
  defaultmaxrep: number;
}

interface RawWorkoutTemplate {
  id: number | string;
  userid: number | string;
  templatename: string;
  exercises?: RawTemplateExerciseItem[];
}

export interface WorkoutTemplate {
  id: number;
  userid: number;
  templatename: string;
  exercises: TemplateExerciseItem[];
}

export interface TemplateExerciseCreatePayload {
  exercise_id: number;
  exercises_order: number;
  default_sets: number;
  default_min_rep: number;
  default_max_rep: number;
}

export interface TemplateExerciseUpdatePayload {
  exercises_order?: number;
  default_sets?: number;
  default_min_rep?: number;
  default_max_rep?: number;
}

export interface WorkoutTemplateCreatePayload {
  user_id: number;
  template_name: string;
  exercises: TemplateExerciseCreatePayload[];
}

interface RawTemplateExerciseRecord {
  id: number | string;
  workouttemplateid: number | string;
  exercisesid: number | string;
  exercisesorder: number | string;
  defaultsets: number | string;
  defaultminrep: number | string;
  defaultmaxrep: number | string;
}

export interface TemplateExerciseRecord {
  id: number;
  workouttemplateid: number;
  exercisesid: number;
  exercisesorder: number;
  defaultsets: number;
  defaultminrep: number;
  defaultmaxrep: number;
}

// ---------------------------------------------------------------------------
// Workouts & Set Logs (Progressive Overload Engine)
// ---------------------------------------------------------------------------
interface RawWorkoutRecord {
  id: number | string;
  usersid?: number | string;
  workoutname: string;
  workoutdate: string;
}

export interface WorkoutRecord {
  id: number;
  usersid: number;
  workoutname: string;
  workoutdate: string;
}

interface RawLastLogSummary {
  id?: number | string;
  workoutid?: number | string;
  setno?: number | string;
  weight: number | string;
  reprangemin?: number | string;
  reprangemax?: number | string;
  rep: number | string;
  rir: number | string;
  progress: string | null;
  workoutdate: string;
}

export interface LastLogSummary {
  weight: number;
  rep: number;
  rir: number;
  progress: string | null;
  workoutdate: string;
}

interface RawStartedTemplateExercise {
  template_exercise_id: number | string;
  exercisesid: number | string;
  exercisesname: string;
  is_custom: boolean;
  subcategoryname: string;
  exercisesorder: number | string;
  defaultsets: number | string;
  defaultminrep: number | string;
  defaultmaxrep: number | string;
  last_log: RawLastLogSummary | null;
}

export interface StartedTemplateExercise {
  template_exercise_id: number | null;
  exercisesid: number;
  exercisesname: string;
  is_custom: boolean;
  subcategoryname: string;
  exercisesorder: number;
  defaultsets: number;
  defaultminrep: number;
  defaultmaxrep: number;
  last_log: LastLogSummary | null;
}

export interface StartedWorkoutSession {
  workout: WorkoutRecord;
  exercises: StartedTemplateExercise[];
}

export type OverloadPlanStatus =
  | 'super_progress'
  | 'progress'
  | 'rep_progress'
  | 'consolidate'
  | 'maintain'
  | 'deload';

export interface OverloadPlanStep {
  weight: number;
  min_rep: number;
  max_rep: number;
  message: string;
}

export interface NextSetPlan {
  status: OverloadPlanStatus;
  primary_plan: OverloadPlanStep;
  alternative_plan?: OverloadPlanStep;
}

interface RawSetLogRecord {
  id: number | string;
  workoutid: number | string;
  exercisesid: number | string;
  setno: number | string;
  weight: number | string;
  reprangemin: number | string;
  reprangemax: number | string;
  rep: number | string;
  rir: number | string;
  progress: string | null;
}

export interface SetLogRecord {
  id: number;
  workoutid: number;
  exercisesid: number;
  setno: number;
  weight: number;
  reprangemin: number;
  reprangemax: number;
  rep: number;
  rir: number;
  progress: string | null;
}

export interface LogCreatePayload {
  workout_id: number;
  exercise_id: number;
  set_no: number;
  weight: number;
  rep: number;
  rep_range_min: number;
  rep_range_max: number;
  rir: number;
}

export interface LogUpdatePayload {
  set_no?: number;
  weight?: number;
  rep?: number;
  rep_range_min?: number;
  rep_range_max?: number;
  rir?: number;
}

export interface LogMutationResponse {
  log: SetLogRecord;
  next_set_plan: NextSetPlan;
}

interface RawWorkoutLogDetail extends RawSetLogRecord {
  exercisesname: string;
}

export interface WorkoutLogDetail extends SetLogRecord {
  exercisesname: string;
}

interface RawExerciseHistoryItem {
  id: number | string;
  workoutid: number | string;
  workoutname: string;
  workoutdate: string;
  setno: number | string;
  weight: number | string;
  reprangemin: number | string;
  reprangemax: number | string;
  rep: number | string;
  rir: number | string;
  progress: string | null;
}

export interface ExerciseHistoryItem {
  id: number;
  workoutid: number;
  workoutname: string;
  workoutdate: string;
  setno: number;
  weight: number;
  reprangemin: number;
  reprangemax: number;
  rep: number;
  rir: number;
  progress: string | null;
}

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------
function normalizeUserProfile(raw: RawUserProfile): UserProfile {
  return {
    id: Number(raw.id),
    firstname: String(raw.firstname ?? ''),
    surname: String(raw.surname ?? ''),
    birthday: String(raw.birthday ?? '').slice(0, 10),
    bodyweight: Number(raw.bodyweight),
  };
}

function normalizeCategory(raw: RawCategoryItem): CategoryItem {
  return {
    main_id: Number(raw.main_id),
    maincategoryname: String(raw.maincategoryname ?? ''),
    sub_id: Number(raw.sub_id),
    subcategoryname: String(raw.subcategoryname ?? ''),
  };
}

function normalizeExercise(raw: RawExerciseItem): ExerciseItem {
  return {
    id: Number(raw.id),
    categoryid: Number(raw.categoryid),
    exercisesname: String(raw.exercisesname ?? ''),
    is_custom: Boolean(raw.is_custom),
    subcategoryname: String(raw.subcategoryname ?? ''),
    maincategoryid: Number(raw.maincategoryid ?? 0),
  };
}

function normalizeTemplateExercise(raw: RawTemplateExerciseItem): TemplateExerciseItem {
  return {
    id: Number(raw.id),
    exercisesid: Number(raw.exercisesid),
    exercisesname: String(raw.exercisesname ?? ''),
    is_custom: Boolean(raw.is_custom),
    subcategoryname: String(raw.subcategoryname ?? ''),
    exercisesorder: Number(raw.exercisesorder),
    defaultsets: Number(raw.defaultsets),
    defaultminrep: Number(raw.defaultminrep),
    defaultmaxrep: Number(raw.defaultmaxrep),
  };
}

function normalizeWorkoutTemplate(raw: RawWorkoutTemplate): WorkoutTemplate {
  return {
    id: Number(raw.id),
    userid: Number(raw.userid),
    templatename: String(raw.templatename ?? ''),
    exercises: Array.isArray(raw.exercises)
      ? raw.exercises.map(normalizeTemplateExercise)
      : [],
  };
}

function normalizeTemplateExerciseRecord(
  raw: RawTemplateExerciseRecord
): TemplateExerciseRecord {
  return {
    id: Number(raw.id),
    workouttemplateid: Number(raw.workouttemplateid),
    exercisesid: Number(raw.exercisesid),
    exercisesorder: Number(raw.exercisesorder),
    defaultsets: Number(raw.defaultsets),
    defaultminrep: Number(raw.defaultminrep),
    defaultmaxrep: Number(raw.defaultmaxrep),
  };
}

function normalizeWorkoutRecord(raw: RawWorkoutRecord): WorkoutRecord {
  return {
    id: Number(raw.id),
    usersid: Number(raw.usersid ?? 0),
    workoutname: String(raw.workoutname ?? ''),
    workoutdate: String(raw.workoutdate ?? ''),
  };
}

function normalizeLastLogSummary(
  raw: RawLastLogSummary | null | undefined
): LastLogSummary | null {
  if (!raw || raw.weight === undefined || raw.rep === undefined) {
    return null;
  }
  return {
    weight: Number(raw.weight),
    rep: Number(raw.rep),
    rir: Number(raw.rir ?? 0),
    progress: raw.progress ? String(raw.progress) : null,
    workoutdate: String(raw.workoutdate ?? ''),
  };
}

function normalizeSetLogRecord(raw: RawSetLogRecord): SetLogRecord {
  return {
    id: Number(raw.id),
    workoutid: Number(raw.workoutid),
    exercisesid: Number(raw.exercisesid),
    setno: Number(raw.setno),
    weight: Number(raw.weight),
    reprangemin: Number(raw.reprangemin),
    reprangemax: Number(raw.reprangemax),
    rep: Number(raw.rep),
    rir: Number(raw.rir),
    progress: raw.progress ? String(raw.progress) : null,
  };
}

function normalizeWorkoutLogDetail(raw: RawWorkoutLogDetail): WorkoutLogDetail {
  return {
    ...normalizeSetLogRecord(raw),
    exercisesname: String(raw.exercisesname ?? ''),
  };
}

function normalizeExerciseHistoryItem(
  raw: RawExerciseHistoryItem
): ExerciseHistoryItem {
  return {
    id: Number(raw.id),
    workoutid: Number(raw.workoutid),
    workoutname: String(raw.workoutname ?? ''),
    workoutdate: String(raw.workoutdate ?? ''),
    setno: Number(raw.setno),
    weight: Number(raw.weight),
    reprangemin: Number(raw.reprangemin),
    reprangemax: Number(raw.reprangemax),
    rep: Number(raw.rep),
    rir: Number(raw.rir),
    progress: raw.progress ? String(raw.progress) : null,
  };
}

// ---------------------------------------------------------------------------
// Core HTTP Client
// ---------------------------------------------------------------------------
function extractErrorDetail(payload: unknown): string | null {
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const detail = (payload as { detail?: unknown }).detail;
  if (typeof detail === 'string') {
    return sanitizeServerDetail(detail);
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const first = detail[0] as { msg?: unknown };
    if (typeof first?.msg === 'string') {
      return sanitizeServerDetail(first.msg);
    }
  }
  return null;
}

async function request<T>(
  path: string,
  options?: {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    timeoutMs?: number;
  }
): Promise<T> {
  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (options?.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: options?.method ?? 'GET',
      headers,
      body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });

    const text = await response.text();
    let parsed: unknown = null;
    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const detail = response.status >= 500 ? null : extractErrorDetail(parsed);
      throw new ApiError(detail ?? `HTTP ${response.status}`, {
        status: response.status,
      });
    }

    return parsed as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Request timed out', { isTimeout: true });
    }
    throw new ApiError('Network request failed', { isNetworkError: true });
  } finally {
    clearTimeout(timeoutId);
  }
}

// ---------------------------------------------------------------------------
// 1. System
// ---------------------------------------------------------------------------
export async function wakeUpServer(): Promise<boolean> {
  try {
    const result = await request<HealthCheckResponse>('/', {
      method: 'GET',
      timeoutMs: 65_000,
    });
    return result?.status === 'ok';
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// 2. Users
// ---------------------------------------------------------------------------
export async function createUser(payload: UserCreatePayload): Promise<UserProfile> {
  const raw = await request<RawUserProfile>('/users', {
    method: 'POST',
    body: payload,
  });
  return normalizeUserProfile(raw);
}

export async function getUser(userId: number): Promise<UserProfile> {
  const safeUserId = assertPositiveInt(userId, 'userId');
  const raw = await request<RawUserProfile>(`/users/${safeUserId}`, {
    method: 'GET',
  });
  return normalizeUserProfile(raw);
}

export async function updateUser(
  userId: number,
  payload: UserUpdatePayload
): Promise<UserProfile> {
  const safeUserId = assertPositiveInt(userId, 'userId');
  const raw = await request<RawUserProfile>(`/users/${safeUserId}`, {
    method: 'PATCH',
    body: payload,
  });
  return normalizeUserProfile(raw);
}

// ---------------------------------------------------------------------------
// 3. Categories & Exercises
// ---------------------------------------------------------------------------
export async function getCategories(options?: {
  forceRefresh?: boolean;
}): Promise<CategoryItem[]> {
  if (
    !options?.forceRefresh &&
    categoriesCache &&
    Date.now() < categoriesCache.expiresAt
  ) {
    return categoriesCache.data;
  }
  const raw = await request<RawCategoryItem[]>('/categories', { method: 'GET' });
  const normalized = Array.isArray(raw) ? raw.map(normalizeCategory) : [];
  categoriesCache = {
    data: normalized,
    expiresAt: Date.now() + CATEGORIES_CACHE_TTL_MS,
  };
  return normalized;
}

export async function getExercises(params: {
  userId: number;
  mainCategoryId?: number;
  categoryId?: number;
  search?: string;
  forceRefresh?: boolean;
}): Promise<ExerciseItem[]> {
  const safeUserId = assertPositiveInt(params.userId, 'userId');
  const isUnfilteredFullFetch =
    params.mainCategoryId === undefined &&
    params.categoryId === undefined &&
    (!params.search || !params.search.trim());

  if (
    isUnfilteredFullFetch &&
    !params.forceRefresh &&
    exercisesCache &&
    exercisesCache.userId === safeUserId &&
    Date.now() < exercisesCache.expiresAt
  ) {
    return exercisesCache.data;
  }

  const query = new URLSearchParams();
  query.set('user_id', String(safeUserId));
  if (params.mainCategoryId !== undefined) {
    query.set(
      'main_category_id',
      String(assertPositiveInt(params.mainCategoryId, 'mainCategoryId'))
    );
  }
  if (params.categoryId !== undefined) {
    query.set('category_id', String(assertPositiveInt(params.categoryId, 'categoryId')));
  }
  if (params.search && params.search.trim()) {
    query.set('search', params.search.trim().slice(0, 80));
  }

  const raw = await request<RawExerciseItem[]>(`/exercises?${query.toString()}`, {
    method: 'GET',
  });
  const normalized = Array.isArray(raw) ? raw.map(normalizeExercise) : [];

  if (isUnfilteredFullFetch) {
    exercisesCache = {
      userId: safeUserId,
      data: normalized,
      expiresAt: Date.now() + EXERCISES_CACHE_TTL_MS,
    };
  }

  return normalized;
}

export async function createCustomExercise(
  payload: ExerciseCreatePayload
): Promise<ExerciseItem> {
  assertPositiveInt(payload.user_id, 'user_id');
  assertPositiveInt(payload.category_id, 'category_id');
  const raw = await request<RawExerciseItem>('/exercises', {
    method: 'POST',
    body: payload,
  });
  invalidateExerciseCatalogCache();
  return normalizeExercise(raw);
}

export async function updateCustomExercise(
  exerciseId: number,
  payload: ExerciseUpdatePayload
): Promise<ExerciseItem> {
  const safeExerciseId = assertPositiveInt(exerciseId, 'exerciseId');
  assertPositiveInt(payload.user_id, 'user_id');
  const raw = await request<RawExerciseItem>(`/exercises/${safeExerciseId}`, {
    method: 'PATCH',
    body: payload,
  });
  invalidateExerciseCatalogCache();
  return normalizeExercise(raw);
}

export async function deleteCustomExercise(
  exerciseId: number,
  userId: number
): Promise<ExerciseDeleteResponse> {
  const safeExerciseId = assertPositiveInt(exerciseId, 'exerciseId');
  const safeUserId = assertPositiveInt(userId, 'userId');
  const res = await request<ExerciseDeleteResponse>(
    `/exercises/${safeExerciseId}?user_id=${encodeURIComponent(String(safeUserId))}`,
    { method: 'DELETE' }
  );
  invalidateExerciseCatalogCache();
  return res;
}

// ---------------------------------------------------------------------------
// 4. Workout Templates
// ---------------------------------------------------------------------------
export async function getUserTemplates(userId: number): Promise<WorkoutTemplate[]> {
  const safeUserId = assertPositiveInt(userId, 'userId');
  const raw = await request<RawWorkoutTemplate[]>(`/templates/user/${safeUserId}`, {
    method: 'GET',
  });
  return Array.isArray(raw) ? raw.map(normalizeWorkoutTemplate) : [];
}

export async function getTemplateDetail(templateId: number): Promise<WorkoutTemplate> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const raw = await request<RawWorkoutTemplate>(`/templates/${safeTemplateId}`, {
    method: 'GET',
  });
  return normalizeWorkoutTemplate(raw);
}

export async function createTemplate(
  payload: WorkoutTemplateCreatePayload
): Promise<{ template: { id: number; userid: number; templatename: string }; added_exercises: number }> {
  assertPositiveInt(payload.user_id, 'user_id');
  const raw = await request<{
    template: { id: number | string; userid: number | string; templatename: string };
    added_exercises: number;
  }>('/templates', {
    method: 'POST',
    body: payload,
  });
  return {
    template: {
      id: Number(raw.template.id),
      userid: Number(raw.template.userid),
      templatename: String(raw.template.templatename ?? ''),
    },
    added_exercises: Number(raw.added_exercises ?? 0),
  };
}

export async function updateTemplateName(
  templateId: number,
  templateName: string
): Promise<{ id: number; userid: number; templatename: string }> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const raw = await request<{ id: number | string; userid: number | string; templatename: string }>(
    `/templates/${safeTemplateId}`,
    {
      method: 'PATCH',
      body: { template_name: templateName },
    }
  );
  return {
    id: Number(raw.id),
    userid: Number(raw.userid),
    templatename: String(raw.templatename ?? ''),
  };
}

export async function deleteTemplate(
  templateId: number
): Promise<{ deleted_template_id: number }> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  return request<{ deleted_template_id: number }>(`/templates/${safeTemplateId}`, {
    method: 'DELETE',
  });
}

export async function addExerciseToTemplate(
  templateId: number,
  payload: TemplateExerciseCreatePayload
): Promise<TemplateExerciseRecord> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const raw = await request<RawTemplateExerciseRecord>(
    `/templates/${safeTemplateId}/exercises`,
    {
      method: 'POST',
      body: payload,
    }
  );
  return normalizeTemplateExerciseRecord(raw);
}

export async function updateTemplateExercise(
  templateId: number,
  templateExerciseId: number,
  payload: TemplateExerciseUpdatePayload
): Promise<TemplateExerciseRecord> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const safeTeId = assertPositiveInt(templateExerciseId, 'templateExerciseId');
  const raw = await request<RawTemplateExerciseRecord>(
    `/templates/${safeTemplateId}/exercises/${safeTeId}`,
    {
      method: 'PATCH',
      body: payload,
    }
  );
  return normalizeTemplateExerciseRecord(raw);
}

export async function deleteTemplateExercise(
  templateId: number,
  templateExerciseId: number
): Promise<{ deleted_template_exercise_id: number }> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const safeTeId = assertPositiveInt(templateExerciseId, 'templateExerciseId');
  return request<{ deleted_template_exercise_id: number }>(
    `/templates/${safeTemplateId}/exercises/${safeTeId}`,
    { method: 'DELETE' }
  );
}

export async function reorderTemplateExercises(
  templateId: number,
  orderedTemplateExerciseIds: number[]
): Promise<{ template_id: number; reordered_count: number }> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const safeIds = orderedTemplateExerciseIds.map((id) =>
    assertPositiveInt(id, 'templateExerciseId')
  );
  return request<{ template_id: number; reordered_count: number }>(
    `/templates/${safeTemplateId}/reorder`,
    {
      method: 'PUT',
      body: { ordered_template_exercise_ids: safeIds },
    }
  );
}

// ---------------------------------------------------------------------------
// 5. Workouts & Last Log
// ---------------------------------------------------------------------------
export async function startWorkoutFromTemplate(
  templateId: number
): Promise<StartedWorkoutSession> {
  const safeTemplateId = assertPositiveInt(templateId, 'templateId');
  const raw = await request<{
    workout: RawWorkoutRecord;
    exercises: RawStartedTemplateExercise[];
  }>(`/workouts/from-template/${safeTemplateId}`, {
    method: 'POST',
  });

  return {
    workout: normalizeWorkoutRecord(raw.workout),
    exercises: Array.isArray(raw.exercises)
      ? raw.exercises.map((ex) => ({
          template_exercise_id: Number(ex.template_exercise_id),
          exercisesid: Number(ex.exercisesid),
          exercisesname: String(ex.exercisesname ?? ''),
          is_custom: Boolean(ex.is_custom),
          subcategoryname: String(ex.subcategoryname ?? ''),
          exercisesorder: Number(ex.exercisesorder),
          defaultsets: Number(ex.defaultsets),
          defaultminrep: Number(ex.defaultminrep),
          defaultmaxrep: Number(ex.defaultmaxrep),
          last_log: normalizeLastLogSummary(ex.last_log),
        }))
      : [],
  };
}

export async function deleteWorkout(
  workoutId: number
): Promise<{ deleted_workout_id: number; deleted_logs_count: number }> {
  const safeWorkoutId = assertPositiveInt(workoutId, 'workoutId');
  return request<{ deleted_workout_id: number; deleted_logs_count: number }>(
    `/workouts/${safeWorkoutId}`,
    { method: 'DELETE' }
  );
}

export async function getUserWorkouts(userId: number): Promise<WorkoutRecord[]> {
  const safeUserId = assertPositiveInt(userId, 'userId');
  const raw = await request<RawWorkoutRecord[]>(`/workouts/user/${safeUserId}`, {
    method: 'GET',
  });
  return Array.isArray(raw) ? raw.map(normalizeWorkoutRecord) : [];
}

export async function updateWorkoutName(
  workoutId: number,
  workoutName: string
): Promise<WorkoutRecord> {
  const safeWorkoutId = assertPositiveInt(workoutId, 'workoutId');
  const raw = await request<RawWorkoutRecord>(`/workouts/${safeWorkoutId}`, {
    method: 'PATCH',
    body: { workout_name: workoutName },
  });
  return normalizeWorkoutRecord(raw);
}

export async function getWorkoutLogs(workoutId: number): Promise<WorkoutLogDetail[]> {
  const safeWorkoutId = assertPositiveInt(workoutId, 'workoutId');
  const raw = await request<RawWorkoutLogDetail[]>(`/workouts/${safeWorkoutId}/logs`, {
    method: 'GET',
  });
  return Array.isArray(raw) ? raw.map(normalizeWorkoutLogDetail) : [];
}

export async function getExerciseHistory(
  exerciseId: number,
  userId: number,
  limit = 50
): Promise<ExerciseHistoryItem[]> {
  const safeExerciseId = assertPositiveInt(exerciseId, 'exerciseId');
  const safeUserId = assertPositiveInt(userId, 'userId');
  const safeLimit = Math.min(500, Math.max(1, Math.floor(limit)));
  const raw = await request<RawExerciseHistoryItem[]>(
    `/exercises/${safeExerciseId}/history/${safeUserId}?limit=${encodeURIComponent(String(safeLimit))}`,
    { method: 'GET' }
  );
  return Array.isArray(raw) ? raw.map(normalizeExerciseHistoryItem) : [];
}

export async function getExerciseLastLog(
  exerciseId: number,
  userId: number
): Promise<LastLogSummary | null> {
  const safeExerciseId = assertPositiveInt(exerciseId, 'exerciseId');
  const safeUserId = assertPositiveInt(userId, 'userId');
  const raw = await request<RawLastLogSummary | { message: string }>(
    `/exercises/${safeExerciseId}/last-log/${safeUserId}`,
    { method: 'GET' }
  );
  if (!raw || 'message' in raw) {
    return null;
  }
  return normalizeLastLogSummary(raw);
}

// ---------------------------------------------------------------------------
// 6. Set Logs (Progressive Overload)
// ---------------------------------------------------------------------------
export async function addSetLog(
  payload: LogCreatePayload
): Promise<LogMutationResponse> {
  assertPositiveInt(payload.workout_id, 'workout_id');
  assertPositiveInt(payload.exercise_id, 'exercise_id');
  const raw = await request<{
    log: RawSetLogRecord;
    next_set_plan: NextSetPlan;
  }>('/logs', {
    method: 'POST',
    body: payload,
  });
  return {
    log: normalizeSetLogRecord(raw.log),
    next_set_plan: raw.next_set_plan,
  };
}

export async function updateSetLog(
  logId: number,
  payload: LogUpdatePayload
): Promise<LogMutationResponse> {
  const safeLogId = assertPositiveInt(logId, 'logId');
  const raw = await request<{
    log: RawSetLogRecord;
    next_set_plan: NextSetPlan;
  }>(`/logs/${safeLogId}`, {
    method: 'PATCH',
    body: payload,
  });
  return {
    log: normalizeSetLogRecord(raw.log),
    next_set_plan: raw.next_set_plan,
  };
}

export async function deleteSetLog(
  logId: number
): Promise<{ deleted_log_id: number }> {
  const safeLogId = assertPositiveInt(logId, 'logId');
  return request<{ deleted_log_id: number }>(`/logs/${safeLogId}`, {
    method: 'DELETE',
  });
}
