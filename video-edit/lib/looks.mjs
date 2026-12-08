// Цветовые обработки («луки»). Каждая — цепочка фильтров ffmpeg.
// v2 (правки автора 2026-12-07): больше контраста, глубокий чёрный, без «вымытости» — всё должно читаться.
// Перед луком по умолчанию идёт автоуровень (LEVEL): растягивает тёмный телефонный материал на весь диапазон.
export const LEVEL = 'normalize=blackpt=black:whitept=white:smoothing=20:independence=0.3:strength=0.75';

export const LOOKS = {
  // почти сырое: только контраст и глубокий чёрный
  raw: 'eq=contrast=1.18:saturation=1.08,curves=all=0/0 0.12/0.06 0.5/0.52 0.9/0.95 1/1',
  // контрастное ч/б
  bw: 'hue=s=0,eq=contrast=1.45,curves=all=0/0 0.2/0.08 0.6/0.7 1/1',
  // кислотное: зелёный сдвиг, сочно
  acid: 'eq=saturation=1.9:contrast=1.3,colorchannelmixer=rr=0.85:rg=0.1:gg=1.2:gb=0.05:bb=0.75:br=0.1,curves=all=0/0 0.15/0.07 1/1',
  // вспышка: жёсткий контраст, тёплые выбитые белые
  flash: 'eq=contrast=1.5:brightness=0.05:saturation=1.2,colortemperature=temperature=4600,curves=all=0/0 0.15/0.05 0.6/0.8 1/1',
  // холодное синее, но читаемое
  cold: 'colorbalance=rs=-0.2:rm=-0.1:bs=0.25:bm=0.15,eq=saturation=0.9:contrast=1.35,curves=all=0/0 0.12/0.05 1/1',
  // электрический синий/циан
  electric: 'colorchannelmixer=rr=0.6:gg=1.0:gb=0.2:bb=1.35:bg=0.2,eq=saturation=1.5:contrast=1.35,curves=all=0/0 0.12/0.04 1/1',
  // тёплое плёночное для брейка
  warm: 'colortemperature=temperature=3600,eq=saturation=1.05:contrast=1.25,curves=all=0/0 0.1/0.05 0.55/0.6 1/0.97',
  // клубный красный, но с деталями
  red: 'colorchannelmixer=rr=1.2:rg=0.1:gg=0.75:bb=0.8,eq=contrast=1.35:saturation=1.2,curves=all=0/0 0.12/0.04 1/1',
  // горячий розовый «флаер»
  hot: 'eq=saturation=2.0:contrast=1.35,colorbalance=rh=0.12:bh=0.1:gh=-0.08,curves=all=0/0 0.12/0.04 1/1',
  // дуотоны (современный приём): ч/б, затем окраска
  duopink: 'hue=s=0,eq=contrast=1.5,curves=all=0/0 0.2/0.05 1/1,colorize=hue=320:saturation=0.85:lightness=0:mix=0.75',
  duoacid: 'hue=s=0,eq=contrast=1.5,curves=all=0/0 0.2/0.05 1/1,colorize=hue=75:saturation=0.9:lightness=0:mix=0.7',
  duoblue: 'hue=s=0,eq=contrast=1.5,curves=all=0/0 0.2/0.05 1/1,colorize=hue=215:saturation=0.9:lightness=0:mix=0.75',
};

/** Поднять экспозицию тёмных исходников (ночные/такси). exp > 1 — светлее. */
export const exposure = (exp) => (exp && exp !== 1 ? `eq=gamma=${exp}` : null);
