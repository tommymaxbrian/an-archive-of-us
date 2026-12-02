<script lang="ts">
	import { page } from '$app/state';
	import { link } from '#lib/utils/links.ts';
	import ArchiveWindow from '#lib/components/windows/ArchiveWindow.svelte';
</script>

<svelte:head>
	<title>{page.status} · AN ARCHIVE OF US</title>
</svelte:head>

<main class="err">
	<ArchiveWindow title="error_{page.status}.txt">
		<p class="mono">This memory could not be found.</p>
		<p class="hand">Maybe it hasn't happened yet.</p>
		<p><a class="mono" href={link('/archive/')}>← return to the archive</a></p>
	</ArchiveWindow>
</main>

<style>
	.err {
		min-height: 100vh;
		min-height: 100dvh;
		display: grid;
		place-items: center;
		padding: var(--page-gutter);
		background: var(--blue);
	}
</style>
