// Весь сайт заранее собирается в статические HTML-файлы (без сервера).
export const prerender = true;

// Каждая страница превращается в папку с index.html: /beginning/ → beginning/index.html.
// Это самый надёжный формат для GitHub Pages и для локального сервера.
export const trailingSlash = 'always';
