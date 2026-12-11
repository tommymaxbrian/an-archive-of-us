/**
 * jarvito — данные персонажа: все реплики лежат в content/jarvito/*.json, здесь только типы и доступ.
 * Чтобы добавить реплику — правим JSON, код трогать не нужно.
 */
import introJson from '#content/jarvito/intro.json';
import quizJson from '#content/jarvito/quiz.json';
import reactionsJson from '#content/jarvito/reactions.json';
import talkJson from '#content/jarvito/talk.json';

/** Этапы знакомства — по порядку */
export const STAGES = ['stranger', 'familiar', 'accomplice', 'close', 'late_stage'] as const;
export type Stage = (typeof STAGES)[number];

/** Реплика: просто текст или текст с ограничением по этапу знакомства / по находке */
export type Line = string | { t: string; min?: Stage; max?: Stage; need?: string };
export interface Choice {
	label: string;
	reply?: string;
}
export interface Topic {
	t: string;
	/** к какому событию тема: флаг (cut:<место>, place:<место>, drive:all…), art:<id> или ach:<id>. Без on — не звучит */
	on?: string;
	min?: Stage;
	max?: Stage;
	need?: string;
	choices?: Choice[];
}
export interface Suggest {
	t: string;
	go: string;
	later: string;
	gone: string;
}
export interface BootLine {
	kind: 'ok' | 'warn' | 'sys' | 'prompt';
	t: string;
}
export interface Question {
	q: string;
	a: string[];
	ok: number;
	why: string;
}

export const intro = introJson as typeof introJson & { boot: BootLine[] };
export const quiz = quizJson as Omit<typeof quizJson, 'questions' | 'results'> & { questions: Question[]; results: Record<string, string[]> };

interface Reactions {
	achievements: Record<string, Line[]>;
	artifacts: Record<string, Line[]>;
	tapes: Record<string, Line[]>;
	events: Record<string, Line[]>;
	revisit: Line[];
	return: Line[];
	idle: Line[];
	stage: Partial<Record<Stage, Line[]>>;
}
export const reactions = reactionsJson as unknown as Reactions;
export const topics = talkJson.topics as Topic[];
export const suggests = talkJson.suggest as Record<string, Suggest>;
export const restReply = talkJson.restReply;

export const lineText = (l: Line) => (typeof l === 'string' ? l : l.t);

/** Всё, что пишет jarvito, — строчными (правило персонажа), подстановки {name}, {count}… */
export function fmt(text: string, vars: Record<string, string | number> = {}): string {
	return text.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '')).toLowerCase();
}
