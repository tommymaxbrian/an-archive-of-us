<!--
	Персонаж мультсцены: вырезанная картинка + плоские накладки поверх неё
	(веки для моргания, зрачки для взгляда, рот для разговора, подвижная кисть с рукой-«палочкой»).
	Сама картинка не перерисовывается — накладки того же цвета, что кожа и белки глаз.
	Двигает всё это таймлайн (timeline.ts) через data-атрибуты, сам компонент ничего не анимирует.
	a.sit — сидит на земле: картинка обрезана по поясу (cast.seat), снизу — скрещённые ноги;
	a.bike — едет на велосипеде (велосипед рисуется здесь же, персонаж приподнят).
-->
<script lang="ts">
	import { media } from '#lib/utils/media.ts';
	import { kOf, topOf, BIKE_LIFT, type CastMember, type SceneActor } from './data.ts';

	let { a, c, lines }: { a: SceneActor; c: CastMember; lines: { i: number; text: string; shout: boolean }[] } = $props();

	const k = $derived(kOf(c));
	const src = $derived(media(c.src));
	const hands = $derived(Object.entries(c.hands) as ['L' | 'R', NonNullable<CastMember['hands']['L']>][]);
	// дырки в картинке там, где нарисованы подвижные кисти (их заменяют копии-кисти сверху)
	const mask = $derived(
		hands.length
			? hands.map(([, h]) => `radial-gradient(circle ${h.r + 1}px at ${h.x}px ${h.y}px, transparent 97%, #000 100%)`).join(', ')
			: 'none'
	);
	const mouthOpenByDefault = $derived(!!c.mouth.openByDefault);
	const seat = $derived(a.sit ? c.seat : undefined);
	// где низ картинки относительно точки актёра: сидя — пояс на земле, на велосипеде — приподнят
	const poseTop = $derived(seat ? -seat.y * k : -c.h * k - (a.bike ? BIKE_LIFT : 0));
	const clip = $derived(seat ? `inset(0 0 ${c.h - seat.y}px 0)` : 'none');
	const spokes = [0, 45, 90, 135];
</script>

