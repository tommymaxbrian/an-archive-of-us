# Архитектура

Как устроен проект: где что лежит и как части связаны. Почему так — `DECISIONS.md` и `TECH-STACK.md`.

## Главная идея (с 2026-12-05, решение D-013)

Сайт — **одна статическая страница-приложение** по интерактивному макету v0.4 (`docs/mockup-v0.4/`): заставка → рабочий стол «старого компьютера» → полноэкранные сцены (истории-кассеты, карта, 3D-клуб, приставка, финал). Экраны переключаются внутри страницы, адрес не меняется.

Три слоя:

1. **Данные** (`content/archive/*.json`, `static/media/`) — тексты, истории, папки, предметы, точки карты, реплики клуба, радиостанции. Меняются без программирования.
2. **Механизмы** (`src/lib/`) — состояние архива, «движки» 3D-сцен и игр, звук, секреты, хранение, офлайн.
3. **Экраны** (`src/lib/archive/components/`) — Svelte-компоненты, которые складывают данные и механизмы в то, что видно.

Форма повествования (тропинки, порядок кассет, что что открывает) описана **в данных** (`paths.json`, `stories.json`, `icons.json`) и в одном файле логики (`state.svelte.ts`), поэтому её можно менять без переписывания экранов.

## Центральные системы

| Система | Файл | Как пользоваться |
|---|---|---|
| Состояние архива | `#lib/archive/state.svelte.ts` | Объект `ui` (какой экран, что найдено, вопросы) + функции `play`, `answer`, `openIcon`, `openPin`, `fight`… Прогресс — в localStorage `aaou:archive:v1` |
| Данные архива | `#lib/archive/data.ts` | Читает `content/archive/*.json`, даёт типы; `img('trees')` — путь к картинке |
| 3D-сцены и игры | `#lib/archive/engines/*.ts` + `components/Engine.svelte` | `<Engine kind="drive">` — код сцены грузится только при открытии, при закрытии всё освобождается |
| Звук | `#lib/audio/audio.svelte.ts`, реестр `sounds.ts` | `audio.sfx(...)`, `audio.playMusic(track, { onend })`. Свои `new Audio()` / `new Howl()` запрещены |
| Радио и кассеты | `#lib/archive/tapes.svelte.ts`, `scripts/tapes.mjs`, `components/Radio.svelte` + `CassetteDeck.svelte` | Кассета = папка `content/radio/playlist/`; скрипт перед dev/build/check копирует треки в `static/media/tapes/` и пишет `tapes.generated.json` (оба не в git). Фоновое радио: `radioDirector()` — кассета затихает, пока звучит видео/игра (`audio.hush`), и возвращается (D-037) |
| Медиа папок архива | `scripts/folders.mjs`, `data.ts → folderMedia()/folderCover()/folderCount()`, `components/Viewer.svelte` (вся папка сеткой) + `live.ts` (видео — «живые фото» без звука) + `Lightbox.svelte` (фото/видео: пробел — пауза, стрелки — ±5 с) | Папка из `content/archive/folders.json` с `"media": true` берёт файлы из `content/media/<ключ>/`; скрипт перед dev/build/check сжимает их в `static/media/folders/<ключ>/` и пишет `folders.generated.json` (оба в git). Без медиа — заглушки макета. Звук поездок с Алиной — `scripts/drives.mjs` ← `content/media/alina/` → `static/media/drives/<поездка>.m4a` + `drives.generated.json` (`data.ts → driveSound()`, играет `CarTrip.svelte`). Видеонарезки мест — `scripts/clips.mjs` ← `content/media/clips/<место>/` → `static/media/videos/clips/` + `clips.generated.json` (`data.ts → cuts`, `hasCut()`; без видео `openCut` сразу засчитывает) |
| Мультсцены | `#lib/cartoon/`: `CartoonScene.svelte` (сцена 1600×900, масштаб под окно), `Actor.svelte` (персонаж + накладки), `timeline.ts` (сценарий → GSAP), `rooms/` (комнаты SVG); данные — `content/cartoon/cast.json` (персонажи) и `<сцена>.json` (расстановка и сценарий) | В истории — слайд `{ "kind": "cartoon", "scene": "party" }`. Новый персонаж: `node scripts/cutout.mjs static/media/characters файл=имя:h640` → запись в `cast.json` (глаза, рот, кисти). Новая сцена: JSON + комната в `rooms/` + строка в `scenes` (`#lib/cartoon/data.ts`) |
| Сюжет игры (D-036) | Режиссёр `#lib/archive/story.svelte.ts` (шаги по флагам `ui.flags`, важные диалоги jarvito), данные `content/archive/game.json` (точки карты, нарезки, поездки, папки за события, финал), тексты `content/jarvito/story.json`. Экраны: `StartFile`/`Graffiti` (файл «начало»), `CutPlayer` (нарезки), `AlinaScene`, `Glitch`, `Prank`. Сохранение — `aaou:archive:v2`. Схема — `docs/NARRATIVE-MAP.md` |
| jarvito (персонаж) | `#lib/jarvito/`: `data.ts` (реплики из `content/jarvito/*.json`), `memory.svelte.ts` (память, этапы, выбор реплики без повторов), `say.svelte.ts` (очередь сообщений), `core.svelte.ts` (слежка за архивом, реакции, предложения, разговоры), `quiz.ts` (тест); экраны `JarvitoBoot` (терминал), `JarvitoBubble` (фоновый чат под радио), `JarvitoDialog` (важный диалог по центру, сообщение с `big`), `JarvitoLog` (история), `JarvitoQuiz` | Новая реплика — только JSON: `reactions.json` (на находки, места, события, этапы), `talk.json` (разговоры и предложения; предложение с новым условием — ещё функция в `SUGGEST` в `core.svelte.ts`). Архив сообщает о событиях через `archiveHooks.event` (из `grant()`, `setFlag()` и RESTART), а говорит только через jarvito: `think()` → `archiveHooks.say` (одна система сообщений, D-035); находки jarvito замечает сам, сравнивая `ui.arts/achs/heard/used` с памятью. Память — localStorage `aaou:jarvito:v1` (решение D-030) |
| Секреты | `#lib/easter-eggs/engine.svelte.ts` + `content/easter-eggs/eggs.json` | Список пасхалок сейчас пуст (демо убраны), движок готов |
| Анимации | CSS-классы макета в `src/styles/archive.css`; GSAP — `#lib/animations/gsap.ts` | Макет обходится CSS; GSAP остаётся для будущих сцен |
| Настройки | `#lib/storage/settings.svelte.ts` | Звук, «меньше движения» |
| Офлайн | `src/service-worker/index.ts` | Оболочка + картинки макета сохраняются автоматически; личные медиа — по запросу |
| Ссылки и пути | `#lib/utils/links.ts`, `media.ts` | `media('media/…')` — всегда для путей к файлам |

