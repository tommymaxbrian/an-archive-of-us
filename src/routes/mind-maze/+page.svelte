<!--
	Прямая ссылка на игру THE MIND MAZE (/mind-maze/). Та же игра открывается из «плойки» в комнате.
	«В архив» — на главную архива.
-->
<script lang="ts">
	import MindMaze from '#lib/games/mind-maze/MindMaze.svelte';
	import { link } from '#lib/utils/links.ts';
</script>

<svelte:head>
	<title>THE MIND MAZE</title>
</svelte:head>

<MindMaze onexit={() => (location.href = link('/'))} />
