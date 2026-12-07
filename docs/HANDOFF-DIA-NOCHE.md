# DIA NOCHE: LAST CALL — состояние работы (2026-12-07)

## Сделано (версия 2, D-027)
- Код игры: `src/lib/games/dia-noche/` (config — баланс, logic — правила и флаги, DiaNoche.svelte — интерфейс), тексты `content/games/dia-noche/texts.json`, движок `src/lib/archive/engines/dianoche/` (index — люди и цикл, world — планировка, people — фигуры, tex — текстуры, post — эффекты).
- Планировка по схемам автора (`content/3d/dia noche/`): ключевые точки — `PLACES` в `world.ts`.
- Стиль картинки — `docs/3D_VISUAL_STYLE_GUIDE.md`.
- Хук для тестов: `?dntest` → `window.__dianoche = { tp, look, game, places, me, pos, npcCount }`.
- Тесты: `tests/site.spec.ts`, describe «Игра DIA NOCHE: LAST CALL» — бар/кубик/Маша, полный проход вечера (только desktop), кнопка на карте.

## Если продолжать
- Подстройка вырезов лиц (`LOOKS[...].photo.crop` в `index.ts`), если автор скажет, что кто-то непохож.
- Публикация — только с согласия: фото лиц станут публичными.
