// What the cards of the tab Progress draw. Numbers are in the unit that is shown, texts are ready.
import type { Muscle, Tracking } from '../../data/muscles.ts';
import type { Unit } from '../../format/format.ts';
import type { ProgressTime } from '../progressTime.ts';
import type { WorkoutFilter } from '../workoutFilter.ts';

/** In the order of the tab. */
export const SECTIONS = [
  { key: 'workouts', name: 'Workouts', question: 'Am I consistent?' },
  { key: 'volume', name: 'Volume', question: 'Do I do more?' },
  { key: 'strength', name: 'Strength', question: 'Am I getting stronger?' },
  { key: 'records', name: 'Records', question: 'Am I getting stronger?' },
  { key: 'muscles', name: 'Sets per muscle', question: 'Do I train everything?' },
  { key: 'muscle_time', name: 'One muscle over time', question: 'Do I keep it up?' },
  { key: 'changes', name: 'What changed', question: 'What changed?' },
] as const;
export type SectionKey = (typeof SECTIONS)[number]['key'];

/** The large number: "148,200" + "kg", "7 of 11" + "muscles", "1:15" without a unit. */
export interface BigNumber { value: string; unit?: string; spoken: string }

/** What a card shows at rest, or for one chosen bar or row. see: what "See workouts" opens, null = no button. */
export interface Reading { number: BigNumber; detail: string | null; see: WorkoutFilter | null }

/** One week or month. Its `detail` is the title, "Week of 14 Dec 2026" or "This week so far". */
export interface SectionPoint extends Reading {
  /** First day of the week or month with its kind: a choice outlives a change of the time. */
  key: string;
  /** Below the bar: "14 Dec", "Dec". */
  label: string;
  detail: string;
  /** "Week of 14 Dec 2026, 3 workouts" */
  spoken: string;
  /** null only in Strength: a gap, never 0. */
  value: number | null;
  running: boolean;
}

export interface Range { min: number; max: number }
/** Too little to show: only the title and this text. */
export interface EmptySection { state: 'empty'; text: string }

/** `number`, `detail` and `see` of a section are those at rest. */
interface OverTime extends Reading {
  state: 'ready';
  points: SectionPoint[];
  /** The dashed line. null with fewer than 2 full weeks or months. */
  average: number | null;
  /** Of all points, not rounded. */
  total: number;
}
/** note: "4 weeks in a row with 3 workouts" */
export interface WorkoutsSection extends OverTime { goal: number | null; note: string | null }
export type VolumeSection = OverTime;

/** What the numbers of an exercise are. `axisText` in texts.ts writes them for the axis. */
export type Measure = 'one_rep_max' | 'added_weight' | 'reps' | 'duration';
export interface StrengthRow {
  /** Id of the exercise, also for "Open exercise". */
  key: string;
  name: string;
  tracking: Tracking;
  measure: Measure;
  /** At rest; null if it has no value in this time. */
  number: BigNumber | null;
  /** "+7.5 kg since 5 Oct", or what is missing for it. */
  detail: string;
  /** The change is a loss: dim, never red. */
  less: boolean;
  spoken: string;
  /** Draw `points` only if true: there are at least 2 values. */
  line: boolean;
  points: SectionPoint[];
  see: WorkoutFilter | null;
}
/** drawn: key of the row whose line and number are shown. All rows have their points, so a tap needs no new reading. */
export interface StrengthSection { state: 'ready'; drawn: string; rows: StrengthRow[] }

export interface RecordRow { key: string; exerciseId: string; workoutId: string; name: string; /** "62.5 kg × 8" */ text: string; /** "Fri, 1 Jan 2027" */ day: string; spoken: string }
/** rows: all, newest first. Show RECORDS_AT_FIRST of them, and the button `more` if it is not null ("Show all 12"). */
export interface RecordsSection { state: 'ready'; number: BigNumber; rows: RecordRow[]; more: string | null }
export const RECORDS_AT_FIRST = 5;

/** `number`, `detail` and `see` are for the chosen row. */
export interface MuscleRow extends Reading { key: Muscle; name: string; value: number; text: string; detail: string; spoken: string }
/** note: "This week so far" if there is no full week yet. from, to: the weeks that were averaged. */
export interface MusclesSection extends Reading { state: 'ready'; rows: MuscleRow[]; range: Range | null; note: string | null; weeks: number; from: string; to: string }

/** options: the muscles that can be picked. They are there also if the chosen one has no sets. */
export type MuscleTimeSection = { muscle: Muscle; muscleName: string; options: readonly Muscle[] } & (EmptySection | (OverTime & { range: Range | null }));

export interface ChangeRow { key: Muscle; name: string; change: number; /** "+3.5" */ text: string; /** "8 to 11.5 sets a week" or "new" */ detail: string; spoken: string; see: WorkoutFilter }
/** subtitle: its own time, it does not follow the chips. */
export type ChangesSection = { subtitle: string } & (EmptySection | { state: 'ready'; rows: ChangeRow[] });

export interface Sections {
  workouts: WorkoutsSection | EmptySection;
  volume: VolumeSection | EmptySection;
  strength: StrengthSection | EmptySection;
  records: RecordsSection | EmptySection;
  muscles: MusclesSection | EmptySection;
  muscle_time: MuscleTimeSection;
  changes: ChangesSection;
}

export type Analysis =
  /** No finished workout in the app: one message, no chips. */
  | { state: 'no_workouts' }
  /** The filters find no workout in this time: one message with "Clear all". */
  | { state: 'nothing_found' }
  /** timeText: "3 months", or "Latest 36 months" if "All" had to leave out older ones. */
  | { state: 'ready'; kind: 'week' | 'month'; from: string; to: string; timeText: string; sections: Sections };

/** filter: the chips of the tab; its dates are not used, the time counts. */
export interface AnalysisInput {
  time: ProgressTime;
  filter: WorkoutFilter;
  today: string;
  /** Remembered choices. Unknown or not offered now: as at first. */
  exerciseId: string | null;
  muscle: string | null;
}
export interface AnalysisSettings { unit: Unit; weeklyGoal: number; setsMin: number; setsMax: number }
