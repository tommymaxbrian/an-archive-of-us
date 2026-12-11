<!--
	Карта «VALENCIA MAP» в стиле карты из игры: настоящие улицы Валенсии (OpenStreetMap,
	картинка — scripts/gta-map.mjs), метки баров, клубов и поездок (content/archive/map.json → places).
	Карту можно таскать и приближать (мышь, колесо, пальцы, кнопки + −). Клик по метке — карточка места
	и «метка маршрута». Справа — легенда со списком мест.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { drives, gamePlaces, hasCut, gtaMap, mapAspect, places as allPlaces, texts } from '../data.ts';
	import { grant, hasFlag, openCut, openTrip, setFlag, toArchive, ui } from '../state.svelte.ts';
	import { placeDone, placeVisible } from '../story.svelte.ts';
	import DiaNoche from '#lib/games/dia-noche/DiaNoche.svelte';
	import { game as dn } from '#lib/games/dia-noche/logic.svelte.ts';
	import AlinaScene from './AlinaScene.svelte';
	import SideJarvito from './SideJarvito.svelte';
	import mapTalk from '#content/jarvito/map.json';
	import explainTalk from '#content/jarvito/explain.json';
	import { markSaid, mem, wasSaid } from '#lib/jarvito/memory.svelte.ts';
	import { fmt } from '#lib/jarvito/data.ts';
	import { collapse, jv } from '#lib/jarvito/say.svelte.ts';

	/* ---------- jarvito сбоку: комментирует карту (content/jarvito/map.json) ---------- */
	const MT = mapTalk as unknown as { how: string; enter: string[]; places: Record<string, string[]>; kinds: Record<string, string[]>; done: string[]; idle: string[] };
	let jline = $state<{ t: string; n: number } | null>(null);
	let jn = 0;
	const any = (l: string[] | undefined) => (l?.length ? l[Math.floor(Math.random() * l.length)] : '');
	// говорит в одном месте за раз: пока по центру важный диалог, окошко сбоку молчит — реплика ждёт
	let held: string | null = null;
	/** ждём, пока появится и закроется вопрос по центру (иначе реплика сбоку и диалог заговорили бы разом) */
	let waitAsk = false;
	function jsay(t: string) {
		if (!t) return;
		const x = fmt(t, { name: mem.name });
		if (jv.open && jv.cur?.big) held = x;
		else jline = { t: x, n: ++jn };
	}
	$effect(() => {
		const busy = jv.open && !!jv.cur?.big;
		if (busy) waitAsk = false;
		if (!busy && held && !waitAsk)
			untrack(() => {
				const x = held!;
				held = null;
				setTimeout(() => (jline = { t: x, n: ++jn }), 700);
			});
	});
	// реплика чата, показанная на карте (ответ на её выбор в диалоге), — в окошко сбоку, а не в невидимый чат
	$effect(() => {
		const m = jv.cur;
		if (m && !m.big && jv.open)
			untrack(() => {
				jsay(m.text);
				collapse();
			});
	});
	// первый раз — как пользоваться картой, потом — короткая реплика при входе
	$effect(() =>
		untrack(() => {
			// сейчас по центру будет вопрос «чем займёмся» (первый заход) — инструктаж подождёт, пока она ответит
			const askSoon = hasFlag('beat:map') && !hasFlag('beat:first');
			const t = !wasSaid('ex:map') ? MT.how : any(MT.enter);
			markSaid('ex:map');
			if (askSoon) {
				held = fmt(t, { name: mem.name });
				waitAsk = true;
				// вопрос так и не появился (например, сюжет выключен) — через 8 с говорим как обычно
				setTimeout(() => {
					if (waitAsk && held) {
						waitAsk = false;
						jline = { t: held, n: ++jn };
						held = null;
					}
				}, 8000);
			} else jsay(t);
		})
	);
	// выбрала точку — про неё; долго ничего не делает — пинает
	$effect(() => {
		const id = sel;
		if (id) untrack(() => {
			const k = allPlaces.find((q) => q.id === id)?.kind ?? '';
			jsay(placeDone(id) && Math.random() < 0.6 ? any(MT.done) : any(MT.places[id]) || any(MT.kinds[k]));
		});
		const t = setTimeout(() => jsay(any(MT.idle)), 45_000);
		return () => clearTimeout(t);
	});
	// появилась плашка поездок — объяснить один раз
	$effect(() => {
		if (hasFlag('alina') && !wasSaid('ex:car')) {
			markSaid('ex:car');
			jsay(explainTalk.car.t);
		}
	});

	// точки появляются по сюжету (D-036): сначала выбранный тип (бары / клубы), потом остальные, волга — после диа ноче
	const places = $derived(allPlaces.filter((p) => placeVisible(p.id)));
	let alina = $state(false);
	let drivesOpen = $state(false);
	// DIA NOCHE дошла до финала — после выхода: на рабочий стол и награды
	let dnEnded = false;
	$effect(() => {
		if (dn.mode === 'ending') dnEnded = true;
	});
	function exitDiaNoche() {
		play = false;
		if (!dnEnded) return;
		dnEnded = false;
		ui.mode = 'desk';
		grant('game:dia-noche');
	}

	type Kind = 'bar' | 'club' | 'trip';
	const KIND: Record<Kind, { label: string; color: string; icon: string }> = {
		bar: { label: 'BAR', color: '#f5c518', icon: 'M5 5h14l-6 7v5h3v2H8v-2h3v-5z' },
		club: { label: 'CLUB', color: '#d94fb0', icon: 'M10 17.5a3 3 0 1 1-2-2.83V5.5l10-2v11a3 3 0 1 1-2-2.83V7.2l-6 1.2z' },
		trip: { label: 'TRIP', color: '#5aa9e6', icon: 'M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0v5l-8 5v2l8-2.5v5l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z' }
	};

	let vp: HTMLDivElement;
	let size = $state({ w: 1, h: 1 });
	// вид: масштаб относительно «заполнить экран» и сдвиг центра (в долях карты)
	let z = $state(1);
	let cx = $state(0.5);
	let cy = $state(0.5);
	let sel = $state<string | null>(null);
	let legend = $state(false);
	// у бара dia noche есть своя 3D-игра (DIA NOCHE: LAST CALL)
	let play = $state(false);
	const cur = $derived(places.find((p) => p.id === sel));
	function act(id: string) {
		const g = gamePlaces[id];
		if (!g) return;
		// место с мгновенной наградой (spook, del mundo): награда только после кнопки «отправиться», не при выборе точки
		if (g.kind === 'instant') grant(g.event);
		else if (g.kind === 'cut') {
			// видео ещё нет — без заглушки: награда сразу, остаёмся на карте (как у spook / del mundo)
			if (hasCut(id)) openCut(id, 'map');
			else grant(g.event);
		}
		else if (g.kind === 'game') play = true;
		else if (g.kind === 'alina') alina = true;
	}
	const actLabel: Record<string, string> = { cut: '▶ СМОТРЕТЬ', game: '▶ PLAY LAST CALL', alina: '▶ ЗАГЛЯНУТЬ', instant: '▶ ОТПРАВИТЬСЯ' };

	// размер карты на экране при z = 1: закрывает весь экран (как пауза-карта в игре)
	const base = $derived(Math.max(size.w / mapAspect, size.h));
	const mh = $derived(base * z);
	const mw = $derived(mh * mapAspect);
	// не даём утащить карту за край
	function clamp() {
		const hx = size.w / mw / 2;
		const hy = size.h / mh / 2;
		cx = hx >= 0.5 ? 0.5 : Math.min(1 - hx, Math.max(hx, cx));
		cy = hy >= 0.5 ? 0.5 : Math.min(1 - hy, Math.max(hy, cy));
	}
	const tx = $derived(size.w / 2 - cx * mw);
	const ty = $derived(size.h / 2 - cy * mh);

	function zoomBy(k: number, px = size.w / 2, py = size.h / 2) {
		// точка под курсором остаётся на месте
		const mx = (px - tx) / mw;
		const my = (py - ty) / mh;
		z = Math.min(5, Math.max(1, z * k));
		const nh = base * z;
		const nw = nh * mapAspect;
		cx = mx - (px - size.w / 2) / nw;
		cy = my - (py - size.h / 2) / nh;
		clamp();
	}
	function focus(id: string) {
		const p = places.find((q) => q.id === id);
		if (!p) return;
		sel = id;
		if (z < 2) z = 2;
		cx = p.x / 100;
		cy = p.y / 100;
		clamp();
	}

	$effect(() => {
		const ro = new ResizeObserver(() => {
			size = { w: vp.clientWidth || 1, h: vp.clientHeight || 1 };
			clamp();
		});
		ro.observe(vp);
		return () => ro.disconnect();
	});

	// перетаскивание и щипок
	const pts = new Map<number, { x: number; y: number }>();
	let moved = 0;
	let pinch = 0;
	function down(e: PointerEvent) {
		pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
		moved = 0;
		if (pts.size === 2) {
			const [a, b] = [...pts.values()];
			pinch = Math.hypot(a.x - b.x, a.y - b.y);
		}
	}
	function move(e: PointerEvent) {
		const p = pts.get(e.pointerId);
		if (!p) return;
		const dx = e.clientX - p.x;
		const dy = e.clientY - p.y;
		p.x = e.clientX;
		p.y = e.clientY;
		if (pts.size === 2) {
			const [a, b] = [...pts.values()];
			const d = Math.hypot(a.x - b.x, a.y - b.y);
			if (pinch) zoomBy(d / pinch, (a.x + b.x) / 2 - vp.getBoundingClientRect().left, (a.y + b.y) / 2 - vp.getBoundingClientRect().top);
			pinch = d;
			moved += 10;
			return;
		}
		moved += Math.abs(dx) + Math.abs(dy);
		if (moved > 4) {
			// начинаем тащить — перехватываем указатель (до этого клики по меткам работают как обычно)
			if (!vp.hasPointerCapture(e.pointerId)) vp.setPointerCapture(e.pointerId);
			cx -= dx / mw;
			cy -= dy / mh;
			clamp();
		}
	}
	function up(e: PointerEvent) {
		pts.delete(e.pointerId);
		if (pts.size < 2) pinch = 0;
	}
	function wheel(e: WheelEvent) {
		e.preventDefault();
		const r = vp.getBoundingClientRect();
		zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX - r.left, e.clientY - r.top);
	}
	$effect(() => {
		vp.addEventListener('wheel', wheel, { passive: false });
		return () => vp.removeEventListener('wheel', wheel);
	});
	function key(e: KeyboardEvent) {
		const step = 60;
		const m: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
		if (m[e.key]) {
			e.preventDefault();
			cx += m[e.key][0] / mw;
			cy += m[e.key][1] / mh;
			clamp();
		} else if (e.key === '+' || e.key === '=') zoomBy(1.3);
		else if (e.key === '-') zoomBy(1 / 1.3);
	}
	// клик по метке не считается, если карту тащили
	const pick = (id: string) => {
		if (moved > 4) return;
		sel = sel === id ? null : id;
	};
