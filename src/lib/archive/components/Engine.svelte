<!--
	Холст для «движка» (3D-сцены или игры). Код движка грузится лениво — только когда холст
	появляется на экране; при закрытии экрана всё останавливается и освобождается (kill).
-->
<script lang="ts" module>
	import { createHandle, kill, type EngineHandle } from '../engines/helpers.ts';

	export type EngineKind = 'pano' | 'drive' | 'club' | 'console3d' | 'heist' | 'neon' | 'match3' | 'bugs' | 'kombat' | 'dianoche' | 'mindmaze' | 'road';

	const loaders: Record<EngineKind, () => Promise<{ run: (el: HTMLCanvasElement, h: EngineHandle) => void }>> = {
		pano: () => import('../engines/pano.ts'),
		drive: () => import('../engines/drive.ts'),
		club: () => import('../engines/club.ts'),
		console3d: () => import('../engines/console3d.ts'),
		heist: () => import('../engines/heist.ts'),
		neon: () => import('../engines/neon.ts'),
		match3: () => import('../engines/match3.ts'),
		bugs: () => import('../engines/bugs.ts'),
		kombat: () => import('../engines/kombat.ts'),
		dianoche: () => import('../engines/dianoche/index.ts'),
		mindmaze: () => import('../engines/mindmaze/index.ts'),
		road: () => import('../engines/road.ts')
	};
</script>

<script lang="ts">
	let {
		kind,
		label,
		style = '',
		onhandle,
		route = ''
	}: { kind: EngineKind; label: string; style?: string; onhandle?: (h: EngineHandle) => void; route?: string } = $props();

	let canvas: HTMLCanvasElement;

	$effect(() => {
		const h = createHandle();
		onhandle?.(h);
		loaders[kind]()
			.then((m) => {
				if (!h.dead) m.run(canvas, h);
			})
			.catch((e) => console.error(e));
		return () => kill(h);
	});
</script>

<!-- data-route — параметр сцены (маршрут поездки road), движок читает его при запуске -->
<canvas bind:this={canvas} aria-label={label} data-scene={kind} data-route={route || undefined} {style}></canvas>