## Экраны (`src/lib/archive/components/`)

| Компонент | Что это |
|---|---|
| `ArchiveApp.svelte` | Корень: тема, верхняя полоска (темы, FX, RESTART), сетка рабочего стола, выбор экрана по `ui.mode` |
| `DeskLeft`, `Viewer`, `Shelf`, `Radio` | Рабочий стол: иконки и папки; просмотрщик (+ окна ARCHIVE.exe и THOUGHTS.txt); полка предметов; радио и сообщения jarvito |
| `Boot` | Заставка PRESS PLAY |
| `Story` | Кассета: фото-слайды / 360°-панорама / 3D-поездка / мультсцена, текст NARRATIVE, «слишком пьян», награда END_OF_TAPE |
| `MapScreen` | Карта JULY IN VALENCIA с точками-историями |
| `Club` | 3D-клуб от первого лица, диалоги |
| `Console` | Приставка: 3D-модель, STREET HEIST, NEON DISTRICT, LAST ROUND |
| `Final` | ONE PERSON. MANY SIDES. и кнопка подарка (имитация, D-015) |
| `Lightbox` | Просмотр кадра (всплывающие «мысли» убраны — говорит jarvito, D-035) |
| `Engine`, `Glyph`, `TextRing`, `Globe` | Холст для движка; контурная иконка; кольцо с текстом; каркасный глобус |

## Движки (`src/lib/archive/engines/`)

`helpers.ts` (цикл кадров, клавиши только на холсте, WebGL-рендерер, уборка) · `pano.ts` (360°) · `drive.ts` (поездка к собору) · `club.ts` (клуб) · `console3d.ts` (модель приставки) · `heist.ts`, `neon.ts` (2D-игры на canvas).
Каждый — функция `run(canvas, handle)`; всё, что она создаёт (слушатели, кадры, WebGL), регистрируется в `handle.cl` и убирается при закрытии экрана.