</script>

<div class="screen gta">
	<!-- карта-«приложение»: тащится мышью/пальцем, стрелки двигают; метки внутри — настоящие кнопки -->
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		class="vp"
		bind:this={vp}
		role="application"
		aria-label="карта Валенсии: тащи мышью или пальцем, колесо или щипок — приблизить, стрелки — двигать"
		tabindex="0"
		onpointerdown={down}
		onpointermove={move}
		onpointerup={up}
		onpointercancel={up}
		onkeydown={key}
	>
		<div class="world" style="width: {mw}px; height: {mh}px; transform: translate({tx}px, {ty}px)">
			<img src={gtaMap} alt="" draggable="false" />
			{#each places as p (p.id)}
				{@const k = KIND[p.kind]}
				<button
					class="blip"
					class:on={sel === p.id}
					class:visited={placeDone(p.id)}
					data-place={p.id}
					data-done={placeDone(p.id)}
					style="left: {p.x}%; top: {p.y}%; --c: {k.color}"
					aria-label="{p.name} — {k.label}{placeDone(p.id) ? ' — пройдено' : ''}"
					onclick={() => pick(p.id)}
				>
					<span class="dot"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={k.icon} /></svg></span>
					{#if p.arrow}<span class="arrow {p.arrow}" aria-hidden="true">➜</span>{/if}
					<span class="name">{p.name}</span>
					<!-- пройденная точка: галочка; ещё не пройденная — пульсирует, чтобы было видно, куда ещё надо -->
					{#if placeDone(p.id)}<span class="chk" aria-hidden="true">✓</span>{:else}<span class="todo" aria-hidden="true"></span>{/if}
				</button>
			{/each}
		</div>
	</div>

	<!-- интерфейс поверх карты -->
	<div class="top">
		<button class="gbtn" onclick={toArchive}>← ARCHIVE</button>
		<h1 class="title">{texts.map.title}</h1>
	</div>
	<div class="note">{texts.map.note}</div>

	<button class="gbtn legend-toggle" aria-expanded={legend} onclick={() => (legend = !legend)}>LEGEND</button>
	<aside class="legend" class:open={legend} aria-label="легенда карты">
		<div class="lh">LEGEND</div>
		{#each Object.entries(KIND).filter(([kd]) => places.some((p) => p.kind === kd)) as [kind, k] (kind)}
			<div class="lk"><span class="dot sm" style="--c: {k.color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={k.icon} /></svg></span>{k.label}</div>
			{#each places.filter((p) => p.kind === kind) as p (p.id)}
				<button class="li" class:on={sel === p.id} class:visited={placeDone(p.id)} onclick={() => focus(p.id)}>{p.name}{placeDone(p.id) ? ' ✓' : ''}</button>
			{/each}
		{/each}
	</aside>

	{#if cur}
		{@const k = KIND[cur.kind]}
		<div class="card" role="status" data-testid="place-card">
			<div class="ck" style="background: {k.color}">{k.label}</div>
			<div class="cn">{cur.name}</div>
			<div class="cb">
				{#if gamePlaces[cur.id]?.kind === 'instant' && placeDone(cur.id)}<span class="done">✓ награда получена</span>
				{:else if gamePlaces[cur.id]}<button class="gbtn go" data-testid={cur.id === 'dia-noche' ? 'play-dianoche' : 'place-go'} onclick={() => act(cur.id)}>{actLabel[gamePlaces[cur.id].kind === 'cut' && !hasCut(cur.id) ? 'instant' : gamePlaces[cur.id].kind]}{placeDone(cur.id) ? ' ✓' : ''}</button>{/if}
				<button class="gbtn" aria-label="закрыть" onclick={() => (sel = null)}>✕</button>
			</div>
		</div>
	{/if}

	{#if play}<DiaNoche onexit={exitDiaNoche} />{/if}
	{#if alina}
		<AlinaScene
			ondone={() => {
				alina = false;
				setFlag('alina');
				grant('place:hannya');
			}}
		/>
	{/if}
	<!-- после встречи с Алиной: плашка поездок на машине (каждая — 3D-дорога + видео, потом рабочий стол) -->
	{#if hasFlag('alina')}
		<div class="car" class:up={!!cur}>
			<button class="gbtn" data-testid="car-trips" aria-expanded={drivesOpen} onclick={() => (drivesOpen = !drivesOpen)}>🚗 ПОЕЗДКА НА МАШИНЕ</button>
			{#if drivesOpen}
				<div class="picker">
					{#each drives as d (d.id)}<button class="gbtn" data-drive={d.id} onclick={() => openTrip(d.id)}>{d.title}{hasFlag('cut:car_' + d.id) ? ' ✓' : ''}</button>{/each}
				</div>
			{/if}
		</div>
	{/if}

	<SideJarvito line={jline} testid="map-jarvito" />

	<div class="zoom">
		<button class="gbtn" aria-label="приблизить" onclick={() => zoomBy(1.4)}>+</button>
		<button class="gbtn" aria-label="отдалить" onclick={() => zoomBy(1 / 1.4)}>−</button>
	</div>
	<div class="osm">© OpenStreetMap contributors</div>
</div>

<style>
	.gta {
		--g-font: 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif;
		--g-panel: rgba(8, 10, 12, 0.78);
		--g-fg: #f2f2f2;
		--g-acc: #d94fb0;
		background: #2b3134;
		overflow: hidden;
		font-family: var(--g-font);
		color: var(--g-fg);
	}
	.vp {
		position: absolute;
		inset: 0;
		touch-action: none;
		cursor: grab;
		outline: none;
	}
	.vp:active {
		cursor: grabbing;
	}
	.vp:focus-visible {
		box-shadow: inset 0 0 0 2px var(--g-acc);
	}
	.world {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.world img {
		width: 100%;
		height: 100%;
		display: block;
		user-select: none;
		pointer-events: none;
	}
	/* затемнение по краям, как у карты в меню паузы */
	.gta::after {
		content: '';
		position: absolute;
		inset: 0;
		pointer-events: none;
		background: radial-gradient(ellipse at center, transparent 55%, rgba(0, 0, 0, 0.55) 100%);
		z-index: 1;
	}
	.blip {
		position: absolute;
		transform: translate(-50%, -50%);
		display: flex;
		align-items: center;
		gap: 4px;
		padding: 0;
		background: none;
		border: 0;
		color: var(--g-fg);
		cursor: pointer;
		/* кликабельная зона больше значка */
		min-width: 44px;
		min-height: 44px;
		justify-content: flex-start;
	}
	.dot {
		flex: none;
		width: 26px;
		height: 26px;
		margin-left: 9px;
		border-radius: 50%;
		background: var(--c);
		border: 2px solid #0b0b0b;
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.35), 0 2px 6px rgba(0, 0, 0, 0.6);
		display: grid;
		place-items: center;
	}
	.dot svg {
		width: 16px;
		height: 16px;
		fill: #fff;
		filter: drop-shadow(0 1px 0 rgba(0, 0, 0, 0.5));
	}
	.dot.sm {
		width: 20px;
		height: 20px;
		margin: 0 8px 0 0;
	}
	.dot.sm svg {
		width: 12px;
		height: 12px;
	}
	.name {
		padding: 2px 6px;
		background: var(--g-panel);
		font-size: 13px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		text-shadow: 0 1px 0 #000;
	}
	.blip.on .dot {
		outline: 3px solid #fff;
		outline-offset: 1px;
	}
	.blip.on .name {
		background: var(--c);
		color: #0b0b0b;
		text-shadow: none;
	}
	.blip:focus-visible .dot {
		outline: 3px solid var(--g-acc);
	}
	.arrow {
		position: absolute;
		left: 13px;
		font-size: 26px;
		color: #ff3b30;
		text-shadow: 0 0 3px #000;
		pointer-events: none;
	}
	.arrow.up {
		top: -30px;
		transform: rotate(-110deg);
	}
	.arrow.right {
		left: 40px;
		top: 18px;
		transform: rotate(25deg);
	}
	/* пройденная точка — зелёная галочка на значке, сам значок приглушён */
	.chk {
		position: absolute;
		left: 26px;
		top: -2px;
		width: 18px;
		height: 18px;
		border-radius: 50%;
		background: #3ecf5a;
		border: 2px solid #0b0b0b;
		color: #0b0b0b;
		font-size: 11px;
		font-weight: 900;
		line-height: 14px;
		text-align: center;
	}
	.blip.visited .dot {
		filter: saturate(0.45) brightness(0.8);
	}
	.blip.visited .name {
		opacity: 0.75;
	}
	/* ещё не пройдено — кольцо пульсирует вокруг значка */
	.todo {
		position: absolute;
		left: 7px;
		top: 7px;
		width: 30px;
		height: 30px;
		border-radius: 50%;
		border: 2px solid var(--c);
		pointer-events: none;
		animation: ping 1.8s ease-out infinite;
	}
	@keyframes ping {
		from {
			transform: scale(0.9);
			opacity: 0.9;
		}
		to {
			transform: scale(1.7);
			opacity: 0;
		}
	}
	:global(:root[data-motion='reduced']) .todo {
		animation: none;
		opacity: 0.8;
	}
	.li.visited {
		color: #9aa3a6;
	}
	@media (hover: hover) {
		.blip:hover .name {
			background: var(--c);
			color: #0b0b0b;
			text-shadow: none;
		}
		.li:hover,
		.gbtn:hover {
			background: #fff;
			color: #0b0b0b;
		}
	}

	.top {
		position: absolute;
		top: 18px;
		left: 20px;
		z-index: 95;
		display: flex;
		align-items: center;
		gap: 18px;
	}
	.title {
		margin: 0;
		font-size: 44px;
		line-height: 1;
		font-weight: 900;
		font-style: italic;
		letter-spacing: 0.01em;
		text-transform: uppercase;
		color: #fff;
		-webkit-text-stroke: 1.5px #000;
		text-shadow: 3px 3px 0 #000;
	}
	.gbtn {
		min-height: 44px;
		min-width: 44px;
		padding: 6px 14px;
		background: var(--g-panel);
		color: var(--g-fg);
		border: 0;
		font-family: var(--g-font);
		font-size: 15px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		cursor: pointer;
	}
	.gbtn:focus-visible,
	.li:focus-visible {
		outline: 2px solid var(--g-acc);
		outline-offset: 2px;
	}
	.note {
		position: absolute;
		left: 22px;
		top: 76px;
		z-index: 95;
		font-family: var(--font-hand, cursive);
		font-size: 24px;
		color: #e4ff3a;
		text-shadow: 0 2px 4px #000;
		pointer-events: none;
	}
	.legend-toggle {
		display: none;
	}
	.legend {
		position: absolute;
		right: 18px;
		top: 18px;
		z-index: 95;
		width: 190px;
		max-height: calc(100% - 120px);
		overflow-y: auto;
		background: var(--g-panel);
		padding: 10px 10px 12px;
	}
	.lh {
		font-size: 18px;
		font-weight: 900;
		letter-spacing: 0.08em;
		padding: 0 0 8px;
		border-bottom: 2px solid #fff;
		margin-bottom: 8px;
	}
	.lk {
		display: flex;
		align-items: center;
		margin: 10px 0 4px;
		font-size: 14px;
		font-weight: 700;
		letter-spacing: 0.08em;
		color: #bfc5c8;
	}
	.li {
		display: block;
		width: 100%;
		min-height: 32px;
		padding: 4px 8px 4px 28px;
		background: transparent;
		color: var(--g-fg);
		border: 0;
		text-align: left;
		font-family: var(--g-font);
		font-size: 15px;
		font-weight: 700;
		text-transform: uppercase;
		cursor: pointer;
	}
	.li.on {
		background: #fff;
		color: #0b0b0b;
	}
	.card {
		position: absolute;
		left: 20px;
		bottom: 26px;
		z-index: 95;
		width: min(320px, calc(100% - 40px));
		background: var(--g-panel);
		border-left: 4px solid #fff;
	}
	.ck {
		display: inline-block;
		padding: 2px 8px;
		color: #0b0b0b;
		font-weight: 900;
		font-size: 13px;
		letter-spacing: 0.1em;
	}
	.cn {
		padding: 6px 12px 2px;
		font-size: 24px;
		line-height: 1.05;
		overflow-wrap: anywhere;
		font-weight: 900;
		font-style: italic;
		text-transform: uppercase;
	}
	.cb {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		padding: 6px 10px 10px;
	}
	.cb .gbtn {
		background: rgba(255, 255, 255, 0.12);
		white-space: normal;
		text-align: left;
	}
	.cb .go {
		flex: 1 1 auto;
	}
	.zoom {
		position: absolute;
		right: 18px;
		bottom: 34px;
		z-index: 95;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.zoom .gbtn {
		font-size: 22px;
		padding: 0;
	}
	/* поездки — справа внизу, рядом с зумом: не под карточкой места «отправиться» (она слева внизу), просьба автора 2026-12-11 */
	.car {
		position: absolute;
		right: 76px;
		bottom: 34px;
		z-index: 96;
		display: flex;
		flex-direction: column-reverse;
		align-items: flex-end;
		gap: 6px;
		max-width: calc(100% - 100px);
	}
	.picker {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		justify-content: flex-end;
	}
	.done {
		color: #7fdc6a;
		align-self: center;
	}
	.osm {
		position: absolute;
		right: 18px;
		bottom: 8px;
		z-index: 95;
		font-size: 11px;
		color: #c9cfd2;
		text-shadow: 0 1px 2px #000;
	}
	@media (max-width: 900px) {
		.title {
			font-size: 26px;
		}
		.top {
			left: 10px;
			top: 10px;
			gap: 10px;
		}
		.note {
			left: 12px;
			top: 62px;
			font-size: 20px;
		}
		.legend-toggle {
			display: block;
			position: absolute;
			right: 10px;
			top: 10px;
			z-index: 96;
		}
		.legend {
			display: none;
			top: 62px;
			right: 10px;
		}
		.legend.open {
			display: block;
		}
		.zoom {
			right: 10px;
		}
		.card {
			left: 10px;
			bottom: 22px;
		}
		.car {
			right: 64px;
		}
		/* на телефоне карточка места во всю ширину — поездки поднимаются над ней */
		.car.up {
			bottom: 170px;
		}
	}
</style>
