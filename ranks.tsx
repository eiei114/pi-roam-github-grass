// The ranking below the graph: a row for the person's country and one for the world, each saying how far the next one is.
// Its popover lists who stands around the person and the daily count that passes the next one; the country's also
// chooses another country.
import { SearchableDropdown } from "@earendil-works/elanor-react";
import { ErrorLine, type Held, useAction, useHeld, useMessages } from "@earendil-works/pi-roam/v1/web";
import { useState } from "react";
import { type Country, type Ladder, Ranks, type Rival, type Standing, type Year } from "./contract.ts";
import { goesBy, labelOf } from "./countries.ts";
import styles from "./graph.module.css";
import { chaseOf, PACE_DAYS } from "./ladder.ts";
import { messages } from "./messages.ts";
import { Row } from "./row.tsx";

const NUMBER = new Intl.NumberFormat("en-US");
const number = (count: number): string => NUMBER.format(count);

const READ = ["standing", "country"] as const;

export function Standings({ year }: { readonly year: Year }) {
	const hold = useHeld(Ranks, {}, READ);
	return hold.kind === "ready" ? <Places held={hold.held} year={year} /> : null;
}

function Places({ held, year }: { readonly held: Held<typeof Ranks, typeof READ>; readonly year: Year }) {
	const action = useAction(held);
	const [missed, setMissed] = useState(false);
	const choose = async (country: string) => {
		const answer = await action.run((ctx) => held.plain.choose({ country }, ctx));
		if (answer.kind !== "busy") setMissed(answer.kind === "done" && !answer.value);
	};
	return (
		<PlaceRows
			country={held.data.country}
			missed={missed}
			onChoose={(country) => void choose(country)}
			pending={action.pending}
			refused={action.error}
			standing={held.data.standing}
			year={year}
		/>
	);
}

type ChoiceProps = {
	readonly country: Country;
	readonly onChoose: (country: string) => void;
	readonly pending: boolean;
	/** The chosen country's people could not be read. */
	readonly missed: boolean;
	readonly refused: string | undefined;
};

export function PlaceRows({
	standing: { ladders, counting },
	year,
	...choice
}: ChoiceProps & { readonly standing: Standing; readonly year: Year }) {
	const { t } = useMessages(messages);
	const { chosen, found, countries } = choice.country;
	const home = chosen === "" ? found : chosen;
	const ladderAt = (at: string) => ladders.find(({ place }) => place === at);
	const own = home === "" ? undefined : ladderAt(home);
	const world = ladderAt("");
	const left = (name: string) =>
		counting === null ? name : t("counting", name, number(counting.done), number(counting.all));
	return (
		<>
			{countries.length === 0 ? null : (
				<Row
					data={{ "data-github-rank": "home" }}
					end={own === undefined ? undefined : <Distance ladder={own} year={year} />}
					name={t("country")}
					start={
						own !== undefined
							? t("rankIn", number(own.rank), labelOf(home))
							: home === ""
								? t("noCountry")
								: counting?.place === home
									? left(labelOf(home))
									: labelOf(home)
					}
				>
					{own === undefined ? null : <Around ladder={own} year={year} />}
					<CountryChoice {...choice} />
				</Row>
			)}
			{world !== undefined ? (
				<Row
					data={{ "data-github-rank": "world" }}
					end={<Distance ladder={world} year={year} />}
					name={t("world")}
					start={t("rankWorld", number(world.rank))}
				>
					<Around ladder={world} year={year} />
				</Row>
			) : counting?.place === "" ? (
				<p className={styles.note}>{left(t("theWorld"))}</p>
			) : null}
		</>
	);
}

type LadderProps = { readonly ladder: Ladder; readonly year: Year };

function Distance({ ladder: { above, below }, year }: LadderProps) {
	const { t } = useMessages(messages);
	const [next] = above;
	const [behind] = below;
	if (next !== undefined) return t("toNext", number(next.count + 1 - year.total), number(next.rank));
	return behind === undefined ? null : t("ahead", number(year.total - behind.count));
}

