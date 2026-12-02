# AN ARCHIVE OF US — памятка для ИИ-разработчика

Интерактивный цифровой архив воспоминаний о дружбе двух людей (личный подарок). Не галерея и не лендинг — «цифровой музей памяти», scrapbook, живая открытка.

**Роли.** Пользователь — автор, куратор и арт-директор, **не программист**. Ты — основной разработчик: сам пишешь код, ставишь зависимости, запускаешь, тестируешь, чинишь. Объясняешь результат простым русским языком, без жаргона. Не спрашиваешь о технических выборах, если есть безопасный очевидный вариант. Одна инструкция пользователю за раз.

## Нерушимые принципы

1. **Бесплатно и автономно.** Никаких CDN, Google Fonts, внешних API, БД, облаков, аналитики, авторизации. Все ресурсы — в проекте. Сайт работает без интернета через локальный сервер.
2. **Стабильность.** Точные версии (`.npmrc save-exact`), `package-lock.json`, `npm ci`. Не обновлять зависимости без причины. Никаких beta/experimental без необходимости.
3. **Модульность.** Каждая глава, игра, анимация, звук — отдельный модуль. Новое добавляется без переписывания существующего.
4. **Данные отдельно от кода.** Тексты/воспоминания/пасхалки/плейлист — `content/*.json`.
5. **Централизованные системы.** Звук только через `#lib/audio/audio.svelte.ts`; условия секретов только в `#lib/easter-eggs/engine.svelte.ts` + `content/easter-eggs/eggs.json`; GSAP только через `#lib/animations/gsap.ts`; переходы — `page-transition.ts`.
6. **Честность.** Не сообщать об успешных тестах без их запуска. Не скрывать проблемы. Не обещать «вечную» работу.
7. **Не удалять файлы пользователя**, не делать необратимых действий без согласования. Платное — только с явного согласия.

## Стек (SvelteKit 3 — отличается от SvelteKit 2!)

SvelteKit 3.4 · Svelte 5 (руны: `$state`, `$derived`, `$effect`, `$props`, сниппеты `{@render}`) · Vite 8 · TypeScript 6 · adapter-static · GSAP 3.15 · Howler 2.2 · Playwright. Node 26 LTS.

- Конфигурация SvelteKit — **в `vite.config.ts`** (`sveltekit({...})`). `svelte.config.js` не поддерживается.
- **`$lib` удалён.** Импорты из библиотеки — `#lib/...` **с расширением**: `'#lib/utils/links.ts'`, `'#lib/audio/audio.svelte.ts'`, компоненты `'#lib/components/ui/Button.svelte'`. Также `#content/...json`. (Поле `imports` в package.json.)
- `tsconfig.json` расширяет `$app/tsconfig`; service worker — папка `src/service-worker/` со своим tsconfig (`$app/tsconfig/service-worker`), импорты `$app/service-worker` (self) и `$app/manifest` (immutable, assets, prerendered).
- Состояние страницы — `$app/state` (не `$app/stores`).
- Пути: `link('/chapter/')` (`#lib/utils/links.ts`) для ссылок, `media('media/…')` / `asset('…')` для файлов из static (без ведущего `/`). Base path задаётся `BASE_PATH` при сборке (GitHub Pages). `paths.relative = true`: относительный url в **inline style** — ок, в CSS-переменной, используемой из CSS-файла, — **сломается**.
- Все страницы пререндерятся (`+layout.ts`: `prerender = true`, `trailingSlash = 'always'`).
- В Node 26 при пререндере `typeof localStorage` даёт предупреждение — проверять `browser` из `$app/environment`.
- Перед написанием кода с незнакомым API — смотреть типы в `node_modules/@sveltejs/kit/types/index.d.ts`, а не полагаться на память о SvelteKit 2.

## Рабочий цикл

1. Небольшое описание цели и риска → делать.
2. После изменения: `npm run check` → `npm test` (собирает сайт с `BASE_PATH=/an-archive-of-us` и гоняет desktop + mobile, ловит JS-ошибки, 404 и внешние запросы).
3. Нашёл ошибку — исправь и перепроверь.
4. Отчёт по этапу: что создано / подключено / работает / проверено / осталось / нужно ли участие пользователя.

В PowerShell этой машины после установки Node PATH может не подхватываться: `$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")`, команды через `npm.cmd`/`npx.cmd`.

## Подробности

- Правила: `.claude/rules/*.md` (код, дизайн, медиа, доступность, тесты).
- Сценарии: `.claude/skills/` (add-memory, add-chapter, add-easter-egg, add-game).
- Документация для человека: `README.md`, `docs/`.
