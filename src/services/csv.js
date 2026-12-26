import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { getFinishedSessions } from '../domain/schedule.js';

const HEADER = 'date,workout,exercise,set,weight,unit,reps_or_seconds,effort';

/** A spreadsheet runs text that starts with one of these as a formula, so an apostrophe goes in front. */
const isFormula = (text) => /^[=+\-@\t\r]/.test(text);

function quote(value) {
  const text = String(value ?? '');
  return `"${isFormula(text) ? "'" : ''}${text.replaceAll('"', '""')}"`;
}

/** Numbers stay bare. Anything else is treated as text. */
const cell = (value) => (typeof value === 'number' ? value : value ? quote(value) : '');

/** One row per finished set, oldest first. */
export function toCsv(sessions) {
  const rows = getFinishedSessions(sessions)
    .reverse()
    .flatMap((session) =>
      session.ex.flatMap((entry) =>
        entry.sets
          .filter((set) => set.done)
          .map((set, i) =>
            [
              cell(session.date),
              quote(session.name),
              quote(EXERCISE_BY_ID[entry.id]?.name),
              i + 1,
              cell(set.w),
              cell(session.unit),
              cell(set.r),
              cell(entry.effort),
            ].join(','),
          ),
      ),
    );
  return [HEADER, ...rows].join('\n');
}
