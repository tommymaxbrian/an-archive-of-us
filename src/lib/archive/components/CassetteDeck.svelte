<!--
	Настоящее радио (фото LEGO-модели анфас) + кассета, которая вставляется в него.
	Стиль движения — «chiptune»: рывками по кадрам (steps), без плавности, без свечения.
	Радио всегда неподвижно. Кассета: мигнув, появляется перед радио → рывками поднимается над щелью →
	в два шага выравнивается → в три кадра уходит в щель (скрывается за кромкой корпуса, не растворяется) →
	8-битный щелчок.
	Снаружи: insert() / eject() — промисы, завершаются после анимации; place() — без анимации.
	Геометрия ниже — в пикселях картинки radio-front.png (638×594); всё пересчитывается в проценты,
	поэтому радио тянется под любую ширину.
-->
<script lang="ts">
	import { gsap, motionOK } from '#lib/animations/gsap.ts';
	import { audio } from '#lib/audio/audio.svelte.ts';
	import { media } from '#lib/utils/media.ts';

	let { radio, cassette, alt = 'radio' }: { radio: string; cassette: string; alt?: string } = $props();

	// размеры картинки радио и положение щели (верхний отсек с окошком)
	const IW = 638, IH = 594;
	const SLOT_Y = 211; // верхняя кромка корпуса: ниже неё кассета скрыта
	// кассета: пропорции фото 366×260, ширина ≈ 84% окошка отсека
	const CW = 255, CH = (255 * 260) / 366;
	const CX = 313.5 - CW / 2; // по центру отсека
	const PARK = -CH + 100; // над ручкой: низ кассеты чуть выше перекладины
	const FRONT = 300; // стартовая точка «перед радио» (на уровне динамиков)
	const pct = (v: number, of: number) => `${(v / of) * 100}%`;

	// поза кассеты: top — верх кассеты в пикселях картинки, s — масштаб, dx — сдвиг по x, o — видна ли
	const pose = { top: FRONT, s: 1.2, dx: 0, o: 0, behind: false };
	let el: HTMLDivElement;
	let tl: gsap.core.Timeline | null = null;

	function apply() {
		if (!el) return;
		el.style.top = pct(pose.top, IH);
		el.style.transform = `translateX(${pct(pose.dx, CW)}) scale(${pose.s})`;
		el.style.zIndex = pose.behind ? '1' : '3';
		// за корпусом всё, что ниже кромки щели, не видно
		const hidden = pose.behind ? Math.max(0, Math.min(CH, pose.top + CH - SLOT_Y)) : 0;
		el.style.clipPath = hidden ? `inset(0 0 ${(hidden / CH) * 100}% 0)` : 'none';
		el.style.visibility = hidden >= CH - 0.5 || pose.o < 0.5 ? 'hidden' : 'visible';
	}

	function set(p: Partial<typeof pose>) {
		Object.assign(pose, p);
		apply();
	}

	function run(build: (t: gsap.core.Timeline) => void): Promise<void> {
		tl?.kill();
		return new Promise((done) => {
			tl = gsap.timeline({ onUpdate: apply, onComplete: () => done() });
			build(tl);
		});
	}

	/** Вставить кассету. ~0.7 с; при «меньше движения» — сразу. */
	export function insert(): Promise<void> {
		if (!motionOK()) {
			set({ top: SLOT_Y, s: 1, dx: 0, o: 1, behind: true });
			void audio.sfx('tapeIn');
			return Promise.resolve();
		}
		set({ top: FRONT, s: 1.2, dx: 0, o: 0, behind: false });
		return run((t) => {
			// появление: мигнула два раза, как спрайт
			t.to(pose, { o: 1, duration: 0.04, ease: 'steps(1)' })
				.to(pose, { o: 0, duration: 0.04, ease: 'steps(1)' })
				.to(pose, { o: 1, duration: 0.04, ease: 'steps(1)' })
				// к щели: шесть рывков
				.to(pose, { top: PARK, s: 1, dx: 8, duration: 0.3, ease: 'steps(6)' })
				// за ручку и точно над щелью: два шага
				.add(() => set({ behind: true }))
				.to(pose, { dx: 0, duration: 0.08, ease: 'steps(2)' })
				// в щель: три кадра
				.to(pose, { top: SLOT_Y, duration: 0.15, ease: 'steps(3)' })
				.add(() => void audio.sfx('tapeIn'));
		});
	}

	/** Вынуть кассету: рывками выскакивает из щели и уходит к зрителю. */
	export function eject(): Promise<void> {
		void audio.sfx('tapeOut');
		if (!motionOK()) {
			set({ o: 0, behind: false, top: FRONT });
			return Promise.resolve();
		}
		set({ top: SLOT_Y, s: 1, dx: 0, o: 1, behind: true });
		return run((t) => {
			t.to(pose, { top: PARK, duration: 0.15, ease: 'steps(3)' })
				.add(() => set({ behind: false }))
				.to(pose, { top: FRONT, s: 1.2, duration: 0.24, ease: 'steps(4)' })
				.to(pose, { o: 0, duration: 0.04, ease: 'steps(1)' });
		});
	}

	/** Без анимации: кассета уже внутри (или нет). */
	export function place(inside: boolean) {
		tl?.kill();
		if (inside) set({ top: SLOT_Y, s: 1, dx: 0, o: 1, behind: true });
		else set({ top: FRONT, s: 1.2, dx: 0, o: 0, behind: false });
	}

	$effect(() => {
		apply();
		return () => {
			tl?.kill();
		};
	});
</script>

<div class="deck">
	<img class="radio-img" src={media(radio)} {alt} width={IW} height={IH} />
	<div class="tape" bind:this={el} style="left: {pct(CX, IW)}; width: {pct(CW, IW)}" data-testid="cassette">
		<img src={media(cassette)} alt="" width="366" height="260" />
	</div>
</div>

<style>
	.deck {
		position: relative;
		/* запас сверху: кассета «паркуется» над ручкой радио */
		margin-top: 14%;
	}
	.radio-img {
		position: relative;
		z-index: 2;
		display: block;
		width: 100%;
		height: auto;
		pointer-events: none;
	}
	.tape {
		position: absolute;
		top: 0;
		visibility: hidden;
		transform-origin: 50% 100%;
		pointer-events: none;
	}
	.tape img {
		display: block;
		width: 100%;
		height: auto;
	}
</style>
