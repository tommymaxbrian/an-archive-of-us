<!--
	RADIO.exe — настоящее радио (фото LEGO-модели) с кассетой, станции, «эквалайзер», шкала найденного.
	Кассета вставляется анимацией (CassetteDeck). Звука пока нет: плеер по папкам кассет — следующий этап.
-->
<script lang="ts">
	import { stations, texts } from '../data.ts';
	import { progress, ui } from '../state.svelte.ts';
	import CassetteDeck from './CassetteDeck.svelte';

	const st = $derived(stations[ui.station]);
	const label = $derived((ui.playing ? '▶ NOW: ' : 'II PAUSED: ') + texts.radio.track);
	const p = $derived(progress());
	const n = stations.length;

	let deck: CassetteDeck;
	let tapeIn = $state(false); // кассета внутри
	let busy = $state(false); // идёт анимация — кнопки ждут

	async function togglePlay() {
		if (busy) return;
		if (!tapeIn) {
			busy = true;
			await deck.insert();
			tapeIn = true;
			busy = false;
			ui.playing = true;
			return;
		}
		ui.playing = !ui.playing;
	}

	async function eject() {
		if (busy || !tapeIn) return;
		busy = true;
		ui.playing = false;
		await deck.eject();
		tapeIn = false;
		busy = false;
	}
</script>

<div class="win radio">
	<div class="strip"><span>RADIO.exe</span><span class="blink">{ui.playing ? '● ON AIR' : '○ OFF'}</span></div>
	<div class="body">
		<div class="model">
			<div class="glow"></div>
			<CassetteDeck bind:this={deck} radio={texts.radio.image} cassette={texts.radio.cassette} alt="LEGO radio model" />
			{#if tapeIn}
				<button class="px eject" aria-label="eject cassette" disabled={busy} onclick={eject}>⏏</button>
			{/if}
		</div>
		{#if texts.radio.imageNote}<div class="hand" style="text-align: center; font-size: 17px; color: var(--dim)">{texts.radio.imageNote}</div>{/if}
		<div class="lcd">
			<div class="px lcd-top"><span>{st.name}</span><span>{st.freq}</span></div>
			<div style="overflow: hidden; margin-top: 2px"><span class="px marq" style="font-size: 16px; color: #b9cc3a; white-space: pre">{label}     {label}     </span></div>
			<div class="bars" aria-hidden="true">
				{#each { length: 12 } as _, i (i)}<div class:vu={ui.playing} style="animation-delay: {((i * 37) % 9) * 0.08}s"></div>{/each}
			</div>
		</div>
		<div class="ctrl">
			<button class="opt px" aria-label="previous" onclick={() => (ui.station = (ui.station + n - 1) % n)}>◁◁</button>
			<button class="px play" aria-label="play or pause" disabled={busy} onclick={togglePlay}>{ui.playing ? 'II' : '▶'}</button>
			<button class="opt px" aria-label="next" onclick={() => (ui.station = (ui.station + 1) % n)}>▷▷</button>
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
		gap: 12px;
		overflow-y: auto;
	}
	.model {
		position: relative;
		padding: 4px 0 0;
	}
	.glow {
		position: absolute;
		left: 50%;
		bottom: 0;
		width: 70%;
		height: 16px;
		transform: translateX(-50%);
		background: radial-gradient(closest-side, rgba(228, 255, 58, 0.3), transparent);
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
		font-size: 17px;
		color: #e4ff3a;
	}
	.bars {
		margin-top: 6px;
		display: flex;
		align-items: flex-end;
		gap: 3px;
		height: 26px;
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
		height: 40px;
		background: transparent;
		color: var(--text);
		border: 1px solid var(--line);
		font-size: 20px;
	}
	.ctrl .play {
		background: var(--text);
		color: var(--bg);
		border: 0;
	}
	.gauge {
		flex: 1;
		min-height: 160px;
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
