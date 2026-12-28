// What `gh` answers, and what is told where it can't.
import assert from "node:assert/strict";
import { it } from "node:test";
import { countsOf } from "../counts.ts";
import { whyOf } from "../gh.ts";
import { readGrass, yearOf } from "../read.ts";

it("reads GitHub's answer", () => {
	const contributionDays = [
		{ date: "2026-12-27", contributionCount: 0, contributionLevel: "NONE" },
		{ date: "2026-12-28", contributionCount: 7, contributionLevel: "FOURTH_QUARTILE" },
	];
	const contributionCalendar = { totalContributions: 7, weeks: [{ contributionDays }] };
	const viewer = { login: "ann", location: null, contributionsCollection: { contributionCalendar } };
	assert.deepEqual(yearOf({ data: { viewer } }), {
		login: "ann",
		location: "",
		total: 7,
		weeks: [
			[
				{ date: "2026-12-27", count: 0, level: 0 },
				{ date: "2026-12-28", count: 7, level: 4 },
			],
		],
	});
});

it("says why there is no graph", async () => {
	assert.deepEqual(await readGrass(undefined, "no-such-program"), { kind: "failed", why: "noGh" });
	assert.deepEqual(await readGrass(undefined, "false"), { kind: "failed", why: "unreachable" });
	// Runs, and prints no JSON.
	assert.deepEqual(await readGrass(undefined, "echo"), { kind: "failed", why: "unreachable" });
});

it("tells a pause GitHub asks for from a query too heavy for it", () => {
	assert.equal(whyOf(1, "gh: You have exceeded a secondary rate limit. Please wait a few minutes"), "busy");
	assert.equal(whyOf(1, "<html></html>gh: HTTP 502"), "heavy");
	assert.equal(whyOf(1, "error connecting to api.github.com"), "unreachable");
});

it("counts who GitHub answered for, and knows who is gone", async () => {
	const count = (totalContributions: number) => ({
		contributionsCollection: { contributionCalendar: { totalContributions } },
	});
	const answer = {
		data: { u0: count(5), u1: null, u2: null },
		errors: [
			{ type: "NOT_FOUND", path: ["u1"] },
			{ type: "RESOURCE_LIMITS_EXCEEDED", path: ["u2"] },
		],
	};
	const counted = await countsOf(["ann", "bob", "cy"], undefined, async () => ({ kind: "answered", answer }));
	assert.deepEqual(counted, { kind: "counted", counts: new Map([["ann", 5]]), gone: ["bob"] });
});