<div class="actor" data-actor={a.id} style="left: {a.x}px; top: {a.y}px; z-index: {a.z}">
	<div class="pose" data-part="pose" style="width: {c.w * k}px; height: {c.h * k}px; left: {(-c.w * k) / 2}px; top: {poseTop}px">
		<div class="rig" data-part="rig" data-lid="open" style="width: {c.w}px; height: {c.h}px; transform: scale({k}); clip-path: {clip}">
			{#each hands as [, h], j (j)}
				<div class="patch" style="left: {h.patch[0] - h.patch[2]}px; top: {h.patch[1] - h.patch[2]}px; width: {h.patch[2] * 2}px; height: {h.patch[2] * 2}px; background: {h.sleeve}"></div>
			{/each}
			<img class="base" {src} alt={c.label} width={c.w} height={c.h} draggable="false" style="mask-image: {mask}; -webkit-mask-image: {mask}; mask-composite: intersect; -webkit-mask-composite: source-in" />

			{#if c.pupils !== false}
				{#each c.eyes as e, j (j)}
					{@const r = (e.r ?? 40) - 1.5}
					<div class="eye" data-part="eye" style="left: {e.x - r}px; top: {e.y - r}px; width: {r * 2}px; height: {r * 2}px; background: {c.eyeWhite}">
						<div class="pupil" data-part="pupil" style="left: {(e.px ?? e.x) - (e.x - r) - (c.pupil ?? 6)}px; top: {(e.py ?? e.y) - (e.y - r) - (c.pupil ?? 6)}px; width: {(c.pupil ?? 6) * 2}px; height: {(c.pupil ?? 6) * 2}px"></div>
					</div>
				{/each}
			{/if}
			{#each c.eyes as e, j (j)}
				{@const rx = (e.rx ?? e.r ?? 40) + 1}
				{@const ry = (e.ry ?? e.r ?? 40) + 1}
				<div class="lidclip" style="left: {e.x - rx}px; top: {e.y - ry}px; width: {rx * 2}px; height: {ry * 2}px">
					<div class="lid" style="background: {c.skin}"></div>
				</div>
			{/each}

			<!-- румянец (появляется, когда персонаж пьянеет) -->
			{#each c.eyes as e, j (j)}
				{@const r = e.r ?? e.rx ?? 40}
				<div class="blush" data-part="blush" style="left: {e.x - r * 0.62 + (j ? r * 0.25 : -r * 0.25)}px; top: {e.y + r * 1.05}px; width: {r * 1.24}px; height: {r * 0.62}px"></div>
			{/each}

			<div class="mouth" data-part="mouth" data-frame="none" class:obd={mouthOpenByDefault} style="left: {c.mouth.x}px; top: {c.mouth.y}px; --mw: {c.mouth.w}px">
				<div class="cover" style="background: {c.skin}"></div>
				<svg class="f f-o1" viewBox="-50 -20 100 40" aria-hidden="true"><path d="M-20 -6 Q0 -9 20 -6 Q14 12 0 12 Q-14 12 -20 -6Z" /></svg>
				<svg class="f f-o2" viewBox="-50 -20 100 40" aria-hidden="true"><path d="M-27 -9 Q0 -13 27 -9 Q20 19 0 19 Q-20 19 -27 -9Z" /><path class="tongue" d="M-11 13 Q0 5 11 13 Q6 18 0 18 Q-6 18 -11 13Z" /></svg>
				<svg class="f f-laugh" viewBox="-50 -20 100 40" aria-hidden="true"><path d="M-36 -12 Q0 -16 36 -12 Q28 26 0 26 Q-28 26 -36 -12Z" /><path class="teeth" d="M-30 -11 Q0 -14 30 -11 L28 -5 Q0 -8 -28 -5Z" /><path class="tongue" d="M-15 18 Q0 7 15 18 Q8 25 0 25 Q-8 25 -15 18Z" /></svg>
				<svg class="f f-shut" viewBox="-50 -20 100 40" aria-hidden="true"><path class="line" d="M-16 2 Q0 9 16 2" /></svg>
			</div>

			{#each hands as [side, h] (side)}
				<div class="arm" data-arm={side} style="left: {h.cuff[0] - h.r * 0.52}px; top: {h.cuff[1] - h.r * 0.52}px; height: {h.r * 1.04}px; background: {h.sleeve}; transform-origin: {h.r * 0.52}px 50%"></div>
				<div class="hand" data-hand={side} style="left: {h.x - h.r}px; top: {h.y - h.r}px; width: {h.r * 2}px; height: {h.r * 2}px">
					{#if a.item === 'glass'}
						<!-- бокал белого вина (разбавленного) -->
						<svg class="can glass" data-part="can" viewBox="0 0 46 80" style="left: {h.r - 40}px; top: {h.r - 124}px" aria-hidden="true">
							<path d="M8 4 L38 4 Q40 30 23 40 Q6 30 8 4Z" fill="#E9F3FF" stroke="#161616" stroke-width="3" />
							<path d="M10 16 L36 16 Q35 30 23 37 Q11 30 10 16Z" fill="#F1EBB0" />
							<path d="M23 40 L23 70 M12 74 L34 74" fill="none" stroke="#161616" stroke-width="3.5" stroke-linecap="round" />
						</svg>
					{:else}
						<svg class="can" data-part="can" viewBox="0 0 46 80" style="left: {h.r - 23}px; top: {h.r - 66}px" aria-hidden="true">
							<path d="M5 6 Q23 0 41 6 L41 74 Q23 80 5 74Z" fill="#5B8FD9" stroke="#161616" stroke-width="3.5" />
							<path d="M5 30 L41 30 L41 46 L5 46Z" fill="#F4F1E8" stroke="#161616" stroke-width="2.5" />
							<path d="M8 6 Q23 11 38 6" fill="none" stroke="#161616" stroke-width="2.5" />
						</svg>
					{/if}
					<div class="disc" style="background-image: url({src}); background-size: {c.w}px {c.h}px; background-position: {-(h.x - h.r)}px {-(h.y - h.r)}px"></div>
				</div>
			{/each}

			{#if c.smoke}
				<!-- дымок от самокрутки: идёт всегда, рывками -->
				<div class="smoke" style="left: {c.smoke[0]}px; top: {c.smoke[1]}px" aria-hidden="true"><i></i><i></i><i></i></div>
			{/if}
			<div class="exhale" data-part="exhale" style="left: {c.mouth.x}px; top: {c.mouth.y}px" aria-hidden="true"><i></i><i></i><i></i></div>
			<div class="zzz" style="left: {(c.zzz?.[0] ?? 0.82) * c.w}px; top: {(c.zzz?.[1] ?? 0.16) * c.h}px; --zd: {c.zzz?.[2] ?? 1}" aria-hidden="true">
				<span data-part="z">z</span><span data-part="z">z</span><span data-part="z">Z</span><span data-part="z">Z</span>
			</div>
		</div>
		{#if seat}
			<!-- скрещённые ноги сидящего (в пикселях картинки, тот же масштаб) -->
			<svg class="lap" viewBox="0 0 {c.w} {c.h}" style="width: {c.w * k}px; height: {c.h * k}px" aria-hidden="true">
				<rect x={seat.l - 34} y={seat.y - 14} width={seat.r - seat.l + 68} height="62" rx="31" fill={seat.color} stroke="#161616" stroke-width="5" />
				<path d="M{(seat.l + seat.r) / 2 - 40} {seat.y + 6} Q{(seat.l + seat.r) / 2} {seat.y + 30} {(seat.l + seat.r) / 2 + 40} {seat.y + 6}" fill="none" stroke="#161616" stroke-width="4" stroke-linecap="round" />
				<ellipse cx={seat.l - 22} cy={seat.y + 32} rx="30" ry="18" fill="#141414" />
				<ellipse cx={seat.r + 22} cy={seat.y + 32} rx="30" ry="18" fill="#141414" />
			</svg>
		{/if}
	</div>

	{#if a.bike}
		<!-- велосипед: рама цвета из cast.bike, колёса со спицами (крутит таймлайн рывками) -->
		<svg class="bike" viewBox="-160 -200 320 210" aria-hidden="true">
			{#each [-105, 105] as wx, j (j)}
				<circle cx={wx} cy="-56" r="52" fill="none" stroke="#161616" stroke-width="12" />
				<circle cx={wx} cy="-56" r="52" fill="none" stroke="#55545a" stroke-width="5" />
				<g data-part="wheel" data-cx={wx}>
					{#each spokes as sp (sp)}<line x1={wx - 46} y1="-56" x2={wx + 46} y2="-56" stroke="#2a2a2e" stroke-width="2.5" transform="rotate({sp} {wx} -56)" />{/each}
				</g>
				<circle cx={wx} cy="-56" r="7" fill="#161616" />
			{/each}
			<path d="M-105 -56 L0 -58 L-34 -128 Z M-34 -128 L72 -132 L0 -58 M72 -132 L105 -56" fill="none" stroke="#161616" stroke-width="15" stroke-linejoin="round" />
			<path d="M-105 -56 L0 -58 L-34 -128 Z M-34 -128 L72 -132 L0 -58 M72 -132 L105 -56" fill="none" stroke={c.bike ?? '#3ec1b4'} stroke-width="8" stroke-linejoin="round" />
			<path d="M72 -132 L80 -168 M60 -172 L104 -164" fill="none" stroke="#161616" stroke-width="8" stroke-linecap="round" />
			<path d="M-62 -146 Q-34 -156 -14 -144 L-20 -136 L-58 -136 Z" fill="#161616" />
			<circle cx="0" cy="-58" r="13" fill="#3a3a3e" stroke="#161616" stroke-width="4" />
			<path d="M-10 -40 L10 -40" stroke="#161616" stroke-width="7" stroke-linecap="round" />
		</svg>
	{/if}

	{#each lines as l (l.i)}
		<div class="bubble" class:shout={l.shout} data-bubble={l.i} style="left: {c.bubble.dx}px; bottom: {topOf(a, c) + 26}px; --tail: {-c.bubble.dx}px" role="note">{l.text}</div>
	{/each}
</div>

<style>
	.actor {
		position: absolute;
		width: 0;
		height: 0;
	}
	.pose {
		position: absolute;
		transform-origin: 50% 100%;
	}
	.rig {
		position: absolute;
		left: 0;
		top: 0;
		transform-origin: 0 0;
	}
	.rig > * {
		position: absolute;
	}
	.base {
		left: 0;
		top: 0;
		width: 100%;
		height: 100%;
		mask-size: 100% 100%;
		mask-repeat: no-repeat;
		user-select: none;
		pointer-events: none;
	}
	.patch,
	.eye,
	.lidclip,
	.disc {
		border-radius: 50%;
	}
	.eye {
		opacity: 0;
		visibility: hidden;
		overflow: hidden;
	}
	.pupil {
		position: absolute;
		border-radius: 50%;
		background: #111;
	}
	.lidclip {
		overflow: hidden;
		pointer-events: none;
	}
	.lid {
		position: absolute;
		inset: 0;
		border-bottom: 5px solid #1c1c1c;
		transform: translateY(-110%);
	}
	.rig:global([data-lid='half']) .lid {
		transform: translateY(-50%);
	}
	.rig:global([data-lid='closed']) .lid {
		transform: translateY(0);
	}

	/* рот: кадры сменяются по data-frame; «none» — виден нарисованный рот */
	.mouth {
		width: 0;
		height: 0;
	}
	.mouth > * {
		position: absolute;
		display: none;
	}
	.cover {
		width: calc(var(--mw) + 20px);
		height: 34px;
		left: calc((var(--mw) + 20px) / -2);
		top: -16px;
		border-radius: 50%;
	}
	.mouth.obd .cover {
		height: 44px;
		top: -20px;
	}
	.mouth:not(:global([data-frame='none'])) .cover {
		display: block;
	}
	.f {
		width: calc(var(--mw) * 1.9);
		height: calc(var(--mw) * 0.76);
		left: calc(var(--mw) * -0.95);
		top: calc(var(--mw) * -0.3);
		overflow: visible;
	}
	.f path {
		fill: #161616;
	}
	.f .tongue {
		fill: #d9535f;
	}
	.f .teeth {
		fill: #fff;
	}
	.f .line {
		fill: none;
		stroke: #161616;
		stroke-width: 4;
		stroke-linecap: round;
	}
	.mouth:global([data-frame='o1']) .f-o1,
	.mouth:global([data-frame='o2']) .f-o2,
	.mouth:global([data-frame='laugh']) .f-laugh,
	.mouth:global([data-frame='shut']) .f-shut {
		display: block;
	}

	.blush {
		border-radius: 50%;
		background: #f07a8c;
		opacity: 0;
		visibility: hidden;
	}
	.lap {
		position: absolute;
		left: 0;
		top: 0;
		overflow: visible;
	}
	.bike {
		position: absolute;
		left: -160px;
		top: -200px;
		width: 320px;
		height: 210px;
		overflow: visible;
	}

	.arm {
		width: 0;
		border-radius: 999px;
		opacity: 0;
		visibility: hidden;
	}
	.hand > * {
		position: absolute;
	}
	.can {
		width: 46px;
		height: 80px;
		opacity: 0;
		visibility: hidden;
	}
	.can.glass {
		width: 80px;
		height: 139px;
	}
	.disc {
		inset: 0;
		background-repeat: no-repeat;
	}

	/* дым — серые «бумажные» кружки, движутся рывками (steps) */
	.smoke,
	.exhale {
		width: 0;
		height: 0;
	}
	.smoke i,
	.exhale i {
		position: absolute;
		border-radius: 50%;
		background: #d8d8d8;
		border: 3px solid #9a9a9a;
	}
	.smoke i {
		width: 18px;
		height: 18px;
		left: -9px;
		top: -9px;
		opacity: 0;
		animation: puff 2.4s steps(6) infinite;
	}
	.smoke i:nth-child(2) {
		animation-delay: 0.8s;
	}
	.smoke i:nth-child(3) {
		animation-delay: 1.6s;
	}
	@keyframes puff {
		0% {
			opacity: 0.9;
			transform: translate(0, 0) scale(0.6);
		}
		100% {
			opacity: 0;
			transform: translate(-14px, -90px) scale(1.6);
		}
	}
	.exhale {
		opacity: 0;
		visibility: hidden;
	}
	.exhale i {
		width: 34px;
		height: 26px;
	}
	.exhale i:nth-child(1) {
		left: -46px;
		top: -10px;
	}
	.exhale i:nth-child(2) {
		left: -18px;
		top: -26px;
		width: 42px;
		height: 32px;
	}
	.exhale i:nth-child(3) {
		left: 14px;
		top: -12px;
	}

	.zzz span {
		position: absolute;
		font: 700 44px/1 'IBM Plex Mono', monospace;
		color: #fff;
		-webkit-text-stroke: 3px #161616;
		paint-order: stroke;
		opacity: 0;
		visibility: hidden;
	}
	.zzz span:nth-child(2) {
		left: calc(30px * var(--zd));
		top: -40px;
		font-size: 54px;
	}
	.zzz span:nth-child(3) {
		left: calc(64px * var(--zd));
		top: -92px;
		font-size: 66px;
	}
	.zzz span:nth-child(4) {
		left: calc(104px * var(--zd));
		top: -156px;
		font-size: 78px;
	}

	/* облачко реплики (в единицах сцены, не масштабируется вместе с персонажем) */
	.bubble {
		position: absolute;
		transform: translateX(-50%);
		transform-origin: 50% 100%;
		width: max-content;
		max-width: 380px;
		padding: 10px 20px 12px;
		background: #fff;
		color: #141414;
		border: 4px solid #141414;
		border-radius: 26px;
		font: 600 36px/1.05 'Caveat', cursive;
		text-align: center;
		opacity: 0;
		visibility: hidden;
		z-index: 20;
	}
	/* крик: острые углы, крупные красные буквы */
	.bubble.shout {
		border-radius: 6px;
		border-width: 6px;
		font-size: 42px;
		font-weight: 700;
		color: #c8102e;
		text-transform: uppercase;
		transform: translateX(-50%) rotate(-2deg);
	}
	.bubble::after,
	.bubble::before {
		content: '';
		position: absolute;
		left: calc(50% + var(--tail) * 0.6);
		top: 100%;
		border: 14px solid transparent;
		border-top-color: #141414;
		border-bottom: 0;
		transform: translateX(-50%);
	}
	.bubble::after {
		top: calc(100% - 6px);
		border-width: 10px 10px 0;
		border-top-color: #fff;
	}
	:global(:root[data-motion='reduced']) .smoke i {
		animation: none;
		opacity: 0.7;
	}
</style>
