# Правила дизайна

Эстетика: analog archive (зерно, бумага, даты, засветы) + old internet (окна, папки, системные сообщения, моно-шрифт) + personal scrapbook (наклоны, скотч, рукопись) + dreamlike (дымка, свечение, медленные переходы).
Настроение: nostalgia, intimacy, warmth, tenderness, mystery, playful exploration, слегка хаотичный scrapbook.

- Палитра: paper #E9E3D4, dust #C5BDAA, moss #596C59, forest #25372F, blue #414A5B, rust #A65F51. В CSS — только через переменные `src/styles/variables.css`.
- Шрифты: Cormorant Garamond — заголовки и эмоциональный текст; IBM Plex Mono — интерфейс, даты, подписи (`.label`, `.mono`); Caveat — рукопись (`.hand`).
- Глава задаёт свой характер через `theme` в `chapters.json` (--chapter-bg/text/accent) и свои стили, но не ломает общую систему.
- Длительности/кривые — `--dur-*`, `--ease-*` в CSS и `#lib/config/motion.ts` в GSAP. Медленно и мягко; без резких «прыжков».
- Окна — `ArchiveWindow`, кнопки — `Button`, уведомления — `Toasts`. Новые общие элементы — в `src/lib/components/<категория>/`.
- Не перегружать: одновременно не более одного тяжёлого эффекта на экране.
