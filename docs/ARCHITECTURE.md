# Архитектура

Как устроен проект: где что лежит и как части связаны. Почему так — `DECISIONS.md` и `TECH-STACK.md`.

## Главная идея

Сайт — набор **статических страниц** (без сервера), собранных из трёх слоёв:

1. **Данные** (`content/*.json`, `static/media/`) — тексты, воспоминания, пасхалки, плейлист, медиа. Меняются без программирования.
2. **Механизмы** (`src/lib/`) — общие системы: звук, секреты, анимации, переходы, хранение прогресса, игры, общие компоненты. Каждая — в одном месте.
3. **Страницы** (`src/routes/`) — обложка, карта архива, главы. Глава берёт данные и механизмы и складывает свою композицию.

Страница может выглядеть как угодно, но звук, секреты, переходы и ссылки — всегда через механизмы. Поэтому главы можно добавлять, убирать, переставлять и перестраивать (вплоть до другой формы повествования), не трогая механизмы.

## Центральные системы

| Система | Файл | Как пользоваться |
|---|---|---|
| Звук | `#lib/audio/audio.svelte.ts`, реестр `sounds.ts` | `audio.sfx('click')`, `audio.playMusic(...)`, `audio.playVoice(...)`. Свои `new Audio()` / `new Howl()` запрещены |
| Секреты | `#lib/easter-eggs/engine.svelte.ts` + `content/easter-eggs/eggs.json` | В разметке только `<Secret id>`, `<CodeLock target>`, `eggs.click/trigger`; условия — только в JSON |
| Анимации | `#lib/animations/gsap.ts`, `actions.ts` | `scene(root, () => …)` внутри `$effect`; `use:reveal`, `use:parallax`; проверять `motionOK()` |
| Переходы | `#lib/animations/page-transition.ts` | Подключены в `+layout.svelte` (View Transitions API) |
| Настройки | `#lib/storage/settings.svelte.ts` | Звук, громкость, анимации — localStorage |
| Прогресс | `#lib/storage/db.ts` | IndexedDB (найденные секреты, предметы) |
| Офлайн | `src/service-worker/index.ts`, `#lib/storage/offline-cache.ts` | Оболочка кэшируется автоматически; медиа — по запросу |
| Игры | `#lib/games/registry.ts`, `GameHost.svelte` | Игра грузится лениво; props `onComplete`, `onExit` |
| Ссылки и пути | `#lib/utils/links.ts`, `media.ts` | `link('/chaos/')`, `media('media/photos/a.webp')` |
| Главы | `content/chapters/chapters.json`, `#lib/config/chapters.ts` | Порядок, названия, тема, скрытые главы |

## Дерево файлов

