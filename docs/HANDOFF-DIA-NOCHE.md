# DIA NOCHE: LAST CALL — точка остановки (2026-12-07)

Работа приостановлена по просьбе автора. Отсюда продолжить с того же места.

## Готово
- Игра целиком: `src/lib/games/dia-noche/` (config.ts, logic.svelte.ts, bridge.ts, DiaNoche.svelte), тексты `content/games/dia-noche/texts.json`, движок `src/lib/archive/engines/dianoche/` (index, world, people, tex, post).
- Подключена: страница `/dia-noche/`, «плойка» в комнате (`RoomPS.svelte`, `content/archive/room.json`), кнопка ▶ PLAY LAST CALL в карточке dia noche на карте (`MapScreen.svelte`), тип движка в `Engine.svelte`.
- Звуки и синтезированный фон бара: `sounds.ts`, `audio.svelte.ts` (`audio.ambience`).
- Фото лиц: `static/media/characters/dia-noche/*.jpg` (личные — станут публичными при push).
- Проверено в браузере: 60 кадров/с (медленно было только в свёрнутой панели); покупка, диалоги, квест Лизы с туалетом → Лукас «ждёт».
- Исправлена ошибка: первый кадр с отрицательным временем давал NaN в положении игрока → `helpers.ts` loop: `dt = Math.max(0, …)`.
- Хук для тестов: `?dntest` → `window.__dianoche = { tp, game, me, pos }`.
- Тесты в конце `tests/site.spec.ts` (describe «Игра DIA NOCHE: LAST CALL»): тест карты проходит (desktop+mobile).

## На чём остановились
- Тест «бар: старт, покупка пива…» падает на шаге после телепорта: `toBeVisible()` — скорее всего `dn-prompt` или `dn-dialog` (подсказка/диалог). Разобрать error-context в `test-results/`, поправить тест.

## Осталось
1. Довести тест бара до зелёного; `npm run check` (0/0); полный `npm test` (desktop+mobile).
2. Проверить глазами эффекты опьянения/«травы» и мобильный вид.
3. `docs/TASKS.md`, `docs/DECISIONS.md` (D-027: игра, раскладка по фото Google Maps, линейный цвет, синтез-фон, лица публичны при push), при желании `docs/3D_VISUAL_STYLE_GUIDE.md`.
4. Локальный коммит только своих файлов (без чужих неотслеживаемых папок и `.gitignore`). Push — только с согласия, с предупреждением про лица.
5. Отчёт автору по-русски: ссылки http://localhost:5173/dia-noche/ и сайт (не опубликовано), как открыть игру, «Напоминаю» из `npm run preflight`, предложения механик «в стиле славик тусы».
