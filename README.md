# GitHub contributions

A [Pi Roam](https://pi.dev/roam) plugin that shows your GitHub contribution graph at the bottom of the sidebar, your rank
in your country and in the world, and what passing the next one takes.

<img src="https://raw.githubusercontent.com/eiei114/pi-roam-github-grass/main/docs/graph.png" width="303" alt="The contribution graph at the bottom of Pi Roam's sidebar, with the ranks in Japan, worldwide and of all time below it">

## Install

```sh
pi-roam plugin install npm:pi-roam-github-grass
```

If that says `npm isn't available to this Pi`, as the Mac app's Pi Roam does (its Node comes without npm), install from
GitHub instead:

```sh
pi-roam plugin install git:github.com/eiei114/pi-roam-github-grass
```

It needs Pi Roam 1.12.0 or a newer 1.x, and the [GitHub CLI](https://cli.github.com) on the Pi's machine, signed in
(`gh auth login`). The graph is that account's.

## The graph

- It stays above the sidebar's row with Settings; the collapsed sidebar hides it. A wider sidebar shows more weeks, up to
  a year.
- The line above it says the year's total; over a day, that day's contributions. A click opens your GitHub profile.
- It is read again every 15 minutes, every minute while that fails, and [when you ask or push](#refreshing).
- Only the Pi's owners see it, as the numbers include private contributions.

## Refreshing

The button beside the total reads everything again: the graph at once, then the people around you in the rankings, which
takes about a minute, and the all-time rank, at most once an hour.

### After a push

With this hook in your own git configuration (git 2.54 or newer) the graph is also read half a minute and three minutes
after each `git push` on the Pi's machine, whoever runs it:

```sh
git config set --global hook.github-grass.event pre-push
git config set --global hook.github-grass.command 'touch "${XDG_STATE_HOME:-$HOME/.local/state}/pi-github-grass/pushed" 2>/dev/null || :'
```

It only touches a file and can't stop a push. A repository's own hooks run as before. To take it
away: `git config --global --remove-section hook.github-grass`.

## The ranking

Below the graph: your rank in your country and in the world, and how many contributions the next rank takes. A click lists who stands around you, the daily count that passes the next one in 30 days, and where
your last 30 days' pace leads. A year's total loses its oldest day every day; both take that into account.

<img src="https://raw.githubusercontent.com/eiei114/pi-roam-github-grass/main/docs/ranking.png" width="316" alt="The list a click on the country's row opens: who stands around you, and the daily count that passes the next one">

(The other people's names are blurred in this picture only.)

GitHub has no ranking of its own. The people come from two public lists, [Top GitHub
Users](https://github.com/gayanvoice/top-github-users) and [committers.top](https://committers.top), read once a week;
their counts come from GitHub itself. So:

- Active people with few followers are on no list, and missing here. The rank is among those listed.
- A count has private contributions only where the person shows them on their profile.
- GitHub limits how much such counting an account may do. The plugin asks for two people at a time and rests twice as
  long as the answer took, and 20 minutes when GitHub asks for a pause. Your country's ranking takes some minutes the
  first time, the world's about an hour. Then those within 5 % of you are counted again hourly, those with at least half
  your count daily, the others weekly.

### Your country

By default it is the one your GitHub profile's location names: in English, in Japanese or in the country's own language
(`Japan`, `日本`, `Deutschland`), by a common short form (`USA`, `UK`), or by a city (`Berlin`, `福岡`; few outside
Japan). The country's row opens a choice of the 138 countries that have a list, for a location it can't read or another
country's ranking. **Automatic** goes back to the profile's.

## The all-time rank

The last row is your rank on [commit-history.com](https://commit-history.com) by everything you ever did on GitHub,
among everyone looked up there, and how it moved in the last month. A click shows the rank of each kind of contribution.
The site counts a month once it is over, so the rank jumps on the first days of a month.

The site has no API and shows only its top 250, so there is no next one to pass here. The plugin reads your own page
once a day; the site lists it under "Recently looked up" then.

## What it asks, and whom

Your contributions stay on your Pi. To read, it asks:

| Whom | What | How often |
| --- | --- | --- |
| GitHub, with your `gh` login | your contributions, and the yearly count of the people in the rankings | as above |
| [Top GitHub Users](https://github.com/gayanvoice/top-github-users) (on GitHub), [committers.top](https://committers.top) | their lists | weekly, and when the country changes |
| [commit-history.com](https://commit-history.com) | the public page of **your GitHub login**, which the site then lists under "Recently looked up" | daily, and when you refresh, at most hourly |

This plugin is made by none of them.

## Develop

```sh
npm install --ignore-scripts
npm run format
npm run check
npm test
npm run test:page
```

`npm run test:page` runs the view in a page of a real browser: it needs Chrome or Chromium (`CHROMIUM_BIN` names one it
doesn't find by itself).

To release, raise the version in `package.json` (and its lockfile) and `plugin.json`, and add its section to
`CHANGELOG.md`. Once that is on `main`, run the workflow **Manual Release**: it makes the GitHub release and publishes to
npm by Trusted Publishing.

## License

[MIT](LICENSE)
