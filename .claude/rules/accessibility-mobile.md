# Доступность, мобильные, производительность

- Всё, что работает по hover, должно работать по касанию и с клавиатуры. Hover-стили — внутри `@media (hover: hover)`.
- Кликабельная зона ≥ 44px (`--touch-target`).
- У интерактивных элементов — настоящие `<button>`/`<a>`, `aria-label` для иконок, видимый `:focus-visible`.
- У картинок — `alt`. У видео — `controls`, `playsinline`, `poster`, без autoplay со звуком.
- Уважать «меньше движения»: проверять `motionOK()` / `prefersReducedMotion()`; декоративные CSS-анимации отключаются по `:root[data-motion='reduced']`.
- Звук: только после жеста пользователя (`audio.unlock()`), всегда есть mute (Controls), громкость сохраняется.
- Проверять на viewport телефона (Playwright-проект `mobile`, Pixel 7), портрет и ландшафт.
- Производительность: lazy loading, `preload="none"` для видео, `requestAnimationFrame` для своих анимаций, анимировать только transform/opacity/filter, не держать бесконечные анимации вне экрана, не запускать несколько тяжёлых сцен одновременно.