function Around({ ladder: { rank, of, above, below }, year }: LadderProps) {
	const { t } = useMessages(messages);
	const [next] = above;
	return (
		<>
			<ol className={styles.rivals}>
				{above.toReversed().map((rival) => (
					<RivalRow key={rival.login} rival={rival} />
				))}
				<li className={styles.me}>
					<span>#{number(rank)}</span>
					<span>{t("you")}</span>
					<span>{number(year.total)}</span>
				</li>
				{below.map((rival) => (
					<RivalRow key={rival.login} rival={rival} />
				))}
			</ol>
			{next === undefined ? null : <Chase next={next} year={year} />}
			<p className={styles.among}>{t("among", number(of))}</p>
		</>
	);
}

function RivalRow({ rival: { login, count, rank } }: { readonly rival: Rival }) {
	return (
		<li>
			<span>#{number(rank)}</span>
			<a href={`https://github.com/${login}`} rel="noreferrer" target="_blank">
				{login}
			</a>
			<span>{number(count)}</span>
		</li>
	);
}

function Chase({ next, year }: { readonly next: Rival; readonly year: Year }) {
	const { t } = useMessages(messages);
	const { pace, needed, days } = chaseOf(year, next.count);
	return (
		<dl className={styles.chase}>
			<dt>{t("pass", next.login)}</dt>
			<dd>
				{t("perDay", number(needed))}
				<small>{t("within", number(PACE_DAYS))}</small>
			</dd>
			<dt>{t("pace", number(PACE_DAYS))}</dt>
			<dd>
				{t("perDay", number(pace))}
				<small>{days === undefined ? t("never") : t("arrives", number(days))}</small>
			</dd>
		</dl>
	);
}

/** The profile's own country (`""`), or one of the list's; the search takes a country's Japanese and own names too. */
function CountryChoice({ country: { chosen, found, countries }, onChoose, pending, missed, refused }: ChoiceProps) {
	const { t } = useMessages(messages);
	const label = (country: string) =>
		country === "" ? t("automatic", found === "" ? t("notFound") : labelOf(found)) : labelOf(country);
	return (
		<>
			<div className={styles.country}>
				<span>{t("country")}</span>
				<SearchableDropdown.Root<string>
					disabled={pending}
					filter={(country, words) => (country === "" ? words.trim() === "" : goesBy(country, words))}
					items={["", ...countries]}
					itemToStringLabel={label}
					onValueChange={(country) => {
						if (country !== null && country !== chosen) onChoose(country);
					}}
					value={chosen}
				>
					<SearchableDropdown.Trigger aria-label={t("country")} data-github-country={chosen} variant="ghost">
						<SearchableDropdown.Value>{label(chosen)}</SearchableDropdown.Value>
						<SearchableDropdown.Icon />
					</SearchableDropdown.Trigger>
					<SearchableDropdown.Portal>
						<SearchableDropdown.Positioner align="end">
							<SearchableDropdown.Popup aria-label={t("country")}>
								<SearchableDropdown.InputGroup>
									<SearchableDropdown.Input aria-label={t("searchCountry")} placeholder={t("searchCountry")} />
								</SearchableDropdown.InputGroup>
								<SearchableDropdown.Empty>{t("noneFound")}</SearchableDropdown.Empty>
								<SearchableDropdown.List>
									{(country: string) => (
										<SearchableDropdown.Item key={country} value={country}>
											{label(country)}
											<SearchableDropdown.ItemIndicator />
										</SearchableDropdown.Item>
									)}
								</SearchableDropdown.List>
							</SearchableDropdown.Popup>
						</SearchableDropdown.Positioner>
					</SearchableDropdown.Portal>
				</SearchableDropdown.Root>
			</div>
			<ErrorLine text={refused ?? (missed ? t("listsUnread") : undefined)} />
		</>
	);
}
