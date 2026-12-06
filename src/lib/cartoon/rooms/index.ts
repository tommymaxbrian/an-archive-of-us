/**
 * Комнаты (фоны) мультсцен. Каждая — Svelte-компонент с layer="back" (за персонажами)
 * и layer="front" (перед ними). Новая комната: файл в этой папке + строка здесь + "room" в JSON сцены.
 */
import type { Component } from 'svelte';
import PartyRoom from './PartyRoom.svelte';
import BeachRoom from './BeachRoom.svelte';
import BarRoom from './BarRoom.svelte';
import StreetRoom from './StreetRoom.svelte';

export const rooms: Record<string, Component<{ layer: 'back' | 'front' }>> = {
	party: PartyRoom,
	beach: BeachRoom,
	bar: BarRoom,
	street: StreetRoom
};
