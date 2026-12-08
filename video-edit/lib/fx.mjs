// Эффекты. Включаются точечно у конкретного куска: "fx": ["brgb:12", "bflash", "grid", ...] (имя[:сила]).
// v2: убраны из обихода «пиксели/мыло» (lowres, pixel, poster, block остаются, но в EDL v2 не используются).
// Эффекты с буквой b в начале — на долю такта (t0 куска + сетка BPM), «современная» подача.

const r = (seed, k) => {
  const x = Math.sin(seed * 9301 + k * 49297) * 233280;
  return x - Math.floor(x);
};

export function fxSteps(list, ctx) {
  const steps = [];
  const beat = ctx.beat.toFixed(5);
  const ph = `mod(t+${ctx.t0.toFixed(4)}\\,${beat})`; // фаза внутри доли, с
  const bar = `mod(t+${ctx.t0.toFixed(4)}\\,${(ctx.beat * 4).toFixed(5)})`;
  for (const item of list || []) {
    const [name, arg] = String(item).split(':');
    const a = arg !== undefined && !isNaN(+arg) ? +arg : undefined;
    const s = ctx.seed;
    switch (name) {
      case 'grain':
        steps.push(`noise=c0s=${a ?? 10}:c0f=t+u`);
        break;
      case 'rgb': {
        const k = a ?? 7;
        steps.push(`rgbashift=rh=${-k}:bh=${k}:rv=${Math.round(k * (r(s, 1) - 0.5))}:bv=${Math.round(k * (r(s, 2) - 0.5))}:edge=smear`);
        break;
      }
      case 'brgb': { // разъезд каналов вспышкой на каждую долю
        const k = a ?? 14;
        steps.push(`rgbashift=rh=${-k}:bh=${k}:gv=${Math.round(k / 3)}:edge=smear:enable='lt(${ph}\\,0.09)'`);
        break;
      }
      case 'bflash': // засвет на каждую долю (arg "bar" — только на сильную долю такта)
        steps.push(`eq=brightness=0.28:contrast=1.2:enable='lt(${arg === 'bar' ? bar : ph}\\,0.045)'`);
        break;
      case 'bneg': // негатив на один кадр в начале такта
        steps.push(`negate=enable='lt(${bar}\\,0.04)'`);
        break;
      case 'bblur': // смаз на ударе, затем резкость
        steps.push(`gblur=sigma=14:enable='lt(${ph}\\,0.06)'`);
        break;
      case 'bleed':
        steps.push(`chromashift=cbh=${a ?? 5}:crh=${-(a ?? 5)}:edge=smear`);
        break;
      case 'lowres':
        steps.push(`scale=iw/${a ?? 3}:ih/${a ?? 3}:flags=bilinear`, `scale=${ctx.W}:${ctx.H}:flags=bilinear`);
        break;
      case 'pixel':
        steps.push(`pixelize=w=${a ?? 14}:h=${a ?? 14}`);
        break;
      case 'poster':
        steps.push(`lutyuv=y=bitand(val\\,224):u=bitand(val\\,240):v=bitand(val\\,240)`);
        break;
      case 'neg':
        steps.push(arg === 'strobe' ? `negate=enable='lt(mod(n\\,4)\\,2)'` : 'negate');
        break;
      case 'flashin':
        steps.push(`eq=brightness=0.6:contrast=0.7:enable='lt(n\\,${a ?? 2})'`);
        break;
      case 'flashout':
        steps.push(`eq=brightness=0.6:contrast=0.7:enable='gte(n\\,${ctx.N - (a ?? 2)})'`);
        break;
      case 'interlace':
        steps.push(`tblend=all_expr='if(mod(Y\\,2)\\,A\\,B)'`);
        break;
      case 'ghost':
        steps.push(`tmix=frames=${a ?? 4}`);
        break;
      case 'lag':
        steps.push(`lagfun=decay=${a ? a / 100 : 0.93}`);
        break;
      case 'scan':
        steps.push(`drawgrid=w=iw:h=4:t=1:c=black@${a ? a / 100 : 0.3}`);
        break;
      case 'grid': // 2×2 копии кадра (сетка), arg = через сколько долей включается (0 — сразу)
        steps.push((inL, uid) => {
          const w = ctx.W / 2, h = ctx.H / 2;
          const g = `[${inL}]split=2[${uid}x][${uid}y];[${uid}y]scale=${w}:${h},split=4[${uid}a][${uid}b][${uid}c][${uid}d];[${uid}b]hflip[${uid}b2];[${uid}c]negate[${uid}c2];[${uid}a][${uid}b2][${uid}c2][${uid}d]xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0[${uid}g];[${uid}x][${uid}g]overlay=0:0:enable='gte(t\\,${((a ?? 0) * ctx.beat).toFixed(3)})'[${uid}o];`;
          return { graph: g, out: `${uid}o` };
        });
        break;
      case 'mirror': // зеркало по вертикальной оси
        steps.push((inL, uid) => {
          const g = `[${inL}]split[${uid}a][${uid}b];[${uid}b]crop=iw/2:ih:0:0,hflip[${uid}c];[${uid}a][${uid}c]overlay=W/2:0[${uid}o];`;
          return { graph: g, out: `${uid}o` };
        });
        break;
      case 'tear': {
        const bands = a ?? 2;
        steps.push((inL, uid) => {
          let g = '', cur = inL;
          for (let b = 0; b < bands; b++) {
            const hh = Math.round(ctx.H * (0.04 + 0.08 * r(s, 10 + b)));
            const speed = (0.6 + r(s, 20 + b) * 2.2).toFixed(2);
            const p = (r(s, 30 + b) * 6.28).toFixed(2);
            const amp = Math.round(30 + 110 * r(s, 40 + b));
            const L = `${uid}t${b}`;
            g += `[${cur}]split[${L}a][${L}b];`;
            g += `[${L}b]crop=iw:${hh}:0:'(ih-${hh})*(0.5+0.5*sin(t*${speed}+${p}))'[${L}c];`;
            g += `[${L}a][${L}c]overlay=x='${amp}*sin(n*1.7+${p})*gt(sin(t*7+${p})\\,-0.2)':y='(H-${hh})*(0.5+0.5*sin(t*${speed}+${p}))'[${L}o];`;
            cur = `${L}o`;
          }
          return { graph: g, out: cur };
        });
        break;
      }
      case 'block':
        break;
      default:
        throw new Error('Неизвестный эффект: ' + item);
    }
  }
  return steps;
}
