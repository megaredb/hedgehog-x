<script lang="ts">
	import BoardSection from '../parts/BoardSection.svelte';
	import type { BoardProvenance } from '../parts/board-visibility.svelte';
	import Specimen from '../parts/Specimen.svelte';
	import StateCell from '../parts/StateCell.svelte';
	import ChannelCell from './entity-parts/ChannelCell.svelte';
	import EntityCard from './entity-parts/EntityCard.svelte';
	import UserCell from './entity-parts/UserCell.svelte';

	type EntityKey =
		| 'book'
		| 'volume'
		| 'chapter'
		| 'donor'
		| 'channel'
		| 'benefit'
		| 'listening'
		| 'user'
		| 'error'
		| 'moment';

	interface EntitySpec {
		index: string;
		key: EntityKey;
		name: string;
		domain: string;
		desc: string;
		file: string;
		note: string;
	}

	const states = [
		'default',
		'hover',
		'pressed',
		'selected',
		'loading',
		'warning',
		'error',
		'disabled'
	] as const;

	const entities: EntitySpec[] = [
		{
			index: '01',
			key: 'book',
			name: 'Книга',
			domain: 'Book',
			desc: 'обложка 16:9, описание, тома и главы',
			file: 'src/lib/features/volume/ui/BooksPage.svelte',
			note: 'книга rounded-2xl · том ниже rounded-xl'
		},
		{
			index: '02',
			key: 'volume',
			name: 'Том',
			domain: 'Volume',
			desc: 'обложка 3:4, номер, главы и длительность',
			file: 'src/lib/features/volume/ui/BookPage.svelte',
			note: 'grid: rounded-xl'
		},
		{
			index: '03',
			key: 'chapter',
			name: 'Глава',
			domain: 'Chapter',
			desc: 'play, номер, название, прогресс и время',
			file: 'src/lib/widgets/volume-chapters-tab/VolumeChaptersTab.svelte',
			note: 'прогресс: заливка строки + Progress h-1.5'
		},
		{
			index: '04',
			key: 'donor',
			name: 'Донатер',
			domain: 'Donor',
			desc: 'аватар с Premium, ранг, число донатов, сумма',
			file: 'src/lib/features/subscription/ui/DonorsPage.svelte',
			note: 'сумма — Badge secondary font-mono; скрытая — Lock'
		},
		{
			index: '05',
			key: 'channel',
			name: 'Канал',
			domain: 'Broadcast',
			desc: 'живой BroadcastCard: эфир, программа, программа эфира',
			file: 'src/lib/features/broadcasts/ui/BroadcastCard.svelte',
			note: 'tone-палитра red / warning / border — не статусные Badge'
		},
		{
			index: '06',
			key: 'benefit',
			name: 'Бонус подписки',
			domain: 'CommunityBenefit',
			desc: 'иконка, заголовок, описание из CommunityPage',
			file: 'src/lib/features/about/ui/CommunityPage.svelte',
			note: 'цвета бонусов заданы объектом, не токенами статусов'
		},
		{
			index: '07',
			key: 'listening',
			name: 'Сессия прослушивания',
			domain: 'ListeningSession',
			desc: 'глава, книга/том, прогресс и время сессии',
			file: 'src/lib/features/bookmarks/ui/HistoryPage.svelte',
			note: 'completed — success; прогресс — primary'
		},
		{
			index: '08',
			key: 'user',
			name: 'Пользователь',
			domain: 'User',
			desc: 'живой PersonCard: аватар, роль подписки, активность',
			file: 'src/lib/features/about/ui/PersonCard.svelte',
			note: 'hover:-translate-y-1 (0.5 у каталога), p-6'
		},
		{
			index: '09',
			key: 'error',
			name: 'Лог ошибки',
			domain: 'ErrorLog',
			desc: 'источник, статус, метод, кратность, маршрут',
			file: 'src/lib/features/admin/ui/errors/AdminErrorsPage.svelte',
			note: 'server — destructive, media — rose-500: две красные шкалы'
		},
		{
			index: '10',
			key: 'moment',
			name: 'Модерация таймкода',
			domain: 'MomentSubmission',
			desc: 'глава, автор, фрагмент и действия Одобрить/Отклонить',
			file: 'src/lib/features/admin/ui/moments/AdminMomentsPage.svelte',
			note: 'статус «На проверке» — Badge secondary'
		}
	];

	// Канал и пользователь — живые production-компоненты (BroadcastCard / PersonCard):
	// default — реальный рендер, hover — реальное CSS-состояние через data-force.
	// Остальные сущности — board-локальные карточки-композиции (EntityCard): любой их
	// «state» придуман для доски, поэтому mock, а не real/forced.
	function stateProvenance(entityKey: EntityKey, state: string): BoardProvenance {
		if (entityKey === 'channel' || entityKey === 'user') {
			if (state === 'default') return 'real';
			if (state === 'hover') return 'forced';
		}
		return 'mock';
	}

	function specimenProvenance(entityKey: EntityKey): BoardProvenance {
		return entityKey === 'channel' || entityKey === 'user' ? 'real' : 'mock';
	}
