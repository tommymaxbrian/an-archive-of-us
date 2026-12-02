<!-- ГЛАВА 03 · LITTLE THINGS. Заготовка «комнаты»: перетаскиваемые окна-предметы. -->
<script lang="ts">
	import ChapterShell from '#lib/components/archive/ChapterShell.svelte';
	import ArchiveWindow from '#lib/components/windows/ArchiveWindow.svelte';

	let showNote = $state(true);
</script>

<ChapterShell slug="little-things">
	<div class="room">
		<ArchiveWindow title="object_001.txt" draggable open={showNote} onclose={() => (showNote = false)}>
			<p class="hand">Drag me by the title bar.</p>
			<p class="mono">Здесь будет интерактивная комната с предметами.</p>
		</ArchiveWindow>
		{#if !showNote}
			<button type="button" class="mono reopen" onclick={() => (showNote = true)}>reopen object_001.txt</button>
		{/if}
	</div>
</ChapterShell>

<style>
	.room {
		position: relative;
		min-height: 22rem;
		border: 1px dashed currentColor;
		padding: var(--space-5);
	}
	.reopen {
		min-height: var(--touch-target);
		background: none;
		border: 1px solid currentColor;
		padding: 0 var(--space-4);
	}
</style>
