<!--
	RADIO.exe — настоящее радио (фото LEGO-модели) с кассетами.
	Кассета = папка в content/radio/playlist/ (см. #lib/archive/tapes.svelte.ts и scripts/tapes.mjs).
	◁◁ / ▷▷ — треки внутри вставленной кассеты; на экранчике — название кассеты.
	Полочка TAPES под кнопками: выбрать кассету; когда кассет больше трёх — выдвижной список ALL (по алфавиту).
	Смена кассеты: музыка стоп → старая выскакивает → новая вставляется → играет.
-->
<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { texts } from '../data.ts';
	import { markHeard, progress, tapeLocked, tapeNew, ui } from '../state.svelte.ts';
	import { audio, audioState } from '#lib/audio/audio.svelte.ts';
	import { settings } from '#lib/storage/settings.svelte.ts';
	import { media } from '#lib/utils/media.ts';
	import { currentTape, currentTrack, deck, isPlaying, loadDeck, next, playTrack, prev, setTape, stopTape, tapes as allTapes, toggle } from '../tapes.svelte.ts';
	import CassetteDeck from './CassetteDeck.svelte';

	// кассеты-артефакты появляются в радио только после находки (content/archive/artifacts.json → tapes)
	// новые (найденные, но ещё не вставленные) — первыми, с меткой NEW
	const tapes = $derived(allTapes.filter((t) => !tapeLocked(t.name)).sort((a, b) => +tapeNew(b.name) - +tapeNew(a.name)));

	const RACK = 3; // сколько кассет стоит на полочке; остальные — в выдвижном списке

	const p = $derived(progress());
	const tape = $derived(currentTape());
	const track = $derived(currentTrack());
	const playing = $derived(isPlaying());
	const label = $derived(
		!tapes.length ? 'NO TAPES' : !tape ? 'INSERT TAPE ▸ TAPES' : (playing ? '▶ NOW: ' : 'II PAUSED: ') + (track?.title ?? '')
	);
	const pos = $derived(playing || audioState.position ? Math.min(100, (audioState.position / (audioState.duration || 1)) * 100) : 0);

	// трек этой кассеты загружен в плеер (можно перематывать)
	const loaded = $derived(!!deck.tapeId && !!audioState.currentTrack?.id.startsWith('tape:' + deck.tapeId + '#'));
	const fmt = (t: number) => (loaded && t > 0 ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}` : '0:00');

	let deckEl: CassetteDeck;
	let open = $state(false); // выдвижной список кассет

	/** Вставить кассету id (если вставлена другая — сначала вынуть) и играть */
	async function choose(id: string) {
		if (deck.busy) return;
		open = false;
		if (deck.tapeId === id) {
			if (!isPlaying()) toggle();
			return;
		}
		deck.busy = true;
		try {
			if (deck.tapeId) {
				stopTape();
				await deckEl.eject();
				setTape(null);
			}
			await deckEl.insert();
			setTape(id);
			const t = allTapes.find((x) => x.id === id);
			if (t) markHeard(t.name);
			playTrack(0, 400);
		} finally {
			deck.busy = false;
		}
	}

	function onPlay() {
		if (deck.busy || !tapes.length) return;
		if (!deck.tapeId) void choose(tapes[0].id);
		else toggle();
	}

	async function eject() {
		if (deck.busy || !deck.tapeId) return;
		deck.busy = true;
		try {
			stopTape();
			await deckEl.eject();
			setTape(null);
		} finally {
			deck.busy = false;
		}
	}

	onMount(() => {
		loadDeck();
		if (deck.tapeId) deckEl.place(true);
	});

	// история может «включить радио» (выбор с play) — вставляем кассету и играем
	$effect(() => {
		if (!ui.playing) return;
		untrack(() => {
			ui.playing = false;
			if (!isPlaying()) onPlay();
		});
	});

	// полоска прогресса обновляется, пока трек играет
	$effect(() => {
		if (!playing) return;
		const t = setInterval(() => audio.tick(), 400);
		return () => clearInterval(t);
	});

	const shelf = $derived(tapes.slice(0, RACK));
</script>

<div class="win radio">
	<div class="strip"><span>RADIO.exe</span><span class="blink">{playing ? '● ON AIR' : '○ OFF'}</span></div>
	<div class="body">
		<div class="model">
			<CassetteDeck bind:this={deckEl} radio={texts.radio.image} cassette={texts.radio.cassette} alt="LEGO radio model" />
			{#if deck.tapeId}
				<button class="px eject" aria-label="eject cassette" disabled={deck.busy} onclick={eject}>⏏</button>
			{/if}
		</div>
		{#if texts.radio.imageNote}<div class="hand" style="text-align: center; font-size: 17px; color: var(--dim)">{texts.radio.imageNote}</div>{/if}
		<div class="lcd" data-testid="lcd">
			<div class="px lcd-top">
				<span class="tape-name" data-testid="tape-name">{tape ? tape.name : '— NO TAPE —'}</span>
				<span data-testid="track-no">{tape ? `${String(deck.index + 1).padStart(2, '0')}/${String(tape.tracks.length).padStart(2, '0')}` : '--/--'}</span>
			</div>
			<div style="overflow: hidden; margin-top: 2px">
				<span class="px marq" style="font-size: 16px; color: #b9cc3a; white-space: pre" data-testid="track-title" data-title={track?.title ?? ''}>{label}     {label}     </span>
			</div>
			<!-- перемотка: тянуть ползунок -->
			<div class="seek px">
				<input
					type="range"
					min="0"
					max={Math.max(1, Math.floor(audioState.duration))}
					step="1"
					aria-label="seek"
					disabled={!loaded}
					value={Math.floor(audioState.position)}
					style="--pos: {pos}%"
					oninput={(e) => {
						const v = +e.currentTarget.value;
						audio.seek(v);
						audioState.position = v;
					}}
				/>
				<span class="time" data-testid="time">{fmt(audioState.position)} / {fmt(audioState.duration)}</span>
			</div>
			<div class="bars" aria-hidden="true">
				{#each { length: 12 } as _, i (i)}<div class:vu={playing} style="animation-delay: {((i * 37) % 9) * 0.08}s"></div>{/each}
			</div>
		</div>
		<div class="ctrl">
			<button class="opt px" aria-label="previous track" disabled={!tape || deck.busy} onclick={prev}>◁◁</button>
			<button class="px play" aria-label="play or pause" disabled={deck.busy || !tapes.length} onclick={onPlay}>{playing ? 'II' : '▶'}</button>
			<button class="opt px" aria-label="next track" disabled={!tape || deck.busy} onclick={next}>▷▷</button>
		</div>
		<label class="vol px">
			<span>VOL</span>
			<input
				type="range"
				min="0"
				max="100"
				step="1"
				aria-label="volume"
				value={Math.round(settings.musicVolume * 100)}
				oninput={(e) => audio.setMusicVolume(+e.currentTarget.value / 100)}
			/>
			<span class="vol-n">{String(Math.round(settings.musicVolume * 100)).padStart(3, '0')}</span>
		</label>

		<!-- полочка кассет -->
		<div class="rack" data-testid="tape-rack">
			<div class="rack-head px">
				<span>TAPES · {tapes.length}</span>
				{#if tapes.length > RACK}
					<button class="more px" aria-expanded={open} aria-controls="tape-drawer" onclick={() => (open = !open)}>{open ? '▲' : '▼'} ALL</button>
				{/if}
			</div>
			{#if !tapes.length}
				<div class="px empty">— empty —</div>
			{:else}
				<div class="shelf-row">
					{#each shelf as t (t.id)}
						<button
							class="spine"
							class:in={deck.tapeId === t.id}
							aria-label="cassette {t.name}"
							aria-pressed={deck.tapeId === t.id}
							disabled={deck.busy}
							onclick={() => choose(t.id)}
						>
							<span class="pic">{#if deck.tapeId !== t.id}<img src={media(texts.radio.cassette)} alt="" width="366" height="260" />{:else}<span class="px">▶ IN</span>{/if}</span>
							<span class="name">{t.name}</span>
							{#if tapeNew(t.name)}<span class="px new">NEW</span>{/if}
						</button>
					{/each}
				</div>
			{/if}
			{#if open}
				<div class="drawer" id="tape-drawer" role="list">
					{#each tapes as t, i (t.id)}
						<div role="listitem">
							<button class="row" class:in={deck.tapeId === t.id} aria-label="cassette {t.name}" disabled={deck.busy} onclick={() => choose(t.id)}>
								<span class="px n">{String(i + 1).padStart(2, '0')}</span>
								<span class="row-name">{t.name}</span>
								{#if tapeNew(t.name)}<span class="px new">NEW</span>{/if}
								<span class="px n">{t.tracks.length} TR</span>
							</button>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="gauge">
			<div class="px scale"><span>5</span><span>4</span><span>3</span><span>2</span><span>1</span><span>0</span></div>
			<div class="tube"><div class="fill" style="height: {p.bar}%"></div></div>
			<div class="g-label">
				<span class="px" style="font-size: 15px; color: var(--dim)">DISCOVERED</span>
				<span class="dot" style="font-size: 34px; line-height: 1" data-testid="discovered">{p.pct}%</span>
				<span class="px" style="font-size: 14px; color: var(--dim)">{texts.radio.discoveredNote}</span>
			</div>
		</div>
	</div>
</div>

<style>
	.radio {
		grid-column: 3;
		grid-row: 1 / 3;
	}
	.body {
		flex: 1;
		min-height: 0;
		padding: 12px;
		display: flex;
		flex-direction: column;
		gap: 10px;
		overflow-y: auto;
	}
	.model {
		position: relative;
		padding: 4px 0 0;
	}
	.model > :global(.deck) {
		width: min(100%, 240px);
		margin-left: auto;
		margin-right: auto;
	}
	.eject {
		position: absolute;
		top: 0;
		right: 0;
		width: 44px;
		height: 44px;
		background: transparent;
		color: var(--text);
		border: 1px solid var(--line);
		font-size: 20px;
		z-index: 5;
	}
	.lcd {
		border: 1px solid var(--line);
		background: #0b0f00;
		padding: 8px 10px;
	}
	.lcd-top {
		display: flex;
		justify-content: space-between;
		gap: 8px;
		font-size: 17px;
		color: #e4ff3a;
	}
	.tape-name {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		text-transform: uppercase;
	}
	.seek {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 2px;
	}
	/* тонкая «плёнка» с квадратным бегунком — в духе 8-бит */
	.seek input {
		flex: 1;
		min-width: 0;
		height: 28px;
		margin: 0;
		background: transparent;
		appearance: none;
		-webkit-appearance: none;
		cursor: pointer;
	}
	.seek input:disabled {
		cursor: default;
		opacity: 0.5;
	}
	.seek input::-webkit-slider-runnable-track {
		height: 4px;
		background: linear-gradient(90deg, #e4ff3a var(--pos), rgba(228, 255, 58, 0.18) var(--pos));
	}
	.seek input::-moz-range-track {
		height: 4px;
		background: linear-gradient(90deg, #e4ff3a var(--pos), rgba(228, 255, 58, 0.18) var(--pos));
	}
	.seek input::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 10px;
		height: 14px;
		margin-top: -5px;
		background: #e4ff3a;
		border: 0;
		border-radius: 0;
	}
	.seek input::-moz-range-thumb {
		width: 10px;
		height: 14px;
		background: #e4ff3a;
		border: 0;
		border-radius: 0;
	}
	.seek input:focus-visible {
		outline: 2px dashed var(--acid);
		outline-offset: 2px;
	}
	.time {
		font-size: 14px;
		color: #b9cc3a;
		white-space: nowrap;
	}
	.bars {
		margin-top: 6px;
		display: flex;
		align-items: flex-end;
		gap: 3px;
		height: 22px;
	}
	.bars > div {
		flex: 1;
		height: 100%;
		background: #e4ff3a;
		transform: scaleY(0.12);
		transform-origin: bottom;
	}
	.ctrl {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
	}
	.ctrl button {
		height: 44px;
		background: transparent;
		color: var(--text);
		border: 1px solid var(--line);
		font-size: 20px;
	}
	.ctrl button:disabled {
		opacity: 0.4;
	}
	.ctrl .play {
		background: var(--text);
		color: var(--bg);
		border: 0;
	}
	.vol {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 16px;
		color: var(--dim);
	}
	.vol input {
		flex: 1;
		min-width: 0;
		height: 44px;
		accent-color: var(--acc);
	}
	.vol-n {
		color: var(--text);
	}

	/* полочка кассет */
	.rack {
		border: 1px solid var(--line);
		padding: 6px 8px 8px;
	}
	.rack-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 15px;
		color: var(--dim);
		min-height: 28px;
	}
	.more {
		min-height: 32px;
		padding: 0 8px;
		background: transparent;
		color: var(--text);
		border: 1px solid var(--line);
		font-size: 15px;
	}
	.empty {
		color: var(--dim);
		font-size: 15px;
	}
	.shelf-row {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 6px;
		/* «доска» полки */
		border-bottom: 3px solid var(--line);
		padding-bottom: 4px;
	}
	/* метка NEW: кассету нашли, но ещё не вставляли */
	.new {
		position: absolute;
		top: 2px;
		left: 2px;
		padding: 0 4px;
		font-size: 12px;
		line-height: 14px;
		background: var(--acc);
		color: #000;
	}
	.row .new {
		position: static;
	}
	.spine {
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 3px;
		min-height: 44px;
		padding: 0;
		background: transparent;
		border: 0;
		color: var(--text);
		text-align: left;
		cursor: pointer;
	}
	.pic {
		display: grid;
		place-items: center;
		aspect-ratio: 366 / 260;
		border: 1px dashed transparent;
	}
	.pic img {
		width: 100%;
		height: auto;
		display: block;
	}
	.spine.in .pic {
		border-color: var(--acc);
		color: var(--acc);
		font-size: 15px;
	}
	.name {
		font-size: 11px;
		line-height: 1.2;
		overflow: hidden;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		-webkit-box-orient: vertical;
	}
	.spine:focus-visible,
	.row:focus-visible,
	.more:focus-visible {
		outline: 2px dashed var(--acid);
		outline-offset: 2px;
	}
	@media (hover: hover) {
		.spine:hover .pic {
			transform: translateY(-3px);
		}
		.row:hover {
			background: var(--text);
			color: var(--bg);
		}
	}
	/* выдвижной список: выезжает рывками, как в старой игре */
	.drawer {
		margin-top: 6px;
		max-height: 200px;
		overflow-y: auto;
		border-top: 1px dashed var(--line);
		animation: drawer 0.16s steps(4) both;
	}
	@keyframes drawer {
		from {
			clip-path: inset(0 0 100% 0);
		}
		to {
			clip-path: inset(0 0 0 0);
		}
	}
	:global(:root[data-motion='reduced']) .drawer {
		animation: none;
	}
	@media (prefers-reduced-motion: reduce) {
		.drawer {
			animation: none;
		}
	}
	.row {
		width: 100%;
		min-height: 44px;
		display: grid;
		grid-template-columns: auto 1fr auto;
		align-items: center;
		gap: 8px;
		padding: 0 6px;
		background: transparent;
		border: 0;
		border-bottom: 1px solid var(--line);
		color: var(--text);
		text-align: left;
		font-size: 13px;
	}
	.row.in {
		color: var(--acc);
	}
	.row .n {
		font-size: 14px;
		color: var(--dim);
	}
	.row-name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.gauge {
		flex: 1;
		min-height: 140px;
		display: flex;
		gap: 14px;
		border: 1px solid var(--line);
		padding: 12px;
	}
	.scale {
		display: flex;
		flex-direction: column;
		justify-content: space-between;
		font-size: 18px;
	}
	.tube {
		position: relative;
		width: 22px;
		border: 2px solid var(--text);
		border-radius: 12px;
	}
	.fill {
		position: absolute;
		left: 2px;
		right: 2px;
		bottom: 2px;
		background: var(--acc);
		border-radius: 8px;
		transition: height 0.6s;
	}
	.g-label {
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 4px;
	}
</style>
