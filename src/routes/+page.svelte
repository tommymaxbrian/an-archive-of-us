<!--
	ГЛАВНАЯ (и единственная) СТРАНИЦА — интерактивный архив по макету v0.4 (решение D-013).
	Все экраны (заставка, рабочий стол, истории, карта, клуб, приставка, финал) живут внутри ArchiveApp.
-->
<script lang="ts">
	import { site } from '#lib/config/site.ts';
	import ArchiveApp from '#lib/archive/components/ArchiveApp.svelte';
</script>

<svelte:head>
	<title>{site.title}</title>
</svelte:head>

<ArchiveApp />
