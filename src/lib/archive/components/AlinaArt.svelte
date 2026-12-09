<!--
	АЛИНА — рисунок «как обложка старой криминальной игры» (плоские цвета, жёсткие тени), нарисован по фото автора
	(образцы — content/media/alina/, в git не идут): прямые русые волосы до плеч на пробор, чёрные очки-клабмастеры
	с золотой оправой, чёрная кожанка поверх белой футболки, надутые губы. Рядом — её тёмная киа.
	crop='full' — сцена целиком (закат, улица, машина); crop='head' — только лицо (портрет у реплик в поездке).
-->
<script lang="ts">
	let { crop = 'full' }: { crop?: 'full' | 'head' } = $props();
	const vb = $derived(crop === 'head' ? '289 56 62 62' : '0 0 400 300');
</script>

<svg viewBox={vb} aria-hidden="true" class="al-art">
	<defs>
		<linearGradient id="alx-sky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#3a1f5c" />
			<stop offset="0.55" stop-color="#ff6f5e" />
			<stop offset="1" stop-color="#ffc27a" />
		</linearGradient>
		<linearGradient id="alx-glass" x1="0" y1="0" x2="1" y2="1">
			<stop offset="0" stop-color="#2a3a52" />
			<stop offset="0.5" stop-color="#0b0f16" />
			<stop offset="1" stop-color="#1c2638" />
		</linearGradient>
	</defs>

	{#if crop === 'full'}
		<!-- закат над городом: дома-силуэты и пальмы -->
		<rect width="400" height="300" fill="url(#alx-sky)" />
		<circle cx="250" cy="150" r="54" fill="#ffd98a" opacity="0.9" />
		<g fill="#2a1838">
			<rect x="0" y="120" width="60" height="150" />
			<rect x="60" y="150" width="44" height="120" />
			<rect x="104" y="132" width="52" height="140" />
			<rect x="300" y="138" width="40" height="130" />
			<rect x="340" y="110" width="60" height="160" />
		</g>
		<g fill="#ffd36b" opacity="0.55">
			<rect x="10" y="132" width="6" height="8" /><rect x="30" y="150" width="6" height="8" /><rect x="116" y="146" width="6" height="8" />
			<rect x="350" y="124" width="6" height="8" /><rect x="372" y="150" width="6" height="8" /><rect x="80" y="166" width="6" height="8" />
		</g>
		<g stroke="#1a0f24" stroke-width="3" fill="#1a0f24">
			<path d="M180 262 Q184 200 176 150" fill="none" />
			<path d="M176 150 q-26 -6 -40 12 q20 -6 40 -12 q-10 -22 -34 -26 q22 10 34 26 q18 -20 40 -16 q-24 4 -40 16 q30 -2 38 18 q-18 -12 -38 -18z" />
			<path d="M276 262 Q272 214 282 176" fill="none" />
			<path d="M282 176 q-22 -4 -32 10 q16 -4 32 -10 q-6 -18 -26 -22 q18 8 26 22 q14 -16 32 -12 q-20 4 -32 12 q24 0 30 16 q-14 -10 -30 -16z" />
		</g>
		<!-- асфальт -->
		<rect y="262" width="400" height="38" fill="#1c1626" />
		<rect y="262" width="400" height="3" fill="#3a2f48" />

		<!-- тёмная киа-хэтчбек, вид сбоку -->
		<ellipse cx="146" cy="270" rx="122" ry="7" fill="#000" opacity="0.5" />
		<path d="M24 256 L26 232 Q32 216 66 212 L108 209 L140 184 Q150 177 172 177 L222 179 Q242 181 252 204 L260 216 Q266 224 266 242 L266 256 Z" fill="#1d2028" />
		<path d="M26 238 Q140 232 266 236" stroke="#4a5262" stroke-width="2" fill="none" />
		<path d="M66 214 L108 211 L140 186" stroke="#5a6372" stroke-width="1.5" fill="none" />
		<path d="M116 209 L144 187 Q150 183 168 183 L192 183 L192 209 Z" fill="url(#alx-glass)" />
		<path d="M198 183 L220 185 Q234 189 244 207 L198 209 Z" fill="url(#alx-glass)" />
		<path d="M130 205 L150 188" stroke="#7fa6d8" stroke-width="2" opacity="0.5" />
		<path d="M26 232 L44 228 L42 236 L27 238 Z" fill="#fff3c8" />
		<path d="M259 216 L266 218 L266 230 L259 228 Z" fill="#d8202a" />
		<rect x="186" y="218" width="12" height="3" fill="#5a6372" />
		{#each [80, 222] as wx (wx)}
			<circle cx={wx} cy="256" r="19" fill="#0c0c0c" />
			<circle cx={wx} cy="256" r="11" fill="#a8adb4" />
			<circle cx={wx} cy="256" r="4" fill="#3a3d42" />
			<path d="M{wx} 245 V267 M{wx - 11} 256 H{wx + 11}" stroke="#5a5f66" stroke-width="2" />
		{/each}
	{/if}

	<!-- АЛИНА: голова в точке (320,84), масштаб 0.85 -->
	<g transform="translate(320 84) scale(0.85)">
		{#if crop === 'full'}
			<!-- ноги: чёрные джинсы, белые кроссовки -->
			<path d="M-30 150 L-26 226 L-12 226 L-3 162 L3 162 L12 226 L26 226 L30 150 Z" fill="#101014" />
			<path d="M-14 160 L-20 224" stroke="#26262c" stroke-width="2" />
			<ellipse cx="-19" cy="229" rx="12" ry="5" fill="#f2f0ea" />
			<ellipse cx="19" cy="229" rx="12" ry="5" fill="#f2f0ea" />
		{/if}
		<!-- волосы сзади -->
		<path d="M-21 -14 C-25 -31 25 -31 21 -14 L25 36 C10 42 -10 42 -25 36 Z" fill="#4a2f1c" />
		<!-- шея -->
		<rect x="-6.5" y="14" width="13" height="20" fill="#d9a482" />
		<!-- кожанка поверх белой футболки -->
		<path d="M-42 40 C-32 26 32 26 42 40 L48 152 L-48 152 Z" fill="#141416" />
		<path d="M-12 28 L12 28 L9 152 L-9 152 Z" fill="#f0ede6" />
		<path d="M-12 28 C-6 35 6 35 12 28" stroke="#d8d4ca" stroke-width="2" fill="none" />
		<path d="M-13 29 L-21 70 L-10 152 M13 29 L21 70 L10 152" stroke="#3c3c42" stroke-width="2.5" fill="none" />
		<path d="M-40 44 C-30 36 -20 34 -13 34 M40 44 C30 36 20 34 13 34" stroke="#55555e" stroke-width="2" fill="none" />
		<!-- рукава и кисти -->
		<path d="M-42 44 L-52 124 L-40 128 L-30 62 Z" fill="#1c1c20" />
		<path d="M42 44 L52 124 L40 128 L30 62 Z" fill="#1c1c20" />
		<path d="M-47 60 L-50 118 M47 60 L50 118" stroke="#3c3c42" stroke-width="1.5" />
		<ellipse cx="-46" cy="132" rx="6" ry="8" fill="#e2ad8a" />
		<ellipse cx="46" cy="132" rx="6" ry="8" fill="#e2ad8a" />
		<!-- лицо: светлая сторона и тень -->
		<path d="M-16.5 -4 C-16.5 -18 16.5 -18 16.5 -4 C16.5 8 11 18 0 19.5 C-11 18 -16.5 8 -16.5 -4 Z" fill="#ecba96" />
		<path d="M7 -15 C17 -8 17 8 6 18.5 C12 7 12 -6 7 -15 Z" fill="#d49d7a" />
		<path d="M-13 9 C-9 17 -3 20 2 20" stroke="#d49d7a" stroke-width="1.5" fill="none" />
		<!-- макушка и пробор -->
		<path d="M-18 -8 C-18 -26 18 -26 18 -8 C11 -18 -11 -18 -18 -8 Z" fill="#5e3c22" />
		<path d="M1 -22 L-1 -14" stroke="#3a2414" stroke-width="1" />
		<!-- пряди по бокам лица, до плеч -->
		<path d="M0 -20 C-14 -22 -22 -10 -21 6 C-21 20 -22 30 -25 37 L-18 37 C-17 26 -16 14 -16 2 C-15 -10 -9 -17 0 -20 Z" fill="#5e3c22" />
		<path d="M1 -20 C15 -22 22 -10 21 6 C21 20 22 30 25 37 L18 37 C17 26 16 14 16 2 C15 -10 9 -17 1 -20 Z" fill="#5e3c22" />
		<path d="M-6 -19 C-15 -12 -18 10 -20 34 M7 -19 C15 -10 18 12 20 34 M-10 -16 C-18 -4 -19 18 -23 35" stroke="#8a5c38" stroke-width="1" fill="none" />
		<!-- очки-клабмастеры: толстая чёрная бровь, тонкая золотая оправа снизу -->
		<path d="M-15.5 -4 L-2 -4 L-2 1 C-3 6.5 -13 7 -15 1.5 Z" fill="#15191c" />
		<path d="M15.5 -4 L2 -4 L2 1 C3 6.5 13 7 15 1.5 Z" fill="#15191c" />
		<path d="M-17 -6.5 L-1 -6 L-1 -2.5 L-16.5 -1 Z M17 -6.5 L1 -6 L1 -2.5 L16.5 -1 Z" fill="#0a0a0a" />
		<path d="M-15 1.5 C-13 7 -3 6.5 -2 1 M15 1.5 C13 7 3 6.5 2 1 M-1.5 -3 L1.5 -3" stroke="#c9a34a" stroke-width="0.9" fill="none" />
		<path d="M-17 -4.5 L-20 -3.5 M17 -4.5 L20 -3.5" stroke="#0a0a0a" stroke-width="1.4" />
		<path d="M-12 -2 L-7 -3 M5 -2 L10 -3" stroke="#ffffff" stroke-width="0.8" opacity="0.55" />
		<!-- нос и надутые губы -->
		<path d="M1 3 C2.5 7 1.5 9 -1 9" stroke="#c08060" stroke-width="0.9" fill="none" />
		<ellipse cx="0" cy="13.2" rx="4.8" ry="2.3" fill="#c97a6e" />
		<path d="M-4.6 12.8 C-2 11.6 2 11.6 4.6 12.8" stroke="#9c5a50" stroke-width="0.8" fill="none" />
	</g>
</svg>

<style>
	.al-art {
		display: block;
		width: 100%;
		height: 100%;
	}
</style>
