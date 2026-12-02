/**
 * Типы пасхалок. Сами пасхалки описываются в content/easter-eggs/eggs.json.
 */

/** УСЛОВИЯ (как найти секрет) */
export type Trigger =
	/** Набрать слово на клавиатуре в любом месте сайта */
	| { type: 'word'; word: string }
	/** Нажать последовательность клавиш (имена клавиш как в KeyboardEvent.key) */
	| { type: 'key-combo'; keys: string[] }
	/** Нажать на объект N раз за отведённое время */
	| { type: 'click-sequence'; target: string; count: number; withinMs?: number }
	/** Найти и нажать скрытый объект (компонент <Secret id="…">) */
	| { type: 'hidden-object'; target: string }
	/** Ввести код в кодовом замке (компонент <CodeLock target="…">) */
	| { type: 'code'; target: string; code: string }
	/** Найти все перечисленные пасхалки */
	| { type: 'collect-all'; eggs: string[] }
	/** Запускается из кода главы или игры: eggs.trigger('id') */
	| { type: 'manual' };

/** НАГРАДЫ (что произойдёт) */
export type Reward =
	| { type: 'message'; text: string; sound?: string }
	| { type: 'collectible'; item: string; text?: string; sound?: string }
	| { type: 'unlock-chapter'; chapter: string; text?: string; sound?: string }
	| { type: 'secret-page'; path: string; text?: string; sound?: string }
	| { type: 'achievement'; text?: string; sound?: string };

export interface EasterEgg {
	id: string;
	title: string;
	trigger: Trigger;
	reward: Reward;
	/** Можно ли найти повторно (по умолчанию — нет) */
	repeatable?: boolean;
}

export interface EggProgress {
	/** id найденной пасхалки → когда найдена (мс) */
	found: Record<string, number>;
	/** собранные предметы */
	items: string[];
	/** открытые скрытые главы */
	unlockedChapters: string[];
}
