<!-- Контурная иконка из glyphs.json (путь SVG в квадрате 24×24) -->
<script lang="ts">
	let {
		d,
		size = 30,
		color = 'currentColor',
		width = 1.1,
		class: cls = ''
	}: { d: string; size?: number; color?: string; width?: number; class?: string } = $props();
</script>

<svg class={cls} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style:color>
	<path {d} fill="none" stroke="currentColor" stroke-width={width} stroke-linecap="round" stroke-linejoin="round" />
</svg>
