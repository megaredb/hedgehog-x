<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import {
		VolumeCompletionStatusCard,
		VolumeHeaderActions,
		VolumeHeaderCover,
		VolumeHeaderStats,
		VolumeHeaderSummary
	} from '$lib/features/volume/ui/header-parts';
	import type { OfflineVolume } from '$lib/features/offline-db';

	const MB = 1024 * 1024;
	const noop = () => {};

	// Demo props: the volume payload and numeric statistics are preview fixtures.
	const demoVolume: OfflineVolume = {
		id: 'volume-header-demo-volume',
		bookId: 'volume-header-demo-book',
		volumeNumber: 2,
		sortOrder: 2,
		displayLabel: 'Том 2',
		badgeLabel: 'Том 2',
		title: 'Эхо северных лесов',
		description:
			'Продолжение истории: зима, старый тракт и голоса, которые не стоит слушать в темноте.',
		coverUrl: '/logo.webp',
		blurhash: null,
		status: 'ongoing',
		published: true,
		likesCount: 128
	};

	const completedVolume: OfflineVolume = {
		...demoVolume,
		id: 'volume-header-demo-volume-completed',
		volumeNumber: 3,
		displayLabel: 'Том 3',
		badgeLabel: null,
		title: 'Тишина за рекой',
		description: 'Заключительный том: то, что осталось за порогом.',
		status: 'completed'
	};

	const statProps = {
		chaptersCount: 12,
		totalDurationSeconds: 24_000,
		listenedPercent: 42,
		totalLikes: 1245,
		totalListenedSeconds: 12_240,
		sizeBytes: 512 * MB
	};
</script>

<Specimen
	file="src/lib/features/volume/ui/header-parts/VolumeHeaderCover.svelte"
	provenance="real"
	note="w20 volume-header: VolumeHeaderCover — обложка 2:3, hover-zoom, playing-аура и бейдж; mock props: volume=/logo.webp, isLoading/isPlaying/onZoom"
>
	<div class="ub-state-grid">
		<StateCell state="cover · ongoing" provenance="real">
			<div class="w-[260px] max-w-full">
				<VolumeHeaderCover volume={demoVolume} isLoading={false} isPlaying={false} onZoom={noop} />
			</div>
		</StateCell>
		<StateCell state="cover · playing" provenance="real">
			<div class="w-[260px] max-w-full">
				<VolumeHeaderCover volume={demoVolume} isLoading={false} isPlaying={true} onZoom={noop} />
			</div>
		</StateCell>
		<StateCell state="cover · loading" provenance="real">
			<div class="w-[260px] max-w-full">
				<VolumeHeaderCover volume={undefined} isLoading={true} isPlaying={false} onZoom={noop} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/header-parts/VolumeHeaderSummary.svelte"
	provenance="real"
	note="w20 volume-header: VolumeHeaderSummary — бейджи статуса, заголовок и описание; mock props: demoVolume/completedVolume, volume=undefined для loading-заголовка"
>
	<div class="ub-state-grid">
		<StateCell state="summary · ongoing · бейдж тома" provenance="real">
			<div class="w-[620px] max-w-full">
				<VolumeHeaderSummary volume={demoVolume} />
			</div>
		</StateCell>
		<StateCell state="summary · completed · без бейджа" provenance="real">
			<div class="w-[620px] max-w-full">
				<VolumeHeaderSummary volume={completedVolume} />
			</div>
		</StateCell>
		<StateCell state="summary · volume undefined · loading title" provenance="real">
			<div class="w-[620px] max-w-full">
				<VolumeHeaderSummary volume={undefined} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/header-parts/VolumeHeaderStats.svelte"
	provenance="real"
	note="w20 volume-header: VolumeHeaderStats — чипы глав/длительности/процента/размера и переключатели лайков и времени; mock props: 12 глав, 1 245 лайков, 3,4 ч, 512 МБ, statsLoaded"
>
	<div class="ub-state-grid">
		<StateCell state="stats · loaded · компактные числа" provenance="real">
			<div class="w-[680px] max-w-full">
				<VolumeHeaderStats {...statProps} statsLoaded={true} />
			</div>
		</StateCell>
		<StateCell state="stats · not loaded · прочерки" provenance="real">
			<div class="w-[680px] max-w-full">
				<VolumeHeaderStats {...statProps} statsLoaded={false} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/header-parts/VolumeHeaderActions.svelte"
	provenance="real"
	note="w20 volume-header: VolumeHeaderActions — скачать / управлять версиями / удалить + поделиться; mock props: isFullyDownloaded, versionCount, размер 512 МБ, callbacks no-op"
>
	<div class="ub-state-grid">
		<StateCell state="actions · download · 512 МБ" provenance="real">
			<div class="w-[620px] max-w-full">
				<VolumeHeaderActions
					showDownload={true}
					isFullyDownloaded={false}
					versionCount={1}
					defaultVolumeSizeBytes={512 * MB}
					onDownload={noop}
					onShare={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="actions · manage · 2 версии скачаны" provenance="real">
			<div class="w-[620px] max-w-full">
				<VolumeHeaderActions
					showDownload={true}
					isFullyDownloaded={true}
					versionCount={2}
					defaultVolumeSizeBytes={512 * MB}
					onDownload={noop}
					onShare={noop}
				/>
			</div>
		</StateCell>
		<StateCell state="actions · delete · одна версия скачана" provenance="real">
			<div class="w-[620px] max-w-full">
				<VolumeHeaderActions
					showDownload={true}
					isFullyDownloaded={true}
					versionCount={1}
					defaultVolumeSizeBytes={512 * MB}
					onDownload={noop}
					onShare={noop}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/volume/ui/header-parts/VolumeCompletionStatusCard.svelte"
	provenance="real"
	note="w20 volume-header: VolumeCompletionStatusCard — released/recording исход тома через volumeCompletionStatusCopy; mock props: status released/recording"
>
	<div class="ub-state-grid">
		<StateCell state="completion · released" provenance="real">
			<div class="w-[520px] max-w-full">
				<VolumeCompletionStatusCard status="released" />
			</div>
		</StateCell>
		<StateCell state="completion · recording" provenance="real">
			<div class="w-[520px] max-w-full">
				<VolumeCompletionStatusCard status="recording" />
			</div>
		</StateCell>
	</div>
</Specimen>
