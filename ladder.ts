// The ranking's arithmetic: who stands around the person, whom to count next, and what passing someone takes.
import type { Ladder, Year } from "./contract.ts";

/** Someone the lists name. `countedAt` is 0 until GitHub gave the count; before that `count` is the list's, often old. */
export type Person = {
	readonly login: string;
	readonly country: string;
	readonly count: number;
	readonly countedAt: number;
};

type Me = Pick<Year, "login" | "total">;

const HOUR = 3_600_000;
const ABOVE = 3;
const BELOW = 2;

export function ladderOf(place: string, people: Iterable<Person>, me: Me): Ladder {
	const others = [...people].filter(
		({ login, country, countedAt }) => login !== me.login && countedAt > 0 && (place === "" || country === place),
	);
	const above = others.filter(({ count }) => count > me.total).sort((a, b) => a.count - b.count);
	const below = others.filter(({ count }) => count <= me.total).sort((a, b) => b.count - a.count);
	const rank = above.length + 1;
	return {
		place,
		rank,
		of: others.length + 1,
		above: above.slice(0, ABOVE).map(({ login, count }, at) => ({ login, count, rank: rank - 1 - at })),
		below: below.slice(0, BELOW).map(({ login, count }, at) => ({ login, count, rank: rank + 1 + at })),
	};
}

/** Close enough to matter for the rank: the ranking shows once these are counted. */
export const matters = ({ count }: Person, me: Me): boolean => count >= me.total / 2;

/**
 * The people whose count is due, hourly, daily or weekly by how near to the person they are: first those who matter for
 * the ranking of `home`, then those for the world's, the nearest first.
 */
export function dueOf(people: Iterable<Person>, me: Me, home: string, now: number): readonly Person[] {
	const apart = ({ count }: Person) => Math.abs(count - me.total);
	const keptFor = (person: Person) =>
		apart(person) <= me.total / 20 ? HOUR : matters(person, me) ? 24 * HOUR : 7 * 24 * HOUR;
	const order = (person: Person) => (!matters(person, me) ? 2 : person.country === home ? 0 : 1);
	return [...people]
		.filter((person) => person.login !== me.login && person.countedAt + keptFor(person) <= now)
		.sort((a, b) => order(a) - order(b) || apart(a) - apart(b));
}

export const PACE_DAYS = 30;
const WINDOW = 365;

/**
 * What passing `target` takes. A year's total loses its oldest day each day, so a pace has to beat what drops out.
 * `pace` is the average of the last whole days, `needed` the daily count that passes in 30 days, `days` how long the
 * pace takes (`undefined`: it doesn't get there).
 */
export function chaseOf(year: Pick<Year, "total" | "weeks">, target: number) {
	const counts = year.weeks.flat().map(({ count }) => count);
	const whole = counts.slice(0, -1).slice(-PACE_DAYS);
	const pace = sum(whole) / Math.max(1, whole.length);
	const missing = target + 1 - year.total;
	const needed = Math.max(0, Math.ceil((missing + sum(counts.slice(0, PACE_DAYS))) / PACE_DAYS));
	let gained = 0;
	let days: number | undefined;
	for (let day = 1; day <= WINDOW && days === undefined; day++) {
		gained += pace - (counts[day - 1] ?? pace);
		if (gained >= missing) days = day;
	}
	return { pace: Math.round(pace), needed, days };
}

const sum = (counts: readonly number[]): number => counts.reduce((all, count) => all + count, 0);
