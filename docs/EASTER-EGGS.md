# Пасхалки и секреты

Все секреты описаны в одном файле — `content/easter-eggs/eggs.json`.
Решение «найден ли секрет» принимает только движок `src/lib/easter-eggs/engine.svelte.ts`. Компоненты лишь сообщают о событиях.

Прогресс (найденные секреты, предметы, открытые главы) сохраняется в браузере (IndexedDB) и переживает перезагрузку.

## Устройство пасхалки

```json
{
  "id": "уникальное-имя",
  "title": "Заголовок уведомления",
  "trigger": { … условие … },
  "reward":  { … награда … },
  "repeatable": false
}
```

## Условия (`trigger`)

| type | Поля | Как срабатывает | Что нужно в разметке |
|---|---|---|---|
| `word` | `word` | Набрать слово на клавиатуре где угодно на сайте | ничего |
| `key-combo` | `keys` (массив) | Нажать клавиши по порядку (`"ArrowUp"`, `"a"`, `"Enter"`…) | ничего |
| `click-sequence` | `target`, `count`, `withinMs` | Нажать на объект N раз за время | `<Secret id="target" visible>…</Secret>` |
| `hidden-object` | `target` | Найти и нажать скрытый объект | `<Secret id="target" style="top:…; left:…" />` |
| `code` | `target`, `code` | Ввести код в кодовом замке | `<CodeLock target="target" hint="подсказка" />` |
| `collect-all` | `eggs` (массив id) | Найдены все перечисленные пасхалки | ничего |
| `manual` | — | Запускается из кода: `eggs.trigger('id')` (например, при победе в игре) | вызов в коде |

На телефоне нет клавиатуры — для `word` и `key-combo` всегда предусматривайте альтернативный путь касанием.

## Награды (`reward`)

| type | Поля | Результат |
|---|---|---|
| `message` | `text`, `sound?` | Уведомление в стиле системного окна |
| `collectible` | `item`, `text?`, `sound?` | Предмет добавляется в коллекцию (`eggs.hasItem('item')`) |
| `unlock-chapter` | `chapter`, `text?` | Открывает главу с `"hidden": true` в chapters.json — она появляется в меню |
| `secret-page` | `path`, `text?` | Через секунду переносит на секретную страницу (например, `/secret/letter/`) |
| `achievement` | `text?` | Уведомление-достижение |

`sound` — id звука из `src/lib/audio/sounds.ts` (`discover`, `collect`, `open`…).

## Секретная страница

1. Создать `src/routes/secret/<имя>/+page.svelte` (она будет собрана, но не показана в меню).
2. Добавить пасхалку с наградой `{ "type": "secret-page", "path": "/secret/<имя>/" }`.
3. Важно: адрес секретной страницы можно найти, изучив файлы сайта. Это «игровой» секрет, не защита.

## Скрытая глава

1. В `chapters.json` у главы `"hidden": true`.
2. Пасхалка с наградой `{ "type": "unlock-chapter", "chapter": "<slug>" }`.

## Полезное в коде

```ts
import { eggs, progress } from '#lib/easter-eggs/engine.svelte.ts';
eggs.isFound('konami');        // найден ли секрет
eggs.hasItem('dust');          // есть ли предмет
progress.items;                // список предметов (живое состояние)
eggs.reset();                  // сбросить весь прогресс
```

## Текущие демо-пасхалки (можно удалить или заменить)

| id | Как найти |
|---|---|
| `secret-word-archive` | Набрать на клавиатуре `us` |
| `logo-triple-click` | 5 раз быстро нажать на название на обложке |
| `konami` | ↑ ↑ ↓ ↓ ← → ← → |
| `future-drawer` | Код `always` в замке главы To Be Continued |
| `hidden-dot` | Едва заметная точка справа внизу на обложке |
