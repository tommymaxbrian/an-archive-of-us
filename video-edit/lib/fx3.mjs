// Эффекты v3 (версия 03 клипа, горизонтальный кадр). Подключаются так же, как fx.mjs: "fx": ["bslice:4", "echo:6", ...].
// Принцип: глитч точечный и осмысленный — на удар, на смену плана, на отдельную полосу кадра, а не на весь клип.
// Светочувствительность: вспышки не чаще одной на долю (143 BPM ≈ 2,4 Гц, ниже порога 3 Гц), без белых полных кадров подряд.

const r = (seed, k) => {
  const x = Math.sin(seed * 9301 + k * 49297) * 233280;
  return x - Math.floor(x);
};

export function fx3Steps(list, ctx) {
  const steps = [];
  const beat = ctx.beat.toFixed(5);
  const t0 = ctx.t0.toFixed(4);
  const ph = `mod(t+${t0}\\,${beat})`; // фаза внутри доли
  const bi = `floor((t+${t0})/${beat})`; // номер доли
  const W = ctx.W, H = ctx.H, s = ctx.seed;
  for (const item of list || []) {
    const [name, a1, a2] = String(item).split(':');
    const A = a1 !== undefined && !isNaN(+a1) ? +a1 : undefined;
    const B = a2 !== undefined && !isNaN(+a2) ? +a2 : undefined;
    switch (name) {
      // горизонтальные срезы, сдвинутые на ударе: n полос, амплитуда px; на каждую долю — новые места
      case 'bslice': {
        const n = A ?? 3, amp = B ?? 160;
        steps.push((inL, uid) => {
          let g = '', cur = inL;
          for (let k = 0; k < n; k++) {
            const hh = Math.round(H * (0.03 + 0.09 * r(s, 50 + k)));
            const L = `${uid}s${k}`;
            const yy = `(${H - hh})*(0.5+0.5*sin(${bi}*${(1.7 + k * 2.3).toFixed(2)}+${(r(s, 60 + k) * 6).toFixed(2)}))`;
            const xx = `${amp}*sin(${bi}*${(3.1 + k).toFixed(2)}+${k})*(1-${ph}/0.16)`;
            g += `[${cur}]split[${L}a][${L}b];[${L}b]crop=iw:${hh}:0:'${yy}'[${L}c];`;
            g += `[${L}a][${L}c]overlay=x='${xx}':y='${yy}':enable='lt(${ph}\\,0.16)'[${L}o];`;
            cur = `${L}o`;
          }
          return { graph: g, out: cur };
        });
        break;
      }
      // постоянная лёгкая «дрожь строк» (тонкие полосы, мелкий сдвиг) — сигнал на грани
      case 'jitterlines': {
        const n = A ?? 2;
        steps.push((inL, uid) => {
          let g = '', cur = inL;
          for (let k = 0; k < n; k++) {
            const hh = Math.round(H * (0.008 + 0.02 * r(s, 70 + k)));
            const L = `${uid}j${k}`;
            const sp = (0.3 + r(s, 80 + k)).toFixed(2);
            const yy = `mod(t*${Math.round(H * sp)}+${Math.round(r(s, 90 + k) * H)}\\,${H - hh})`;
            g += `[${cur}]split[${L}a][${L}b];[${L}b]crop=iw:${hh}:0:'${yy}'[${L}c];[${L}a][${L}c]overlay=x='${B ?? 40}*sin(n*2.1+${k})':y='${yy}'[${L}o];`;
            cur = `${L}o`;
          }
          return { graph: g, out: cur };
        });
        break;
      }
      // временное эхо: кадр из прошлого (d кадров назад) в цветном оттенке поверх, «двойная экспозиция во времени»
      case 'echo': {
        const d = A ?? 6, op = B ?? 0.45;
        steps.push((inL, uid) => {
          const g = `[${inL}]split[${uid}x][${uid}y];[${uid}y]tpad=start=${d}:start_mode=clone,colorchannelmixer=rr=1:gg=0.2:bb=1,eq=brightness=-0.05[${uid}z];[${uid}x][${uid}z]blend=all_mode=screen:all_opacity=${op}:shortest=1[${uid}o];`;
          return { graph: g, out: `${uid}o` };
        });
        break;
      }
      // радужные полосы цветности, как на изношенной кассете (референс The Armed)
      case 'rainbow': {
        const k = A ?? 26;
        steps.push('format=yuv444p', `geq=lum='p(X,Y)':cb='cb(X,Y)+${k}*sin(Y/7+T*9)':cr='cr(X,Y)+${k}*cos(Y/9+T*7)'`);
        break;
      }
      // зелёный люминофор: монохром в зелень + строки + редкие вертикальные «нити данных»
      case 'phosphor':
        steps.push('hue=s=0', 'eq=contrast=1.5:brightness=0.02', 'colorchannelmixer=rr=0.25:gg=1.05:bb=0.3', `drawgrid=w=iw:h=3:t=1:c=black@0.45`, `drawgrid=w=${Math.round(W / 23)}:h=ih:t=1:c=0x39FF14@0.12`);
        break;
      // однобитный порог: светлое — кислотное, тёмное — чёрное (референс с VJ-лупом)
      case 'thresh': {
        const th = A ?? 110;
        steps.push('hue=s=0', `lutyuv=y='if(gt(val\\,${th})\\,225\\,18)':u=128:v=128`, 'colorchannelmixer=rr=0.78:gg=1.0:bb=0.25');
        break;
      }
      // пиксельная заплатка в случайном месте на ударе (локальная порча кадра)
      case 'bpatch': {
        const sz = A ?? 22;
        steps.push((inL, uid) => {
          const pw = Math.round(W * 0.28), phh = Math.round(H * 0.32);
          const xx = `(${W - pw})*(0.5+0.5*sin(${bi}*2.7+${s % 9}))`, yy = `(${H - phh})*(0.5+0.5*cos(${bi}*1.9+${s % 7}))`;
          const g = `[${inL}]split[${uid}a][${uid}b];[${uid}b]crop=${pw}:${phh}:'${xx}':'${yy}',scale=${Math.round(pw / sz)}:${Math.round(phh / sz)}:flags=area,scale=${pw}:${phh}:flags=neighbor[${uid}c];[${uid}a][${uid}c]overlay=x='${xx}':y='${yy}':enable='lt(${ph}\\,0.2)'[${uid}o];`;
          return { graph: g, out: `${uid}o` };
        });
        break;
      }
      // вспышка-открытие тёмного кадра: на каждую долю резкий подъём экспозиции и затухание (не белый кадр)
      case 'bflashrev': {
        const k = A ?? 1.2, every = B ?? 1; // every: 1 — на каждую долю, 2 — через долю, 4 — на такт
        const P = `mod(t+${t0}\\,${(ctx.beat * every).toFixed(5)})`;
        steps.push(`eq=gamma='1+${k}*exp(-9*${P})':contrast='1+0.25*exp(-9*${P})':eval=frame`);
        break;
      }
      // свечение светлых мест (неон, лазеры)
      case 'bloom': {
        const op = A ? A / 100 : 0.55;
        steps.push((inL, uid) => {
          const g = `[${inL}]split[${uid}a][${uid}b];[${uid}b]curves=all=0/0 0.55/0 1/1,gblur=sigma=${B ?? 26}[${uid}c];[${uid}a][${uid}c]blend=all_mode=screen:all_opacity=${op}[${uid}o];`;
          return { graph: g, out: `${uid}o` };
        });
        break;
      }
      // резкий цифровой наезд на ударе (3 кадра), затем назад
      case 'bzoom': {
        const z = A ?? 1.25;
        steps.push((inL, uid) => {
          const zw = Math.round((W * z) / 2) * 2, zh = Math.round((H * z) / 2) * 2;
          const g = `[${inL}]split[${uid}a][${uid}b];[${uid}b]scale=${zw}:${zh},crop=${W}:${H}[${uid}c];[${uid}a][${uid}c]overlay=0:0:enable='lt(${ph}\\,0.1)'[${uid}o];`;
          return { graph: g, out: `${uid}o` };
        });
        break;
      }
      // стоп-кадр с разъезжающимися фрагментами: держим кадр, полосы смещаются
      case 'shards': {
        const n = A ?? 5;
        steps.push((inL, uid) => {
          let g = '', cur = inL;
          for (let k = 0; k < n; k++) {
            const hh = Math.round(H * (0.05 + 0.12 * r(s, 120 + k)));
            const y0 = Math.round((H - hh) * r(s, 130 + k));
            const v = Math.round((r(s, 140 + k) - 0.5) * 900);
            const L = `${uid}h${k}`;
            g += `[${cur}]split[${L}a][${L}b];[${L}b]crop=iw:${hh}:0:${y0}[${L}c];[${L}a][${L}c]overlay=x='${v}*t':y=${y0}[${L}o];`;
            cur = `${L}o`;
          }
          return { graph: g, out: cur };
        });
        break;
      }
      // повтор одного кадра рывками (кадр N повторяется M раз, потом дальше) — «заедание»
      case 'repeat': {
        const every = A ?? 4;
        steps.push(`select='lt(mod(n\\,${every * 2})\\,${every})'`, `setpts=N/${ctx.fps}/TB`, 'tpad=stop_mode=clone:stop_duration=10');
        break;
      }
      // кислотная «смена света» на сильную долю: hue прыгает каждый такт
      case 'bhue':
        steps.push(`hue=h='${A ?? 90}*floor((t+${t0})/${(ctx.beat * 2).toFixed(5)})'`);
        break;
      // лёгкое шумоподавление для сильно осветлённых тёмных кадров
      case 'denoise':
        steps.push(`hqdn3d=${A ?? 3}:${A ?? 3}:4:4`);
        break;
      default:
        throw new Error('Неизвестный эффект v3: ' + item);
    }
  }
  return steps;
}

/** Делит список эффектов на v3 и старые. */
export const FX3 = new Set(['bslice', 'jitterlines', 'echo', 'rainbow', 'phosphor', 'thresh', 'bpatch', 'bflashrev', 'bloom', 'bzoom', 'shards', 'repeat', 'bhue', 'denoise']);
