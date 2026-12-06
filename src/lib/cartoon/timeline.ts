/**
 * Сценарий мультсцены → GSAP-таймлайн (повторяется по кругу).
 * Стиль «бумажной перекладки»: почти всё — мгновенные смены поз (tl.set) с паузами,
 * а не плавные переходы. Каждое действие (look, say, walk, …) — отдельная функция ниже,
 * их можно использовать в любой новой сцене с теми же персонажами.
 * Элементы ищутся по data-атрибутам, которые расставляют Actor.svelte и CartoonScene.svelte.
 */
import { gsap } from '#lib/animations/gsap.ts';
import { audio } from '#lib/audio/audio.svelte.ts';
import { cast, kOf, voiceUrl, type Cue, type SceneDef, type CastMember } from './data.ts';

type Lid = 'open' | 'half' | 'closed';
type Vars = gsap.TweenVars;

/** Кадры рта при разговоре (o1 — приоткрыт, o2 — открыт, none — нарисованный рот) */
const TALK = ['o1', 'o2', 'o1', 'none', 'o2', 'o1', 'none', 'o2'];
const TALK_STEP = 0.1;

export function buildTimeline(root: HTMLElement, sc: SceneDef): gsap.core.Timeline {
	const tl = gsap.timeline({ repeat: -1, paused: true });
	const one = (sel: string) => root.querySelector<HTMLElement>(sel);
	const all = (sel: string) => Array.from(root.querySelectorAll<HTMLElement>(sel));
	const set = (target: Element | Element[] | null, vars: Vars, t: number) => {
		if (target && (!Array.isArray(target) || target.length)) tl.set(target, vars, Math.max(0, t));
	};

	// текущее положение персонажей (меняется при ходьбе) и промежутки, когда веками управляет сценарий
	const st: Record<string, { x: number; busy: [number, number][] }> = {};
	const actor = (id: string) => sc.actors.find((a) => a.id === id)!;
	for (const a of sc.actors) st[a.id] = { x: a.x, busy: [] };

	const q = (id: string, sel = '') => one(`[data-actor="${id}"] ${sel}`);
	const qa = (id: string, sel: string) => all(`[data-actor="${id}"] ${sel}`);
	const rig = (id: string) => q(id, '[data-part="rig"]');
	const pose = (id: string) => q(id, '[data-part="pose"]');
	const lids = (id: string, s: Lid, t: number) => set(rig(id), { attr: { 'data-lid': s } }, t);
	const mouth = (id: string, frame: string, t: number) => set(q(id, '[data-part="mouth"]'), { attr: { 'data-frame': frame } }, t);
	const headY = (id: string) => actor(id).y - cast[id].height * 0.68;

	// ——— начальное состояние каждого круга ———
	for (const a of sc.actors) {
		const id = a.id;
		set(q(id), { x: 0 }, 0);
		set(pose(id), { x: 0, y: 0, rotation: 0 }, 0);
		lids(id, 'open', 0);
		mouth(id, 'none', 0);
		set(qa(id, '[data-part="eye"]'), { autoAlpha: 0 }, 0);
		set(qa(id, '[data-part="pupil"]'), { x: 0, y: 0 }, 0);
		set(qa(id, '[data-hand]'), { x: 0, y: 0, rotation: 0 }, 0);
		set(qa(id, '[data-arm]'), { autoAlpha: 0, width: 0, rotation: 0 }, 0);
		for (const h of ['L', 'R'] as const) set(q(id, `[data-hand="${h}"] [data-part="can"]`), { autoAlpha: a.can === h ? 1 : 0 }, 0);
		set(qa(id, '[data-bubble]'), { autoAlpha: 0, scale: 1 }, 0);
		set(qa(id, '[data-part="z"]'), { autoAlpha: 0 }, 0);
		set(q(id, '[data-part="exhale"]'), { autoAlpha: 0, scale: 0.6, y: 0 }, 0);
	}
	set(all('[data-sfx]'), { autoAlpha: 0 }, 0);
	set(one('[data-prop="dropcan"]'), { autoAlpha: 0, rotation: 0 }, 0);
	set(one('[data-prop="tablecan"]'), { autoAlpha: 1 }, 0);

	// ——— действия ———
	function handPose(id: string, hand: 'L' | 'R', name: string, t: number) {
		const H = cast[id].hands[hand];
		const p = H?.poses[name];
		if (!H || !p) return;
		set(q(id, `[data-hand="${hand}"]`), { x: p[0] - H.x, y: p[1] - H.y, rotation: p[2] ?? 0 }, t);
		const arm = q(id, `[data-arm="${hand}"]`);
		if (name === 'rest') {
			set(arm, { autoAlpha: 0 }, t);
			return;
		}
		const dx = p[0] - H.cuff[0];
		const dy = p[1] - H.cuff[1];
		set(arm, { autoAlpha: 1, width: Math.hypot(dx, dy) + H.r, rotation: (Math.atan2(dy, dx) * 180) / Math.PI }, t);
	}

	function look(id: string, at: string, t: number) {
		const c = cast[id];
		if (c.pupils === false) return;
		const eyes = qa(id, '[data-part="eye"]');
		const pupils = qa(id, '[data-part="pupil"]');
		if (at === 'c') {
			set(eyes, { autoAlpha: 0 }, t);
			set(pupils, { x: 0, y: 0 }, t);
			return;
		}
		let vx = 0;
		let vy = 0;
		if (at === 'l') vx = -1;
		else if (at === 'r') vx = 1;
		else if (at === 'u') vy = -1;
		else if (at === 'd') vy = 1;
		else if (st[at]) {
			vx = st[at].x - st[id].x;
			vy = (headY(at) - headY(id)) * 0.6;
			const n = Math.hypot(vx, vy) || 1;
			vx /= n;
			vy /= n;
		}
		set(eyes, { autoAlpha: 1 }, t);
		pupils.forEach((p, i) => {
			const r = c.eyes[i]?.r ?? 40;
			// зрачок не уходит к краю: чуть больше трети радиуса
			set(p, { x: vx * r * 0.42, y: vy * r * 0.36 }, t);
		});
	}

	function bubble(id: string, i: number, t: number, dur: number) {
		const b = q(id, `[data-bubble="${i}"]`);
		set(b, { autoAlpha: 1, scale: 0.85 }, t);
		set(b, { scale: 1 }, t + 0.07);
		set(b, { autoAlpha: 0 }, t + dur + 0.35);
	}

	function talk(id: string, t: number, dur: number) {
		const c = cast[id];
		const frames = c.mouth.openByDefault ? ['shut', 'none'] : TALK;
		const step = c.mouth.openByDefault ? 0.13 : TALK_STEP;
		const n = Math.floor(dur / step);
		for (let i = 0; i < n; i++) mouth(id, frames[i % frames.length], t + i * step);
		mouth(id, 'none', t + n * step);
	}

	function blink(id: string, t: number) {
		lids(id, 'closed', t);
		lids(id, 'open', t + 0.1);
	}

	function sfxAt(i: number, t: number) {
		const el = one(`[data-sfx="${i}"]`);
		set(el, { autoAlpha: 1, scale: 0.6, rotation: -8 }, t);
		set(el, { scale: 1.15 }, t + 0.06);
		set(el, { scale: 1 }, t + 0.13);
		set(el, { autoAlpha: 0 }, t + 1.1);
	}

	const cues = sc.script.map((c, i) => ({ ...c, i })).sort((a, b) => a.t - b.t);
	const wakeAfter = (id: string, t: number) => cues.find((c) => c.who === id && c.do === 'wake' && c.t > t)?.t ?? sc.duration;

	for (const cue of cues) {
		const { who: id, t } = cue;
		const c: CastMember | undefined = cast[id];
		const a = sc.actors.find((x) => x.id === id);
		if (!c || !a) continue;
		const k = kOf(c);
		// голос реплики (если файл есть): звучит через общую звуковую систему, с учётом mute
		const vUrl = cue.voice ? voiceUrl(cue.voice) : undefined;
		if (vUrl) tl.call(() => void audio.clip(vUrl, cue.gain ?? 0.55), [], t);
		switch (cue.do as Cue['do']) {
			case 'look':
				look(id, cue.at ?? 'c', t);
				break;
			case 'say': {
				const dur = cue.dur ?? 2;
				bubble(id, cue.i, t, dur);
				talk(id, t, dur);
				break;
			}
			case 'laugh': {
				const dur = cue.dur ?? 1.6;
				bubble(id, cue.i, t, dur);
				st[id].busy.push([t, t + dur + 0.2]);
				lids(id, 'half', t);
				const n = Math.floor(dur / 0.09);
				for (let i = 0; i < n; i++) {
					const tt = t + i * 0.09;
					set(pose(id), { x: i % 2 ? -5 : 5, rotation: i % 2 ? -1.5 : 1.5 }, tt);
					if (i % 2 === 0) mouth(id, i % 4 === 0 ? 'laugh' : 'o2', tt);
				}
				set(pose(id), { x: 0, rotation: 0 }, t + n * 0.09);
				mouth(id, 'none', t + n * 0.09);
				lids(id, 'open', t + dur + 0.2);
				break;
			}
			case 'lids':
				lids(id, cue.state ?? 'open', t);
				break;
			case 'hand':
				handPose(id, cue.hand ?? 'R', cue.pose ?? 'rest', t);
				break;
			case 'drink': {
				const h = cue.hand ?? 'R';
				st[id].busy.push([t, t + 1.8]);
				handPose(id, h, 'chest', t);
				handPose(id, h, 'mouth', t + 0.3);
				set(pose(id), { rotation: -3 }, t + 0.3);
				lids(id, 'half', t + 0.35);
				lids(id, 'closed', t + 0.7);
				lids(id, 'open', t + 1.3);
				set(pose(id), { rotation: 0 }, t + 1.3);
				handPose(id, h, 'chest', t + 1.3);
				handPose(id, h, 'rest', t + 1.6);
				break;
			}
			case 'walk': {
				const x0 = st[id].x;
				const x1 = cue.to ?? x0;
				const dur = cue.dur ?? 1.6;
				const n = Math.max(2, Math.round(dur / 0.2));
				for (let i = 1; i <= n; i++) {
					const tt = t + (dur * i) / n;
					set(q(id), { x: x0 + ((x1 - x0) * i) / n - a.x }, tt);
					set(pose(id), { y: i % 2 ? -9 : 0, rotation: i % 2 ? (i % 4 === 1 ? 2 : -2) : 0 }, tt);
				}
				set(pose(id), { y: 0, rotation: 0 }, t + dur + 0.05);
				st[id].x = x1;
				break;
			}
			case 'dance': {
				const dur = cue.dur ?? 4;
				const n = Math.floor(dur / 0.3);
				for (let i = 0; i < n; i++) {
					const tt = t + i * 0.3;
					const odd = i % 2 === 1;
					set(pose(id), { rotation: odd ? -6 : 6, y: odd ? 0 : -10 }, tt);
					handPose(id, 'L', odd ? 'rest' : 'up', tt);
					handPose(id, 'R', odd ? 'up' : 'rest', tt);
				}
				set(pose(id), { rotation: 0, y: 0 }, t + n * 0.3);
				handPose(id, 'L', 'rest', t + n * 0.3);
				handPose(id, 'R', 'rest', t + n * 0.3);
				break;
			}
			case 'drag': {
				// затяжка: наклон к руке, глаза закрыты, рот закрыт → выдох дымом
				st[id].busy.push([t, t + 1.5]);
				const ex = q(id, '[data-part="exhale"]');
				set(pose(id), { rotation: -3 }, t);
				lids(id, 'closed', t + 0.25);
				mouth(id, 'shut', t + 0.25);
				set(pose(id), { rotation: 0 }, t + 1.15);
				lids(id, 'open', t + 1.2);
				mouth(id, 'none', t + 1.2);
				set(ex, { autoAlpha: 1, scale: 0.6, y: 0 }, t + 1.25);
				set(ex, { scale: 1, y: -24 }, t + 1.5);
				set(ex, { scale: 1.35, y: -52, autoAlpha: 0.6 }, t + 1.8);
				set(ex, { autoAlpha: 0 }, t + 2.15);
				break;
			}
			case 'sleep': {
				const end = wakeAfter(id, t);
				st[id].busy.push([t, end + 0.3]);
				lids(id, 'half', t);
				set(pose(id), { rotation: 4 }, t + 0.9);
				lids(id, 'closed', t + 1.6);
				set(pose(id), { rotation: 8, y: 4 }, t + 2.0);
				const zs = qa(id, '[data-part="z"]');
				for (let tt = t + 2.3, i = 0; tt < end - 0.1; tt += 0.45, i++) {
					zs.forEach((z, j) => set(z, { autoAlpha: j <= i % 4 ? 1 : 0 }, tt));
				}
				set(zs, { autoAlpha: 0 }, end);
				break;
			}
			case 'wake':
				lids(id, 'open', t);
				set(pose(id), { rotation: -2, y: -14 }, t);
				set(pose(id), { rotation: 0, y: 0 }, t + 0.12);
				break;
			case 'drop': {
				const h = cue.hand ?? 'R';
				const H = c.hands[h];
				if (!H) break;
				set(q(id, `[data-hand="${h}"] [data-part="can"]`), { autoAlpha: 0 }, t);
				// где была банка в руке — в координатах сцены
				const wx = st[id].x + (H.x - c.w / 2) * k;
				const wy = a.y - (c.h - (H.y - 26)) * k;
				const floor = a.y + 4;
				const can = one('[data-prop="dropcan"]');
				set(can, { autoAlpha: 1, x: wx, y: wy, rotation: 0 }, t);
				set(can, { y: wy + (floor - wy) * 0.35, rotation: 25 }, t + 0.08);
				set(can, { y: wy + (floor - wy) * 0.75, rotation: 60 }, t + 0.16);
				set(can, { y: floor - 10, rotation: 90 }, t + 0.24);
				set(can, { x: wx + 14, rotation: 180 }, t + 0.4);
				set(can, { x: wx + 26, rotation: 270 }, t + 0.58);
				break;
			}
			case 'pickup': {
				const h = cue.hand ?? 'R';
				handPose(id, h, 'reach', t);
				set(one('[data-prop="tablecan"]'), { autoAlpha: 0 }, t + 0.35);
				set(q(id, `[data-hand="${h}"] [data-part="can"]`), { autoAlpha: 1 }, t + 0.35);
				handPose(id, h, 'chest', t + 0.6);
				handPose(id, h, 'rest', t + 0.85);
				break;
			}
			case 'sfx':
				sfxAt(cue.i, t);
				break;
		}
	}

	// моргание: у каждого свой ритм, но не тогда, когда веками управляет сценарий
	sc.actors.forEach((a, n) => {
		const busy = st[a.id].busy;
		for (let t = 1.1 + n * 0.83, i = 0; t < sc.duration - 0.3; t += 2.9 + ((i * 7 + n * 3) % 5) * 0.35, i++) {
			if (!busy.some(([s, e]) => t > s - 0.2 && t < e + 0.1)) blink(a.id, t);
		}
	});

	// круг длится ровно duration секунд
	tl.set({}, {}, sc.duration);
	return tl;
}
