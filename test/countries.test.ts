// The country a profile's location names, however people write it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { homeOf, labelOf } from "../countries.ts";

const PLACES = [
	{ country: "canada", cities: ["toronto"] },
	{ country: "china", cities: ["beijing"] },
	{ country: "georgia", cities: ["tbilisi"] },
	{ country: "germany", cities: ["berlin"] },
	{ country: "india", cities: ["kochi"] },
	{ country: "indonesia", cities: ["jakarta"] },
	{ country: "japan", cities: ["tokyo"] },
	{ country: "oman", cities: ["muscat"] },
	{ country: "south korea", cities: ["seoul"] },
	{ country: "spain", cities: ["madrid"] },
	{ country: "turkey", cities: ["istanbul"] },
	{ country: "united kingdom", cities: ["london"] },
	{ country: "united states", cities: ["san francisco"] },
];

const NAMED: Readonly<Record<string, readonly string[]>> = {
	japan: [
		"Japan",
		"日本",
		"東京",
		"東京都渋谷区",
		"Fukuoka",
		"福岡",
		"Shibuya/Tokyo",
		"JP",
		"日本、大阪",
		"Tokyo, Japan 🇯🇵",
	],
	"united states": [
		"USA",
		"U.S.A.",
		"United States",
		"San Francisco, CA",
		"アメリカ",
		"米国",
		"Atlanta, Georgia, USA",
		"US",
	],
	"united kingdom": ["UK", "London", "イギリス", "英国", "London, United Kingdom"],
	"south korea": ["Korea", "Seoul, South Korea", "韓国", "대한민국"],
	germany: ["Deutschland", "Berlin", "ドイツ"],
	spain: ["España", "espana"],
	turkey: ["Türkiye", "Turkey"],
	india: ["インド", "Kochi"],
	indonesia: ["インドネシア"],
	georgia: ["Tbilisi, Georgia"],
	china: ["中国", "Beijing"],
	"": ["", "Earth", "Romania", "127.0.0.1", "somewhere"],
};

for (const [country, locations] of Object.entries(NAMED))
	it(`finds ${country || "none"}`, () => {
		for (const location of locations) assert.equal(homeOf(location, PLACES), country, location);
	});

it("writes a country as a title", () => {
	assert.equal(labelOf("japan"), "Japan");
	assert.equal(labelOf("bosnia and herzegovina"), "Bosnia and Herzegovina");
});
