/**
 * ПАНОРАМА 360° (история QUIET PLACES). Мышь управляет взглядом, как VR-голова:
 * положение курсора задаёт поворот, тащить не нужно. Место выбирается кнопками (ui.place).
 */
import * as T from 'three';
import { ui } from '../state.svelte.ts';
import { panoramas } from '../data.ts';
import { type EngineHandle, disposeScene, loop, r3 } from './helpers.ts';

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { r, fit } = r3(T, el, h, Math.min(2, window.devicePixelRatio || 1));
	const scene = new T.Scene();
	const cam = new T.PerspectiveCamera(75, 1, 0.1, 1000);
	cam.rotation.order = 'YXZ';
	const geo = new T.SphereGeometry(500, 60, 40);
	geo.scale(-1, 1, 1);
	const loader = new T.TextureLoader();
	const tex = panoramas.map((p) => {
		const t = loader.load(p.src);
		t.encoding = T.sRGBEncoding;
		return t;
	});
	const mat = new T.MeshBasicMaterial({ map: tex[ui.place] });
	scene.add(new T.Mesh(geo, mat));
	h.cl.push(() => {
		tex.forEach((t) => t.dispose());
		disposeScene(scene);
	});

	let yaw = 0;
	let pitch = 0;
	let ty = 0;
	let tp = 0;
	let cur = -1;
	const mv = (e: PointerEvent) => {
		const b = el.getBoundingClientRect();
		const mx = (e.clientX - b.left) / b.width;
		const my = (e.clientY - b.top) / b.height;
		ty = -(mx - 0.5) * Math.PI * 2.2;
		tp = (0.5 - my) * Math.PI * 0.75;
	};
	el.addEventListener('pointermove', mv);
	h.cl.push(() => el.removeEventListener('pointermove', mv));

	loop(h, (dt, t) => {
		fit(cam);
		const pl = ui.place;
		if (pl !== cur) {
			cur = pl;
			mat.map = tex[pl];
			mat.needsUpdate = true;
		}
		const k = 1 - Math.exp(-dt * 3.5);
		yaw += (ty - yaw) * k;
		pitch += (tp - pitch) * k;
		cam.rotation.y = yaw + Math.sin(t * 0.6) * 0.012;
		cam.rotation.x = pitch + Math.sin(t * 0.9) * 0.006;
		r.render(scene, cam);
	});
}
