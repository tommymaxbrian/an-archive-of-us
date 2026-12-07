# Стилевой промпт архива — «dark digital specimen»

Собран по трём готовым вещам архива: 3D-кольцо «tausend seelen» (главный эталон), панорама комнаты komnata_360, макет v0.4.
Вставлять в начало задания для новой сцены, страницы или картинки. Ниже — версия на английском (для любой модели) и расшифровка по-русски.

## Промпт (English, копировать целиком)

```
Style: dark digital specimen archive. A private museum catalogue of one object / one memory,
viewed through a technical instrument. Modern, quiet, precise, slightly cold, with one hot signal colour.

Mood: night, intimacy, forensic attention to detail, "evidence of a life". Cyber, but restrained:
no neon soup, no glitch overload, no sci-fi chrome. Think instrument HUD, not video game.

Palette (strict):
- background near-black #080909, panels #101112 / #171819, never pure black
- text off-white #e5e5e2, secondary silver #b9babb, muted #85898a, faint #5c6062
- hairlines rgba(229,229,226,.14) / .28 / .5, background grid rgba(229,229,226,.035)
- ONE signal accent: vivid red #ff4b3e (everything you can point at: focus frames, markers, leader lines, active states), glow rgba(255,75,62,.6)
- numbers and data in warm amber #ffcf8f
- "go / continue" arrows in calm green #63d98f (not acid)
- alternative accent for other scenes: acid lime #c8ff3d / #e4ff3a instead of red — never both red and lime on one screen

Typography (all lowercase in body and UI):
- display / titles: a dot-matrix or LED display face (Doto; headline LED style like Ledlight, personal-use only)
- body and UI: a clean grotesk (Space Grotesk / IBM Plex Sans)
- data, coordinates, timecodes, ids: monospace (JetBrains Mono / IBM Plex Mono), tabular numbers, small size, wide tracking
- sizes tiny and technical: labels ~10px, body ~14px, one huge title per screen

Layout and graphic language:
- generous black space, strict grid, thin 1px hairlines, corner brackets / viewfinder corners
- object in the centre, annotations around it: red focus rectangle, dashed red leader line from marker to label
- labels as black plates with a red 1px border and white text; ids like [obj.03], "↳ 03/14", "lon +157° · lat −21°"
- live instrument details: rec dot, timecode hh:mm:ss:ff, scales, histograms, coordinates, minimap
- chapters / progress as a thin segmented bar; one call to action per screen ("continue →")

Motion: slow and deliberate. Ease cubic-bezier(.65,0,.35,1), objects rotate to the point of interest,
markers pulse softly, text appears line by line. No bounce, no shake (except one intentional impact).

Avoid: rounded cute UI, gradients everywhere, emoji, stock icons, drop shadows, more than one accent,
Title Case, busy backgrounds, glossy 3D chrome, generic "cyberpunk" magenta-cyan neon.
```

## По-русски — что это значит

**Суть.** Тёмный цифровой «каталог экспонатов»: один предмет или одно воспоминание, рассмотренное через прибор — камеру, сканер, микроскоп. Современно, тихо, точно, чуть холодно, и всего один горячий сигнальный цвет. Кибер — сдержанный: интерфейс прибора, а не неоновая игра.

**Цвета.**
| Роль | Цвет |
|---|---|
| Фон (почти чёрный, не чистый чёрный) | `#080909`, панели `#101112`, `#171819` |
| Текст | `#e5e5e2`, второстепенный `#b9babb`, приглушённый `#85898a` |
| Тонкие линии и сетка | белый с прозрачностью 14% / 28% / 50%, сетка 3,5% |
| **Единственный акцент — сигнальный красный** | `#ff4b3e` — всё, на что можно указать: рамки, метки, выноски |
| Числа и данные | тёплый янтарный `#ffcf8f` |
| Стрелка «дальше» | спокойный зелёный `#63d98f` |
| Другой акцент (панорама, архив) | кислотный салатовый `#c8ff3d` / `#e4ff3a` — **вместо** красного, не вместе |

**Шрифты.**
- Заголовки: точечный / светодиодный — **Doto** (открытый), **Ledlight** (только для личного пользования, на публичный сайт нельзя без лицензии).
- Текст и кнопки: чистый гротеск — **Space Grotesk** или **IBM Plex Sans**.
- Данные, координаты, таймкоды, номера: моноширинный — **JetBrains Mono** или **IBM Plex Mono**, мелко и с разрядкой.
- Всё строчными буквами; один огромный заголовок на экран, остальное мелкое и «техническое».

**Графика.** Много чёрного воздуха, строгая сетка, линии в 1 пиксель, уголки видоискателя. Предмет в центре, вокруг пометки: красная рамка фокуса, красная пунктирная выноска к подписи. Подпись — чёрная плашка с красной рамкой и белым текстом. Номера вида `[obj.03]`, `↳ 03/14`, координаты. Живые «приборные» детали: мигающий rec, таймкод, шкалы, гистограмма, мини-карта.

**Движение.** Медленно и уверенно: предмет поворачивается к нужной точке, метки мягко пульсируют, текст появляется строками. Без прыжков и тряски.

**Нельзя.** Скруглённый «милый» интерфейс, градиенты повсюду, эмодзи, тени, больше одного акцента, Заглавные Буквы В Каждом Слове, глянцевый хром, типичный неон «киберпанк» (розовый + голубой).

## Референсы (направление, не копировать)

- **3D-кольцо «tausend seelen»** — главный эталон: чёрный, тонкие линии, красная рамка и выноски, янтарные цифры, LED-заголовок, точечный текст.
- **Панорама komnata_360** — интерфейс камеры наблюдения: видоискатель, rec, таймкод, шкалы курса и наклона, гистограмма, мини-карта, салатовый акцент.
- **Музейные и научные каталоги образцов** — номер, координаты, подпись к экспонату.
- **Интерфейсы приборов** — камеры, осциллографы, медицинские мониторы, авиационные индикаторы.
- **Продуктовая эстетика «тихой техники»** — монохром, точечные шрифты, один яркий цвет (как у современной электроники с dot-matrix интерфейсом).
- **Технические чертежи** — выноски, сетка, размерные линии.
