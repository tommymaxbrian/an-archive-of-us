<!--
	Ночной пляж с рейвом (сцена 1600×900): небо, луна, море, будка диджея с лазерами,
	непонятная толпа силуэтов (качается рывками), пляжное полотенце на песке.
	layer="back" — всё, что за персонажами (и само полотенце, на котором они сидят);
	layer="front" — бутылки в песке и шлёпанцы перед ними.
-->
<script lang="ts">
	let { layer }: { layer: 'back' | 'front' } = $props();

	// звёзды (детерминированно, чтобы кадр всегда одинаковый)
	const stars = Array.from({ length: 34 }, (_, i) => ({ x: (i * 211 + 37) % 1580 + 10, y: (i * 97) % 300 + 14, r: 1.6 + (i % 3) * 0.9, tw: i % 4 === 0 }));
	// толпа: x, линия ног, масштаб, руки вверх, светящаяся палочка
	const crowd = [
		[90, 640, 0.95], [175, 628, 0.85], [700, 632, 0.9], [770, 645, 1], [850, 626, 0.85], [925, 640, 0.95], [1000, 630, 0.88],
		[1075, 646, 1.02], [1150, 628, 0.86], [1225, 642, 0.97], [1300, 630, 0.9], [1380, 645, 1], [1455, 632, 0.88], [1535, 642, 0.95],
		[735, 668, 1.05], [885, 672, 1.08], [1040, 668, 1.04], [1190, 674, 1.08], [1340, 670, 1.05], [1500, 676, 1.1], [130, 676, 1.06]
	].map(([x, y, s], i) => ({ x, y, s, up: i % 3 !== 1, stick: i % 4 === 0 ? ['acid', 'pink', 'cyan'][i % 3] : '', g: i % 4, tone: i % 2 }));
	// полосы пляжного полотенца: трапеция, полосы поперёк
	const T = { tl: [330, 742], tr: [1170, 742], br: [1262, 872], bl: [236, 872] };
	const lerp = (a: number[], b: number[], t: number) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
	const stripes = Array.from({ length: 9 }, (_, i) => {
		const t0 = i / 9;
		const t1 = (i + 1) / 9;
		const p = [lerp(T.tl, T.tr, t0), lerp(T.tl, T.tr, t1), lerp(T.bl, T.br, t1), lerp(T.bl, T.br, t0)];
		return { d: `M${p.map((q) => q.join(' ')).join(' L')}Z`, c: ['red', 'paper', 'teal'][i % 3] };
	});
	// блики луны на воде
	const glints = [[1290, 432, 60], [1306, 452, 40], [1280, 474, 74], [1312, 494, 46], [1296, 512, 30]];
</script>

