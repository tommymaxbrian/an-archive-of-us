<!-- Каркасный глобус с «дышащими» меридианами -->
<script lang="ts">
	let {
		size,
		left,
		color,
		equator = false,
		rx = [20, 34]
	}: { size: number; left: number; color: string; equator?: boolean; rx?: [number, number] } = $props();
</script>

<svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" style="position: absolute; left: {left}px; top: {left}px">
	<g fill="none" stroke={color} stroke-width="1">
		<circle cx="50" cy="50" r="40" />
		<ellipse cx="50" cy="50" rx="40" ry="13" />
		{#if equator}<line x1="10" y1="50" x2="90" y2="50" />{/if}
		<ellipse cx="50" cy="32" rx="32" ry="7" />
		<ellipse cx="50" cy="68" rx="32" ry="7" />
		<ellipse class="mer" cx="50" cy="50" rx={rx[0]} ry="40" />
		<ellipse class="mer" cx="50" cy="50" rx={rx[1]} ry="40" style="animation-delay: -2.5s" />
	</g>
</svg>
