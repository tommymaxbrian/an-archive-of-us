<!--
	Улица летним вечером (сцена 1600×900): закатное небо полосами, разноцветные дома с балконами
	и зелёными ставнями, пальма, апельсиновое дерево, фонарь, тротуар и велодорожка.
	layer="back" — всё за персонажами; layer="front" — голубь и мелочи на дороге перед ними.
-->
<script lang="ts">
	let { layer }: { layer: 'back' | 'front' } = $props();

	// дома: x, ширина, высота, цвет, окна в ряд, этажей
	const houses = [
		{ x: -20, w: 300, top: 150, c: 'ochre', cols: 3 },
		{ x: 280, w: 250, top: 230, c: 'teal', cols: 2 },
		{ x: 530, w: 330, top: 120, c: 'terra', cols: 3 },
		{ x: 860, w: 270, top: 200, c: 'cream', cols: 2 },
		{ x: 1130, w: 260, top: 170, c: 'pinkh', cols: 2 },
		{ x: 1390, w: 240, top: 240, c: 'ochre', cols: 2 }
	];
	const windows = houses.flatMap((h, hi) => {
		const rows = Math.floor((560 - h.top - 60) / 120);
		const out: { x: number; y: number; bal: boolean; lit: boolean }[] = [];
		for (let r = 0; r < rows; r++)
			for (let c = 0; c < h.cols; c++) {
				const gap = h.w / h.cols;
				out.push({ x: h.x + gap * c + gap / 2, y: h.top + 50 + r * 120, bal: r % 2 === 0 && c % 2 === 0, lit: (hi + r + c) % 4 === 0 });
			}
		return out;
	});
	const dashes = Array.from({ length: 14 }, (_, i) => i * 120 + 20);
	const oranges = [[262, 452], [300, 432], [330, 470], [280, 490], [318, 500], [240, 478]];
</script>

