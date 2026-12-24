<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { BlurhashImage, ListFilterBar, UserAvatar } from '$lib/shared/ui/common';
	import { PaginationBar } from '$lib/shared/ui/pagination';
	import { BaseModal, ConfirmModal, ValueChangeOverlay } from '$lib/shared/ui/overlay';
	import { Button } from '$lib/shared/ui/button';

	const noop = () => {};

	const DEMO_BLURHASH = 'LEHV6nWB2yk8pyo0adR*.7kCMdnj';
	// data:-URL не попадает в отчёт о недоступном медиа и не ходит в сеть.
	const DEMO_BROKEN_IMAGE = 'data:image/png;base64,broken';

	const filterSourceOptions = [
		{ value: 'all', label: 'Все источники' },
		{ value: 'telegram', label: 'Telegram' },
		{ value: 'discord', label: 'Discord' }
	];
	const filterSortOptions = [
		{ value: 'new', label: 'Сначала новые' },
		{ value: 'old', label: 'Сначала старые' },
		{ value: 'amount', label: 'По сумме' }
	];

	let filterSearch = $state('');
	let filterPeriod = $state('all');
	let filterSource = $state('all');
	let filterSort = $state('new');

	let activeFilterSearch = $state('север');
	let activeFilterPeriod = $state('30');
	let activeFilterSource = $state('telegram');
	let activeFilterSort = $state('old');

	let paginationPage = $state(2);
	let compactPaginationPage = $state(8);
	let emptyPaginationPage = $state(1);

	let changeValues = $state<number[]>([120, 45]);
	let quietValues = $state<number[]>([7, 3]);

	function bumpChangeValue() {
		changeValues = [changeValues[0], changeValues[1] + 1];
	}
</script>

<Specimen
	file="src/lib/shared/ui/overlay/BaseModal.svelte + ConfirmModal.svelte"
	provenance="real"
	note="w32 shared-common: ConfirmModal теперь композиция BaseModal с общими modal-chrome классами; closeDisabled блокирует Escape/клик снаружи и скрывает крестик, пока идёт подтверждение. demo-props: заголовки и тексты — mock, onConfirm/onCancel/onClose — no-op; диалоги открыты inline (modal=false, portalProps disabled)."
