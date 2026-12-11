<!--
	AN ARCHIVE OF US — корень архива (макет v0.4, решение D-013).
	Один экран-«рабочий стол» и полноэкранные сцены поверх него; какой экран открыт — решает ui.mode.
	Прогресс загружается при открытии и сохраняется при каждом изменении (localStorage).
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { ringPage, roomIcon, themes, type ThemeId } from '../data.ts';
	import { clearTimers, grant, hasFlag, loadProgress, restart, saveProgress, toArchive, ui } from '../state.svelte.ts';
	import Boot from './Boot.svelte';
	import StartFile from './StartFile.svelte';
	import CutPlayer from './CutPlayer.svelte';
	import Glitch from './Glitch.svelte';
	import Prank from './Prank.svelte';
	import CarTrip from './CarTrip.svelte';
	import SideJarvito from './SideJarvito.svelte';
	import mapTalk from '#content/jarvito/map.json';
	import explainTalk from '#content/jarvito/explain.json';
	import { markSaid, wasSaid } from '#lib/jarvito/memory.svelte.ts';
	import { startStory } from '../story.svelte.ts';
	import { radioDirector } from '../tapes.svelte.ts';
	import Club from './Club.svelte';
	import Console from './Console.svelte';
	import DeskLeft from './DeskLeft.svelte';
	import Final from './Final.svelte';
	import Found from './Found.svelte';
	import ArtifactView from './ArtifactView.svelte';
	import Embed from './Embed.svelte';
	import RoomPS from './RoomPS.svelte';
	import RoomTV from './RoomTV.svelte';
	import { hookTv } from '../room-tv.ts';
	import Lightbox from './Lightbox.svelte';
	import MapScreen from './MapScreen.svelte';
	import Radio from './Radio.svelte';
	import Shelf from './Shelf.svelte';
	import Story from './Story.svelte';
	import Viewer from './Viewer.svelte';
	import JarvitoBoot from './JarvitoBoot.svelte';
	import JarvitoLog from './JarvitoLog.svelte';
	import JarvitoDialog from './JarvitoDialog.svelte';
	import JarvitoQuiz from './JarvitoQuiz.svelte';
	import JarvitoHighlight from './JarvitoHighlight.svelte';
	import Got from './Got.svelte';
	import { startJarvito } from '#lib/jarvito/core.svelte.ts';
	import { jv } from '#lib/jarvito/say.svelte.ts';
	import { requestWipe } from '#lib/storage/wipe.ts';

	const themeIds: ThemeId[] = ['dark', 'light', 'night'];
	const t = $derived(themes[ui.theme] ?? themes.dark);
	const vars = $derived(
		`--bg:${t.bg};--grid:${t.grid};--line:${t.line};--text:${t.text};--dim:${t.dim};--win:${t.win};--strip:${t.strip};--strip-text:${t.stripText};--acc:${t.acc}`
	);

	// RESTART — игра с самого начала: архив, память jarvito (знакомство и розыгрыш снова), мини-игры, кассеты (#lib/storage/wipe.ts)
	function fullRestart() {
		restart();
		requestWipe();
		location.reload();
	}

	// jarvito в комнате 360° — окошко сбоку: первый раз объясняет, потом комментирует метки
	let roomLine = $state<{ t: string; n: number } | null>(null);
	const any = (l: string[]) => l[Math.floor(Math.random() * l.length)];
	$effect(() => {
		if (ui.mode !== 'room') return;
		untrack(() => {
			if (!wasSaid('ex:room')) {
				markSaid('ex:room');
				roomLine = { t: explainTalk.room.t, n: Date.now() };
			} else roomLine = { t: any(mapTalk.room.enter), n: Date.now() };
		});
	});
	function roomTag(t: string) {
		grant('room:' + t);
		roomLine = { t: any(mapTalk.room.tags), n: Date.now() };
	}

	let loaded = $state(false);
	onMount(() => {
		loadProgress();
		loaded = true;
		// jarvito: память, слежка за архивом, сообщения (#lib/jarvito/core.svelte.ts)
		const stopJv = startJarvito();
		// режиссёр сюжета: следующий шаг игры, когда архив свободен (D-036)
		const stopStory = startStory();
		// фоновое радио: молчит на видео и в мини-играх, потом возвращается (просьба автора 2026-12-11)
		const stopRadio = radioDirector(() => ['cut', 'console', 'trip', 'prank', 'glitch'].includes(ui.mode) || !!ui.roomApp);
		return () => {
			stopJv();
			stopStory();
			stopRadio();
			clearTimers();
		};
	});
	$effect(() => {
		if (loaded) saveProgress();
	});
