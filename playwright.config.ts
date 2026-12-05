import { defineConfig, devices } from '@playwright/test';

/**
 * Автотесты. Запуск: npm test
 * Тесты проверяют НАСТОЯЩУЮ production-сборку в той же подпапке,
 * что и на GitHub Pages (/an-archive-of-us/), — чтобы ловить ошибки путей.
 */
const BASE_PATH = '/an-archive-of-us';
const PORT = 4173;

export default defineConfig({
	testDir: 'tests',
	fullyParallel: true,
	// 3D-сцены в тестах рисуются без видеокарты (программно) и сильно грузят процессор — не больше 3 браузеров сразу
	workers: 3,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://localhost:${PORT}${BASE_PATH}/`,
		trace: 'retain-on-failure',
		serviceWorkers: 'block' // SW проверяется отдельно, чтобы кэш не мешал другим тестам
	},
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } },
		{ name: 'mobile', use: { ...devices['Pixel 7'] } }
	],
	webServer: {
		command: 'npm run build && npm run preview -- --port 4173 --strictPort',
		env: { BASE_PATH },
		port: PORT,
		reuseExistingServer: !process.env.CI,
		timeout: 180_000
	}
});
