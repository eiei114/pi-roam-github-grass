// The graph in a page of a real browser: the total, the day under the pointer, and the newest week at the right end.
import assert from "node:assert/strict";
import { it } from "node:test";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { AllTimePlace } from "../all-time-row.tsx";
import { AtFoot } from "../at-foot.tsx";
import type { Year } from "../contract.ts";
import { Graph } from "../graph.tsx";
import { PlaceRows } from "../ranks.tsx";

const FIRST = Date.UTC(2026, 0, 4);
const DAY_MS = 86_400_000;

/** 52 whole weeks from a Sunday, and one with two days. */
const YEAR: Year = {
	login: "ann",
	location: "Japan",
	total: 1234,
	weeks: Array.from({ length: 53 }, (_, week) =>
		Array.from({ length: week === 52 ? 2 : 7 }, (_, day) => ({
			date: new Date(FIRST + (week * 7 + day) * DAY_MS).toISOString().slice(0, 10),
			count: week,
			level: week % 5,
		})),
	),
};

it("shows the latest weeks that fit, and the day under the pointer", async () => {
	const page = await componentPage();
	page.render(
		<div style={{ width: 280 }}>
			<Graph year={YEAR} />
			<p>Elsewhere</p>
		</div>,
	);
	await page.screen.findByText("1,234 contributions in the last year");
	const box = document.querySelector("[data-github-grass]")!.getBoundingClientRect();
	const last = document.querySelector<HTMLElement>('[data-date="2027-01-04"]')!;
	assert.ok(Math.abs(last.getBoundingClientRect().right - box.right) < 1, "the newest week ends the graph");
	assert.ok(box.height < 130, `one row of weeks, not ${box.height}px`);
	await page.user.hover(last);
	await page.screen.findByText(/Jan 4.*: 52 contributions/);
	await page.user.hover(await page.screen.findByText("Elsewhere"));
	await page.screen.findByText("1,234 contributions in the last year");
});

it("stands above the sidebar's foot", async () => {
	const page = await componentPage();
	page.render(
		<div data-coding-sidebar="">
			<nav>
				<AtFoot>
					<p>Graph</p>
				</AtFoot>
			</nav>
			<footer>
				<div data-coding-rail-foot="">Settings</div>
			</footer>
		</div>,
	);
	await page.screen.findByText("Graph");
	assert.equal(document.querySelector("footer")?.textContent, "GraphSettings");
	assert.equal(document.querySelector("nav")?.textContent, "");
});

it("stays in its place without a foot", async () => {
	const page = await componentPage();
	page.render(
		<nav>
			<AtFoot>
				<p>Graph</p>
			</AtFoot>
		</nav>,
	);
	await page.screen.findByText("Graph");
	assert.equal(document.querySelector("nav")?.textContent, "Graph");
});

const LADDER = {
	place: "japan",
	rank: 2,
	of: 900,
	above: [{ login: "bob", count: 2000, rank: 1 }],
	below: [{ login: "cy", count: 1000, rank: 3 }],
};
const COUNTRY = { chosen: "", found: "japan", countries: ["france", "japan", "south korea"] };
const CHOICE = { missed: false, pending: false, refused: undefined };

it("says the next rank, and in its popover who holds it and what passing them takes", async () => {
	const page = await componentPage();
	const standing = { ladders: [LADDER], counting: null };
	page.render(<PlaceRows {...CHOICE} country={COUNTRY} onChoose={() => {}} standing={standing} year={YEAR} />);
	await page.screen.findByText("#2 in Japan");
	await page.user.click(await page.screen.findByText("+767 to #1"));
	await page.screen.findByText("To pass bob");
	assert.equal((await page.screen.findByText("bob")).getAttribute("href"), "https://github.com/bob");
	await page.screen.findByText("Your last 30 days");
});

it("chooses another country, found by its Japanese name too", async () => {
	const page = await componentPage();
	const picked: string[] = [];
	page.render(
		<PlaceRows
			{...CHOICE}
			country={{ ...COUNTRY, found: "" }}
			onChoose={(country) => picked.push(country)}
			standing={{ ladders: [], counting: null }}
			year={YEAR}
		/>,
	);
	await page.user.click(await page.screen.findByText("Choose your country"));
	await page.user.click(await page.screen.findByText("Automatic (not in your profile)"));
	await page.user.type(await page.screen.findByLabelText("Search countries"), "韓国");
	await page.user.click(await page.screen.findByRole("option", { name: "South Korea" }));
	assert.deepEqual(picked, ["south korea"]);
});

it("says the all-time rank and where it went, and what the month will add", async () => {
	const page = await componentPage();
	const allTime = {
		login: "ann",
		rank: 3149,
		count: 39254,
		metrics: [{ metric: "prs" as const, rank: 1992, count: 2933 }],
		month: "2026-12-01",
		monthCount: 5037,
		gained: 120,
		days: 30,
	};
	page.render(<AllTimePlace allTime={allTime} />);
	await page.screen.findByText("#3,149 all time");
	await page.user.click(await page.screen.findByText("▲ 120 in 30 d"));
	await page.screen.findByText("#1,992");
	await page.screen.findByText("December so far");
	await page.screen.findByText("in the rank from January");
});