**THE MIND MAZE** (D-028): движок `engines/mindmaze/` — `index.ts` (сцены актов как сценарии на игровых часах, диалоги, погоня, награды), `art.ts` (спрайты и портреты строками), `maps.ts` (карты прямоугольниками + слой препятствий для прыжка), `text.ts` (пиксельный текст из IBM Plex Mono). Экран и меню — `src/lib/games/mind-maze/MindMaze.svelte`, общее состояние и сохранение — `store.svelte.ts`, тексты — `content/games/mind-maze/texts.json`, музыка — `music.generated.json` (делает `scripts/mindmaze.mjs` из `content/loki/`). Страница `/mind-maze/`, картридж в плойке комнаты. Хук автотестов — `?mmtest` → `window.__mindmaze`. Подарки — событие `game:mind-maze:gifts` (артефакты), прохождение — `game:mind-maze` (достижение TRICKSTER). v3 (D-034): в `maps.ts` у карты ACT 01 списки `things` (интерактивные предметы: на стене — клетка фасада, на полу — центр), `signs` (таблички → texts.json act1.signs), `deco` (декор); у погони — `chains`, метки окон, сгусток и огоньки, таблички развилки. Состояние предметов — `G.o` (сбрасывается с актом), реакции на «нарушения» — `violate(n)`. Финальное окно (кассета, джойстик, достижение) — DOM в `MindMaze.svelte`, шаги задаёт движок через `mm.reveal`.

**Достижения** (D-029): отдельная от артефактов коллекция — `content/archive/achievements.json` (описания и события), `ui.achs` в `state.svelte.ts` (выдаёт тот же `grant(event)`), вкладка ACHIEVEMENTS в `Shelf.svelte`, просмотр — `ArtifactView.svelte` (id `ach:<ключ>`), значки — `static/media/achievements/`.

## Дерево файлов

```
F:\archive\
├── CLAUDE.md                конституция проекта для всех сессий Claude Code
├── .claude/                 правила, сценарии, агенты, предохранители, launch.json (просмотр в браузере)
├── .github/workflows/deploy.yml   сборка и публикация на GitHub Pages
├── content/                 ДАННЫЕ (без кода)
│   ├── archive/             всё содержимое архива: texts, stories, folders, paths, icons, map, club, radio,
│   │                        console, artifacts, glyphs, themes, media (у каждого файла есть $comment)
│   ├── easter-eggs/eggs.json      пасхалки (сейчас пусто)
│   ├── radio/               cassettes.json (какие папки подключены); playlist/<кассета>/ — музыка автора, НЕ в git
│   └── panorama/            личные видео автора — НЕ в git (D-016, Q-010)
├── docs/                    документация; mockup-v0.4/ — исходный макет (эталон)
├── src/
│   ├── routes/              +layout.svelte (стили, звук, пасхалки), +page.svelte (<ArchiveApp/>), +error.svelte
│   ├── service-worker/      офлайн-режим
│   ├── lib/
│   │   ├── archive/         data.ts, state.svelte.ts, components/, engines/
│   │   ├── audio/  animations/  easter-eggs/  interactions/  storage/  utils/  config/
│   │   └── components/ui/Toasts.svelte
│   └── styles/              global.css, fonts.css, variables.css (темы и акценты), archive.css (эффекты макета)
├── static/
│   ├── media/mockup/        картинки-заглушки макета (фото, панорамы, радио) — < 1 МБ
│   ├── media/<тип>/         будущие медиа автора
│   ├── fonts/               Doto, VT323, IBM Plex Mono, Caveat (+ licenses/)
│   └── icons/, textures/, manifest.webmanifest
├── tests/                   Playwright: site.spec.ts, offline.spec.ts, fixtures.ts
└── package.json / package-lock.json / vite.config.ts / playwright.config.ts / tsconfig.json
```

## Что изменилось при переносе макета (2026-12-05)

| Было | Стало | Почему |
|---|---|---|
| 6 страниц-глав + карта `/archive/` | одна страница, экраны внутри | D-013: макет — основа |
| Бумажная палитра, Cormorant | тёмный VHS/old-internet, Doto + VT323 | D-013 |
| `ChapterNav`, `Controls`, `Grain`, `Button`, `ArchiveWindow`, `MemoryCard`, `MusicPlayer`, `games/` | удалены (есть в истории git, коммит `fefcb36` и раньше) | заменены экранами макета |
| Макет: `window.THREE` из CDN | `three@0.149.0` из npm, грузится лениво | офлайн, без внешних ресурсов (D-014) |
| Макет: кнопка «отправит в Telegram» | честная заглушка «ничего не отправляется» | D-015, Q-009 |
| Макет: только компьютер | на узком экране колонки встают друг под друга | телефон (см. ограничения в `TASKS.md`) |

## Адреса

Сайт — одна страница: локально `/`, на GitHub Pages `/<репозиторий>/`. Пути к файлам всегда через `media('media/…')`, ссылки — через `link('/')`: они сами добавляют подпапку.
