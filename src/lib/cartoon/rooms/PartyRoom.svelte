<!--
	Комната для вечеринки (сцена 1600×900): плоские цвета, толстый тёмный контур, всё «вырезано из бумаги».
	layer="back" — стена, окно, телевизор, спинка дивана, колонка (за персонажами);
	layer="front" — перёд дивана и столик с мелочами (перед сидящими персонажами).
	Мелкие «живые» детали (мерцание телевизора, гирлянда, колонка, лампа) — CSS-анимации рывками (steps).
	data-prop="tablecan" — банка на столе, её «забирает» персонаж по сценарию.
-->
<script lang="ts">
	let { layer }: { layer: 'back' | 'front' } = $props();

	// лампочки гирлянды по двум провисающим дугам
	const arc = (p0: number[], p1: number[], p2: number[], t: number) => [
		(1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0],
		(1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1]
	];
	const bulbs = [
		...[0.1, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82, 0.94].map((t) => arc([30, 58], [415, 150], [800, 58], t)),
		...[0.06, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9].map((t) => arc([800, 58], [1185, 150], [1570, 58], t))
	];
	const bulbColors = ['acid', 'pink', 'cyan', 'violet', 'orange'];
	// «снег» помех на экране телевизора
	const noise = Array.from({ length: 14 }, (_, i) => ({ y: 432 + i * 9.6, x: 112 + ((i * 37) % 60), w: 40 + ((i * 53) % 90) }));
	// окна домов за окном комнаты
	const lit = [
		[598, 262], [614, 262], [598, 286], [648, 236], [664, 236], [664, 260], [648, 300], [722, 250], [738, 274], [722, 298],
		[790, 270], [806, 270], [790, 294], [806, 318]
	];
</script>

