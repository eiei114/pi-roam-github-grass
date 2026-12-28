// The all-time ranks from the data commit-history.com's page starts with.
import assert from "node:assert/strict";
import { it } from "node:test";
import { seenOf } from "../commit-history.ts";

const PAGE = `x={login:"ann",months:$R[9]=[$R[10]={date:"2026-11-01",commits:9,cumulative:100,restricted:5}],total:100,totalRestricted:200,totalIssues:3,totalPullRequests:40,totalReviews:0,totalRepos:7,inProgress:$R[11]={date:"2026-12-01",fetchedAt:"2026-12-28T17:07:33.441Z",elapsed:0.89,actual:$R[12]={commits:1,restricted:20,issues:0,pullRequests:3,reviews:0,repos:0},projected:$R[13]={commits:2,restricted:30,issues:0,pullRequests:4,reviews:0,repos:0}}},error:null,ranks:$R[14]={public:50,prs:20,issues:60,reviews:70,repos:80,private:10,total:30},building:null}`;

it("reads the ranks, the counts and the month under way", () => {
	assert.deepEqual(seenOf(PAGE), {
		rank: 30,
		count: 350,
		metrics: [
			{ metric: "private", rank: 10, count: 200 },
			{ metric: "prs", rank: 20, count: 40 },
			{ metric: "commits", rank: 50, count: 100 },
			{ metric: "issues", rank: 60, count: 3 },
			{ metric: "reviews", rank: 70, count: 0 },
			{ metric: "repos", rank: 80, count: 7 },
		],
		month: "2026-12-01",
		monthCount: 24,
	});
});

it("answers nothing for a page that looks different", () => {
	assert.equal(seenOf("<html>Just a moment...</html>"), undefined);
	assert.equal(seenOf(PAGE.replace("ranks:", "places:")), undefined);
	assert.equal(seenOf(PAGE.replace(",totalRestricted:", ",hidden:")), undefined);
});
