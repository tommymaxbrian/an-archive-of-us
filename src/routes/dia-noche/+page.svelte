<!--
	Прямая ссылка на игру DIA NOCHE: LAST CALL (/dia-noche/). Та же игра открывается из «плойки»
	в комнате и с карты (метка dia noche). «Выйти» — на главную архива.
-->
<script lang="ts">
	import DiaNoche from '#lib/games/dia-noche/DiaNoche.svelte';
	import { link } from '#lib/utils/links.ts';
</script>

<svelte:head>
	<title>DIA NOCHE: LAST CALL</title>
</svelte:head>

<DiaNoche onexit={() => (location.href = link('/'))} />