</script>

<BoardSection
	id="level-entities"
	index="02"
	title="entities — доменные сущности"
	subtitle="10 сущностей каталога, трансляций, подписки и админки × 8 состояний. Карточки собраны из настоящих Card, Button, Badge, UserAvatar, Progress и Skeleton; канал и пользователь — живые BroadcastCard и PersonCard."
>
	<div class="ub-entities-legend">
		<p class="ub-small">
			Порядок состояний: default → hover → pressed → selected → loading → warning → error →
			disabled. Живые production-компоненты — только «Канал» (BroadcastCard) и «Пользователь»
			(PersonCard): у них real — default, forced — hover. Остальные карточки — board-локальные
			композиции EntityCard из настоящих Card/Button/Badge/…: их loading — Skeleton, warning/error —
			баннер поверх, disabled — aria-disabled + inert + opacity, а hover/pressed/selected — общий
			<code>data-force</code> оверлей; всё это mock, потому что композиция придумана для доски.
		</p>
	</div>

	{#each entities as entity (entity.key)}
		<Specimen file={entity.file} note={entity.note} provenance={specimenProvenance(entity.key)}>
			<div class="ub-entity-heading">
				<span class="ub-entity-index">{entity.index}</span>
				<h3 class="ub-entity-name">{entity.name}</h3>
				<code class="ub-entity-kind">{entity.domain}</code>
				<span class="ub-entity-desc">{entity.desc}</span>
			</div>
			<div class="ub-state-grid">
				{#each states as state (state)}
					<StateCell {state} provenance={stateProvenance(entity.key, state)}>
						{#if entity.key === 'channel'}
							<ChannelCell {state} />
						{:else if entity.key === 'user'}
							<UserCell {state} />
						{:else}
							<EntityCard kind={entity.key} {state} />
						{/if}
					</StateCell>
				{/each}
			</div>
		</Specimen>
	{/each}
</BoardSection>

<style>
	.ub-entities-legend {
		max-width: 118ch;
	}
	.ub-entity-heading {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 6px 12px;
		margin-bottom: 14px;
	}
	.ub-entity-index {
		font: 700 10px/1 var(--ub-mono);
		letter-spacing: 0.12em;
		color: var(--muted-foreground);
	}
	.ub-entity-name {
		font-size: 17px;
		font-weight: 750;
		line-height: 1.1;
		letter-spacing: -0.02em;
	}
	.ub-entity-kind {
		font: 600 10px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
		border: 1px solid var(--border);
		border-radius: 4px;
		padding: 1px 5px;
	}
	.ub-entity-desc {
		font-size: 12px;
		color: var(--muted-foreground);
	}
</style>
