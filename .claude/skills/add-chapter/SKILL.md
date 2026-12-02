---
name: add-chapter
description: Создать новую главу архива или полноценно оформить существующую (уникальная композиция, интерактив, анимации). Использовать, когда пользователь описывает новую главу или её визуальную идею.
---

# Новая / оформляемая глава

1. `content/chapters/chapters.json`: slug (латиница-через-дефис), number, title, subtitle, description, theme {bg,text,accent}, hidden.
2. `src/routes/<slug>/+page.svelte`. Минимум — `<ChapterShell slug="<slug>" />`. Для уникальной главы можно свою разметку, но:
   - `<svelte:head><title>` с названием главы;
   - цвета через переменные; `ChapterPager` внизу;
   - анимации — `scene(root, …)` / `use:reveal`, учитывать `motionOK()`;
   - звуки — `audio.sfx(...)`; секреты — `<Secret>`/`eggs.*`.
3. Данные — `content/memories/<slug>.json` (или свой JSON в `content/`).
4. Тяжёлые библиотеки — только динамическим импортом внутри главы, с очисткой.
5. Добавь slug в `chapterSlugs` в `tests/fixtures.ts` и тест на главный интерактив главы.
6. `npm run check`, `npm test`; проверь мобильный вид.
7. Отчёт: что сделано, как выглядит, что можно улучшить, какие материалы нужны от пользователя.
