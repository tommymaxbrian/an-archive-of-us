/**
 * КАРТА GO OUT «в стиле GTA» из данных OpenStreetMap (© участники OpenStreetMap, лицензия ODbL).
 * Запускается вручную, один раз (не при каждой сборке):
 *   node scripts/gta-map.mjs <путь к valencia-osm.json>
 * valencia-osm.json — выгрузка Overpass (улицы, парки, вода, побережье, ж/д) для прямоугольника вокруг
 * центра Валенсии; запрос — в docs/MAP-GUIDE… см. комментарий QUERY ниже. Сам файл большой и в проект не кладётся.
 * Результат — static/media/map/valencia-gta.svg: тёмная «игровая» карта, улицы сохранены как есть,
 * упрощены до точности ~1 пикселя. Точки клубов и баров рисует уже сайт (content/archive/map.json).
 *
 * QUERY (Overpass, bbox 39.425,-0.435,39.505,-0.295): way[highway~motorway|trunk|primary|secondary|tertiary|
 * unclassified|residential|*_link|living_street|pedestrian], way/relation[leisure~park|garden],
 * way[landuse~grass|recreation_ground|forest|meadow|farmland|orchard], way[natural~coastline|water|beach|sand],
 * relation[natural=water], way[waterway~riverbank|river|canal], way[railway=rail]; out geom qt;
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const SRC = process.argv[2];
if (!SRC || !fs.existsSync(SRC)) {
	console.error('Укажи путь к выгрузке OpenStreetMap: node scripts/gta-map.mjs valencia-osm.json');
	process.exit(1);
}
const OUT = path.join(root, 'static/media/map/valencia-gta.svg');

// кадр карты — content/archive/map.json (view), подобран под картинку автора: от Кампанара до порта, от нового русла Турии до моря
const VIEW = JSON.parse(fs.readFileSync(path.join(root, 'content/archive/map.json'), 'utf8')).view;
const W = 1600;
const K = Math.cos((((VIEW.s + VIEW.n) / 2) * Math.PI) / 180);
const H = Math.round((W * (VIEW.n - VIEW.s)) / ((VIEW.e - VIEW.w) * K));
const X = (lon) => ((lon - VIEW.w) / (VIEW.e - VIEW.w)) * W;
const Y = (lat) => ((VIEW.n - lat) / (VIEW.n - VIEW.s)) * H;

/* ---------- упрощение линий (Дуглас — Пекер) ---------- */
function simplify(pts, tol) {
	if (pts.length < 3) return pts;
	// замкнутый контур (парк, вода): начало = конец, делим пополам, иначе алгоритм схлопывает его в точку
	const [fx, fy] = pts[0];
	const [lx, ly] = pts[pts.length - 1];
	if (pts.length > 4 && Math.abs(fx - lx) < 0.01 && Math.abs(fy - ly) < 0.01) {
		const m = pts.length >> 1;
		return simplify(pts.slice(0, m + 1), tol).concat(simplify(pts.slice(m), tol).slice(1));
	}
	const keep = new Uint8Array(pts.length);
	keep[0] = keep[pts.length - 1] = 1;
	const st = [[0, pts.length - 1]];
	while (st.length) {
		const [a, b] = st.pop();
		const [ax, ay] = pts[a];
		const [bx, by] = pts[b];
		const dx = bx - ax;
		const dy = by - ay;
		const L = Math.hypot(dx, dy) || 1;
		let md = 0;
		let mi = -1;
		for (let i = a + 1; i < b; i++) {
			const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L;
			if (d > md) {
				md = d;
				mi = i;
			}
		}
		if (md > tol && mi > 0) {
			keep[mi] = 1;
			st.push([a, mi], [mi, b]);
		}
	}
	return pts.filter((_, i) => keep[i]);
}
const inView = (pts, pad = 40) => pts.some(([x, y]) => x > -pad && x < W + pad && y > -pad && y < H + pad);
const n1 = (v) => Math.round(v * 2) / 2;
const d = (pts, close) => {
	let s = '';
	pts.forEach(([x, y], i) => (s += (i ? 'L' : 'M') + n1(x) + ' ' + n1(y)));
	return close ? s + 'Z' : s;
};
const proj = (geom) => geom.map((g) => [X(g.lon), Y(g.lat)]);

/* ---------- разбор выгрузки ---------- */
const osm = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const roads = { big: [], main: [], mid: [], small: [], link: [] };
const parks = [];
const water = [];
const sand = [];
const rail = [];
const coast = [];
const cls = (h) =>
	/^(motorway|trunk)$/.test(h) ? 'big' : /^(primary|secondary)$/.test(h) ? 'main' : /_link$/.test(h) ? 'link' : /^(tertiary|unclassified)$/.test(h) ? 'mid' : 'small';

