<script lang="ts">
	import { Image as ImageIcon, Link2, Trash2, Upload, Video } from '@lucide/svelte';
	import type { CustomAdBanner } from '$lib/entities/ad';
	import { resolveMediaUrl } from '$lib/shared/lib/utils';
	import { notifyAutosave } from '$lib/shared/lib/actions/autosave';
	import { adminStrings } from '$lib/shared/constants';

	interface Props {
		banner: CustomAdBanner;
		height?: number;
		onPickMedia: (type: 'image' | 'video') => void;
	}

	let { banner, height = 180, onPickMedia }: Props = $props();

	const COLORS = ['', '#10b981', '#f59e0b', '#6366f1', '#0ea5e9', '#f43f5e'];

	const selectedColorLabel = $derived(
		banner.accentColor
			? adminStrings.adBannerAccentColorPrefix + banner.accentColor
			: adminStrings.adBannerNoAccent
	);

	function editableText(node: HTMLElement, value: string) {
		node.textContent = value;
		return {
			update(next: string) {
				if (document.activeElement !== node && node.textContent !== next) {
					node.textContent = next;
				}
			}
		};
	}

	function commit(field: 'title' | 'description' | 'ctaLabel' | 'targetUrl', event: Event) {
		const node = event.currentTarget as HTMLElement;
		const raw = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
		const limits = { title: 120, description: 260, ctaLabel: 40, targetUrl: 1024 } as const;
		const next = raw.slice(0, limits[field]);
		if (banner[field] !== next) {
			banner[field] = next;
			notifyAutosave(node);
		}
	}

	function clearMedia(event?: Event) {
		banner.imageUrl = '';
		banner.videoUrl = '';
		notifyAutosave(event?.currentTarget ?? null);
	}
</script>

