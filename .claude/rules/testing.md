# Тестирование

- `npm run check` — типы и компоненты. Должно быть 0 ошибок и 0 предупреждений.
- `npm test` — Playwright: сборка с `BASE_PATH=/an-archive-of-us`, preview на 4173, проекты `desktop` и `mobile`.
- Фикстура `tests/fixtures.ts` автоматически валит тест при: JS-ошибке в консоли, HTTP-ответе ≥ 400, запросе к не-localhost. Импортировать `test`/`expect` из `./fixtures`.
- `page.goto` в фикстуре ждёт `html[data-ready="true"]` (ставится в `+layout.svelte` после монтирования).
- Новая глава → добавить slug в `chapterSlugs` (fixtures.ts). Новая игра/пасхалка/интерактив → тест на основной сценарий.
- `tests/offline.spec.ts` проверяет Service Worker в настоящем офлайне.
- Первый запуск на новой машине: `npx playwright install chromium`.
