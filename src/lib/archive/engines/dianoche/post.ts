/**
 * DIA NOCHE — экранные эффекты одним проходом шейдера:
 * алкоголь — волна, двоение, размытие, «провалы»; трава — сдвиг цветов (хроматика), оттенок, пульс, шлейф.
 * Плюс лёгкая постеризация с дизером — «картинка PS2». Шлейф — через два буфера по очереди.
 */
import * as T from 'three';

export interface FX {
	wave: number;
	double: number;
	blur: number;
	chroma: number;
	hue: number;
	pulse: number;
	trail: number;
	vignette: number;
	dark: number;
	sat: number;
}

const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const frag = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tPrev;
uniform vec2 px;
uniform float time, wave, dbl, blur, chroma, hue, pulse, trail, vignette, dark, sat;
varying vec2 vUv;
vec3 hueShift(vec3 c, float a) {
	const vec3 k = vec3(0.57735);
	float ca = cos(a);
	return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
vec3 tap(vec2 uv) {
	vec3 c;
	c.r = texture2D(tScene, uv + vec2(chroma, 0.0)).r;
	c.g = texture2D(tScene, uv).g;
	c.b = texture2D(tScene, uv - vec2(chroma, chroma * 0.5)).b;
	return c;
}
void main() {
	vec2 uv = vUv;
	uv.x += sin(uv.y * 7.0 + time * 1.3) * wave * 0.006;
	uv.y += cos(uv.x * 5.0 + time * 1.1) * wave * 0.004;
	vec3 c = tap(uv);
	if (dbl > 0.001) {
		vec2 o = vec2(sin(time * 0.7), cos(time * 0.53)) * dbl * 0.03;
		c = mix(c, tap(uv + o), 0.42);
	}
	if (blur > 0.001) {
		vec2 b = px * (1.0 + blur * 3.0);
		vec3 s = tap(uv + vec2(b.x, 0.0)) + tap(uv - vec2(b.x, 0.0)) + tap(uv + vec2(0.0, b.y)) + tap(uv - vec2(0.0, b.y));
		c = mix(c, s * 0.25, clamp(blur, 0.0, 1.0));
	}
	float l = dot(c, vec3(0.299, 0.587, 0.114));
	c = mix(vec3(l), c, sat);
	c = hueShift(c, hue);
	c *= 1.0 + pulse;
	vec3 prev = texture2D(tPrev, vUv).rgb;
	c = mix(c, prev, trail);
	vec2 d = vUv - 0.5;
	c *= 1.0 - dot(d, d) * vignette * 2.2;
	c *= 1.0 - dark;
	// постеризация 5 бит на канал с упорядоченным дизером — как у старых консолей
	float dith = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
	c = floor(c * 31.0 + 0.5 + dith * 0.6) / 31.0;
	gl_FragColor = vec4(c, 1.0);
}`;

export function makePost(r: T.WebGLRenderer) {
	const opts = { minFilter: T.LinearFilter, magFilter: T.LinearFilter };
	const scene = new T.WebGLRenderTarget(4, 4, { ...opts, depthBuffer: true });
	const ping = [new T.WebGLRenderTarget(4, 4, opts), new T.WebGLRenderTarget(4, 4, opts)];
	const mat = new T.ShaderMaterial({
		uniforms: {
			tScene: { value: scene.texture },
			tPrev: { value: ping[0].texture },
			px: { value: new T.Vector2(1 / 4, 1 / 4) },
			time: { value: 0 },
			wave: { value: 0 },
			dbl: { value: 0 },
			blur: { value: 0 },
			chroma: { value: 0 },
			hue: { value: 0 },
			pulse: { value: 0 },
			trail: { value: 0 },
			vignette: { value: 0.25 },
			dark: { value: 0 },
			sat: { value: 1 }
		},
		vertexShader: vert,
		fragmentShader: frag,
		depthTest: false,
		depthWrite: false
	});
	const copy = new T.ShaderMaterial({
		uniforms: { map: { value: ping[0].texture } },
		vertexShader: vert,
		fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }',
		depthTest: false,
		depthWrite: false
	});
	const quad = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
	const copyQuad = new T.Mesh(new T.PlaneGeometry(2, 2), copy);
	quad.frustumCulled = copyQuad.frustumCulled = false;
	const pScene = new T.Scene();
	pScene.add(quad);
	const cScene = new T.Scene();
	cScene.add(copyQuad);
	const oc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	let i = 0;
	let w = 0;
	let h = 0;

	const render = (world: T.Scene, cam: T.Camera, fx: FX, time: number) => {
		const size = r.getDrawingBufferSize(new T.Vector2());
		if (size.x !== w || size.y !== h) {
			w = size.x;
			h = size.y;
			scene.setSize(w, h);
			ping.forEach((p) => p.setSize(w, h));
			mat.uniforms.px.value.set(1 / w, 1 / h);
		}
		r.setRenderTarget(scene);
		r.render(world, cam);
		const U = mat.uniforms;
		U.time.value = time;
		U.wave.value = fx.wave;
		U.dbl.value = fx.double;
		U.blur.value = fx.blur;
		U.chroma.value = fx.chroma;
		U.hue.value = fx.hue;
		U.pulse.value = fx.pulse;
		U.trail.value = fx.trail;
		U.vignette.value = fx.vignette;
		U.dark.value = fx.dark;
		U.sat.value = fx.sat;
		U.tPrev.value = ping[i].texture;
		const out = ping[1 - i];
		r.setRenderTarget(out);
		r.render(pScene, oc);
		copy.uniforms.map.value = out.texture;
		r.setRenderTarget(null);
		r.render(cScene, oc);
		i = 1 - i;
	};
	const dispose = () => {
		scene.dispose();
		ping.forEach((p) => p.dispose());
		mat.dispose();
		copy.dispose();
		quad.geometry.dispose();
		copyQuad.geometry.dispose();
	};
	return { render, dispose };
}
