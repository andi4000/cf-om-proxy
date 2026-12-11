/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */

export default {
	async fetch(req, env) {
		if (!env.UPSTREAM) throw new Error('UPSTREAM env var is not set');

		const url = new URL(req.url);

		// debug: /fail/<code>/... returns the status without calling upstream
		const m = url.pathname.match(/^\/fail\/([45]\d\d)(\/.*)?$/);
		if (m) {
			return Response.json({ error: true, reason: `Simulated ${m[1]} from proxy` }, { status: Number(m[1]) });
		}

		const up = new URL(url.pathname, env.UPSTREAM);
		for (const [k, v] of url.searchParams) up.searchParams.set(k, v);

		// round coords (~1 km) so nearby clients share a cache entry
		for (const k of ['latitude', 'longitude']) {
			const v = up.searchParams.get(k);
			if (v)
				up.searchParams.set(
					k,
					v
						.split(',')
						.map((x) => parseFloat(x).toFixed(2))
						.join(','),
				);
		}
		up.searchParams.sort();

		const res = await fetch(up, {
			cf: {
				cacheEverything: true,
				cacheTtlByStatus: { '200-299': 900, '400-599': 0 }, // don't cache 429s
			},
		});
		return new Response(res.body, res);
	},
};