<div class="space-y-3">
	<div
		class="w-full overflow-hidden rounded-2xl border border-border/60 bg-card/60"
		style="min-height: {height}px; {banner.accentColor
			? `background: linear-gradient(135deg, ${banner.accentColor}22, transparent 70%);`
			: ''}"
	>
		<div class="flex flex-col gap-3 p-4">
			<div class="flex items-start gap-3">
				{#if banner.mediaType === 'video' && banner.videoUrl}
					<div
						class="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted"
					>
						<video
							src={resolveMediaUrl(banner.videoUrl)}
							class="h-full w-full object-cover"
							autoplay
							muted
							loop
							playsinline
							preload="metadata"
						></video>
						<div
							class="absolute inset-0 hidden items-center justify-center gap-1 bg-black/60 group-hover:flex"
						>
							<button
								type="button"
								class="rounded-lg bg-white/90 p-1.5 text-black"
								title={adminStrings.adBannerReplaceVideo}
								onclick={() => onPickMedia('video')}
							>
								<Upload class="h-3.5 w-3.5" />
							</button>
							<button
								type="button"
								class="rounded-lg bg-white/90 p-1.5 text-black"
								title={adminStrings.adBannerDeleteVideo}
								onclick={(event) => clearMedia(event)}
							>
								<Trash2 class="h-3.5 w-3.5" />
							</button>
						</div>
					</div>
				{:else if banner.imageUrl}
					<div
						class="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border/50 bg-muted"
					>
						<img
							src={resolveMediaUrl(banner.imageUrl)}
							alt={banner.title}
							class="h-full w-full object-cover"
						/>
						<div
							class="absolute inset-0 hidden items-center justify-center gap-1 bg-black/60 group-hover:flex"
						>
							<button
								type="button"
								class="rounded-lg bg-white/90 p-1.5 text-black"
								title={adminStrings.adBannerReplaceImage}
								onclick={() => onPickMedia('image')}
							>
								<Upload class="h-3.5 w-3.5" />
							</button>
							<button
								type="button"
								class="rounded-lg bg-white/90 p-1.5 text-black"
								title={adminStrings.adBannerDeleteImage}
								onclick={(event) => clearMedia(event)}
							>
								<Trash2 class="h-3.5 w-3.5" />
							</button>
						</div>
					</div>
				{:else}
					<div class="flex w-20 shrink-0 flex-col gap-2">
						<button
							type="button"
							class="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-border text-[10px] text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
							onclick={() => onPickMedia('image')}
						>
							<ImageIcon class="h-4 w-4" />
							{adminStrings.adBannerPickImageGif}
						</button>
						<button
							type="button"
							class="flex h-9 w-20 items-center justify-center gap-1 rounded-lg border border-dashed border-border text-[10px] text-muted-foreground transition hover:border-primary/50 hover:text-foreground"
							onclick={() => onPickMedia('video')}
						>
							<Video class="h-3.5 w-3.5" />
							{adminStrings.adBannerPickVideo}
						</button>
					</div>
				{/if}

				<div class="min-w-0 flex-1 space-y-1">
					<div class="flex flex-wrap items-center gap-2">
						<span
							class="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
						>
							{adminStrings.adBannerBadge}
						</span>
						<span class="text-[11px] text-muted-foreground">{adminStrings.adBannerHideWithSub}</span
						>
					</div>
					<h3
						contenteditable="true"
						data-placeholder={adminStrings.adBannerTitlePlaceholder}
						use:editableText={banner.title}
						oninput={(event) => commit('title', event)}
						onblur={(event) => commit('title', event)}
						class="text-base leading-snug font-bold text-foreground"
					>
						<span class="sr-only">{adminStrings.adBannerTitlePlaceholder}</span>
					</h3>
					<p
						contenteditable="true"
						data-placeholder={adminStrings.adBannerDescPlaceholder}
						use:editableText={banner.description}
						oninput={(event) => commit('description', event)}
						onblur={(event) => commit('description', event)}
						class="text-xs leading-relaxed text-muted-foreground"
					></p>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<span
					contenteditable="true"
					data-placeholder={adminStrings.adBannerCtaPlaceholder}
					use:editableText={banner.ctaLabel}
					oninput={(event) => commit('ctaLabel', event)}
					onblur={(event) => commit('ctaLabel', event)}
					class="inline-flex h-9 items-center justify-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground"
				></span>
				<span class="inline-flex min-w-0 items-center gap-1 text-[11px] text-muted-foreground">
					<Link2 class="h-3 w-3 shrink-0" />
					<span
						contenteditable="true"
						data-placeholder={adminStrings.adBannerUrlPlaceholder}
						use:editableText={banner.targetUrl}
						oninput={(event) => commit('targetUrl', event)}
						onblur={(event) => commit('targetUrl', event)}
						class="max-w-full break-all"
					></span>
				</span>
			</div>

			<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
				<span class="text-[11px] text-muted-foreground">{adminStrings.adBannerBackgroundLabel}</span
				>
				<div class="flex flex-wrap items-center gap-1">
					{#each COLORS as color (color)}
						{@const isSelected = banner.accentColor === color}
						<button
							type="button"
							class="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
							aria-label={color
								? adminStrings.adBannerAccentColorPrefix + color
								: adminStrings.adBannerNoAccent}
							aria-pressed={isSelected}
							title={color
								? adminStrings.adBannerAccentColorPrefix + color
								: adminStrings.adBannerNoAccent}
							onclick={(event) => {
								banner.accentColor = color;
								notifyAutosave(event.currentTarget);
							}}
						>
							<span
								class="h-5 w-5 rounded-full border transition {isSelected
									? 'ring-2 ring-primary ring-offset-2 ring-offset-card'
									: 'border-border'}"
								style={color
									? `background: ${color}; border-color: ${color};`
									: 'background: transparent;'}
							></span>
						</button>
					{/each}
				</div>
				<span class="text-[11px] font-medium text-foreground" aria-live="polite"
					>{selectedColorLabel}</span
				>
			</div>
		</div>
	</div>
	<p class="text-[11px] text-muted-foreground">
		{adminStrings.adBannerEditHint}
	</p>
</div>

<style>
	[contenteditable][data-placeholder]:empty::before {
		content: attr(data-placeholder);
		opacity: 0.5;
		pointer-events: none;
	}
	[contenteditable]:focus {
		outline: 2px dashed rgba(255, 255, 255, 0.35);
		outline-offset: 3px;
		border-radius: 4px;
	}
</style>
