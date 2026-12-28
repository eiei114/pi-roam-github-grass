// The page's part: the graph in the coding app's sidebar. A header section, as every tab of the Threads plugin's rail
// draws those; it shows itself at the sidebar's foot (`at-foot.tsx`).
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CodingRailSections } from "@earendil-works/pi-roam/v1/web/coding";
import { GrassSection } from "./graph.tsx";
import { messages } from "./messages.ts";
import { githubGrassPlugin } from "./plugin.ts";

export default defineFacet((_host, self) => {
	self.contribute(CodingRailSections, [
		{ slot: "header", part: githubGrassPlugin.id("graph"), order: 80, component: GrassSection },
	]);
	self.contribute(Translations, messages.translations);
});
