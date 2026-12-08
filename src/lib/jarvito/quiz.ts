/**
 * jarvito — тест на айтишника: подсчёт, комментарий, выдача достижения «айтишник»
 * через общую систему достижений архива (grant('quiz:it') → content/archive/achievements.json).
 * Повторное прохождение ничего не дублирует: grant() не выдаёт уже полученное.
 */
import { grant, saveProgress, ui } from '#lib/archive/state.svelte.ts';
import { fmt, quiz } from './data.ts';
import { quizDone } from './core.svelte.ts';
import { markSaid } from './memory.svelte.ts';
import { enqueue } from './say.svelte.ts';

/** Сколько правильных */
export const score = (answers: number[]) => quiz.questions.reduce((n, q, i) => n + (answers[i] === q.ok ? 1 : 0), 0);

/** Комментарий jarvito к результату (ключ results — минимальное число правильных) */
export function verdict(n: number): string {
	const keys = Object.keys(quiz.results)
		.map(Number)
		.sort((a, b) => b - a);
	const k = keys.find((x) => n >= x) ?? 0;
	const list = quiz.results[String(k)];
	return fmt(list[Math.floor(Math.random() * list.length)], { score: n, total: quiz.questions.length });
}

/** Тест закончен: память, достижение (если 5+), реплика в сообщениях */
export function submit(answers: number[]): { n: number; passed: boolean; text: string; already: boolean } {
	const n = score(answers);
	const passed = n >= quiz.pass;
	const already = ui.achs.includes('it');
	quizDone(n);
	const text = verdict(n);
	if (passed && !already) {
		markSaid('ach:it'); // свою реплику про достижение jarvito уже сказал в результате теста
		grant('quiz:it');
		saveProgress();
	}
	enqueue(text, 0);
	return { n, passed, text, already };
}
