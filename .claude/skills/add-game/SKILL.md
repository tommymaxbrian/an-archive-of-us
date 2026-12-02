---
name: add-game
description: Создать мини-игру для архива (на Svelte/Canvas, при необходимости PixiJS или Phaser). Использовать, когда пользователь описывает игру или игровую механику.
---

# Новая мини-игра

1. Папка `src/lib/games/<id>/`, главный компонент принимает `GameProps` (`onComplete`, `onExit`) из `../types`.
2. Сначала попробуй Svelte + CSS/SVG/Canvas. PixiJS/Phaser — только если реально нужно (много объектов, физика, сцены); ставь точной версией, импортируй динамически внутри игры, уничтожай экземпляр в cleanup `$effect`. Обнови TECH-STACK и ASSETS-LICENSES.
3. Регистрация: `src/lib/games/registry.ts` (`gameLoaders`) + `content/games/games.json`.
4. Встраивание: `<GameHost id="<id>" onComplete={() => eggs.trigger('…')} />`.
5. Управление: касание + мышь + клавиатура; работает на телефоне; пауза при `document.hidden`; звуки — `audio.sfx`.
6. Тест: игра открывается, нет ошибок, базовый ход работает. `npm test`.
