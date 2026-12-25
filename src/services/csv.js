import { EXERCISE_BY_ID } from '../domain/exercises.js';
import { getFinishedSessions } from '../domain/schedule.js';

const HEADER = 'date,workout,exercise,set,weight,unit,reps_or_seconds,effort';
const quote = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;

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
              session.date,
              quote(session.name),
              quote(EXERCISE_BY_ID[entry.id]?.name),
              i + 1,
              set.w ?? '',
              session.unit,
              set.r,
              entry.effort || '',
            ].join(','),
          ),
      ),
    );
  return [HEADER, ...rows].join('\n');
}
