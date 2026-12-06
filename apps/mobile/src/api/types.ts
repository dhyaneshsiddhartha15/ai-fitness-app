/** Types mirroring the FitDream API responses (apps/api). */

export const GENDERS = ['male', 'female', 'other'] as const;
export const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
export const DIET_TYPES = ['veg', 'non_veg', 'eggetarian'] as const;
export const GOALS = ['lose_fat', 'build_muscle', 'recomp', 'strength', 'general_fitness'] as const;
export const MODES = ['home', 'gym'] as const;
export const CONDITIONS = [
  'heart_disease',
  'diabetes',
  'pregnancy',
  'eating_disorder',
  'high_blood_pressure',
  'asthma',
  'thyroid',
  'pcos',
  'back_pain',
  'knee_pain',
  'shoulder_pain',
] as const;
export const EQUIPMENT = [
  'bodyweight',
  'dumbbells',
  'barbell',
  'kettlebell',
  'resistance_bands',
  'pullup_bar',
  'bench',
  'cable_machine',
  'leg_press',
  'smith_machine',
  'treadmill',
  'stationary_bike',
  'yoga_mat',
] as const;
export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export const RANGES = ['week', 'month', 'all'] as const;

export type Gender = (typeof GENDERS)[number];
export type Level = (typeof LEVELS)[number];
export type DietType = (typeof DIET_TYPES)[number];
export type Goal = (typeof GOALS)[number];
export type Mode = (typeof MODES)[number];
export type Condition = (typeof CONDITIONS)[number];
export type Equipment = (typeof EQUIPMENT)[number];
export type MealType = (typeof MEALS)[number];
export type Range = (typeof RANGES)[number];
export type Lang = 'en' | 'hi';
export type Bilingual = { en: string; hi: string };

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessExpiresIn: number;
}

export interface HealthFlags {
  minor: boolean;
  seriousConditions: Condition[];
  needsDoctor: boolean;
  /** minor_doctor | consult_doctor */
  warnings: string[];
}

export interface Me {
  id: string;
  email: string;
  name: string;
  language: Lang;
  onboardingComplete: boolean;
  flags: HealthFlags | null;
}

export interface ProfileInput {
  age: number;
  gender: Gender;
  heightCm: number;
  weightKg: number;
  targetWeightKg?: number | null;
  level: Level;
  dietType: DietType;
  conditions: Condition[];
  injuries?: string;
  goal: Goal;
  mode: Mode;
  equipment: Equipment[];
  disclaimerAccepted: boolean;
}

export type Profile = Omit<ProfileInput, 'disclaimerAccepted'> & { disclaimerAcceptedAt?: string };

export interface Exercise {
  name: string;
  equipment: string[];
  sets: number;
  reps: number;
  restSec: number;
  progression: string;
  notes?: string;
}

export interface WorkoutDay {
  dayOfWeek: number;
  focus: string;
  durationMin: number;
  exercises: Exercise[];
}

export interface MealItem {
  food: string;
  quantity: string;
  calories: number;
  proteinG: number;
}

export interface Diet {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  meals: { name: string; time: string; items: MealItem[] }[];
  tips: string[];
}

export interface PlanContent {
  title: string;
  summary: string;
  workoutDaysPerWeek: number;
  restDaysPerWeek: number;
  whyThisSchedule: string;
  realisticExpectation: string;
  weeklyWeightChangeKg: number;
  weekTemplate: WorkoutDay[];
  phases: { name: string; fromWeek: number; toWeek: number; volumeMultiplier: number; notes: string }[];
  diet: Diet;
  roadmap: { month: number; title: string; focus: string; milestones: string[] }[];
  safetyNotes: string[];
}

export interface Plan {
  id: string;
  version: number;
  status: 'active' | 'archived';
  origin: 'generated' | 'adaptive' | 'regenerated';
  durationWeeks: number;
  startDate: string;
  endDate: string;
  content: PlanContent;
  reason: Bilingual | null;
  safetyAdjustments: string[];
  warnings: string[];
  createdAt: string;
}

export interface PlanVersion {
  id: string;
  version: number;
  status: Plan['status'];
  origin: Plan['origin'];
  reason: Bilingual | null;
  createdAt: string;
  durationWeeks: number;
  startDate: string;
  endDate: string;
  calories?: number;
  workoutDaysPerWeek?: number;
  safetyAdjustments: string[];
}

export interface PlanDay {
  date: string;
  week: number;
  dayOfWeek: number;
  isRestDay: boolean;
  phase: string | null;
  workout: WorkoutDay | null;
  done: { workout: boolean; diet: boolean };
}

export interface TodayView extends PlanDay {
  planId: string;
  diet: Diet;
  totalWeeks: number;
}

export interface WeekView {
  planId: string;
  week: number;
  currentWeek: number;
  totalWeeks: number;
  days: PlanDay[];
}

