# Структура проекта

```
F:\archive\
├── .claude/                 правила и навыки для Claude Code (ИИ-разработчика)
│   ├── CLAUDE.md            главная памятка: принципы, архитектура, запреты
│   ├── rules/               подробные правила по темам
│   └── skills/              готовые сценарии: «добавить воспоминание», «добавить главу»…
├── .github/workflows/
│   └── deploy.yml           автоматическая сборка и публикация на GitHub Pages
├── content/                 ДАННЫЕ (без кода) — сюда добавляются воспоминания
│   ├── chapters/chapters.json     список глав: названия, порядок, цвета, скрытые главы
│   ├── memories/<slug>.json       воспоминания главы (_TEMPLATE.json — образец)
│   ├── easter-eggs/eggs.json      все пасхалки
│   ├── games/games.json           описания мини-игр
│   └── playlist/playlist.json     треки музыкального плеера
├── docs/                    документация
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
| `LICENSE` | не создан | Это личный проект; лицензия на ваши материалы — ваше решение (см. ASSETS-LICENSES.md). |

## Как страницы связаны с адресами

| Файл | Адрес локально | Адрес на GitHub Pages |
|---|---|---|
| `src/routes/+page.svelte` | `/` | `/<репозиторий>/` |
| `src/routes/archive/+page.svelte` | `/archive/` | `/<репозиторий>/archive/` |
| `src/routes/chaos/+page.svelte` | `/chaos/` | `/<репозиторий>/chaos/` |

Поэтому ссылки **всегда** пишутся через `link('/chaos/')`, а пути к файлам — через `media('media/…')`: эти функции сами добавляют нужную подпапку.
