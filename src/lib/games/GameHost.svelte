<!--
	Контейнер для любой мини-игры: показывает кнопку запуска,
	лениво загружает код игры и выгружает его после закрытия.
	<GameHost id="memory-match" onComplete={() => eggs.trigger('…')} />
-->
<script lang="ts">
	import type { Component } from 'svelte';
	import { gameLoaders, getGameMeta } from './registry';
	import type { GameProps } from './types';
	import { audio } from '#lib/audio/audio.svelte.ts';

	interface Props {
		id: string;
		onComplete?: GameProps['onComplete'];
	}
	let { id, onComplete }: Props = $props();

	const meta = $derived(getGameMeta(id));
	let Game = $state<Component<GameProps> | null>(null);
	let loading = $state(false);
	let error = $state('');

	async function start() {
		const load = gameLoaders[id];
		if (!load) {
			error = `Игра "${id}" не зарегистрирована`;
			return;
		}
		loading = true;
		audio.sfx('open');
		try {
			Game = (await load()).default;
		} catch (e) {
			error = 'Не удалось загрузить игру';
			console.error(e);
		} finally {
			loading = false;
		}
	}

	function exit() {
		Game = null;
		audio.sfx('close');
	}
</script>

<section class="game-host" data-game={id}>
	{#if Game}
		<Game {onComplete} onExit={exit} />
	{:else}
		<div class="launcher">
			<p class="label">mini-game</p>
			<h3>{meta?.title ?? id}</h3>
			{#if meta?.description}<p class="mono muted">{meta.description}</p>{/if}
			<button type="button" class="play" onclick={start} disabled={loading}>
				{loading ? 'LOADING…' : '▶ PLAY'}
			</button>
			{#if error}<p class="mono" role="alert">{error}</p>{/if}
		</div>
	{/if}
</section>

<style>
	.game-host {
		border: var(--border-window);
		background: var(--paper-light);
		padding: var(--space-5);
		box-shadow: var(--shadow-window);
		color: var(--ink);
	}
	.launcher {
		display: grid;
		gap: var(--space-2);
		justify-items: start;
	}
	.play {
		min-height: var(--touch-target);
		padding: 0 var(--space-5);
		background: var(--forest);
		color: var(--paper);
		border: 0;
		font-family: var(--font-mono);
		letter-spacing: var(--tracking-caps);
	}
</style>
