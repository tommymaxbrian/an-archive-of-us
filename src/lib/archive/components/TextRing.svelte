<!-- Вращающееся кольцо с текстом по кругу (заставка, просмотрщик, финал) -->
<script lang="ts">
	let {
		text,
		size,
		r = 62,
		fontSize = 15,
		color = 'currentColor',
		reverse = false
	}: { text: string; size: number; r?: number; fontSize?: number; color?: string; reverse?: boolean } = $props();
	// у каждого кольца свой id, иначе textPath нескольких колец перепутается
	const uid = $props.id();
	const id = 'ring-' + uid;
</script>

<svg class={reverse ? 'spinr' : 'spin'} viewBox="0 0 150 150" width={size} height={size} aria-hidden="true" style="position: absolute; inset: 0">
	<path {id} d="M75 75 m-{r} 0 a{r} {r} 0 1 1 {r * 2} 0 a{r} {r} 0 1 1 -{r * 2} 0" fill="none" />
	<text font-family="VT323, monospace" font-size={fontSize} fill={color} letter-spacing="2"><textPath href="#{id}">{text}</textPath></text>
</svg>
