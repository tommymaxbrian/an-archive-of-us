<!--
	Настоящее радио (фото LEGO-модели анфас) + кассета, которая вставляется в него.
	Радио всегда неподвижно. Кассета: появляется перед радио → поднимается над щелью →
	выравнивается → резко уезжает в щель (исчезает за кромкой корпуса, без растворения) → щелчок.
	Снаружи: insert() / eject() — промисы, завершаются после анимации.
	Геометрия ниже — в пикселях картинки radio-front.png (638×594); всё пересчитывается в проценты,
	поэтому радио тянется под любую ширину.
-->
<script lang="ts">
	import { gsap, motionOK } from '#lib/animations/gsap.ts';
	import { media } from '#lib/utils/media.ts';

	let { radio, cassette, alt = 'radio' }: { radio: string; cassette: string; alt?: string } = $props();

	// размеры картинки радио и положение щели (верхний отсек с окошком)
	const IW = 638, IH = 594;
	const SLOT_Y = 211; // верхняя кромка корпуса: ниже неё кассета скрыта
	const LID = { x: 162, y: 211, w: 303, h: 101 }; // крышка отсека с окошком — вспыхивает при щелчке
	// кассета: пропорции фото 366×260, ширина ≈ 84% окошка отсека
	const CW = 255, CH = (255 * 260) / 366;
	const CX = 313.5 - CW / 2; // по центру отсека
	const PARK = -CH + 100; // над ручкой: низ кассеты чуть выше перекладины
	const FRONT = 300; // стартовая точка «перед радио» (на уровне динамиков)
	const pct = (v: number, of: number) => `${(v / of) * 100}%`;

	// поза кассеты: top — верх кассеты в пикселях картинки, s — масштаб, dx — сдвиг по x, o — прозрачность
	const pose = { top: FRONT, s: 1.22, dx: 0, o: 0, behind: false };
	let el: HTMLDivElement;
	let lid: HTMLDivElement;
	let tl: gsap.core.Timeline | null = null;

	function apply() {
		if (!el) return;
		el.style.top = pct(pose.top, IH);
		el.style.opacity = String(pose.o);
		el.style.transform = `translateX(${pct(pose.dx, CW)}) scale(${pose.s})`;
		el.style.zIndex = pose.behind ? '1' : '3';
		// за корпусом всё, что ниже кромки щели, не видно
		const hidden = pose.behind ? Math.max(0, Math.min(CH, pose.top + CH - SLOT_Y)) : 0;
		el.style.clipPath = hidden ? `inset(0 0 ${(hidden / CH) * 100}% 0)` : 'none';
		el.style.visibility = hidden >= CH - 0.5 || pose.o === 0 ? 'hidden' : 'visible';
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

	/** Вставить кассету. ~1 с; при «меньше движения» — сразу. */
	export function insert(): Promise<void> {
		if (!motionOK()) {
			set({ top: SLOT_Y, s: 1, dx: 0, o: 1, behind: true });
			return Promise.resolve();
		}
		set({ top: FRONT, s: 1.22, dx: 0, o: 0, behind: false });
		return run((t) => {
			t.to(pose, { o: 1, duration: 0.12, ease: 'none' })
				// к щели: ровно, без пружин
				.to(pose, { top: PARK, s: 1, dx: 6, duration: 0.4, ease: 'power2.inOut' })
				// за ручку и точно над щелью: рывком, в два шага
				.add(() => set({ behind: true }))
				.to(pose, { dx: 0, duration: 0.1, ease: 'steps(2)' })
				// резко вниз в щель
				.to(pose, { top: SLOT_Y, duration: 0.26, ease: 'power3.in' })
				// щелчок: крышка отсека коротко вспыхивает
				.fromTo(lid, { opacity: 0.55 }, { opacity: 0, duration: 0.18, ease: 'steps(3)', immediateRender: false });
		});
	}

	/** Вынуть кассету: выскакивает из щели и уходит к зрителю. */
	export function eject(): Promise<void> {
		if (!motionOK()) {
			set({ o: 0, behind: false, top: FRONT });
			return Promise.resolve();
		}
		set({ top: SLOT_Y, s: 1, dx: 0, o: 1, behind: true });
		return run((t) => {
			t.fromTo(lid, { opacity: 0.4 }, { opacity: 0, duration: 0.12, ease: 'steps(2)' })
				.to(pose, { top: PARK, duration: 0.24, ease: 'power3.out' }, 0)
				.add(() => set({ behind: false }))
				.to(pose, { top: FRONT, s: 1.22, o: 0, duration: 0.32, ease: 'power2.in' });
		});
	}

	/** Без анимации: кассета уже внутри (или нет). */
	export function place(inside: boolean) {
		tl?.kill();
		if (inside) set({ top: SLOT_Y, s: 1, dx: 0, o: 1, behind: true });
		else set({ top: FRONT, s: 1.22, dx: 0, o: 0, behind: false });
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
	<div
		class="lid"
		bind:this={lid}
		style="left: {pct(LID.x, IW)}; top: {pct(LID.y, IH)}; width: {pct(LID.w, IW)}; height: {pct(LID.h, IH)}"
	></div>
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
		opacity: 0;
		visibility: hidden;
		transform-origin: 50% 100%;
		will-change: transform, clip-path;
		pointer-events: none;
	}
	.tape img {
		display: block;
		width: 100%;
		height: auto;
		filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55));
	}
	.lid {
		position: absolute;
		z-index: 4;
		opacity: 0;
		background: var(--acid, #e4ff3a);
		mix-blend-mode: screen;
		pointer-events: none;
	}
</style>