>
	<div class="ub-state-grid">
		<StateCell state="BaseModal · заголовок, тело, футер" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--compact">
				<BaseModal
					open={true}
					modal={false}
					portalProps={{ disabled: true }}
					title="Параметры главы"
					description="Заголовок, описание и действия — слоты BaseModal."
				>
					<p class="text-sm">Содержимое диалога передаётся сниппетом, как в реальных формах.</p>
					{#snippet footer()}
						<Button variant="outline">Отмена</Button>
						<Button>Сохранить</Button>
					{/snippet}
				</BaseModal>
			</div>
		</StateCell>
		<StateCell state="ConfirmModal · destructive" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--compact">
				<ConfirmModal
					open={true}
					modal={false}
					portalProps={{ disabled: true }}
					title="Удалить закладку?"
					description="Закладка будет удалена с этого устройства. Отменить действие не получится."
					confirmLabel="Удалить"
					destructive={true}
					onConfirm={noop}
					onCancel={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="ConfirmModal · подтверждение в процессе" provenance="real">
			<div class="ub-inline-modal ub-inline-modal--compact">
				<ConfirmModal
					open={true}
					modal={false}
					portalProps={{ disabled: true }}
					title="Удалить закладку?"
					description="Пока операция выполняется, диалог нельзя закрыть."
					confirmLabel="Удалить"
					destructive={true}
					confirming={true}
					onConfirm={noop}
					onCancel={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/overlay/ValueChangeOverlay.svelte + value-change.ts"
	provenance="real"
	note="w32 shared-common: findChangedValue вынесен в value-change.ts (unit-тесты), таймер скрытия — 700 мс. demo-props: supervisedValues — mock-последовательности; нажмите «+1», чтобы изменить значение и увидеть overlay на 700 мс."
>
	<div class="ub-state-grid">
		<StateCell state="покой · значение не менялось" provenance="real">
			<div
				class="relative flex h-36 w-[360px] max-w-full items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted/30"
			>
				<span class="text-sm text-muted-foreground">
					Текущее значение: <span class="font-mono font-semibold">{quietValues[1]} ₽</span>
				</span>
				<ValueChangeOverlay supervisedValues={quietValues} />
			</div>
		</StateCell>
		<StateCell state="изменение · нажмите «+1»" provenance="real">
			<div
				class="relative flex h-36 w-[360px] max-w-full items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted/30"
			>
				<span class="text-sm text-muted-foreground">
					Текущее значение: <span class="font-mono font-semibold">{changeValues[1]} ₽</span>
				</span>
				<Button
					class="absolute right-3 bottom-3"
					size="sm"
					variant="outline"
					onclick={bumpChangeValue}
				>
					+1
				</Button>
				<ValueChangeOverlay supervisedValues={changeValues} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/common/ListFilterBar.svelte + filter-bar.ts"
	provenance="real"
	note="w32 shared-common: поля-селекты и чипы рендерятся из массивов; активные чипы и признак фильтра — чистые getActiveFilterChips/hasActiveListFilters. demo-props: source/sort-опции, счётчики 12/12 и 3/12, начальные значения — mock; поля связаны локальным state, чипы и «Сбросить всё» рабочие."
>
	<div class="ub-state-grid">
		<StateCell state="по умолчанию · фильтры не активны" provenance="real">
			<div class="w-[680px] max-w-full">
				<ListFilterBar
					bind:search={filterSearch}
					bind:period={filterPeriod}
					bind:source={filterSource}
					bind:sort={filterSort}
					sourceOptions={filterSourceOptions}
					sortOptions={filterSortOptions}
					resultCount={12}
					totalCount={12}
				/>
			</div>
		</StateCell>
		<StateCell state="активный период и источник · чипы" provenance="real">
			<div class="w-[680px] max-w-full">
				<ListFilterBar
					bind:search={activeFilterSearch}
					bind:period={activeFilterPeriod}
					bind:source={activeFilterSource}
					bind:sort={activeFilterSort}
					sourceOptions={filterSourceOptions}
					sortOptions={filterSortOptions}
					resultCount={3}
					totalCount={12}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/pagination/PaginationBar.svelte"
	provenance="real"
	note="w32 shared-common: PaginationBar на существующих чистых хелперах; исправлен siblingCount=0 (раньше подменялся на 1) и добавлен тест. demo-props: totalItems/pageSize/страницы — mock; клики меняют локальный page."
>
	<div class="ub-state-grid">
		<StateCell state="45 элементов · страница 2 из 5" provenance="real">
			<div class="w-[720px] max-w-full">
				<PaginationBar totalItems={45} bind:page={paginationPage} pageSize={10} />
			</div>
		</StateCell>
		<StateCell state="счётчик скрыт · siblingCount 0" provenance="real">
			<div class="w-[720px] max-w-full">
				<PaginationBar
					totalItems={340}
					bind:page={compactPaginationPage}
					pageSize={20}
					siblingCount={0}
					showItemCount={false}
				/>
			</div>
		</StateCell>
		<StateCell state="пусто · 0 элементов" provenance="real">
			<div class="w-[720px] max-w-full">
				<PaginationBar totalItems={0} bind:page={emptyPaginationPage} pageSize={10} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/common/BlurhashImage.svelte + image-fallback.ts"
	provenance="real"
	note="w32 shared-common: перебор зеркал и флаг отказа вынесены в image-fallback.ts (unit-тесты). demo-props: blurhash — публичный пример, битый src — data:-заглушка (не шлёт отчёт), обложка — реальный /img/overlord.webp."
>
	<div class="ub-state-grid">
		<StateCell state="загружено · обложка" provenance="real">
			<BlurhashImage
				src="/img/overlord.webp"
				alt="Обложка «Overlord»"
				blurhash={DEMO_BLURHASH}
				class="size-40 rounded-xl"
			/>
		</StateCell>
		<StateCell state="нет src · только blurhash" provenance="real">
			<BlurhashImage src={null} alt="" blurhash={DEMO_BLURHASH} class="size-40 rounded-xl" />
		</StateCell>
		<StateCell state="все зеркала недоступны · blurhash остаётся" provenance="real">
			<BlurhashImage
				src={DEMO_BROKEN_IMAGE}
				alt="Недоступная обложка"
				blurhash={DEMO_BLURHASH}
				class="size-40 rounded-xl"
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/common/UserAvatar.svelte + avatar-metrics.ts"
	provenance="real"
	note="w32 shared-common: размеры/бейдж/шрифт вынесены в getAvatarMetrics (unit-тесты). demo-props: имя и изображение — mock, для фото взят реальный /img/overlord.webp; размеры 40/56/80."
>
	<div class="ub-state-grid">
		<StateCell state="фото · 40px" provenance="real">
			<UserAvatar src="/img/overlord.webp" name="Анна" size={40} />
		</StateCell>
		<StateCell state="без фото · инициал · 56px" provenance="real">
			<UserAvatar name="Анна Каренина" size={56} />
		</StateCell>
		<StateCell state="premium · 80px" provenance="real">
			<UserAvatar name="Анна" premium size={80} />
		</StateCell>
	</div>
</Specimen>
