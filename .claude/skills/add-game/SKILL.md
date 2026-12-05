---
name: add-game
description: Создать мини-игру для архива (на Canvas/Svelte, при необходимости three.js). Использовать, когда пользователь описывает игру или игровую механику.
---

# Новая мини-игра

1. Сначала Canvas 2D (как `heist.ts`, `neon.ts`) или Svelte + CSS (как файтинг в `Console.svelte`). Новая библиотека — только с согласия автора, запись в TECH-STACK / ASSETS-LICENSES / DECISIONS.
2. Canvas/3D-игра — модуль `src/lib/archive/engines/<id>.ts` с функцией `run(canvas, h)`: цикл — `loop(h, …)`, клавиши — `keys(canvas, h)`, всё созданное — в `h.cl`. Зарегистрируй в `loaders` в `components/Engine.svelte`.
3. Встраивание: `<Engine kind="<id>" label="…" />` на нужном экране (например, карточка в `Console.svelte`).
4. Управление: мышь/касание + клавиатура; на телефоне хотя бы касание; звуки — только `audio.sfx`.
5. Тест: игра открывается, холст `canvas[data-scene="<id>"]` виден, нет ошибок. `npm test`.