</script>

<div class="app gridbg" style={vars} data-mode={ui.mode} data-theme={ui.theme}>
	<!-- в панораме 360° и у кольца свой интерфейс — полосы архива поверх не кладём (точь-в-точь как оригинал) -->
	{#if ui.fx && ui.mode !== 'room' && ui.mode !== 'ring'}<div class="scanl"></div>{/if}

	<header class="topbar">
		<span class="sq3" aria-hidden="true"><span style="background: var(--acc)"></span><span></span><span></span></span>
		<span class="px brand">RE_CALL.exe</span>
		<span class="px sys">/// run memory.sys ///</span>
		<div style="flex: 1"></div>
		{#each themeIds as q (q)}
			<button class="px tbtn" aria-pressed={q === ui.theme} style="background: {q === ui.theme ? t.text : 'transparent'}; color: {q === ui.theme ? t.bg : t.dim}" onclick={() => (ui.theme = q)}>{q.toUpperCase()}</button>
		{/each}
		<button class="px tbtn" aria-pressed={ui.fx} onclick={() => (ui.fx = !ui.fx)}>FX {ui.fx ? 'ON' : 'OFF'}</button>
		<button class="px tbtn" onclick={fullRestart}>↺ RESTART</button>
	</header>

	<main class="desk">
		<DeskLeft />
		<Viewer />
		<!-- полка и радио появляются по сюжету: полка — с первой находкой, радио — когда jarvito его «нашёл» (D-036) -->
		{#if ui.arts.length || ui.achs.length}<Shelf />{/if}
		{#if hasFlag('radio')}<Radio />{/if}
	</main>

	{#if ui.mode === 'boot'}<Boot />{/if}
	{#if ui.mode === 'start'}<StartFile />{/if}
	{#if ui.mode === 'cut' && ui.cut}{#key ui.cut.id}<CutPlayer id={ui.cut.id} />{/key}{/if}
	{#if ui.mode === 'glitch'}<Glitch />{/if}
	{#if ui.mode === 'trip' && ui.trip}{#key ui.trip}<CarTrip id={ui.trip} />{/key}{/if}
	{#if ui.mode === 'prank'}<Prank />{/if}
	{#if ui.mode === 'story' && ui.st}<Story st={ui.st} />{/if}
	{#if ui.mode === 'club'}<Club />{/if}
	{#if ui.mode === 'map'}<MapScreen />{/if}
	{#if ui.mode === 'console'}<Console />{/if}
	{#if ui.mode === 'final'}<Final />{/if}
	{#if ui.mode === 'room' && roomIcon}
		<!-- панорама комнаты; у метки «телевизор» — выбор: плойка (мини-игры) или телек (мультики) -->
		<Embed src={roomIcon.src} title="komnata_360 — панорама комнаты" testid="room-360" back={{ label: '← ARCHIVE', go: toArchive }} onframe={(doc) => hookTv(doc, (app) => (ui.roomApp = app), roomTag)} />
		{#if !ui.roomApp}<SideJarvito line={roomLine} testid="room-jarvito" />{/if}
		{#if ui.roomApp === 'tv'}<RoomTV />{:else if ui.roomApp === 'ps'}<RoomPS />{/if}
	{/if}
	{#if ui.mode === 'ring' && ringPage}<Embed src={ringPage.src} title={ringPage.title} testid="ring-3d" place="top" back={{ label: '← BACK', go: () => (ui.mode = 'final') }} />{/if}
	{#if ui.lb}<Lightbox lb={ui.lb} />{/if}
	{#if ui.art}<ArtifactView id={ui.art} />{/if}
	{#if ui.found.length}<Found />{/if}
	{#if jv.quiz}<JarvitoQuiz />{/if}
	{#if ui.got}<Got />{/if}
	{#if jv.open && jv.cur?.big && !jv.boot}<JarvitoDialog />{/if}
	<JarvitoHighlight />
	{#if jv.log}<JarvitoLog />{/if}
	<!-- самое начало игры (D-036): розыгрыш «диск стёрт» → jarvito извиняется → терминал знакомства -->
	{#if jv.boot}{#if hasFlag('prank:done')}<JarvitoBoot />{:else}<Prank />{/if}{/if}
</div>

<style>
	.app {
		position: relative;
		height: 100vh;
		height: 100dvh;
		min-height: 540px;
		overflow: hidden;
		background-color: var(--bg);
		background-image: linear-gradient(var(--grid) 1px, transparent 1px), linear-gradient(90deg, var(--grid) 1px, transparent 1px);
		background-size: 40px 40px;
		color: var(--text);
		font-family: var(--font-mono);
		font-size: 12px;
	}
	/* главная страница — ОДИН шрифт: пиксельный, как подзаголовок «01 / ONE YEAR · 02 / MANY SIDES».
	   Рукописный и точечный тоже приводим к нему; исключение — логотип RE:CALL. */
	.desk,
	.desk :global(:is(.hand, .dot):not(.title)) {
		font-family: var(--font-px);
		font-weight: 400;
	}
	/* сюжетный сбой: рабочий стол дёргается и теряет синхронизацию (Glitch.svelte) */
	.app[data-mode='glitch'] .desk {
		animation: desync 0.18s steps(2) infinite;
		filter: hue-rotate(40deg) contrast(1.3);
	}
	@keyframes desync {
		50% {
			transform: translate(4px, -2px) skewX(1deg);
		}
	}
	:global(:root[data-motion='reduced']) .app[data-mode='glitch'] .desk {
		animation: none;
	}
	.topbar {
		position: absolute;
		left: 0;
		right: 0;
		top: 0;
		height: 34px;
		z-index: 20;
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 0 14px;
		border-bottom: 1px solid var(--line);
		background: var(--bg);
	}
	.sq3 {
		display: flex;
		gap: 3px;
	}
	.sq3 span {
		width: 8px;
		height: 8px;
		border: 1px solid var(--text);
	}
	.sq3 span:first-child {
		border: 0;
	}
	.brand {
		font-size: 20px;
		letter-spacing: 2px;
	}
	.sys {
		font-size: 16px;
		color: var(--dim);
	}
	.tbtn {
		background: transparent;
		border: 1px solid var(--line);
		color: var(--dim);
		padding: 1px 8px;
		font-size: 15px;
	}
	.desk {
		position: absolute;
		left: 0;
		right: 0;
		top: 34px;
		bottom: 0;
		padding: 14px;
		display: grid;
		grid-template-columns: 250px minmax(0, 1fr) 260px;
		grid-template-rows: minmax(0, 1fr) 150px;
		gap: 14px;
	}
	/* места закреплены: окно — по центру, полка — внизу под ним, правая колонка — только радио
	   (радио и полка появляются по сюжету; без закрепления полка «уезжала» в пустую правую колонку) */
	.desk > :global(.viewer) {
		grid-column: 2;
		grid-row: 1;
	}
	.desk > :global(.shelf) {
		grid-column: 2;
		grid-row: 2;
	}

	/* Телефон и узкое окно: колонки встают друг под друга, страница прокручивается */
	@media (max-width: 900px) {
		.app {
			height: auto;
			min-height: 100dvh;
			overflow: visible;
		}
		.topbar {
			position: sticky;
			height: auto;
			min-height: 44px;
			flex-wrap: wrap;
			gap: 6px 8px;
			padding: 6px 10px;
		}
		.sys {
			display: none;
		}
		.brand {
			font-size: 17px;
		}
		.tbtn {
			min-height: 32px;
		}
		.desk {
			position: static;
			display: flex;
			flex-direction: column;
			padding: 10px;
			gap: 10px;
		}
		.desk :global(.win) {
			min-height: auto;
		}
		.desk :global(.shelf) {
			min-height: 140px;
		}
	}
</style>