```
F:\archive\
├── CLAUDE.md                конституция проекта для всех сессий Claude Code
├── .claude/                 правила, сценарии и агенты для Claude Code
│   ├── rules/               подробные правила по темам (код, дизайн, медиа, доступность, тесты, порядок работы)
│   ├── skills/              готовые сценарии: «добавить воспоминание», «добавить главу»…
│   ├── agents/              агенты-специалисты (frontend, звук/медиа, QA, доступность, производительность)
│   └── settings.json        «предохранители»: запрещённые опасные команды
├── .github/workflows/
│   └── deploy.yml           автоматическая сборка и публикация на GitHub Pages
├── content/                 ДАННЫЕ (без кода) — сюда добавляются воспоминания
│   ├── chapters/chapters.json     список глав: названия, порядок, цвета, скрытые главы
│   ├── memories/<slug>.json       воспоминания главы (_TEMPLATE.json — образец)
│   ├── easter-eggs/eggs.json      все пасхалки
│   ├── games/games.json           описания мини-игр
│   └── playlist/playlist.json     треки музыкального плеера
├── docs/                    документация (BRIEF, DESIGN-SYSTEM, ARCHITECTURE, DECISIONS, TASKS, USER-GUIDE, справочники)
├── src/
│   ├── app.html             «скелет» HTML-страницы
│   ├── service-worker/      офлайн-режим (свой tsconfig — так требует SvelteKit 3)
│   ├── routes/              СТРАНИЦЫ. Папка = адрес на сайте
│   │   ├── +layout.svelte   общий каркас: навигация, звук, пасхалки, переходы, зерно
│   │   ├── +layout.ts       статическая сборка всех страниц
│   │   ├── +page.svelte     обложка (/)
│   │   ├── +error.svelte    страница «воспоминание не найдено»
│   │   ├── archive/         карта архива (/archive/) — пространство после ENTER
│   │   ├── beginning/  chaos/  little-things/  soundtrack/  collection/  to-be-continued/
│   ├── lib/                 МЕХАНИЗМЫ (подключаются как '#lib/…')
│   │   ├── config/          site.ts (тексты обложки, дата), chapters.ts, content.ts, motion.ts
│   │   ├── audio/           audio.svelte.ts — ЦЕНТРАЛЬНАЯ звуковая система; sounds.ts — реестр звуков
│   │   ├── animations/      gsap.ts (единая точка GSAP), actions.ts (reveal, parallax), page-transition.ts
│   │   ├── easter-eggs/     engine.svelte.ts — ДВИЖОК секретов; Secret.svelte; CodeLock.svelte; types.ts
│   │   ├── games/           registry.ts (ленивая загрузка игр), GameHost.svelte, <игра>/
│   │   ├── interactions/    draggable.ts — перетаскивание (мышь, палец, клавиатура)
│   │   ├── storage/         settings (localStorage), db (IndexedDB), offline-cache
│   │   ├── utils/           media.ts (пути к файлам), links.ts (ссылки между страницами)
│   │   └── components/
│   │       ├── ui/          Button, Controls (звук/анимации), Toasts (уведомления)
│   │       ├── windows/     ArchiveWindow — окно старого интерфейса
│   │       ├── cards/       MemoryCard — карточка воспоминания любого типа
│   │       ├── navigation/  ChapterNav (меню INDEX), ChapterPager (назад/дальше)
│   │       ├── archive/     ChapterShell (обложка главы), Grain (плёночное зерно)
│   │       └── audio/       MusicPlayer — кастомный плеер-кассета
│   └── styles/              ДИЗАЙН-СИСТЕМА
│       ├── global.css       подключает всё остальное + базовые стили
│       ├── fonts.css        локальные шрифты
│       ├── variables.css    цвета, размеры, отступы, тени, скорости, слои
│       ├── typography.css   стили текста и классы .label .mono .hand .quote
│       ├── animations.css   CSS-анимации (float, flicker, grain…)
│       └── responsive.css   адаптивность и точки перелома
├── static/                  файлы, которые копируются на сайт как есть
│   ├── media/               ВАШИ МЕДИА: photos, videos, audio, voice, screenshots, scans, handwritten
│   ├── fonts/               шрифты .woff2 + licenses/
│   ├── textures/            paper.svg, grain.svg (созданы для проекта)
│   ├── icons/               иконка сайта
│   ├── sounds/              звуки интерфейса (пока пусто — используются синтезированные)
│   ├── images/              декоративные изображения интерфейса
│   └── manifest.webmanifest описание сайта как «приложения» (PWA)
├── tests/                   автотесты Playwright
├── package.json / package-lock.json   список библиотек с ТОЧНЫМИ версиями
├── vite.config.ts           настройки SvelteKit и сборки
├── playwright.config.ts     настройки автотестов
├── tsconfig.json            настройки проверки кода
├── .nvmrc                   нужная версия Node.js
└── .npmrc                   «всегда фиксировать точные версии»
```

## Отличия от исходного плана (и почему)

| В плане | Сделано | Причина |
|---|---|---|
| `svelte.config.js` | настройки в `vite.config.ts` | В SvelteKit 3 файл `svelte.config.js` больше не поддерживается. |
| `$lib/...` | `#lib/...` (с расширением файла: `#lib/audio/audio.svelte.ts`) | В SvelteKit 3 `$lib` удалён; рекомендованы стандартные «subpath imports» Node.js (поле `imports` в package.json). |
| — | `src/routes/archive/` | Нужна страница «внутри архива», куда ведёт ENTER THE ARCHIVE. |
| `src/service-worker.ts` | `src/service-worker/index.ts` + свой `tsconfig.json` | Требование SvelteKit 3 к типам Service Worker. |
| `vendor/` | не создана | Все библиотеки лежат в `node_modules` с зафиксированными версиями, шрифты — в `static/fonts`. Папка появится, если понадобится файл не из npm. |
| `components/gallery/` | не создана | Пока нечего класть; появится вместе с первой галереей. |
| `.claude/CLAUDE.md` | `CLAUDE.md` в корне | Перенесён 2026-12-03 по просьбе автора: корень — стандартное место, которое читает каждая сессия. |
| `docs/PROJECT-STRUCTURE.md` | `docs/ARCHITECTURE.md` | Переименован и дополнен описанием систем (2026-12-03). |
| `LICENSE` | не создан | Это личный проект; лицензия на ваши материалы — ваше решение (см. ASSETS-LICENSES.md). |

## Как страницы связаны с адресами

| Файл | Адрес локально | Адрес на GitHub Pages |
|---|---|---|
| `src/routes/+page.svelte` | `/` | `/<репозиторий>/` |
| `src/routes/archive/+page.svelte` | `/archive/` | `/<репозиторий>/archive/` |
| `src/routes/chaos/+page.svelte` | `/chaos/` | `/<репозиторий>/chaos/` |

Поэтому ссылки **всегда** пишутся через `link('/chaos/')`, а пути к файлам — через `media('media/…')`: эти функции сами добавляют нужную подпапку.
