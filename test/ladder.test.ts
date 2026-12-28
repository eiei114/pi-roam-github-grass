// Who stands around the person, whom to count next, and what passing someone takes.
import assert from "node:assert/strict";
import { it } from "node:test";
import { chaseOf, dueOf, ladderOf, type Person } from "../ladder.ts";

const HOUR = 3_600_000;
const NOW = 1000 * HOUR;
const ME = { login: "me", total: 1000 };
const person = (login: string, count: number, country = "japan", countedAt = NOW): Person => ({
	login,
	country,
	count,
	countedAt,
});

it("ranks among the counted people of a place", () => {
	const people = [
		person("a", 5000),
		person("b", 1200, "france"),
		person("c", 1100),
		person("d", 1000),
		person("e", 10),
		person("me", 900),
		person("not counted", 9000, "japan", 0),
	];
	assert.deepEqual(ladderOf("japan", people, ME), {
		place: "japan",
		rank: 3,
		of: 5,
		above: [
			{ login: "c", count: 1100, rank: 2 },
			{ login: "a", count: 5000, rank: 1 },
		],
		below: [
			{ login: "d", count: 1000, rank: 4 },
			{ login: "e", count: 10, rank: 5 },
		],
	});
	assert.equal(ladderOf("", people, ME).rank, 4);
});

it("counts those near the person first, and again the sooner the nearer they are", () => {
	const never = [
		person("low", 10, "japan", 0),
		person("far", 9000, "japan", 0),
		person("near", 1100, "japan", 0),
		person("abroad", 1001, "france", 0),
	];
	assert.deepEqual(
		dueOf(never, ME, "japan", NOW).map(({ login }) => login),
		["near", "far", "abroad", "low"],
	);
	const twoHours = [person("near", 1010), person("mid", 2000), person("low", 10), person("me", 1000)];
	assert.deepEqual(
		dueOf(twoHours, ME, "japan", NOW + 2 * HOUR).map(({ login }) => login),
		["near"],
	);
	assert.equal(dueOf(twoHours, ME, "japan", NOW + 25 * HOUR).length, 2);
	assert.equal(dueOf(twoHours, ME, "japan", NOW + 24 * 8 * HOUR).length, 3);
});

/** 365 days: `early` a day at first, `late` a day in the last 31 (the last one today, only begun). */
function yearOf(early: number, late: number) {
	const counts = Array.from({ length: 365 }, (_, day) => (day === 364 ? 0 : day >= 334 ? late : early));
	const days = counts.map((count, day) => ({ date: String(day), count, level: 0 }));
	return { total: counts.reduce((all, count) => all + count, 0), weeks: [days] };
}

it("says what passing someone takes, with the days that drop out of the year", () => {
	const year = yearOf(10, 20);
	// Each day wins 20 and loses 10: 101 more than now takes 11 days.
	const chase = chaseOf(year, year.total + 100);
	assert.equal(chase.pace, 20);
	assert.equal(chase.days, 11);
	// 101 in 30 days, on top of the 10 a day that drop out.
	assert.equal(chase.needed, Math.ceil(101 / 30 + 10));
});

it("says when a pace doesn't get there", () => {
	const year = yearOf(20, 10);
	assert.equal(chaseOf(year, year.total).days, undefined);
});