export interface Photo {
  id: string;
  kind: 'physique_current' | 'physique_dream' | 'meal' | 'progress';
  takenOn: string;
  width: number;
  height: number;
  analysis: ProgressComparison | null;
  comparedToPhotoId: string | null;
}

export interface PhysiqueResult {
  currentDescription: string;
  dreamDescription: string;
  musclesToBuild: string[];
  areasToLoseFat: string[];
  timeline: { minWeeks: number; maxWeeks: number };
  geneticsNote: string;
  encouragement: string;
}

export interface PhysiqueAnalysis {
  id: string;
  result: PhysiqueResult;
  currentPhotoId?: string;
  dreamPhotoId?: string;
  safetyAdjustments?: string[];
  createdAt: string;
}

export interface ProgressComparison {
  visibleChanges: string[];
  feedback: string;
  encouragement: string;
  suggestions: string[];
}

export interface FoodItem {
  name: string;
  quantity: string;
  calories: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
}

export interface Macros {
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

export interface FoodAnalysis {
  photoId: string;
  items: Required<FoodItem>[];
  note: string;
  confidence: 'low' | 'medium' | 'high';
  totals: Macros;
}

export interface FoodLog extends Macros {
  id: string;
  _id: string;
  date: string;
  meal: MealType;
  source: 'photo' | 'barcode' | 'manual';
  items: Required<FoodItem>[];
  note: string;
  photoId: string | null;
  photoUrl: string | null;
  barcode: string | null;
  createdAt: string;
}

export interface FoodDay {
  date: string;
  logs: FoodLog[];
  totals: Macros;
  target: Macros;
}

export interface FoodDiary {
  from: string;
  to: string;
  days: { date: string; calories: number; proteinG: number; meals: number; photos: number }[];
  target: Macros;
  avgProteinWeek: number;
  loggedDaysWeek: number;
}

export interface BarcodeProduct {
  barcode: string;
  name: string;
  brand: string;
  servingSizeG: number | null;
  per100g: { calories: number; proteinG: number; carbsG: number; fatG: number };
  imageUrl: string | null;
}

export interface WorkoutLog {
  _id: string;
  date: string;
  exerciseName: string;
  targetReps: number;
  targetSets: number;
  sets: { reps: number; weightKg: number }[];
  workingWeightKg: number;
  hitAllTargets: boolean;
}

export interface NextWeight {
  exercise: string;
  weightKg: number;
  increased: boolean;
  addReps: number;
  reason: 'not_enough_history' | 'targets_missed' | 'progress';
}

export type MilestoneType =
  | 'first_workout'
  | 'streak_7'
  | 'streak_30'
  | 'workouts_10'
  | 'workouts_50'
  | 'weight_goal_halfway'
  | 'weight_goal_reached'
  | 'first_progress_photo';

export interface Milestone {
  id: string;
  type: MilestoneType;
  achievedAt: string;
  seen: boolean;
}

export interface WaterDay {
  date: string;
  totalMl: number;
  entries: number;
  targetMl: number;
}

export interface WeightEntry {
  date: string;
  weightKg: number;
  waistCm: number | null;
  chestCm?: number | null;
  armCm?: number | null;
}

export interface Overview {
  range: Range;
  from: string;
  to: string;
  nutrition: {
    series: { date: string; calories: number; proteinG: number }[];
    avgCalories: number;
    avgProtein: number;
    loggedDays: number;
    target: Macros;
    lowProteinDays: string[];
  };
  workouts: {
    planned: number;
    completed: number;
    consistencyPct: number;
    volume: { date: string; volumeKg: number; exercises: number }[];
  };
  weight: { series: WeightEntry[]; first: number | null; last: number | null; change: number | null };
  water: { series: { date: string; ml: number }[]; avgMl: number; targetMl: number };
  sleep: { series: { date: string; hours: number; quality: number }[]; avgHours: number; targetHours: number };
  streaks: { current: number; longest: number };
  newMilestones: MilestoneType[];
}

export interface ProteinWeek {
  from: string;
  to: string;
  targetG: number;
  avgG: number;
  days: { date: string; proteinG: number; pct: number; below80: boolean }[];
}

export interface WeeklySummary {
  weekStart: string;
  text: string;
  stats: Record<string, number>;
  createdAt: string;
}

export interface CoachMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface Reminders {
  enabled: boolean;
  workoutTime: string;
  mealTimes: string[];
  waterEnabled: boolean;
  waterIntervalMin: number;
  waterStart: string;
  waterEnd: string;
  weighInEnabled: boolean;
  weighInDay: number;
  weighInTime: string;
}

export type AdaptiveResult =
  | { action: 'none'; why: 'cooldown' | 'on_track' }
  | { action: 'adapt'; codes: string[]; reason: Bilingual };
