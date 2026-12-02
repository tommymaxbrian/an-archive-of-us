/**
 * Контракт мини-игры. Каждая игра — отдельная папка в src/lib/games/<id>/
 * с главным компонентом. Игра получает эти props и сообщает о результате.
 */
export interface GameProps {
	/** Вызвать, когда игра пройдена. Можно передать очки. */
	onComplete?: (result: { score?: number }) => void;
	/** Вызвать, если игрок закрыл игру */
	onExit?: () => void;
}

export interface GameMeta {
	id: string;
	title: string;
	description: string;
	chapter?: string;
}
