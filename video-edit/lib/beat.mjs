// ЗАГЛУШКА МУЗЫКИ. Синтезированный метроном-бит (бочка, малый, хэты, бас, гул) по BPM из EDL —
// только чтобы видеть ритм монтажа. Никакой чужой музыки. Когда автор даст трек —
// в EDL: "music": { "file": "путь", "bpm": ..., "offset": ... }, и заглушка не используется.
import { ff } from './ff.mjs';

/**
 * sections: [{ from, to (в долях), parts: "khsbd" }]  k=бочка h=хэты s=малый b=бас d=гул n=шум-подъём
 */
export async function renderBeat(out, { bpm, durSec, sections }) {
  const b = (60 / bpm).toFixed(6);
  const gate = (ch) => {
    const on = sections.filter((s) => s.parts.includes(ch));
    if (!on.length) return '0';
    return on.map((s) => `between(t\\,${(s.from * b).toFixed(4)}\\,${(s.to * b).toFixed(4)})`).join('+');
  };
  const tb = `mod(t\\,${b})`;
  const k = `floor(t/${b})`;
  // бочка: синус со спадом частоты
  const kick = `0.95*sin(2*PI*(48*${tb}+(380/32)*(1-exp(-32*${tb}))))*exp(-7*${tb})`;
  // малый на 2 и 4 доли: шум + тон
  const snare = `mod(${k}\\,2)*(0.45*(2*random(0)-1)*exp(-16*${tb})+0.25*sin(2*PI*185*${tb})*exp(-22*${tb}))`;
  // хэты восьмыми
  const th = `mod(t\\,${b}/2)`;
  const hats = `0.16*(2*random(1)-1)*exp(-70*${th})`;
  // бас на слабые восьмые, «рычащий» (сумма гармоник)
  const bass = `gt(${tb}\\,${b}/2)*0.32*(sin(2*PI*55*t)+0.5*sin(2*PI*110*t)+0.3*sin(2*PI*165*t))*exp(-5*(${tb}-${b}/2))`;
  // гул/дрон для вступления и брейка
  const drone = `0.14*(sin(2*PI*55*t)+0.6*sin(2*PI*82.4*t+sin(t*0.7))+0.4*sin(2*PI*110.3*t))`;
  // шумовой подъём (риз) перед дропом: нарастает внутри секции
  const riser = `0.25*(2*random(2)-1)*mod(t\\,${(b * 8).toFixed(4)})/${(b * 8).toFixed(4)}`;
  const mix = `(${kick})*(${gate('k')})+(${snare})*(${gate('s')})+(${hats})*(${gate('h')})+(${bass})*(${gate('b')})+(${drone})*(${gate('d')})+(${riser})*(${gate('n')})`;
  await ff([
    '-f', 'lavfi', '-i', `aevalsrc=exprs='${mix}':s=48000:d=${durSec.toFixed(3)}`,
    '-af', 'highpass=f=30,acompressor=threshold=0.3:ratio=4:attack=3:release=80,alimiter=limit=0.9',
    '-ac', '2', '-c:a', 'pcm_s16le', out,
  ]);
}
