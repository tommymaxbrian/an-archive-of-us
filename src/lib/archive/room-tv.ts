/**
 * ТЕЛЕВИЗОР В ПАНОРАМЕ КОМНАТЫ. Сама панорама — чужая готовая страница (1:1, файлы не меняем),
 * поэтому выбор «плойка / телек» добавляем снаружи: когда открывается карточка метки «телевизор»,
 * дописываем в неё две кнопки в стиле панорамы. Нажатие сообщает архиву, какое окно открыть.
 */
import room from '#content/archive/room.json';

export type RoomApp = 'tv' | 'ps';

const CSS = `
.aaou-pick{display:flex;gap:8px;padding:0 12px 12px;pointer-events:auto;flex-wrap:wrap}
.aaou-pick button{flex:1;min-height:44px;padding:8px 10px;background:transparent;color:var(--acc);
  border:1px solid var(--acc);border-radius:2px;font:600 12px/1.2 var(--mono);letter-spacing:.06em;
  text-transform:lowercase;cursor:pointer}
.aaou-pick button:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
@media (hover:hover){.aaou-pick button:hover{background:var(--acc);color:var(--acc-ink)}}
`;

/** Подключить выбор к странице панорамы; вернуть функцию уборки. onSpot — открыта любая метка (её заголовок): для артефактов вроде черепа */
export function hookTv(doc: Document, pick: (app: RoomApp) => void, onSpot?: (title: string) => void): () => void {
	const card = doc.getElementById('card');
	if (!card) return () => {};
	const style = doc.createElement('style');
	style.textContent = CSS;
	doc.head.append(style);

	const add = () => {
		// карточка пересобирается целиком при каждом открытии — проверяем, чья она, и есть ли уже кнопки
		if (card.hidden) return;
		const title = card.querySelector('h2')?.textContent ?? '';
		if (title) onSpot?.(title);
		if (card.querySelector('.aaou-pick') || title !== room.spot) return;
		const box = doc.createElement('div');
		box.className = 'aaou-pick';
		for (const id of ['ps', 'tv'] as const) {
			const b = doc.createElement('button');
			b.type = 'button';
			b.dataset.room = id;
			b.textContent = room.choice[id];
			b.addEventListener('click', (e) => {
				e.stopPropagation();
				pick(id);
			});
			box.append(b);
		}
		// перед подвалом карточки
		const ft = card.querySelector('.ft');
		if (ft) card.insertBefore(box, ft);
		else card.append(box);
	};
	const mo = new MutationObserver(add);
	mo.observe(card, { childList: true, attributes: true, attributeFilter: ['hidden'] });
	add();
	return () => {
		mo.disconnect();
		style.remove();
	};
}
