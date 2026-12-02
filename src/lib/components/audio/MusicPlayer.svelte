<!--
	Кастомный музыкальный плеер («кассета»). Треки — content/playlist/playlist.json.
	Всё воспроизведение идёт через центральную систему звука.
-->
<script lang="ts">
	import playlist from '#content/playlist/playlist.json';
	import { audio, audioState, type MusicTrack } from '#lib/audio/audio.svelte.ts';
	import { settings } from '#lib/storage/settings.svelte.ts';

	const tracks = (playlist.tracks ?? []) as (MusicTrack & { note?: string })[];

	let index = $state(0);
	const track = $derived(tracks[index]);
	const isCurrent = $derived(!!track && audioState.currentTrack?.id === track.id);

	// Пока играет — раз в 0.5 с обновляем позицию для полосы прогресса
	$effect(() => {
		if (!audioState.musicPlaying) return;
		const t = setInterval(() => audio.tick(), 500);
		return () => clearInterval(t);
	});

	function play() {
		if (!track) return;
		if (isCurrent) audio.toggleMusic();
		else audio.playMusic(track);
	}

	function go(step: number) {
		if (!tracks.length) return;
		index = (index + step + tracks.length) % tracks.length;
		if (audioState.musicPlaying) audio.playMusic(tracks[index]);
	}

	function fmt(s: number) {
		if (!Number.isFinite(s)) return '0:00';
		const m = Math.floor(s / 60);
		return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
	}
</script>

<div class="player" data-testid="music-player">
	<div class="tape" class:spinning={audioState.musicPlaying && isCurrent} aria-hidden="true">
		<span class="reel"></span><span class="reel"></span>
	</div>

	{#if track}
		<div class="info">
			<p class="label">track {index + 1} / {tracks.length}</p>
			<p class="title">{track.title ?? track.id}</p>
			{#if track.artist}<p class="mono muted">{track.artist}</p>{/if}
			{#if track.note}<p class="hand">{track.note}</p>{/if}
		</div>

		<div class="buttons">
			<button type="button" aria-label="Previous track" onclick={() => go(-1)}>⏮</button>
			<button type="button" class="main" aria-label={audioState.musicPlaying && isCurrent ? 'Pause' : 'Play'} onclick={play}>
				{audioState.musicPlaying && isCurrent ? '❚❚' : '▶'}
			</button>
			<button type="button" aria-label="Next track" onclick={() => go(1)}>⏭</button>
		</div>

		{#if isCurrent}
			<label class="progress mono">
				<span>{fmt(audioState.position)}</span>
				<input
					type="range"
					min="0"
					max={audioState.duration || 0}
					step="1"
					value={audioState.position}
					aria-label="Seek"
					oninput={(e) => audio.seek(+e.currentTarget.value)}
				/>
				<span>{fmt(audioState.duration)}</span>
			</label>
		{/if}
	{:else}
		<p class="mono empty">[ tape is empty — add songs to content/playlist/playlist.json ]</p>
	{/if}

	<label class="volume mono">
		<span>vol</span>
		<input
			type="range"
			min="0"
			max="1"
			step="0.05"
			value={settings.musicVolume}
			aria-label="Music volume"
			oninput={(e) => audio.setMusicVolume(+e.currentTarget.value)}
		/>
	</label>
</div>

<style>
	.player {
		display: grid;
		gap: var(--space-4);
		max-width: 28rem;
		padding: var(--space-5);
		background: var(--forest);
		color: var(--paper);
		border-radius: var(--radius-lg);
		box-shadow: var(--shadow-lifted);
		font-family: var(--font-mono);
	}
	.tape {
		display: flex;
		justify-content: space-around;
		padding: var(--space-4);
		background: var(--dust);
		border-radius: var(--radius-md);
	}
	.reel {
		width: 3rem;
		height: 3rem;
		border-radius: 50%;
		border: 6px dashed var(--forest);
	}
	.spinning .reel {
		animation: spin 3s linear infinite;
	}
	:global(:root[data-motion='reduced']) .spinning .reel {
		animation: none;
	}
	@keyframes spin {
		to {
			rotate: 360deg;
		}
	}
	.title {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		margin: 0;
	}
	.info p {
		margin: 0 0 var(--space-1);
	}
	.buttons {
		display: flex;
		gap: var(--space-3);
		justify-content: center;
	}
	.buttons button {
		min-width: var(--touch-target);
		min-height: var(--touch-target);
		background: transparent;
		color: var(--paper);
		border: 1px solid rgb(233 227 212 / 0.4);
		border-radius: 50%;
	}
	.buttons .main {
		background: var(--rust);
		border-color: var(--rust);
	}
	.progress,
	.volume {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		font-size: var(--text-xs);
	}
	input[type='range'] {
		flex: 1;
		accent-color: var(--rust);
		min-height: var(--touch-target);
	}
	.empty {
		font-size: var(--text-xs);
		opacity: 0.8;
	}
</style>