{#if layer === 'back'}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- закатное небо полосами -->
		<rect class="k-sky1 ns" x="0" y="0" width="1600" height="600" />
		<rect class="k-sky2 ns" x="0" y="160" width="1600" height="440" />
		<rect class="k-sky3 ns" x="0" y="300" width="1600" height="300" />
		<circle class="k-sun" cx="1010" cy="250" r="60" />

		<!-- дома -->
		{#each houses as h, i (i)}
			<rect class="k-{h.c}" x={h.x} y={h.top} width={h.w} height={604 - h.top} />
			<rect class="k-roof" x={h.x - 8} y={h.top - 16} width={h.w + 16} height="22" />
		{/each}
		{#each windows as w, i (i)}
			<rect class={w.lit ? 'k-lit' : 'k-win'} x={w.x - 22} y={w.y} width="44" height="66" />
			<rect class="k-shutter" x={w.x - 46} y={w.y - 2} width="22" height="70" />
			<rect class="k-shutter" x={w.x + 24} y={w.y - 2} width="22" height="70" />
			{#if w.bal}
				<rect class="k-ink" x={w.x - 46} y={w.y + 66} width="92" height="8" />
				<path class="ln thin" d="M{w.x - 42} {w.y + 74} L{w.x - 42} {w.y + 104} M{w.x - 24} {w.y + 74} L{w.x - 24} {w.y + 104} M{w.x - 6} {w.y + 74} L{w.x - 6} {w.y + 104} M{w.x + 12} {w.y + 74} L{w.x + 12} {w.y + 104} M{w.x + 30} {w.y + 74} L{w.x + 30} {w.y + 104} M{w.x - 46} {w.y + 104} L{w.x + 46} {w.y + 104}" />
			{/if}
		{/each}
		<!-- бельё на верёвке между домами -->
		<path class="ln thin" d="M560 300 Q620 330 680 300" />
		<rect class="k-pinkc" x="580" y="312" width="22" height="30" /><rect class="k-paper" x="616" y="318" width="26" height="22" /><rect class="k-teal" x="650" y="310" width="18" height="28" />
		<!-- аптечный крест (мигает) -->
		<g class="cross">
			<rect class="k-green" x="1236" y="250" width="22" height="66" /><rect class="k-green" x="1214" y="272" width="66" height="22" />
		</g>
		<!-- кафе с маркизой -->
		<path class="k-awning" d="M880 470 L1110 470 L1126 512 L864 512Z" />
		<rect class="k-door" x="920" y="512" width="70" height="92" />
		<rect class="k-lit" x="1006" y="526" width="84" height="60" />

		<!-- тротуар и бордюр -->
		<rect class="k-walk" x="-4" y="600" width="1608" height="64" />
		<path class="ln thin" d="M100 600 L90 664 M300 600 L292 664 M500 600 L494 664 M700 600 L696 664 M900 600 L898 664 M1100 600 L1100 664 M1300 600 L1302 664 M1500 600 L1504 664" />
		<rect class="k-curb" x="-4" y="660" width="1608" height="16" />
		<!-- дорога и велодорожка -->
		<rect class="k-road" x="-4" y="674" width="1608" height="230" />
		<rect class="k-lane ns" x="0" y="770" width="1600" height="130" />
		<line class="lanel" x1="0" y1="770" x2="1600" y2="770" />
		{#each dashes as x (x)}<rect class="k-paper ns" {x} y="716" width="70" height="8" />{/each}
		<!-- значок велосипеда на дорожке -->
		<g class="painted">
			<circle cx="1440" cy="852" r="18" /><circle cx="1500" cy="852" r="18" /><path d="M1440 852 L1462 830 L1490 830 L1500 852 M1462 830 L1472 852 L1490 830" />
		</g>

		<!-- апельсиновое дерево в кадке -->
		<rect class="k-trunk" x="276" y="500" width="16" height="104" />
		<circle class="k-tree" cx="284" cy="466" r="64" />
		{#each oranges as [x, y], i (i)}<circle class="k-orange" cx={x} cy={y} r="8" />{/each}
		<rect class="k-pot" x="246" y="586" width="76" height="40" />
		<!-- пальма -->
		<path class="k-trunk" d="M1186 604 Q1176 420 1214 250 L1232 254 Q1200 420 1212 604Z" />
		<path class="k-palm" d="M1222 252 Q1144 210 1082 262 Q1144 236 1220 262Z M1222 252 Q1294 200 1370 250 Q1298 234 1224 262Z M1222 252 Q1194 170 1124 160 Q1186 192 1216 258Z M1222 252 Q1270 172 1344 170 Q1276 196 1228 258Z" />
		<!-- фонарь -->
		<rect class="k-ink" x="736" y="330" width="12" height="276" />
		<path class="k-ink" d="M742 334 Q742 300 790 300 L790 310 Q752 310 752 334Z" />
		<path class="k-lamp" d="M772 306 L808 306 L800 330 L780 330Z" />
		<path class="glow ns" d="M778 330 L802 330 L860 600 L720 600Z" />
	</svg>
{:else}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- голубь на дороге (подпрыгивает рывками) и пара мелочей -->
		<g class="pigeon">
			<ellipse class="k-pigeon" cx="1540" cy="872" rx="30" ry="18" />
			<circle class="k-pigeon" cx="1566" cy="850" r="12" />
			<path class="k-orange ns" d="M1576 848 L1590 852 L1576 856Z" />
			<circle class="k-ink ns" cx="1568" cy="846" r="2.5" />
			<path class="ln thin" d="M1536 888 L1532 898 M1548 888 L1550 898" />
		</g>
		<rect class="k-paper" x="80" y="884" width="26" height="12" rx="2" transform="rotate(-14 93 890)" />
	</svg>
{/if}

<style>
	.room {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		/* палитра сцены (своя; см. DESIGN-SYSTEM) */
		--ol: #161616;
		--sky1: #5b3f8c;
		--sky2: #c95a86;
		--sky3: #f59a5b;
		--sun: #ffd76a;
		--ochre: #e8b860;
		--teal: #8fc1bd;
		--terra: #d9795b;
		--cream: #f1e3c6;
		--pinkh: #e8a0a8;
		--roof: #8a4a35;
		--win: #3a3550;
		--lit: #ffd98a;
		--shutter: #3f7d4f;
		--ink: #161616;
		--paper: #f4f1e8;
		--pinkc: #ff3ea5;
		--green: #2fbf5a;
		--awning: #3f7d4f;
		--door: #5a3a28;
		--walk: #cfc3ae;
		--curb: #9a9288;
		--road: #4a4a52;
		--lane: #3d8f5a;
		--trunk: #8a5a35;
		--tree: #3e8a3e;
		--orange: #f08a24;
		--pot: #c0603c;
		--palm: #2f7a46;
		--lamp: #ffe08a;
		--pigeon: #8f95a8;
	}
	.room :is(rect, circle, ellipse, path) {
		stroke: var(--ol);
		stroke-width: 4;
		stroke-linejoin: round;
	}
	.room .ns {
		stroke: none;
	}
	.ln {
		fill: none;
		stroke: var(--ol);
		stroke-width: 4;
		stroke-linecap: round;
	}
	.thin {
		stroke-width: 3;
	}
	.lanel {
		stroke: var(--paper);
		stroke-width: 6;
	}
	.painted :is(circle, path) {
		fill: none;
		stroke: var(--paper);
		stroke-width: 5;
	}
	.k-sky1 { fill: var(--sky1); }
	.k-sky2 { fill: var(--sky2); }
	.k-sky3 { fill: var(--sky3); }
	.k-sun { fill: var(--sun); }
	.k-ochre { fill: var(--ochre); }
	.k-teal { fill: var(--teal); }
	.k-terra { fill: var(--terra); }
	.k-cream { fill: var(--cream); }
	.k-pinkh { fill: var(--pinkh); }
	.k-roof { fill: var(--roof); }
	.k-win { fill: var(--win); stroke-width: 3; }
	.k-lit { fill: var(--lit); stroke-width: 3; }
	.k-shutter { fill: var(--shutter); stroke-width: 3; }
	.k-ink { fill: var(--ink); }
	.k-paper { fill: var(--paper); }
	.k-pinkc { fill: var(--pinkc); stroke-width: 3; }
	.k-green { fill: var(--green); stroke-width: 3; }
	.k-awning { fill: var(--awning); }
	.k-door { fill: var(--door); }
	.k-walk { fill: var(--walk); }
	.k-curb { fill: var(--curb); }
	.k-road { fill: var(--road); }
	.k-lane { fill: var(--lane); }
	.k-trunk { fill: var(--trunk); }
	.k-tree { fill: var(--tree); }
	.k-orange { fill: var(--orange); stroke-width: 2.5; }
	.k-pot { fill: var(--pot); }
	.k-palm { fill: var(--palm); }
	.k-lamp { fill: var(--lamp); }
	.k-pigeon { fill: var(--pigeon); stroke-width: 3; }
	.glow {
		fill: rgba(255, 224, 138, 0.14);
	}
	.cross {
		animation: cross 2s steps(1) infinite;
	}
	@keyframes cross {
		0%, 60% { opacity: 1; }
		61%, 100% { opacity: 0.45; }
	}
	.pigeon {
		animation: peck 1.8s steps(1) infinite;
	}
	@keyframes peck {
		0%, 70% { transform: translate(0, 0); }
		72% { transform: translate(-6px, 6px); }
		76% { transform: translate(0, 0); }
		80% { transform: translate(-6px, 6px); }
		84% { transform: translate(0, 0); }
	}
	:global(:root[data-motion='reduced']) .room :is(.cross, .pigeon) {
		animation: none;
	}
</style>