{#if layer === 'back'}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- стена и пол -->
		<rect class="k-wall ns" x="0" y="0" width="1600" height="662" />
		<rect class="k-wall2 ns" x="0" y="560" width="1600" height="102" />
		<line class="ln" x1="0" y1="560" x2="1600" y2="560" />
		<rect class="k-floor" x="-4" y="660" width="1608" height="244" />
		<g class="ln-floor">
			<line x1="0" y1="705" x2="1600" y2="705" /><line x1="0" y1="760" x2="1600" y2="760" /><line x1="0" y1="822" x2="1600" y2="822" />
			<line x1="210" y1="660" x2="190" y2="705" /><line x1="620" y1="705" x2="600" y2="760" /><line x1="1010" y1="660" x2="1000" y2="705" />
			<line x1="1330" y1="760" x2="1310" y2="822" /><line x1="380" y1="822" x2="360" y2="900" /><line x1="1500" y1="660" x2="1490" y2="705" />
		</g>
		<rect class="k-base" x="-4" y="644" width="1608" height="20" />

		<!-- дыра в стене (после прошлой вечеринки) -->
		<path class="k-hole" d="M1076 238 L1092 226 L1098 242 L1116 236 L1108 256 L1122 268 L1100 272 L1096 290 L1082 276 L1064 282 L1070 262 L1056 252Z" />
		<path class="ln thin" d="M1122 268 L1146 280 M1056 252 L1036 246 M1096 290 L1100 308" />

		<!-- окно с ночным городом -->
		<line class="ln" x1="512" y1="86" x2="908" y2="86" />
		<rect class="k-frame" x="560" y="100" width="300" height="262" rx="4" />
		<rect class="k-night" x="578" y="118" width="264" height="226" />
		<circle class="k-moon" cx="792" cy="160" r="24" />
		<path class="k-city ns" d="M578 344 L578 250 L630 250 L630 222 L682 222 L682 290 L708 290 L708 238 L756 238 L756 262 L778 262 L778 256 L842 256 L842 344Z" />
		{#each lit as [x, y], i (i)}<rect class="k-lit ns" class:on={i % 3 === 0} {x} {y} width="9" height="12" />{/each}
		<line class="ln" x1="710" y1="118" x2="710" y2="344" /><line class="ln" x1="578" y1="230" x2="842" y2="230" />
		<rect class="k-frame" x="546" y="356" width="328" height="18" />
		<path class="k-curtain" d="M520 84 L606 84 Q596 160 610 236 Q596 300 604 376 L528 382 Q520 300 532 236 Q516 160 520 84Z" />
		<path class="ln thin" d="M548 96 Q540 230 552 372 M578 96 Q572 230 582 372" />
		<path class="k-curtain" d="M900 84 L814 84 Q824 160 810 236 Q824 300 816 376 L892 382 Q900 300 888 236 Q904 160 900 84Z" />
		<path class="ln thin" d="M872 96 Q880 230 868 372 M842 96 Q848 230 838 372" />

		<!-- постер с кассетой -->
		<g transform="rotate(-3 210 230)">
			<rect class="k-poster" x="120" y="108" width="180" height="244" />
			<text class="t-poster" x="210" y="150" text-anchor="middle">TAPE NIGHT</text>
			<rect class="k-ink" x="142" y="176" width="136" height="88" rx="8" />
			<rect class="k-label ns" x="154" y="188" width="112" height="26" />
			<circle class="k-paper" cx="182" cy="236" r="13" /><circle class="k-paper" cx="238" cy="236" r="13" />
			<text class="t-poster sm" x="210" y="300" text-anchor="middle">VOL. 2</text>
			<text class="t-poster sm" x="210" y="330" text-anchor="middle">BYO</text>
			<rect class="k-tape ns" x="104" y="98" width="46" height="16" transform="rotate(-24 127 106)" />
			<rect class="k-tape ns" x="272" y="98" width="46" height="16" transform="rotate(22 295 106)" />
		</g>
		<!-- постер с котом в очках -->
		<g transform="rotate(4 1250 222)">
			<rect class="k-poster2" x="1178" y="132" width="146" height="180" />
			<path class="k-cat" d="M1212 260 Q1206 200 1222 178 L1228 150 L1244 172 Q1252 168 1260 172 L1276 150 L1282 178 Q1298 200 1292 260Z" />
			<rect class="k-ink" x="1222" y="196" width="26" height="14" rx="4" /><rect class="k-ink" x="1256" y="196" width="26" height="14" rx="4" />
			<line class="ln" x1="1248" y1="202" x2="1256" y2="202" />
			<text class="t-poster sm2" x="1251" y="298" text-anchor="middle">COOL CAT</text>
			<rect class="k-tape ns" x="1226" y="122" width="50" height="16" transform="rotate(-6 1251 130)" />
		</g>

		<!-- гирлянда -->
		<path class="wire" d="M30 58 Q415 150 800 58 Q1185 150 1570 58" />
		{#each bulbs as [x, y], i (i)}
			<rect class="k-ink ns" x={x - 5} y={y - 2} width="10" height="10" />
			<ellipse class="bulb k-{bulbColors[i % bulbColors.length]} g{i % 3}" cx={x} cy={y + 18} rx="9" ry="12" />
		{/each}

		<!-- тумба и телевизор -->
		<rect class="k-wood" x="62" y="590" width="290" height="150" rx="4" />
		<line class="ln" x1="207" y1="600" x2="207" y2="730" />
		<circle class="k-ink" cx="190" cy="662" r="5" /><circle class="k-ink" cx="224" cy="662" r="5" />
		<rect class="k-ink" x="76" y="738" width="16" height="30" /><rect class="k-ink" x="322" y="738" width="16" height="30" />
		<line class="ln" x1="205" y1="410" x2="156" y2="330" /><line class="ln" x1="215" y1="410" x2="262" y2="336" />
		<circle class="k-ink" cx="156" cy="330" r="7" /><circle class="k-ink" cx="262" cy="336" r="7" />
		<rect class="k-tv" x="84" y="406" width="244" height="186" rx="16" />
		<rect class="k-screen" x="104" y="426" width="174" height="146" rx="12" />
		<g class="tv tv1">
			<rect class="ns k-acid" x="106" y="428" width="29" height="100" /><rect class="ns k-cyan" x="135" y="428" width="29" height="100" />
			<rect class="ns k-green" x="164" y="428" width="29" height="100" /><rect class="ns k-pink" x="193" y="428" width="29" height="100" />
			<rect class="ns k-violet" x="222" y="428" width="29" height="100" /><rect class="ns k-red" x="251" y="428" width="25" height="100" />
			<rect class="ns k-ink" x="106" y="528" width="170" height="42" />
		</g>
		<g class="tv tv2">
			<rect class="ns k-static" x="106" y="428" width="170" height="142" />
			{#each noise as n, i (i)}<rect class="ns k-paper" x={n.x} y={n.y} width={n.w} height="3" />{/each}
		</g>
		<g class="tv tv3">
			<rect class="ns k-cyan" x="106" y="428" width="170" height="142" />
			<circle class="k-acid" cx="190" cy="494" r="34" />
			<circle class="k-ink ns" cx="178" cy="486" r="5" /><circle class="k-ink ns" cx="202" cy="486" r="5" />
			<path class="ln" d="M174 506 Q190 518 206 506" />
		</g>
		<rect class="k-glass ns" x="104" y="426" width="174" height="146" rx="12" />
		<circle class="k-knob" cx="304" cy="456" r="10" /><circle class="k-knob" cx="304" cy="496" r="10" />
		<text class="t-tv" x="300" y="560" text-anchor="middle">CH3</text>
		<!-- дорожный конус в углу (откуда он здесь — никто не помнит) -->
		<path class="k-cone" d="M14 852 L44 742 L64 742 L94 852Z" />
		<path class="k-paper" d="M32 806 L76 806 L70 784 L38 784Z" />
		<rect class="k-cone" x="4" y="848" width="100" height="14" rx="3" />

		<!-- спинка дивана -->
		<rect class="k-sofa" x="576" y="468" width="588" height="196" rx="34" />
		<line class="ln" x1="772" y1="486" x2="772" y2="640" /><line class="ln" x1="968" y1="486" x2="968" y2="640" />
		<rect class="k-sofa2" x="586" y="630" width="568" height="42" rx="14" />

		<!-- колонка, на ней лампа -->
		<path class="ln" d="M1450 790 Q1420 840 1360 846" />
		<rect class="k-speaker" x="1396" y="446" width="136" height="350" rx="8" />
		<g class="pump small"><circle class="k-cone2" cx="1464" cy="530" r="28" /><circle class="k-ink" cx="1464" cy="530" r="10" /></g>
		<g class="pump"><circle class="k-cone2" cx="1464" cy="680" r="52" /><circle class="k-ink" cx="1464" cy="680" r="20" /></g>
		<rect class="k-acid" x="1408" y="760" width="56" height="22" rx="3" />
		<text class="t-tv" x="1436" y="777" text-anchor="middle">BASS</text>
		<rect class="k-ink" x="1452" y="408" width="24" height="38" />
		<path class="lamp-glow ns" d="M1406 404 L1522 404 L1600 640 L1328 640Z" />
		<path class="k-shade" d="M1420 346 L1508 346 L1526 410 L1402 410Z" />
		<!-- носок на абажуре -->
		<path class="k-sock" d="M1490 344 L1506 344 L1508 392 Q1510 408 1494 410 L1478 408 Q1472 398 1484 394 L1490 388Z" />
		<!-- засохшее растение -->
		<path class="ln" d="M1560 790 Q1556 740 1532 726 M1566 790 Q1572 730 1596 716 M1563 790 Q1564 750 1556 706" />
		<path class="k-leaf" d="M1532 726 Q1520 724 1516 736 Q1530 738 1532 726Z" />
		<path class="k-pot" d="M1536 788 L1592 788 L1584 846 L1544 846Z" />
	</svg>
{:else}
	<svg class="room" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
		<!-- перёд дивана: подушки сиденья, подлокотники -->
		<rect class="k-sofa" x="560" y="662" width="620" height="104" rx="14" />
		<rect class="k-sofa2" x="598" y="648" width="274" height="38" rx="14" />
		<rect class="k-sofa2" x="868" y="648" width="274" height="38" rx="14" />
		<rect class="k-sofa" x="526" y="560" width="76" height="210" rx="34" />
		<!-- заклеенная скотчем дырка на подлокотнике -->
		<g transform="rotate(-18 564 640)"><rect class="k-duct" x="536" y="630" width="56" height="18" /></g>
		<g transform="rotate(24 564 640)"><rect class="k-duct" x="536" y="630" width="56" height="18" /></g>
		<rect class="k-sofa" x="1138" y="560" width="76" height="210" rx="34" />
		<rect class="k-ink" x="548" y="766" width="24" height="20" /><rect class="k-ink" x="1168" y="766" width="24" height="20" />

		<!-- ковёр под столиком -->
		<ellipse class="k-rug" cx="860" cy="842" rx="440" ry="44" />
		<ellipse class="k-rug2 ns" cx="860" cy="842" rx="380" ry="32" />

		<!-- столик и всё на нём -->
		<rect class="k-wood" x="660" y="756" width="20" height="82" /><rect class="k-wood" x="1040" y="756" width="20" height="82" />
		<rect class="k-wood" x="628" y="734" width="464" height="24" rx="6" />
		<rect class="k-wood2" x="650" y="756" width="420" height="16" />

		<g><rect class="k-red" x="680" y="688" width="30" height="47" rx="5" /><rect class="k-paper" x="680" y="702" width="30" height="12" /></g>
		<g data-prop="tablecan"><rect class="k-blue" x="723" y="690" width="26" height="45" rx="5" /><rect class="k-paper" x="723" y="704" width="26" height="12" /></g>
		<g>
			<path class="k-bottle" d="M784 735 L784 680 Q784 668 792 662 L792 636 L804 636 L804 662 Q812 668 812 680 L812 735Z" />
			<rect class="k-label2" x="784" y="694" width="28" height="22" />
		</g>
		<g transform="rotate(84 880 718)">
			<path class="k-bottle" d="M866 760 L866 706 Q866 694 874 688 L874 664 L886 664 L886 688 Q894 694 894 706 L894 760Z" />
			<rect class="k-label2" x="866" y="718" width="28" height="22" />
		</g>
		<!-- пепельница с окурками -->
		<rect class="k-paper" x="938" y="712" width="7" height="22" transform="rotate(-20 941 723)" />
		<rect class="k-paper" x="962" y="714" width="7" height="20" transform="rotate(16 965 724)" />
		<rect class="k-orange ns" x="937" y="710" width="7" height="5" transform="rotate(-20 941 723)" />
		<ellipse class="k-ash" cx="956" cy="733" rx="36" ry="10" />
		<!-- пакет чипсов -->
		<path class="k-chips" d="M1008 735 L1012 682 L1066 676 L1078 735Z" />
		<path class="ln thin" d="M1012 690 L1066 684" />
		<text class="t-chips" x="1042" y="718" text-anchor="middle" transform="rotate(-4 1042 712)">CHIPS</text>
		<ellipse class="k-chip" cx="1090" cy="730" rx="9" ry="5" /><ellipse class="k-chip" cx="1012" cy="868" rx="9" ry="5" /><ellipse class="k-chip" cx="1036" cy="876" rx="8" ry="4" />

		<!-- коробка из-под пиццы на полу -->
		<path class="k-box" d="M1056 838 L1094 808 L1222 808 L1196 838Z" />
		<path class="k-box" d="M1056 838 L1196 838 L1196 868 L1056 868Z" />
		<path class="k-pizza" d="M1110 832 L1152 812 L1160 834Z" />
		<!-- банка на полу слева -->
		<g transform="rotate(90 300 852)"><rect class="k-green" x="287" y="830" width="26" height="44" rx="5" /><rect class="k-paper" x="287" y="844" width="26" height="12" /></g>
	</svg>
{/if}

<style>
	.room {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		/* палитра комнаты (своя у сцены, см. DESIGN-SYSTEM: сцена может отходить от стиля архива) */
		--ol: #1a1a1a;
		--wall: #9f8db8;
		--wall2: #8c7aa6;
		--floor: #8b5e3c;
		--floor-ln: #6e4a2f;
		--base: #5e4b78;
		--frame: #f2eee6;
		--night: #1c2546;
		--city: #0f152b;
		--moon: #f4e7a1;
		--lit: #f2d25c;
		--curtain: #c0443c;
		--poster: #e4ff3a;
		--poster2: #ff3ea5;
		--paper: #f4f1e8;
		--ink: #1a1a1a;
		--tape: rgba(255, 255, 255, 0.55);
		--sofa: #5e8c4a;
		--sofa2: #6fa058;
		--duct: #c8c8c8;
		--wood: #8a5a35;
		--wood2: #74492b;
		--tv: #3a3a40;
		--screen: #233042;
		--speaker: #2b2b2e;
		--cone2: #4d4d52;
		--shade: #e9d8a6;
		--sock: #e3e3e3;
		--rug: #b4503f;
		--rug2: #e3c06a;
		--red: #d9443a;
		--blue: #5b8fd9;
		--green: #3e9b4f;
		--orange: #f08a24;
		--cyan: #3ef0ff;
		--pink: #ff3ea5;
		--violet: #7b5cff;
		--acid: #e4ff3a;
		--bottle: #6b3b1e;
		--label: #e8d9a8;
		--ash: #9a9a9a;
		--chips: #f2c230;
		--box: #d8b98a;
		--pizza: #f0b23a;
		--leaf: #8a8a3a;
		--hole: #3c3050;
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
	.ln-floor line,
	.wire {
		stroke: var(--ol);
		stroke-width: 4;
		stroke-linecap: round;
		fill: none;
	}
	.ln-floor line {
		stroke: var(--floor-ln);
		stroke-width: 3;
	}
	.thin {
		stroke-width: 2.5;
	}
	.wire {
		stroke-width: 3;
	}
	.k-wall { fill: var(--wall); }
	.k-wall2 { fill: var(--wall2); }
	.k-floor { fill: var(--floor); }
	.k-base { fill: var(--base); }
	.k-frame { fill: var(--frame); }
	.k-night { fill: var(--night); }
	.k-city { fill: var(--city); }
	.k-moon { fill: var(--moon); }
	.k-lit { fill: #2a3352; }
	.k-lit.on { fill: var(--lit); }
	.k-curtain { fill: var(--curtain); }
	.k-poster { fill: var(--poster); }
	.k-poster2 { fill: var(--poster2); }
	.k-paper { fill: var(--paper); }
	.k-ink { fill: var(--ink); }
	.k-label { fill: var(--paper); }
	.k-tape { fill: var(--tape); }
	.k-cat { fill: var(--paper); }
	.k-sofa { fill: var(--sofa); }
	.k-sofa2 { fill: var(--sofa2); }
	.k-duct { fill: var(--duct); stroke-width: 2.5; }
	.k-wood { fill: var(--wood); }
	.k-wood2 { fill: var(--wood2); }
	.k-tv { fill: var(--tv); }
	.k-screen { fill: var(--screen); }
	.k-static { fill: #8b8f99; }
	.k-glass { fill: rgba(255, 255, 255, 0.08); }
	.k-knob { fill: #8b8f99; }
	.k-speaker { fill: var(--speaker); }
	.k-cone2 { fill: var(--cone2); }
	.k-shade { fill: var(--shade); }
	.k-sock { fill: var(--sock); stroke-width: 3; }
	.k-rug { fill: var(--rug); }
	.k-rug2 { fill: none; stroke: var(--rug2) !important; stroke-width: 4; stroke-dasharray: 14 10; }
	.k-red { fill: var(--red); }
	.k-blue { fill: var(--blue); }
	.k-green { fill: var(--green); }
	.k-orange { fill: var(--orange); }
	.k-cyan { fill: var(--cyan); }
	.k-pink { fill: var(--pink); }
	.k-violet { fill: var(--violet); }
	.k-acid { fill: var(--acid); }
	.k-cone { fill: var(--orange); }
	.k-bottle { fill: var(--bottle); }
	.k-label2 { fill: var(--label); stroke-width: 2.5; }
	.k-ash { fill: var(--ash); }
	.k-chips { fill: var(--chips); }
	.k-chip { fill: var(--chips); stroke-width: 2; }
	.k-box { fill: var(--box); }
	.k-pizza { fill: var(--pizza); }
	.k-leaf { fill: var(--leaf); stroke-width: 2.5; }
	.k-pot { fill: var(--rug); }
	.k-hole { fill: var(--hole); }
	.t-poster {
		font: 400 30px 'VT323', monospace;
		fill: var(--ink);
	}
	.t-poster.sm {
		font-size: 26px;
	}
	.t-poster.sm2 {
		font-size: 22px;
	}
	.t-tv {
		font: 400 18px 'VT323', monospace;
		fill: var(--paper);
	}
	.t-chips {
		font: 700 15px 'IBM Plex Mono', monospace;
		fill: var(--red);
	}

	/* «живые» мелочи — только рывками */
	.bulb {
		stroke-width: 3;
		animation: bulb 1.2s steps(1) infinite;
	}
	.bulb.g1 {
		animation-delay: -0.4s;
	}
	.bulb.g2 {
		animation-delay: -0.8s;
	}
	@keyframes bulb {
		0% { opacity: 1; }
		33% { opacity: 0.35; }
		66% { opacity: 1; }
	}
	.tv {
		opacity: 0;
		animation: tv 2.7s infinite;
	}
	.tv2 {
		animation-delay: -0.9s;
	}
	.tv3 {
		animation-delay: -1.8s;
	}
	@keyframes tv {
		0%, 33% { opacity: 1; }
		33.1%, 100% { opacity: 0; }
	}
	.pump {
		transform-box: fill-box;
		transform-origin: center;
		animation: pump 0.46s steps(1) infinite;
	}
	.pump.small {
		animation-delay: -0.23s;
	}
	@keyframes pump {
		0% { transform: scale(1); }
		50% { transform: scale(1.09); }
	}
	.lamp-glow {
		fill: rgba(255, 236, 170, 0.12);
		animation: glow 3.1s steps(1) infinite;
	}
	@keyframes glow {
		0%, 88% { opacity: 1; }
		90% { opacity: 0.3; }
		93% { opacity: 1; }
		95% { opacity: 0.5; }
	}
	:global(:root[data-motion='reduced']) .room :is(.bulb, .tv, .pump, .lamp-glow) {
		animation: none;
	}
	:global(:root[data-motion='reduced']) .room .tv1 {
		opacity: 1;
	}
</style>
