/**
 * ВРАЩАЮЩАЯСЯ МОДЕЛЬ ПРИСТАВКИ (экран выбора игры). Обобщённая приставка без чужих брендов —
 * заглушка, пока автор не даст фото или модель своей.
 */
import * as T from 'three';
import { type EngineHandle, disposeScene, loop, r3 } from './helpers.ts';

export function run(el: HTMLCanvasElement, h: EngineHandle) {
	const { r, fit } = r3(T, el, h, 0.5, true);
	const scene = new T.Scene();
	h.cl.push(() => disposeScene(scene));
	const cam = new T.PerspectiveCamera(40, 1, 0.1, 50);
	cam.position.set(0, 3.2, 7.2);
	cam.lookAt(0, 0.3, 0);
	scene.add(new T.HemisphereLight(0xe8e8ff, 0x302040, 1.1));
	const dl = new T.DirectionalLight(0xffffff, 0.7);
	dl.position.set(3, 5, 4);
	scene.add(dl);
	const M = (c: number) => new T.MeshLambertMaterial({ color: c, flatShading: true });
	const g = new T.Group();
	const baseG = new T.BoxGeometry(3.4, 0.7, 2.5);
	g.add(new T.Mesh(baseG, M(0xb9b9c2)));
	g.add(new T.LineSegments(new T.EdgesGeometry(baseG), new T.LineBasicMaterial({ color: 0xe4ff3a })));
	const lid = new T.Mesh(new T.CylinderGeometry(0.95, 0.95, 0.06, 24), M(0xa4a4ae));
	lid.position.set(-0.5, 0.38, -0.1);
	g.add(lid);
	const hub = new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 0.08, 12), M(0x8a8a94));
	hub.position.set(-0.5, 0.4, -0.1);
	g.add(hub);
	(
		[
			[0.95, 0.38, 0.55, 0x7a7a84],
			[1.35, 0.38, 0.55, 0x7a7a84],
			[1.15, 0.38, -0.4, 0xe4ff3a]
		] as const
	).forEach(([x, y, z, c]) => {
		const b = new T.Mesh(new T.CylinderGeometry(0.14, 0.14, 0.08, 10), M(c));
		b.position.set(x, y, z);
		g.add(b);
	});
	[-0.6, 0.6].forEach((x) => {
		const p = new T.Mesh(new T.BoxGeometry(0.45, 0.2, 0.05), M(0x222228));
		p.position.set(x, -0.05, 1.26);
		g.add(p);
	});
	const pad = new T.Group();
	pad.add(new T.Mesh(new T.BoxGeometry(1.5, 0.22, 0.62), M(0x9a9aa4)));
	[-0.62, 0.62].forEach((x) => {
		const gr = new T.Mesh(new T.CylinderGeometry(0.24, 0.2, 0.75, 6), M(0x9a9aa4));
		gr.rotation.x = Math.PI / 2.4;
		gr.position.set(x, -0.05, 0.35);
		pad.add(gr);
	});
	[0xff3ea5, 0x3ef0ff, 0xe4ff3a, 0x7b5cff].forEach((c, i) => {
		const b = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.05, 8), M(c));
		b.position.set(0.48 + (i % 2 ? 0.12 : -0.12) * (i < 2 ? 1 : 0), 0.13, i === 2 ? -0.12 : i === 3 ? 0.12 : 0);
		pad.add(b);
	});
	const dpad = new T.Mesh(new T.BoxGeometry(0.28, 0.05, 0.09), M(0x333339));
	dpad.position.set(-0.48, 0.13, 0);
	const dpad2 = dpad.clone();
	dpad2.rotation.y = Math.PI / 2;
	pad.add(dpad, dpad2);
	pad.position.set(0.4, -0.1, 2.2);
	pad.rotation.y = -0.35;
	g.add(pad);
	scene.add(g);
	loop(h, (_dt, t) => {
		fit(cam);
		g.rotation.y = t * 0.5;
		g.position.y = Math.sin(t * 1.4) * 0.08;
		r.render(scene, cam);
	});
}
