<!-- ГЛАВА 02 · THE CHAOS. Заготовка: демо мини-игры. RANDOM MEMORY — следующий этап. -->
<script lang="ts">
	import ChapterShell from '#lib/components/archive/ChapterShell.svelte';
	import GameHost from '#lib/games/GameHost.svelte';
</script>

<ChapterShell slug="chaos">
	<p class="mono">[ RANDOM MEMORY machine will live here ]</p>
	<div class="game">
		<GameHost id="memory-match" />
	</div>
</ChapterShell>

<style>
	.game {
		margin-top: var(--space-6);
		max-width: 30rem;
	}
</style>
