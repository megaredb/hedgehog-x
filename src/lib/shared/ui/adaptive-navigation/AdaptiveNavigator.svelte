<script lang="ts">
	import type { Snippet } from 'svelte';
	import { fly } from 'svelte/transition';
	import { ArrowLeft, X } from '@lucide/svelte';
	import { subscribeCompactViewport } from '$lib/shared/lib/device';
	import { Button } from '$lib/shared/ui/button';
	import { Card } from '$lib/shared/ui/card';
	import { Tabs } from '$lib/shared/ui/tabs';
	import { BaseModal, ConfirmModal } from '$lib/shared/ui/overlay';
	import { AdaptiveDrawerStack } from '$lib/shared/ui/drawer';
	import type { AdaptiveDrawerLayerView } from '$lib/shared/ui/drawer';
	import { strings } from '$lib/shared/constants';
	import { buildMobileLayers, findRootId, rootTabItems, type NavEntry } from './navigation-model';
	import type { NavApi, NavCloseConfirmation, NavItem } from './navigation-types';

	interface Props {
		open: boolean;
		items: NavItem[];
		initialId?: string;
		ariaLabel: string;
		closeConfirmation?: NavCloseConfirmation;
		onDiscard?: () => void;
		onClose?: () => void;
		class?: string;
		desktopVariant?: 'tabs' | 'wizard';
		desktopHeader?: Snippet<[NavApi]>;
		desktopAside?: Snippet<[NavApi]>;
		desktopFooter?: Snippet<[NavApi]>;
		onActiveChange?: (id: string) => void;
		forceDirty?: boolean;
	}

	let {
		open = $bindable(false),
		items,
		initialId,
		ariaLabel,
		closeConfirmation,
		onDiscard,
		onClose,
		class: className = '',
		desktopVariant = 'tabs',
		desktopHeader,
		desktopAside,
		desktopFooter,
		onActiveChange,
		forceDirty = false
	}: Props = $props();

	const byId = $derived(new Map(items.map((item) => [item.id, item])));
	const tabs = $derived(rootTabItems(items));
	const desktopTabItems = $derived(tabs.map((item) => ({ value: item.id, label: item.title })));

	let compact = $state(false);
	$effect(() => {
		if (typeof window === 'undefined') return;
		return subscribeCompactViewport((next) => (compact = next));
	});

	let nextKey = 1;
	let mobileHistory = $state<NavEntry[]>([]);
	let desktopTabHistory = $state<string[]>([]);
	let desktopInlineStack = $state<string[]>([]);
	let modalStack = $state<NavEntry[]>([]);
	let dirty = $state(false);
	let confirmOpen = $state(false);
	let direction = $state<1 | -1>(1);
	let desktopDirection = $state<1 | -1>(1);
	let previousOpen = false;
	let interactedSinceOpen = $state(false);

	// During a replace transition the outgoing page stays absolutely positioned
	// so it does not inflate the grid height until its fly-out finishes. This
	// lets the drawer height animate together with the page slide.
	function flyOutAbsolute(
		node: Element,
		options: { x: string; duration: number; opacity?: number }
	) {
		const el = node as HTMLElement;
		el.style.position = 'absolute';
		el.style.top = '0';
		el.style.left = '0';
		el.style.width = '100%';
		return fly(node, options);
	}
	$effect(() => {
		// A restored draft (forceDirty at open) must never turn an untouched form
		// into dirty. Only an actual user edit can arm the close guard.
		if (forceDirty && interactedSinceOpen) dirty = true;
	});

	function handleUserFieldChange(event: Event) {
		if (!(event.target instanceof Element)) return;
		if (!event.target.closest('[data-nav-content]')) return;
		interactedSinceOpen = true;
		dirty = true;
	}

	function initState() {
		const root = findRootId(items, initialId);
		mobileHistory = root ? [{ id: root, key: nextKey++ }] : [];
		desktopTabHistory = root ? [root] : [];
		desktopInlineStack = [];
		modalStack = [];
		dirty = false;
		interactedSinceOpen = false;
		confirmOpen = false;
		direction = 1;
		desktopDirection = 1;
	}

	$effect(() => {
		if (open === previousOpen) return;
		previousOpen = open;
		if (open) initState();
	});

	const rawLayers = $derived(buildMobileLayers(mobileHistory, byId));
	let mobileLayers: AdaptiveDrawerLayerView[] = $derived(
		rawLayers.map((layer, index, all) => {
			const item = byId.get(layer.id);
			return {
				id: layer.id,
				key: layer.key,
				contentKey: layer.contentKey,
				title: item?.title ?? '',
				description: item?.description,
				canGoBack: index === all.length - 1 ? mobileHistory.length > 1 : layer.canGoBack,
				disableSwipeClose: layer.disableSwipeClose,
				isRootLayer: layer.isRootLayer,
				height: item?.mobile?.height ?? 'auto',
				showCloseButton: item?.mobile?.showCloseButton ?? true,
				stickyFooter: item?.mobile?.stickyFooter ?? true
			};
		})
	);

	const activeDesktopTab = $derived(
		desktopTabHistory.length > 0 ? desktopTabHistory[desktopTabHistory.length - 1] : undefined
	);
	const activeDesktopId = $derived(
		desktopInlineStack.length > 0
			? desktopInlineStack[desktopInlineStack.length - 1]
			: activeDesktopTab
	);
	const activeDesktopItem = $derived(activeDesktopId ? byId.get(activeDesktopId) : undefined);
	const activeModalEntry = $derived(
		modalStack.length > 0 ? modalStack[modalStack.length - 1] : undefined
	);
	const activeModalItem = $derived(activeModalEntry ? byId.get(activeModalEntry.id) : undefined);
	const canDesktopBack = $derived(desktopInlineStack.length > 0 || desktopTabHistory.length > 1);

	let lastActiveChange: string | undefined;
	$effect(() => {
		const id = compact ? mobileHistory[mobileHistory.length - 1]?.id : activeDesktopId;
		if (!id || id === lastActiveChange) return;
		lastActiveChange = id;
		onActiveChange?.(id);
	});

	function openModal(id: string) {
		if (!byId.has(id)) return;
		modalStack = [...modalStack, { id, key: nextKey++ }];
	}

	function push(id: string) {
		const item = byId.get(id);
		if (!item) return;
		if (compact) {
			const presentation = item.mobile?.presentation ?? 'replace';
			if (presentation === 'modal') {
				openModal(id);
				return;
			}
			mobileHistory = [...mobileHistory, { id, key: nextKey++ }];
			direction = 1;
			return;
		}
		const presentation = item.desktop?.presentation ?? 'inline';
		if (presentation === 'modal') {
			openModal(id);
			return;
		}
		if (presentation === 'tab') {
			desktopTabHistory = [...desktopTabHistory, id];
			desktopInlineStack = [];
			desktopDirection = 1;
		} else {
			desktopInlineStack = [...desktopInlineStack, id];
			desktopDirection = 1;
		}
	}

	function back() {
		if (modalStack.length > 0) {
			modalStack = modalStack.slice(0, -1);
			return;
		}
		if (compact) {
			if (mobileHistory.length > 1) {
				mobileHistory = mobileHistory.slice(0, -1);
				direction = -1;
			} else {
				requestClose();
			}
			return;
		}
		if (desktopInlineStack.length > 0) {
			desktopInlineStack = desktopInlineStack.slice(0, -1);
			desktopDirection = -1;
			return;
		}
		if (desktopTabHistory.length > 1) {
			desktopTabHistory = desktopTabHistory.slice(0, -1);
			desktopDirection = -1;
		}
	}

	function selectDesktopTab(id: string) {
		const index = desktopTabHistory.lastIndexOf(id);
		if (index >= 0 && index < desktopTabHistory.length - 1) {
			desktopTabHistory = desktopTabHistory.slice(0, index + 1);
			desktopDirection = -1;
		} else if (index === -1) {
			desktopTabHistory = [...desktopTabHistory, id];
			desktopDirection = 1;
		}
		desktopInlineStack = [];
	}

	function closeNow() {
		confirmOpen = false;
		dirty = false;
		modalStack = [];
		open = false;
		onClose?.();
	}

	function requestClose() {
		if (dirty) {
			confirmOpen = true;
			return;
		}
		closeNow();
	}

	function confirmDiscard() {
		confirmOpen = false;
		dirty = false;
		onDiscard?.();
		closeNow();
	}

	const api: NavApi = {
		push,
		back,
		close: requestClose,
		openModal,
		setDirty: (value: boolean) => {
			if (value) interactedSinceOpen = true;
			dirty = value;
		},
		select: (id: string) => {
			if (!compact) {
				selectDesktopTab(id);
				return;
			}
			const index = mobileHistory.findLastIndex((entry) => entry.id === id);
			if (index >= 0) {
				mobileHistory = mobileHistory.slice(0, index + 1);
				direction = -1;
			} else if (byId.has(id)) {
				mobileHistory = [...mobileHistory, { id, key: nextKey++ }];
				direction = 1;
			}
		},
		isActive: (id: string) => {
			if (modalStack.length > 0 && modalStack[modalStack.length - 1].id === id) return true;
			if (compact) return mobileHistory[mobileHistory.length - 1]?.id === id;
			return activeDesktopId === id;
		}
	};

	const confirmation = $derived<NavCloseConfirmation>(
		closeConfirmation ?? {
			title: strings.overlay.discardTitle,
			description: strings.overlay.discardDescription,
			confirmLabel: strings.common.close,
			cancelLabel: strings.common.cancel
		}
	);
