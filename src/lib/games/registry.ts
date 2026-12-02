/**
 * РЕЕСТР МИНИ-ИГР.
 * Каждая игра загружается ТОЛЬКО когда её открывают (import внутри функции),
 * поэтому тяжёлые игры не замедляют остальной сайт.
 *
 * Как добавить игру:
 *   1) создать папку src/lib/games/<id>/ с компонентом
 *   2) добавить строку сюда
 *   3) описать игру в content/games/games.json
 */
import type { Component } from 'svelte';
import data from '#content/games/games.json';
import type { GameMeta, GameProps } from './types';

type Loader = () => Promise<{ default: Component<GameProps> }>;

export const gameLoaders: Record<string, Loader> = {
	'memory-match': () => import('./memory-match/MemoryMatch.svelte')
};

export const gamesMeta: GameMeta[] = data.games;

export function getGameMeta(id: string): GameMeta | undefined {
	return gamesMeta.find((g) => g.id === id);
}
