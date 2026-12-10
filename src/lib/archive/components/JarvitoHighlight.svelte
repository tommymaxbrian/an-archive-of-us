<!--
	ПОДСВЕТКА того, о чём говорит jarvito (просьба автора 2026-12-10): пока открыта реплика с hl (CSS-селектор),
	вокруг этих кнопок/мест на экране — мигающая рамка. Рисуется поверх всего (и поверх затемнения диалога),
	клики проходят насквозь. Положение пересчитывается, пока реплика открыта (окна могут сдвигаться).
-->
<script lang="ts">
	import { jv } from '#lib/jarvito/say.svelte.ts';
	import { ui } from '../state.svelte.ts';

	let boxes = $state<{ x: number; y: number; w: number; h: number }[]>([]);
	const sel = $derived(jv.open && jv.cur?.hl && ui.mode === 'desk' ? jv.cur.hl : '');

	$effect(() => {
		const s = sel;
		if (!s) {
			boxes = [];
			return;
		}
		const measure = () => {
			let els: Element[] = [];
			try {
				els = [...document.querySelectorAll(s)];
			} catch {
				/* неверный селектор в тексте — просто без подсветки */
			}
			boxes = els
				.map((e) => e.getBoundingClientRect())
				.filter((r) => r.width > 0 && r.height > 0)
				.slice(0, 8)
				.map((r) => ({ x: r.left - 4, y: r.top - 4, w: r.width + 8, h: r.height + 8 }));
		};
		measure();
		// первое показанное место — прокрутить в вид (телефон: колонки друг под другом)
		document.querySelector(s)?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
		const t = setInterval(measure, 300);
		return () => clearInterval(t);
	});
</script>

{#each boxes as b, i (i)}
	<div class="hl" data-testid="jarvito-hl" aria-hidden="true" style="left: {b.x}px; top: {b.y}px; width: {b.w}px; height: {b.h}px"></div>
{/each}

<style>
	.hl {
		position: fixed;
		z-index: 170;
		pointer-events: none;
		border: 2px solid var(--acid);
		/* «вырез» в затемнении диалога: то, что за рамкой, снова яркое */
		backdrop-filter: brightness(2.4);
		box-shadow:
			0 0 0 3px rgb(0 0 0 / 0.6),
			0 0 18px var(--acid);
		animation: hl 1s ease-in-out infinite;
	}
	@keyframes hl {
		50% {
			box-shadow:
				0 0 0 3px rgb(0 0 0 / 0.6),
				0 0 4px var(--acid);
			border-color: #fff;
		}
	}
	:global(:root[data-motion='reduced']) .hl {
		animation: none;
	}
</style>