</script>

<svelte:window oninput={handleUserFieldChange} onchange={handleUserFieldChange} />

{#if compact}
	<AdaptiveDrawerStack
		{open}
		layers={mobileLayers}
		rootDirty={dirty}
		onBack={back}
		onRequestClose={requestClose}
		onDismissLayer={back}
		onDismissRoot={closeNow}
	>
		{#snippet footer(layer)}
			{@const footerItem = byId.get(layer.id)}
			{#if footerItem?.footer}
				{@render footerItem.footer(api)}
			{/if}
		{/snippet}
		{#snippet children(layer)}
			{@const item = byId.get(layer.id)}
			{#if item}
				<div class="grid min-w-0 overflow-x-hidden">
					{#key layer.contentKey}
						<div
							class="col-start-1 row-start-1 min-w-0"
							data-nav-content
							in:fly={{ x: direction > 0 ? '100%' : '-100%', duration: 220, opacity: 1 }}
							out:flyOutAbsolute={{
								x: direction > 0 ? '-100%' : '100%',
								duration: 200,
								opacity: 1
							}}
						>
							{@render item.content(api)}
						</div>
					{/key}
				</div>
			{/if}
		{/snippet}
	</AdaptiveDrawerStack>
{/if}

{#if open && !compact}
	{#if desktopVariant === 'wizard'}
		<div class="min-w-0">
			{@render desktopHeader?.(api)}
			<div class="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_286px]">
				<Card
					class="min-w-0 gap-0 rounded-[28px] p-4 shadow-sm md:p-8 {className}"
					data-slot="adaptive-navigator-desktop"
					aria-label={ariaLabel}
				>
					{#if activeDesktopItem}
						<header class="mb-5 space-y-1">
							<h2 class="text-[1.75rem] leading-tight font-extrabold tracking-[-0.02em]">
								{activeDesktopItem.title}
							</h2>
							{#if activeDesktopItem.description}
								<p class="text-sm text-muted-foreground">{activeDesktopItem.description}</p>
							{/if}
						</header>
					{/if}
					<div class="grid min-w-0 overflow-x-hidden">
						{#if activeDesktopItem}
							{#key activeDesktopId}
								<div
									class="col-start-1 row-start-1 min-w-0"
									data-nav-content
									in:fly={{
										x: desktopDirection > 0 ? '100%' : '-100%',
										duration: 220,
										opacity: 1
									}}
									out:flyOutAbsolute={{
										x: desktopDirection > 0 ? '-100%' : '100%',
										duration: 200,
										opacity: 1
									}}
								>
									{@render activeDesktopItem.content(api)}
								</div>
							{/key}
						{/if}
					</div>
					{#if !desktopFooter && activeDesktopItem?.footer}
						<div class="mt-5 min-w-0" data-slot="adaptive-navigator-footer">
							{@render activeDesktopItem.footer(api)}
						</div>
					{/if}
				</Card>
				{#if desktopAside}
					<aside class="min-w-0">{@render desktopAside(api)}</aside>
				{/if}
			</div>
		</div>
	{:else}
		<section
			class="min-w-0 rounded-2xl border border-border/70 bg-card p-4 shadow-sm md:p-5 {className}"
			data-slot="adaptive-navigator-desktop"
			aria-label={ariaLabel}
		>
			<div class="mb-4 flex min-w-0 flex-wrap items-center justify-between gap-2">
				<Tabs
					items={desktopTabItems}
					value={activeDesktopTab}
					onValueChange={selectDesktopTab}
					{ariaLabel}
				/>
				<div class="flex shrink-0 items-center gap-1.5">
					{#if canDesktopBack}
						<Button type="button" variant="ghost" size="sm" onclick={back}>
							<ArrowLeft class="h-4 w-4" />
							{strings.common.back}
						</Button>
					{/if}
					<Button type="button" variant="ghost" size="sm" onclick={requestClose}>
						<X class="h-4 w-4" />
						{strings.common.close}
					</Button>
				</div>
			</div>

			<div class="relative grid min-w-0 overflow-x-hidden">
				{#if activeDesktopItem}
					{#key activeDesktopId}
						<div
							class="col-start-1 row-start-1 min-w-0"
							data-nav-content
							in:fly={{ x: desktopDirection > 0 ? '100%' : '-100%', duration: 220, opacity: 1 }}
							out:flyOutAbsolute={{
								x: desktopDirection > 0 ? '-100%' : '100%',
								duration: 200,
								opacity: 1
							}}
						>
							{@render activeDesktopItem.content(api)}
						</div>
					{/key}
				{/if}
			</div>
			{#if activeDesktopItem?.footer}
				<div class="mt-4 min-w-0" data-slot="adaptive-navigator-footer">
					{@render activeDesktopItem.footer(api)}
				</div>
			{/if}
		</section>
	{/if}
{/if}

{#if activeModalItem}
	<BaseModal
		open={true}
		title={activeModalItem.title}
		description={activeModalItem.description}
		widthClass={activeModalItem.widthClass ?? 'sm:max-w-lg'}
		onClose={() => (modalStack = modalStack.slice(0, -1))}
	>
		{@render activeModalItem.content(api)}
	</BaseModal>
{/if}

<ConfirmModal
	bind:open={confirmOpen}
	title={confirmation.title}
	description={confirmation.description}
	confirmLabel={confirmation.confirmLabel}
	cancelLabel={confirmation.cancelLabel}
	destructive
	onConfirm={confirmDiscard}
	onCancel={() => (confirmOpen = false)}
/>
