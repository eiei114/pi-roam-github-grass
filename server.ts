// The server's part: the graph, the ranking and the all-time rank, and the owners' objects over them.
import { defineFacet } from "@earendil-works/pi-roam/v1";
import { admitOwner } from "@earendil-works/pi-roam/v1/server";
import { AllTimeReader, serveAllTime } from "./all-time.ts";
import { AllTimeRank, Grass, Ranks, Refresh } from "./contract.ts";
import { Ranking, serveRanking } from "./ranking.ts";
import { Reader, serveReader } from "./reader.ts";

export default defineFacet((host) => {
	serveReader(host);
	serveRanking(host);
	serveAllTime(host);
	host.serve(Grass, (_params, _principal, _admitted, self) => ({ shown: self.get(Reader, {}).shown }), {
		admit: admitOwner,
	});
	host.serve(
		Ranks,
		(_params, _principal, _admitted, self) => {
			const { standing, country, choose } = self.get(Ranking, {});
			return { standing, country, choose };
		},
		{ admit: admitOwner },
	);
	host.serve(
		AllTimeRank,
		(_params, _principal, _admitted, self) => ({ allTime: self.get(AllTimeReader, {}).allTime }),
		{
			admit: admitOwner,
		},
	);
	host.serve(
		Refresh,
		(_params, _principal, _admitted, self) => {
			const reader = self.get(Reader, {});
			const allTime = self.get(AllTimeReader, {});
			const ranking = self.get(Ranking, {});
			return {
				now: async (ctx) => {
					const [read] = await Promise.all([reader.refresh(ctx), allTime.refresh(ctx)]);
					// After the graph: the ranking compares with its total.
					await ranking.refresh(ctx);
					return read;
				},
			};
		},
		{ admit: admitOwner },
	);
});
