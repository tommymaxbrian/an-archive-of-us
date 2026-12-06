<!--
	Терраса бара летней ночью (сцена 1600×900): фасад с неоновой вывеской и тёплым светом из двери,
	гирлянда, справа перила, пальма и ночной город, плитка на полу.
	layer="back" — фасад, небо, спинки стульев (за сидящими);
	layer="front" — стол со скатертью и всё на нём (перед сидящими).
	Предметы, которые двигает сценарий (data-prop): wine — бутылка, carafe — графин с водой,
	glass1/2/3 — бокалы (data-frame: wine — немного вина, spritz — «вино» на две трети из воды, empty).
-->
<script lang="ts">
	let { layer }: { layer: 'back' | 'front' } = $props();

	const arc = (p0: number[], p1: number[], p2: number[], t: number) => [
		(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0],
		(1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
	];
	const bulbs = [0.05, 0.14, 0.23, 0.32, 0.41, 0.5, 0.59, 0.68, 0.77, 0.86, 0.95].map((t) => arc([0, 40], [800, 150], [1600, 36], t));
	const stars = Array.from({ length: 16 }, (_, i) => [1150 + ((i * 131) % 440), 18 + ((i * 59) % 250)]);
	const city = Array.from({ length: 22 }, (_, i) => [1150 + ((i * 89) % 440), 470 + ((i * 23) % 40)]);
	// плитка пола: ряды квадратов
	const tiles = Array.from({ length: 4 }, (_, r) => Array.from({ length: 21 }, (_, c) => ({ x: c * 80 - (r % 2) * 40, y: 640 + r * 66, on: (r + c) % 2 === 0 }))).flat();
	// бутылки на полках в окне
	const shelf = Array.from({ length: 9 }, (_, i) => ({ x: 722 + i * 28, h: 40 + ((i * 13) % 22), c: ['g', 'b', 'a'][i % 3] }));
	const chairs = [560, 800, 1040];
</script>

{#if layer === 'back'}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- ночное небо справа, звёзды, луна -->
		<rect class="k-sky ns" x="0" y="0" width="1600" height="660" />
		{#each stars as [x, y], i (i)}<circle class="k-star ns" class:tw={i % 3 === 0} cx={x} cy={y} r={i % 2 ? 2.5 : 1.8} />{/each}
		<circle class="k-moon" cx="1480" cy="96" r="34" />
		<!-- огни города вдали -->
		<rect class="k-hill ns" x="1120" y="488" width="480" height="60" />
		{#each city as [x, y], i (i)}<rect class="k-lit ns" class:tw={i % 5 === 0} {x} {y} width="6" height="8" />{/each}
		<!-- пальма -->
		<path class="k-trunk" d="M1370 640 Q1360 420 1400 250 L1418 254 Q1384 420 1394 640Z" />
		<path class="k-palm" d="M1408 252 Q1330 210 1268 262 Q1330 236 1406 262Z M1408 252 Q1480 200 1556 250 Q1484 234 1410 262Z M1408 252 Q1380 170 1310 160 Q1372 192 1402 258Z M1408 252 Q1456 172 1530 170 Q1462 196 1414 258Z M1408 252 Q1430 300 1480 340 Q1420 300 1404 262Z" />

		<!-- фасад бара -->
		<rect class="k-wall" x="-4" y="54" width="1124" height="600" />
		<rect class="k-wall2 ns" x="0" y="54" width="1116" height="34" />
		<line class="ln" x1="0" y1="88" x2="1120" y2="88" />
		<!-- дверь-арка с тёплым светом -->
		<path class="k-doorlight" d="M130 640 L130 380 Q210 300 290 380 L290 640Z" />
		<rect class="k-shadow ns" x="170" y="470" width="30" height="170" rx="12" />
		<circle class="k-shadow ns" cx="185" cy="452" r="18" />
		<path class="ln" d="M120 640 L120 376 Q210 286 300 376 L300 640" />
		<!-- маркиза полосами над окном -->
		<path class="k-awning" d="M690 200 L1010 200 L1030 250 L670 250Z" />
		{#each [0, 1, 2, 3, 4, 5, 6, 7] as i (i)}<path class="k-paper ns" d="M{700 + i * 40} 202 L{718 + i * 40} 202 L{716 + i * 45 - i * 5 + 4} 248 L{696 + i * 45 - i * 5} 248Z" />{/each}
		<path class="k-awning" d="M670 250 Q690 272 710 250 Q730 272 750 250 Q770 272 790 250 Q810 272 830 250 Q850 272 870 250 Q890 272 910 250 Q930 272 950 250 Q970 272 990 250 Q1010 272 1030 250" />
		<!-- окно с полками бутылок -->
		<rect class="k-frame" x="700" y="282" width="296" height="230" rx="6" />
		<rect class="k-inside" x="716" y="298" width="264" height="198" />
		<line class="ln" x1="716" y1="390" x2="980" y2="390" /><line class="ln" x1="716" y1="470" x2="980" y2="470" />
		{#each shelf as b, i (i)}
			<rect class="k-b{b.c}" x={b.x} y={390 - b.h} width="18" height={b.h} rx="4" />
			<rect class="k-b{b.c}" x={b.x + 4} y={470 - b.h + 10} width="12" height={b.h - 10} rx="3" />
		{/each}
		<!-- неоновая вывеска -->
		<rect class="k-ink" x="380" y="120" width="250" height="96" rx="10" />
		<text class="t-neon neon" x="505" y="190" text-anchor="middle">BAR</text>
		<text class="t-neon2" x="505" y="208" text-anchor="middle">· VINO · TAPAS ·</text>
		<!-- лампа-бра у двери -->
		<rect class="k-ink" x="318" y="330" width="12" height="40" />
		<path class="k-lampy" d="M308 370 L340 370 L334 398 L314 398Z" />
		<!-- горшок с цветами -->
		<path class="k-pot" d="M20 560 L96 560 L86 640 L30 640Z" />
		<path class="k-plant" d="M58 560 Q20 500 34 470 Q52 520 58 560 Q60 480 86 456 Q76 520 58 560 Q90 520 110 520 Q86 540 58 560Z" />
		<circle class="k-pink" cx="34" cy="470" r="9" /><circle class="k-pink" cx="86" cy="456" r="9" /><circle class="k-pink" cx="110" cy="520" r="8" />

		<!-- перила террасы справа -->
		<rect class="k-ink" x="1120" y="520" width="480" height="12" />
		{#each [1150, 1210, 1270, 1330, 1390, 1450, 1510, 1570] as x (x)}<rect class="k-ink ns" {x} y="530" width="8" height="112" />{/each}

		<!-- гирлянда -->
		<path class="wire" d="M0 40 Q800 150 1600 36" />
		{#each bulbs as [x, y], i (i)}
			<ellipse class="bulb g{i % 3}" cx={x} cy={y + 16} rx="9" ry="12" />
		{/each}

		<!-- плитка пола -->
		<rect class="k-tile2" x="-4" y="640" width="1608" height="264" />
		{#each tiles as tl, i (i)}{#if tl.on}<rect class="k-tile ns" x={tl.x} y={tl.y} width="80" height="66" />{/if}{/each}
		<line class="ln" x1="0" y1="640" x2="1600" y2="640" />

		<!-- спинки стульев за сидящими -->
		{#each chairs as x (x)}
			<rect class="k-chair" x={x - 82} y="500" width="164" height="150" rx="16" />
			<line class="ln-chair" x1={x - 40} y1="514" x2={x - 40} y2="640" /><line class="ln-chair" x1={x} y1="514" x2={x} y2="640" /><line class="ln-chair" x1={x + 40} y1="514" x2={x + 40} y2="640" />
		{/each}
	</svg>
{:else}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- стол: скатерть свисает и прячет ноги сидящих -->
		<rect class="k-leg" x="456" y="740" width="22" height="140" /><rect class="k-leg" x="1122" y="740" width="22" height="140" />
		<rect class="k-cloth" x="400" y="640" width="800" height="30" rx="6" />
		<path class="k-cloth2" d="M410 668 L1190 668 L1190 748 Q1170 766 1150 748 Q1130 766 1110 748 Q1090 766 1070 748 Q1050 766 1030 748 Q1010 766 990 748 Q970 766 950 748 Q930 766 910 748 Q890 766 870 748 Q850 766 830 748 Q810 766 790 748 Q770 766 750 748 Q730 766 710 748 Q690 766 670 748 Q650 766 630 748 Q610 766 590 748 Q570 766 550 748 Q530 766 510 748 Q490 766 470 748 Q450 766 430 748 Q420 760 410 748Z" />
		<path class="stripe" d="M412 704 L1188 704" />

		<!-- оливки -->
		<ellipse class="k-bowl" cx="470" cy="636" rx="34" ry="10" />
		<circle class="k-olive" cx="458" cy="628" r="6" /><circle class="k-olive" cx="474" cy="626" r="6" /><circle class="k-olive" cx="488" cy="630" r="6" />

		<!-- бутылка белого вина -->
		<g data-prop="wine">
			<path class="k-wine" d="M954 642 L954 572 Q954 556 964 548 L964 508 L980 508 L980 548 Q990 556 990 572 L990 642Z" />
			<rect class="k-label" x="954" y="584" width="36" height="34" />
			<text class="t-label" x="972" y="606" text-anchor="middle">BLANCO</text>
		</g>
		<!-- графин с водой -->
		<g data-prop="carafe">
			<path class="k-glass" d="M739 642 Q721 642 723 620 L729 570 Q731 556 741 548 L743 528 L735 518 L779 518 L775 530 L777 548 Q789 556 791 570 L797 620 Q799 642 781 642Z" />
			<path class="k-water ns" d="M727 600 L793 600 L796 622 Q797 638 781 638 L739 638 Q723 638 725 622Z" />
			<path class="ln thin" d="M791 566 Q817 574 805 610" />
		</g>
		<!-- бокалы -->
		{#each [['glass1', 640], ['glass2', 870], ['glass3', 1110]] as [id, x] (id)}
			{@const cx = Number(x)}
			<g data-prop={id} data-frame0="wine" data-frame="wine">
				<path class="k-glass" d="M{cx - 20} 566 L{cx + 20} 566 Q{cx + 22} 600 {cx} 608 Q{cx - 22} 600 {cx - 20} 566Z" />
				<path class="liq wine ns" d="M{cx - 18} 588 L{cx + 18} 588 Q{cx + 14} 603 {cx} 605 Q{cx - 14} 603 {cx - 18} 588Z" />
				<path class="liq spritz ns" d="M{cx - 19} 572 L{cx + 19} 572 Q{cx + 19} 600 {cx} 605 Q{cx - 19} 600 {cx - 19} 572Z" />
				<path class="stem" d="M{cx} 608 L{cx} 638 M{cx - 14} 640 L{cx + 14} 640" />
			</g>
		{/each}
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
		--sky: #101a33;
		--star: #f4efd0;
		--moon: #f4e7a1;
		--hill: #0b1226;
		--lit: #f2d25c;
		--trunk: #8a5a35;
		--palm: #2f7a46;
		--wall: #d79a55;
		--wall2: #c2843f;
		--doorlight: #ffcf6b;
		--shadow: #b5793a;
		--awning: #d9443a;
		--paper: #f4f1e8;
		--frame: #3a2a22;
		--inside: #ffd98a;
		--bg: #3c7a3a;
		--bb: #7a3a2a;
		--ba: #c9a43a;
		--ink: #161616;
		--neon: #ff3ea5;
		--lampy: #ffe08a;
		--pot: #c0603c;
		--plant: #3e9b4f;
		--pink: #ff3ea5;
		--tile: #e8dcc0;
		--tile2: #2f6f8f;
		--chair: #2b6f6a;
		--cloth: #f4f1e8;
		--cloth2: #ece5d3;
		--stripe: #2f6f8f;
		--leg: #3a2a22;
		--bowl: #f2c230;
		--olive: #6b7a2a;
		--wine: #b9cf8a;
		--label: #f4f1e8;
		--glass: #e9f3ff;
		--water: #a9d4f5;
		--liq: #f1e7a0;
		--liq2: #eef1d6;
	}
	.room :is(rect, circle, ellipse, path) {
		stroke: var(--ol);
		stroke-width: 4;
		stroke-linejoin: round;
	}
	.room .ns {
		stroke: none;
	}
	.ln,
	.wire,
	.ln-chair,
	.stem {
		fill: none;
		stroke: var(--ol);
		stroke-width: 4;
		stroke-linecap: round;
	}
	.thin {
		stroke-width: 3;
	}
	.wire {
		stroke-width: 3;
	}
	.ln-chair {
		stroke: #1d4f4b;
		stroke-width: 6;
	}
	.stem {
		stroke-width: 4.5;
	}
	.stripe {
		fill: none;
		stroke: var(--stripe) !important;
		stroke-width: 10 !important;
	}
	.k-sky { fill: var(--sky); }
	.k-star { fill: var(--star); }
	.k-moon { fill: var(--moon); }
	.k-hill { fill: var(--hill); }
	.k-lit { fill: var(--lit); }
	.k-trunk { fill: var(--trunk); }
	.k-palm { fill: var(--palm); }
	.k-wall { fill: var(--wall); }
	.k-wall2 { fill: var(--wall2); }
	.k-doorlight { fill: var(--doorlight); }
	.k-shadow { fill: var(--shadow); }
	.k-awning { fill: var(--awning); }
	.k-paper { fill: var(--paper); }
	.k-frame { fill: var(--frame); }
	.k-inside { fill: var(--inside); }
	.k-bg { fill: var(--bg); stroke-width: 2.5; }
	.k-bb { fill: var(--bb); stroke-width: 2.5; }
	.k-ba { fill: var(--ba); stroke-width: 2.5; }
	.k-ink { fill: var(--ink); }
	.k-lampy { fill: var(--lampy); }
	.k-pot { fill: var(--pot); }
	.k-plant { fill: var(--plant); }
	.k-pink { fill: var(--pink); stroke-width: 3; }
	.k-tile { fill: var(--tile); }
	.k-tile2 { fill: var(--tile2); }
	.k-chair { fill: var(--chair); }
	.k-cloth { fill: var(--cloth); }
	.k-cloth2 { fill: var(--cloth2); }
	.k-leg { fill: var(--leg); }
	.k-bowl { fill: var(--bowl); }
	.k-olive { fill: var(--olive); stroke-width: 2.5; }
	.k-wine { fill: var(--wine); }
	.k-label { fill: var(--label); stroke-width: 2.5; }
	.k-glass { fill: var(--glass); stroke-width: 3.5; }
	.k-water { fill: var(--water); }
	.t-label {
		font: 700 9px 'IBM Plex Mono', monospace;
		fill: var(--ink);
	}
	.t-neon {
		font: 400 76px 'VT323', monospace;
		fill: var(--neon);
		stroke: none;
	}
	.t-neon2 {
		font: 400 18px 'VT323', monospace;
		fill: var(--lit);
	}
	/* уровень в бокале по data-frame */
	.liq {
		display: none;
	}
	.wine {
		fill: var(--liq);
	}
	.spritz {
		fill: var(--liq2);
	}
	g:global([data-frame='wine']) .wine,
	g:global([data-frame='spritz']) .spritz {
		display: inline;
	}

	/* «живое» — рывками */
	.bulb {
		fill: var(--lampy);
		stroke-width: 3;
		animation: bulb 1.6s steps(1) infinite;
	}
	.bulb.g1 { animation-delay: -0.5s; }
	.bulb.g2 { animation-delay: -1.1s; }
	@keyframes bulb {
		0% { opacity: 1; }
		40% { opacity: 0.45; }
		70% { opacity: 1; }
	}
	.neon {
		animation: neon 4s steps(1) infinite;
	}
	@keyframes neon {
		0%, 86% { opacity: 1; }
		88% { opacity: 0.2; }
		90% { opacity: 1; }
		92% { opacity: 0.35; }
		94% { opacity: 1; }
	}
	.tw {
		animation: tw 2.6s steps(1) infinite;
	}
	@keyframes tw {
		0%, 70% { opacity: 1; }
		71%, 100% { opacity: 0.3; }
	}
	:global(:root[data-motion='reduced']) .room :is(.bulb, .neon, .tw) {
		animation: none;
	}
</style>
