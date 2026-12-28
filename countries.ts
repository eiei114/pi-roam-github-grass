// Which country a profile's location names. People write it in English, Japanese or their own language, by a short form
// or only by a city.

/** A country as the public lists have it, in lower case, with some of its cities. */
export type Place = { readonly country: string; readonly cities: readonly string[] };

/** Regions `Intl` has under another English name than the lists. */
const REGIONS: Readonly<Record<string, string>> = {
	congo: "CG",
	"hong kong": "HK",
	myanmar: "MM",
	palestine: "PS",
	turkey: "TR",
};

/** What people write besides the names `Intl` has. */
const ALSO: Readonly<Record<string, readonly string[]>> = {
	"hong kong": ["香港"],
	netherlands: ["holland"],
	"south korea": ["korea", "한국"],
	taiwan: ["台灣", "臺灣"],
	"united arab emirates": ["uae"],
	"united kingdom": ["uk", "u k", "great britain", "england", "scotland", "英国"],
	"united states": ["usa", "u s a", "u s", "アメリカ", "米国"],
};

/** The lists have Tokyo alone. Left out: Kochi, a city in India too. */
const JAPAN =
	`hokkaido aomori iwate miyagi akita yamagata fukushima ibaraki tochigi gunma saitama chiba kanagawa niigata
	toyama ishikawa fukui yamanashi nagano gifu shizuoka aichi mie shiga kyoto osaka hyogo nara wakayama tottori shimane
	okayama hiroshima yamaguchi tokushima kagawa ehime fukuoka saga nagasaki kumamoto oita miyazaki kagoshima okinawa
	sapporo sendai yokohama nagoya kobe
	北海道 青森 岩手 宮城 秋田 山形 福島 茨城 栃木 群馬 埼玉 千葉 東京 神奈川 新潟 富山 石川 福井 山梨 長野 岐阜 静岡 愛知
	三重 滋賀 京都 大阪 兵庫 奈良 和歌山 鳥取 島根 岡山 広島 山口 徳島 香川 愛媛 高知 福岡 佐賀 長崎 熊本 大分 宮崎 鹿児島 沖縄
	札幌 仙台 横浜 名古屋 神戸`.split(/\s+/);

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/** Lower case, without accents, a space between words. */
const plain = (text: string): string =>
	text
		.normalize("NFKD")
		.replace(/[\u0300-\u036f]/g, "")
		.normalize("NFC")
		.toLowerCase()
		.replaceAll("&", " and ")
		.replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
		.trim();

/** Every region's code by its English name, as `plain` writes it. */
const codes = once(() => {
	const english = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
	const pairs = LETTERS.flatMap((a) => LETTERS.map((b) => `${a}${b}`));
	// The first code of a name is the one in use, but for these.
	const old = new Set(["DD", "DY", "FX", "HV", "RH", "SU", "VD", "YD", "YU", "CS"]);
	return new Map(
		pairs.flatMap((code) => {
			const name = old.has(code) ? undefined : english.of(code);
			return name === undefined ? [] : [[plain(name), code] as const];
		}),
	);
});

const named = new Map<string, readonly string[]>();

function namesOf(country: string): readonly string[] {
	const known = named.get(country);
	if (known !== undefined) return known;
	const name = plain(country);
	const code = REGIONS[name] ?? codes().get(name);
	const own = code === undefined ? undefined : new Intl.Locale(`und-${code}`).maximize().language;
	const written = code === undefined ? [] : ["en", "ja", own ?? "en"].map((language) => nameIn(language, code));
	const names = [name, ...written.map(plain), ...(ALSO[name] ?? [])].filter((each) => each !== "");
	named.set(country, names);
	return names;
}

/** Whether a name of `country`, in any of its writings, has `words` in it. */
export const goesBy = (country: string, words: string): boolean =>
	namesOf(country).some((name) => name.includes(plain(words)));

const nameIn = (language: string, code: string): string =>
	new Intl.DisplayNames(language, { type: "region", fallback: "none" }).of(code) ?? "";

const KANA = /[\p{Script=Katakana}ー]/u;
const UNSPACED = /[\p{Script=Han}\p{Script=Katakana}]/u;

/** Where `name` starts in `text`, both `plain`; -1: nowhere. Chinese and Japanese put no spaces between words. */
function startOf(text: string, name: string): number {
	if (!UNSPACED.test(name)) return ` ${text} `.indexOf(` ${name} `);
	for (let at = text.indexOf(name); at !== -1; at = text.indexOf(name, at + 1)) {
		const [before = "", after = ""] = [text[at - 1], text[at + name.length]];
		// インド isn't in インドネシア.
		if (!(KANA.test(name[0] ?? "") && KANA.test(before)) && !(KANA.test(name.at(-1) ?? "") && KANA.test(after)))
			return at;
	}
	return -1;
}

/** The country `location` names, by a name of its own, one of its cities or its code alone; `""` for none. */
export function homeOf(location: string, places: readonly Place[]): string {
	const text = plain(location);
	if (text === "") return "";
	const found = places
		.map(({ country }) => country.trim())
		.flatMap((country) =>
			namesOf(country).map((name) => ({ country, start: startOf(text, name), length: name.length })),
		)
		.filter(({ start }) => start !== -1)
		.sort((a, b) => a.start - b.start || b.length - a.length);
	// Georgia is a state too: with another country beside it, it is that one's.
	const country = (found.find((each) => each.country !== "georgia") ?? found[0])?.country;
	if (country !== undefined) return country;
	const inCity = places.find((place) =>
		[...place.cities, ...(place.country === "japan" ? JAPAN : [])].some((city) => startOf(text, plain(city)) !== -1),
	);
	if (inCity !== undefined) return inCity.country.trim();
	const code = location.trim() === "UK" ? "GB" : location.trim();
	return (
		places
			.find((place) => (REGIONS[plain(place.country)] ?? codes().get(plain(place.country))) === code)
			?.country.trim() ?? ""
	);
}

/** A country as a title. */
export const labelOf = (country: string): string =>
	country.replace(/\p{L}+/gu, (word) => (word === "and" ? word : `${word[0]?.toUpperCase()}${word.slice(1)}`));

function once<T>(make: () => T): () => T {
	let made: { readonly value: T } | undefined;
	return () => {
		made ??= { value: make() };
		return made.value;
	};
}
