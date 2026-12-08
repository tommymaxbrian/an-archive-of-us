# Лицензии материалов и библиотек

Правило проекта: **любой сторонний файл (шрифт, звук, текстура, библиотека) добавляется в эту таблицу сразу же**, с источником и лицензией.

## Библиотеки, которые попадают в готовый сайт

| Библиотека | Версия | Лицензия | Источник |
|---|---|---|---|
| Svelte / SvelteKit (runtime) | 5.59.2 / 3.4.1 | MIT | https://github.com/sveltejs |
| GSAP | 3.15.1 | GreenSock Standard «no charge» license — бесплатно, в т.ч. все плагины и коммерческое использование | https://gsap.com/standard-license |
| Howler.js | 2.2.4 | MIT | https://github.com/goldfire/howler.js |
| three.js | 0.149.0 | MIT | https://github.com/mrdoob/three.js |

## Инструменты разработки (в сайт не попадают)

Vite (MIT), TypeScript (Apache-2.0), Playwright (Apache-2.0), svelte-check (MIT), adapter-static (MIT), @types/* (MIT).

## Шрифты — `static/fonts/`

| Шрифт | Начертания | Лицензия | Текст лицензии | Источник файлов |
|---|---|---|---|---|
| Cormorant Garamond | 400, 400 italic, 600, 600 italic (латиница + кириллица) | SIL Open Font License 1.1 | `static/fonts/licenses/cormorant-garamond-OFL.txt` | Fontsource (npm `@fontsource/cormorant-garamond@5.3.0`), оригинал — Christian Thalmann / Google Fonts |
| IBM Plex Mono | 400, 500 (латиница + кириллица) | SIL OFL 1.1 | `static/fonts/licenses/ibm-plex-mono-OFL.txt` | Fontsource `@fontsource/ibm-plex-mono@5.3.0`, оригинал — IBM |
| Caveat | 400, 600 (латиница + кириллица) | SIL OFL 1.1 | `static/fonts/licenses/caveat-OFL.txt` | Fontsource `@fontsource/caveat@5.3.0`, оригинал — Impallari Type |

| Doto | 800, 900 (только латиница) | SIL OFL 1.1 | `static/fonts/licenses/doto-OFL.txt` | Fontsource `@fontsource/doto`, оригинал — The Doto Project Authors (Oliver Lalan) |
| VT323 | 400 (только латиница) | SIL OFL 1.1 | `static/fonts/licenses/vt323-OFL.txt` | Fontsource `@fontsource/vt323`, оригинал — Peter Hull |

OFL разрешает свободно использовать и встраивать шрифты в сайты; запрещено только продавать сами файлы шрифтов отдельно.
Файлы были скопированы один раз, npm-пакеты затем удалены — сайт от них не зависит.

## Текстуры, иконки, звуки, созданные для проекта

| Файл | Происхождение |
|---|---|
| `static/textures/paper.svg` | Создан для проекта (процедурный SVG-шум). Без сторонних прав. |
| `static/textures/grain.svg` | Создан для проекта (процедурный SVG-шум). |
| `static/icons/icon.svg` | Создан для проекта. |
| Звуки интерфейса | Синтезируются кодом в `src/lib/audio/sounds.ts`. Файлов нет. |
| Комната мультсцены (`src/lib/cartoon/rooms/PartyRoom.svelte`) | Нарисована для проекта (SVG): мебель, постеры, гирлянда, телевизор и т. п. Без сторонних прав. |

## Панорама комнаты 360° — `content/panorama/komnata-360/` (не в git)

Страница из облачной сессии со своими шрифтами (`web/fonts/`, внутри `index.html`): Doto, Tektur, IBM Plex Sans, JetBrains Mono — все SIL OFL 1.1; **Doto Cyr** — доработка Doto с кириллицей (OFL разрешает). Подробно — `content/panorama/komnata-360/fonts-src/LICENSES.md`. Панорама — фото автора.

## 3D-кольцо «tausend seelen» — `content/ring/tausend-seelen/` (не в git)

Модель и презентация — работа автора. Шрифты: Doto, Space Grotesk — SIL OFL 1.1 (внутри сборки); **Ledlight** (Billy Argel) — **только личное использование**, без коммерческой лицензии публиковать нельзя (Q-013); оригинал и READ ME — `content/ring/tausend-seelen/fonts-src/ledlight/`. Библиотеки сборки: React, three.js, @react-three/fiber, drei — MIT.

## Персонажи мультсцен — `static/media/characters/`

| Файл | Происхождение |
|---|---|
| `char-1.png`, `char-2.png`, `char-3.png` | Аватары, присланные автором (`content/south park/photo_2026-12-03_*.jpg`); фон вырезан `scripts/cutout.mjs`. Личные материалы автора — см. Q-002. |
| `towel.png` | Персонаж-полотенце из сериала (права у правообладателей сериала), картинка прислана автором; добавлен по решению автора (D-018). Публикация — открытый вопрос Q-012. |

## Картинки-заглушки макета — `static/media/mockup/` (добавлены 2026-12-05)

| Файлы | Происхождение | Статус |
|---|---|---|
| `photos/*.jpg` (12 шт.) | Вырезки из коллажа-референса, который прислала автор (по `docs/mockup-v0.4/HANDOFF.md`). Не её воспоминания — заглушки «для вайба» | **Права на исходные кадры неизвестны.** Автор разрешила держать их в публичном репозитории (D-016). Заменить своими фото до «настоящей» публикации — желательно |
| `panoramas/pano_*.jpg` (3 шт.) | Сгенерированы кодом (`docs/mockup-v0.4/mockup-v0.4/tools/pano.py`) | Без сторонних прав |
| `lego_radio.png` | Крошечная заглушка из макета вместо PNG LEGO-радио автора | Заменить настоящим PNG автора |

## Личные материалы (фото, видео, голос, переписки)

Принадлежат авторам архива. Не публикуйте в открытом репозитории то, что не предназначено для чужих глаз (см. DEVELOPMENT-GUIDE.md, раздел «Приватность»).

Если используете чужую музыку в плеере — это для личного архива; при публичной публикации учитывайте авторские права исполнителей.

## Шаблон новой записи

| Файл | Автор | Лицензия | Ссылка на источник | Дата добавления |
|---|---|---|---|---|
| `static/sounds/…` | … | CC0 / CC-BY / … | … | ГГГГ-ММ-ДД |

## Иконки артефактов (`static/media/artifacts/`)

Сделаны 2026-12-07 скриптом `scripts/artifact-icons.mjs` из фото автора (`content/artifacts/`, не в git). Портрет — картина автора/друзей (личное: перед публикацией спросить). «Череп с сигаретой» — по картине Ван Гога (1886, общественное достояние). Капибара, наклейка на джойстик, вейп — товарные фото, уменьшены до иконки ~40 px: логотипы, надписи и персонажи не читаются. Трусы, флаг Испании, кассеты нарисованы с нуля. Полотенце — из вырезанного персонажа мультсцен (`static/media/characters/towel.png`).

## Карта Валенсии (OpenStreetMap)

`static/media/map/valencia-gta.svg` нарисована по данным OpenStreetMap: © участники OpenStreetMap, лицензия ODbL (https://www.openstreetmap.org/copyright). Подпись «© OpenStreetMap contributors» показывается на карте. Собрана скриптом `scripts/gta-map.mjs` (2026-12-06).

## Камера на странице «Балкон»

`static/media/balcony/camera.webp` — вырезанное фото «Canon Ixus 70 back», автор David Gerard (Wikimedia Commons, User:David Gerard, 2008), **общественное достояние** (Public domain): https://commons.wikimedia.org/wiki/File:Canon_Ixus_70_back.jpg. Фон убран, логотип производителя закрашен, уменьшено до 1400 px (2026-12-07).

## Игра THE MIND MAZE (2026-12-07, D-028)

- Спрайты, портреты, карты, предметы, звуки (синтез Web Audio) — нарисованы/сделаны для проекта, чужих ассетов нет. Шрифт — уже подключённый IBM Plex Mono (OFL).
- Локи — фан-образ персонажа (зелёный камзол, золото, чёрные волосы), нарисован с нуля; ассеты фильмов/сериала не используются.
- Музыка актов (`content/loki/`, 4 FLAC) — авторские права у правообладателей; используется только локально, в git и на сайт не попадает (`.gitignore`, как радио — Q-011).
- v2 (2026-12-08, D-029): подарки в игре — готовые картинки артефактов архива (`static/media/artifacts/tape_trickster.png`, `sticker.png`). Значок достижения `static/media/achievements/trickster.svg` — нарисован для проекта (ромб + карта-джокер из `art.ts`).