for (const el of osm.elements) {
	const t = el.tags ?? {};
	// у отношений (большие парки, вода) внешняя граница собрана из кусков — склеиваем их в кольца
	const rings = el.type === 'way' ? [proj(el.geometry ?? [])] : el.type === 'relation' ? chains((el.members ?? []).filter((m) => m.role === 'outer' && m.geometry).map((m) => proj(m.geometry)), true) : [];
	for (const pts of rings) {
		if (pts.length < 2) continue;
		// берег берём целиком (и за кадром) — иначе цепочка рвётся и море не замкнуть
		if (t.natural === 'coastline') {
			coast.push(pts);
			continue;
		}
		if (!inView(pts)) continue;
		if (t.highway) roads[cls(t.highway)].push(simplify(pts, 0.6));
		else if (t.natural === 'coastline') coast.push(pts);
		else if (t.railway) rail.push(simplify(pts, 0.8));
		else if (t.leisure || /^(grass|recreation_ground|forest|meadow|farmland|orchard)$/.test(t.landuse ?? '')) parks.push(simplify(pts, 0.8));
		else if (t.natural === 'beach' || t.natural === 'sand') sand.push(simplify(pts, 0.8));
		else if (t.natural === 'water' || t.waterway === 'riverbank') water.push(simplify(pts, 0.8));
	}
}

/* ---------- море: склеиваем береговую линию и замыкаем по правому краю ---------- */
function chains(ways, flip = false) {
	const list = ways.map((w) => w.slice());
	let changed = true;
	while (changed) {
		changed = false;
		for (let i = 0; i < list.length && !changed; i++)
			for (let j = 0; j < list.length && !changed; j++) {
				if (i === j) continue;
				const a = list[i];
				const b = list[j];
				const ae = a[a.length - 1];
				const near = (q) => Math.abs(ae[0] - q[0]) < 0.01 && Math.abs(ae[1] - q[1]) < 0.01;
				if (near(b[0]) || (flip && near(b[b.length - 1]))) {
					const bb = near(b[0]) ? b : b.slice().reverse();
					list[i] = a.concat(bb.slice(1));
					list.splice(j, 1);
					changed = true;
				}
			}
	}
	return list;
}
const coastChain = chains(coast).sort((a, b) => b.length - a.length)[0] ?? [];
// береговая линия OSM: суша слева. Здесь берег идёт с юга на север, море справа → замыкаем через правый край
let sea = '';
if (coastChain.length) {
	const c = simplify(coastChain, 0.6);
	const first = c[0];
	const last = c[c.length - 1];
	const poly = [...c, [W + 60, Math.min(last[1], -60)], [W + 60, Math.max(first[1], H + 60)], [first[0], Math.max(first[1], H + 60)]];
	sea = d(poly, true);
}

/* ---------- SVG ---------- */
const join = (arr, close) => arr.map((p) => d(p, close)).join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<!-- AN ARCHIVE OF US · Valencia в стиле игровой карты. Данные: © участники OpenStreetMap (ODbL) -->
<defs>
<radialGradient id="sea" cx="0.55" cy="0.55" r="0.9"><stop offset="0" stop-color="#3b77a6"/><stop offset="1" stop-color="#1d4467"/></radialGradient>
<pattern id="grain" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#30373b"/><rect width="1" height="1" fill="#353c40"/><rect x="2" y="2" width="1" height="1" fill="#2c3236"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#grain)"/>
<path d="${join(parks, true)}" fill="#3c5434"/>
<path d="${join(sand, true)}" fill="#8f8158"/>
<path d="${sea}" fill="url(#sea)" stroke="#5f9fd0" stroke-width="2"/>
<path d="${join(water, true)}" fill="#2f6593" stroke="#4f8fc2" stroke-width="0.8"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="${join(rail)}" stroke="#585f63" stroke-width="1" stroke-dasharray="3 2"/>
<path d="${join(roads.small)}" stroke="#7d878c" stroke-width="1"/>
<path d="${join(roads.mid)}" stroke="#a3acb0" stroke-width="1.6"/>
<path d="${join(roads.link)}" stroke="#c9cfd2" stroke-width="1.6"/>
<path d="${join(roads.main)}" stroke="#1d2124" stroke-width="4"/>
<path d="${join(roads.main)}" stroke="#d6dadc" stroke-width="2.4"/>
<path d="${join(roads.big)}" stroke="#1d2124" stroke-width="5.6"/>
<path d="${join(roads.big)}" stroke="#e9d9a0" stroke-width="3.6"/>
</g>
</svg>
`;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, svg);
console.log(`[gta-map] ${W}×${H}, ${(svg.length / 1024).toFixed(0)} КБ → ${path.relative(root, OUT)}`);
console.log(`[gta-map] улиц: ${Object.values(roads).reduce((a, r) => a + r.length, 0)}, парков: ${parks.length}, воды: ${water.length}, берег: ${coastChain.length} точек`);
