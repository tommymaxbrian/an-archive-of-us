---
name: add-easter-egg
description: Добавить пасхалку, секрет, кодовый замок, скрытую страницу или скрытую главу в архив. Использовать, когда пользователь придумывает секрет или загадку.
---

# Новая пасхалка

1. Подбери `trigger` и `reward` из `docs/EASTER-EGGS.md` (types: word, key-combo, click-sequence, hidden-object, code, collect-all, manual).
2. Добавь объект в `content/easter-eggs/eggs.json` (уникальный `id`).
3. Разметка при необходимости: `<Secret id="…">` (`#lib/easter-eggs/Secret.svelte`), `<CodeLock target="…">`, вызов `eggs.trigger('id')` из игры.
4. Для `secret-page` — создай `src/routes/secret/<name>/+page.svelte`. Награда «открыть главу» (`unlock-chapter`) осталась от старых глав и сейчас ничего не открывает — для архива v0.4 открывай иконку/папку через функцию в `state.svelte.ts` (согласовать с автором).
   Осторожно с клавиатурными триггерами: в играх и 3D-сценах нажимают WASD/стрелки.
5. Если триггер только клавиатурный — обязательно добавь путь для телефона.
6. Не вписывай условия в компоненты — только в eggs.json/движок.
7. Тест в `tests/site.spec.ts` (describe «Пасхалки»), `npm test`.
8. Пользователю: как найти секрет (чтобы проверить сам).
