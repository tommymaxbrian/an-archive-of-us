/**
 * «ЖИВОЕ ФОТО» (просьба автора 2026-12-11): видео в галерее папки без звука крутит короткий кусочек по кругу,
 * как движущиеся снимки в газете из «Гарри Поттера». Играет, только пока видно на экране, и не больше MAX штук сразу
 * (телефон не тянет десяток видео). «Меньше движения» — стоит кадр-обложка.
 * Использование: <video use:live muted playsinline preload="metadata" src=… poster=…>
 */
import { prefersReducedMotion } from '#lib/storage/settings.svelte.ts';

const MAX = 6;
const LEN = 3; // секунд кусочка
const playing = new Set<HTMLVideoElement>();

export function live(v: HTMLVideoElement) {
	if (prefersReducedMotion()) return;
	v.muted = true;
	v.playsInline = true;
	let from = 0;
	let want = false;

	const go = () => {
		if (!want || playing.size >= MAX) return;
		playing.add(v);
		// кусочек — примерно с трети ролика: начало часто «пустое» (камеру только подняли)
		const d = Number.isFinite(v.duration) ? v.duration : 0;
		from = d > LEN * 2 ? d * 0.33 : 0;
		if (Math.abs(v.currentTime - from) > LEN + 1) v.currentTime = from;
		v.play().catch(() => playing.delete(v));
	};
	const stop = () => {
		playing.delete(v);
		if (!v.paused) v.pause();
	};
	// по кругу: дошли до конца кусочка (или ролика) — назад
	const loop = () => {
		if (v.currentTime >= from + LEN || v.ended) {
			v.currentTime = from;
			if (v.paused && want) v.play().catch(() => {});
		}
	};
	const ready = () => go();

	const io = new IntersectionObserver(
		([e]) => {
			want = e.isIntersecting;
			if (!want) return stop();
			if (v.readyState >= 1) go();
			else v.addEventListener('loadedmetadata', ready, { once: true });
		},
		{ threshold: 0.35 }
	);
	io.observe(v);
	v.addEventListener('timeupdate', loop);
	v.addEventListener('ended', loop);

	return {
		destroy() {
			io.disconnect();
			v.removeEventListener('timeupdate', loop);
			v.removeEventListener('ended', loop);
			v.removeEventListener('loadedmetadata', ready);
			stop();
		}
	};
}
