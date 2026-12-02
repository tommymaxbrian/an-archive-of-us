<!--
	Плёночное зерно поверх всего сайта. Не мешает нажатиям (pointer-events: none).
	Движение зерна отключается при «уменьшенном движении».
-->
<script lang="ts">
	import { asset } from '$app/paths';
</script>

<!-- url() задан прямо в style элемента: так относительный путь считается от страницы, а не от CSS-файла -->
<div class="grain" aria-hidden="true" style="background-image: url('{asset('textures/grain.svg')}')"></div>

<style>
	.grain {
		position: fixed;
		inset: -10%;
		z-index: var(--z-grain);
		pointer-events: none;
		background-size: 240px 240px;
		opacity: 0.07;
		mix-blend-mode: multiply;
		animation: grain-shift 0.9s steps(4) infinite;
	}
	:global(:root[data-motion='reduced']) .grain {
		animation: none;
	}
</style>