{#if layer === 'back'}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- небо полосами (бумага, без градиентов) -->
		<rect class="k-sky1 ns" x="0" y="0" width="1600" height="430" />
		<rect class="k-sky2 ns" x="0" y="250" width="1600" height="180" />
		<rect class="k-sky3 ns" x="0" y="352" width="1600" height="78" />
		{#each stars as s, i (i)}<circle class="k-star ns" class:tw={s.tw} cx={s.x} cy={s.y} r={s.r} />{/each}
		<circle class="k-moon" cx="1300" cy="112" r="46" />
		<circle class="k-crater ns" cx="1286" cy="100" r="9" /><circle class="k-crater ns" cx="1316" cy="128" r="6" />

		<!-- лазеры из будки (мигают группами) -->
		<g class="laser l1"><path class="k-pink-beam ns" d="M380 280 L40 0 L120 0Z" /><path class="k-cyan-beam ns" d="M520 280 L860 0 L940 0Z" /></g>
		<g class="laser l2"><path class="k-acid-beam ns" d="M380 280 L300 0 L360 0Z" /><path class="k-pink-beam ns" d="M520 280 L640 0 L700 0Z" /></g>
		<g class="laser l3"><path class="k-cyan-beam ns" d="M450 280 L180 0 L250 0Z" /><path class="k-acid-beam ns" d="M450 280 L1100 0 L1180 0Z" /></g>

		<!-- море -->
		<rect class="k-sea" x="-4" y="418" width="1608" height="104" />
		<rect class="k-sea2 ns" x="0" y="470" width="1600" height="50" />
		{#each glints as [x, y, w], i (i)}<rect class="k-moon ns glint g{i % 2}" x={x - w / 2} {y} width={w} height="6" rx="3" />{/each}
		<g class="waves">
			<path class="foam" d="M0 450 Q40 440 80 450 T160 450 T240 450 T320 450 M520 462 Q560 452 600 462 T680 462 T760 462 M980 448 Q1020 438 1060 448 T1140 448 T1220 448" />
		</g>
		<!-- песок -->
		<rect class="k-sand" x="-4" y="512" width="1608" height="392" />
		<rect class="k-sand2 ns" x="0" y="516" width="1600" height="26" />
		<path class="foam2" d="M0 520 Q60 508 120 520 T240 520 T360 520 T480 520 T600 520 T720 520 T840 520 T960 520 T1080 520 T1200 520 T1320 520 T1440 520 T1560 520 T1680 520" />

		<!-- будка диджея: ферма, баннер, колонки, пульт, сам диджей -->
		<rect class="k-truss" x="292" y="262" width="16" height="300" /><rect class="k-truss" x="592" y="262" width="16" height="300" />
		<rect class="k-truss" x="280" y="256" width="340" height="22" />
		<path class="ln thin" d="M292 300 L308 330 M292 360 L308 390 M292 420 L308 450 M592 300 L608 330 M592 360 L608 390 M592 420 L608 450" />
		<rect class="k-lamp" x="368" y="276" width="24" height="20" rx="4" /><rect class="k-lamp" x="438" y="276" width="24" height="20" rx="4" /><rect class="k-lamp" x="508" y="276" width="24" height="20" rx="4" />
		<rect class="k-banner" x="322" y="304" width="256" height="48" />
		<text class="t-banner" x="450" y="338" text-anchor="middle">BEACH RAVE</text>
		<g class="dj">
			<rect class="k-dj" x="404" y="440" width="92" height="90" rx="20" />
			<circle class="k-dj" cx="450" cy="416" r="30" />
			<path class="phones" d="M420 414 Q450 372 480 414" />
			<rect class="k-acid" x="412" y="404" width="14" height="22" rx="5" /><rect class="k-acid" x="474" y="404" width="14" height="22" rx="5" />
			<path class="ln" d="M410 460 L372 404 M490 460 L528 404" />
		</g>
		<rect class="k-booth" x="340" y="496" width="220" height="86" rx="4" />
		<ellipse class="k-deck" cx="394" cy="496" rx="34" ry="9" /><ellipse class="k-deck" cx="506" cy="496" rx="34" ry="9" />
		<text class="t-dj" x="450" y="552" text-anchor="middle">DJ ???</text>
		{#each [[214, 300], [612, 692]] as [l, r], i (i)}
			<rect class="k-speaker" x={l} y="418" width={r - l - 6} height="168" rx="6" />
			<g class="pump"><circle class="k-cone" cx={(l + r - 6) / 2} cy="462" r="22" /><circle class="k-ink" cx={(l + r - 6) / 2} cy="462" r="8" /></g>
			<g class="pump p2"><circle class="k-cone" cx={(l + r - 6) / 2} cy="536" r="30" /><circle class="k-ink" cx={(l + r - 6) / 2} cy="536" r="11" /></g>
		{/each}

		<!-- толпа: силуэты без лиц, качаются вразнобой -->
		{#each crowd as p, i (i)}
			<g transform="translate({p.x} {p.y}) scale({p.s})">
				<g class="bob b{p.g}">
					{#if p.up}<path class="arm" d="M-16 -70 L-30 -128 M16 -70 L30 -128" />{:else}<path class="arm" d="M-18 -66 L-40 -40 M18 -66 L40 -40" />{/if}
					{#if p.stick}<rect class="k-{p.stick} ns" x="24" y="-150" width="8" height="26" rx="3" />{/if}
					<rect class={p.tone ? 'k-crowd' : 'k-crowd2'} x="-24" y="-84" width="48" height="84" rx="18" />
					<circle class={p.tone ? 'k-crowd' : 'k-crowd2'} cx="0" cy="-104" r="20" />
				</g>
			</g>
		{/each}

		<!-- пляжное полотенце (на нём сидят) и холодильник-сумка -->
		{#each stripes as s, i (i)}<path class="k-{s.c} ns" d={s.d} />{/each}
		<path class="outline" d="M330 742 L1170 742 L1262 872 L236 872Z" />
		<path class="ln thin" d="M236 872 L226 888 M256 872 L250 890 M276 872 L272 888 M1262 872 L1272 888 M1242 872 L1248 890 M1222 872 L1226 888" />
		<rect class="k-cooler" x="1120" y="676" width="112" height="78" rx="8" />
		<rect class="k-paper" x="1112" y="664" width="128" height="22" rx="6" />
		<rect class="k-ink" x="1160" y="654" width="32" height="12" rx="4" />
	</svg>
{:else}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- бутылки воткнуты в песок, шлёпанцы, пачка сигарет -->
		<g transform="rotate(-12 160 880)">
			<path class="k-bottle" d="M146 904 L146 846 Q146 834 154 828 L154 800 L166 800 L166 828 Q174 834 174 846 L174 904Z" />
			<rect class="k-label" x="146" y="856" width="28" height="20" />
		</g>
		<g transform="rotate(14 1440 884)">
			<path class="k-bottle" d="M1426 906 L1426 848 Q1426 836 1434 830 L1434 802 L1446 802 L1446 830 Q1454 836 1454 848 L1454 906Z" />
			<rect class="k-label" x="1426" y="858" width="28" height="20" />
		</g>
		<ellipse class="k-flop" cx="1330" cy="892" rx="22" ry="11" transform="rotate(-20 1330 892)" />
		<ellipse class="k-flop" cx="1372" cy="896" rx="22" ry="11" transform="rotate(12 1372 896)" />
		<rect class="k-pack" x="1196" y="852" width="34" height="22" rx="3" transform="rotate(-8 1213 863)" />
	</svg>
{/if}

<style>
	.room {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		/* палитра сцены (своя; см. DESIGN-SYSTEM — сцена может отходить от стиля архива) */
		--ol: #141414;
		--sky1: #0d1130;
		--sky2: #191c48;
		--sky3: #2b2260;
		--star: #f4efd0;
		--moon: #f4e7a1;
		--crater: #e2d184;
		--sea: #12305a;
		--sea2: #1a4373;
		--foam: #8fb3d9;
		--sand: #a9845a;
		--sand2: #8a6a45;
		--truss: #77777f;
		--lamp: #2b2b2e;
		--banner: #ff3ea5;
		--booth: #2b2b2e;
		--deck: #55545a;
		--dj: #0c0c0e;
		--speaker: #1e1e21;
		--cone: #4d4d52;
		--crowd: #2a1d4c;
		--crowd2: #3a2a66;
		--red: #e2543a;
		--paper: #f4f1e8;
		--teal: #3ec1b4;
		--cooler: #3a78c8;
		--bottle: #3c7a3a;
		--label: #e8d9a8;
		--flop: #ff3ea5;
		--pack: #f4f1e8;
		--acid: #e4ff3a;
		--pink: #ff3ea5;
		--cyan: #3ef0ff;
		--ink: #141414;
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
		stroke-width: 2.5;
	}
	.k-sky1 { fill: var(--sky1); }
	.k-sky2 { fill: var(--sky2); }
	.k-sky3 { fill: var(--sky3); }
	.k-star { fill: var(--star); }
	.k-moon { fill: var(--moon); }
	.k-crater { fill: var(--crater); }
	.k-sea { fill: var(--sea); }
	.k-sea2 { fill: var(--sea2); }
	.k-sand { fill: var(--sand); }
	.k-sand2 { fill: var(--sand2); }
	.k-truss { fill: var(--truss); }
	.k-lamp { fill: var(--lamp); }
	.k-banner { fill: var(--banner); }
	.k-booth { fill: var(--booth); }
	.k-deck { fill: var(--deck); stroke-width: 3; }
	.k-dj { fill: var(--dj); }
	.k-speaker { fill: var(--speaker); }
	.k-cone { fill: var(--cone); }
	.k-ink { fill: var(--ink); }
	.k-crowd { fill: var(--crowd); stroke-width: 3; }
	.k-crowd2 { fill: var(--crowd2); stroke-width: 3; }
	.k-red { fill: var(--red); }
	.k-paper { fill: var(--paper); }
	.k-teal { fill: var(--teal); }
	.k-cooler { fill: var(--cooler); }
	.k-bottle { fill: var(--bottle); }
	.k-label { fill: var(--label); stroke-width: 2.5; }
	.k-flop { fill: var(--flop); }
	.k-pack { fill: var(--pack); stroke-width: 3; }
	.k-acid { fill: var(--acid); }
	.k-pink { fill: var(--pink); }
	.k-cyan { fill: var(--cyan); }
	.k-pink-beam { fill: var(--pink); opacity: 0.3; }
	.k-cyan-beam { fill: var(--cyan); opacity: 0.28; }
	.k-acid-beam { fill: var(--acid); opacity: 0.26; }
	.outline {
		fill: none;
	}
	.phones {
		fill: none;
		stroke: var(--acid) !important;
		stroke-width: 7 !important;
	}
	.arm {
		fill: none;
		stroke: var(--crowd2) !important;
		stroke-width: 14 !important;
		stroke-linecap: round;
	}
	.foam,
	.foam2 {
		fill: none;
		stroke: var(--foam) !important;
		stroke-width: 4 !important;
		stroke-linecap: round;
	}
	.foam2 {
		stroke: #d9e4ee !important;
		stroke-width: 5 !important;
	}
	.t-banner {
		font: 400 38px 'VT323', monospace;
		fill: var(--ink);
	}
	.t-dj {
		font: 400 26px 'VT323', monospace;
		fill: var(--acid);
	}

	/* «живое» — только рывками (steps) */
	.laser {
		opacity: 0;
		animation: laser 1.5s steps(1) infinite;
	}
	.l2 { animation-delay: -0.5s; }
	.l3 { animation-delay: -1s; }
	@keyframes laser {
		0%, 33% { opacity: 1; }
		33.1%, 100% { opacity: 0; }
	}
	.tw {
		animation: tw 2.2s steps(1) infinite;
	}
	@keyframes tw {
		0%, 70% { opacity: 1; }
		71%, 100% { opacity: 0.25; }
	}
	.glint {
		animation: glint 1.4s steps(1) infinite;
	}
	.glint.g1 { animation-delay: -0.7s; }
	@keyframes glint {
		0% { transform: translateX(0); }
		50% { transform: translateX(10px); }
	}
	.waves {
		animation: waves 2.4s steps(2) infinite;
	}
	@keyframes waves {
		0% { transform: translateX(0); }
		100% { transform: translateX(40px); }
	}
	.dj,
	.bob {
		animation: bob 0.46s steps(1) infinite;
	}
	.b1 { animation-delay: -0.12s; }
	.b2 { animation-delay: -0.23s; }
	.b3 { animation-delay: -0.35s; }
	@keyframes bob {
		0% { transform: translateY(0); }
		50% { transform: translateY(-9px); }
	}
	.pump {
		transform-box: fill-box;
		transform-origin: center;
		animation: pump 0.46s steps(1) infinite;
	}
	.pump.p2 { animation-delay: -0.23s; }
	@keyframes pump {
		0% { transform: scale(1); }
		50% { transform: scale(1.1); }
	}
	:global(:root[data-motion='reduced']) .room :is(.laser, .tw, .glint, .waves, .dj, .bob, .pump) {
		animation: none;
	}
	:global(:root[data-motion='reduced']) .room .l1 {
		opacity: 1;
	}
</style>
