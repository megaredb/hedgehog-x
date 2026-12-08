<!-- eslint-disable svelte/no-navigation-without-resolve -->
<script lang="ts">
	import { adminTitle } from '$lib/constants/brand';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/components/ui/button';
	import { Input } from '$lib/components/ui/input';
	import { Switch } from '$lib/components/ui/switch';
	import {
		Card,
		CardContent,
		CardDescription,
		CardHeader,
		CardTitle
	} from '$lib/components/ui/card';
	import { Gift, Settings2, Wallet } from '@lucide/svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let priceValue = $state(untrack(() => data.price || 7));
	let priceScope = $state<'new' | 'all'>('new');
	let priceSubmitting = $state(false);
	let grantEnabled = $state(untrack(() => data.newUserGrant.enabled));
	let grantDays = $state(untrack(() => data.newUserGrant.days));
	let grantSubmitting = $state(false);
</script>

<svelte:head><title>{adminTitle('Подписки')}</title></svelte:head>

<div class="space-y-6">
	<header>
		<h1 class="text-2xl font-bold tracking-tight">Подписки</h1>
		<p class="mt-1 text-sm text-muted-foreground">
			Цена дня, автоподписка новым пользователям и источники. Выдача конкретному пользователю — в
			разделе «Пользователи».
		</p>
	</header>

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="flex items-center gap-2 text-base">
				<Wallet class="h-4 w-4 text-primary" /> Цена дня
			</CardTitle>
			<CardDescription>
				Сумма доната делится на цену и округляется вниз. Сейчас {data.price} ₽/день.
			</CardDescription>
		</CardHeader>
		<CardContent>
			<form
				method="POST"
				action="?/setPrice"
				use:enhance={() => {
					priceSubmitting = true;
					return async ({ update }) => {
						await update();
						priceSubmitting = false;
					};
				}}
				class="space-y-4"
			>
				<div class="grid gap-3 sm:grid-cols-[180px_1fr] sm:items-end">
					<label class="space-y-1.5 text-xs font-medium">
						Новая цена дня, ₽
						<Input name="newPrice" type="number" min="1" max="100000" bind:value={priceValue} />
					</label>
					<div class="space-y-2">
						<p class="text-xs font-medium">Применить</p>
						<div class="flex flex-wrap gap-2">
							<label
								class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/5"
							>
								<input type="radio" name="scope" value="new" bind:group={priceScope} />
								Только для новых
							</label>
							<label
								class="flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/5"
							>
								<input type="radio" name="scope" value="all" bind:group={priceScope} />
								Для всех активных ручных подписок
							</label>
						</div>
					</div>
				</div>
				<p class="text-[11px] text-muted-foreground">
					«Для всех» пересчитывает остаток активных ручных подписок пропорционально; lifetime не
					меняется.
				</p>
				<Button type="submit" size="sm" disabled={priceSubmitting || priceValue < 1}>
					{priceSubmitting ? 'Сохраняем…' : 'Изменить цену'}
				</Button>
			</form>
		</CardContent>
	</Card>

	<Card class="border-border/60">
		<CardHeader class="pb-3">
			<CardTitle class="flex items-center gap-2 text-base">
				<Gift class="h-4 w-4 text-emerald-500" /> Подписка новым пользователям
			</CardTitle>
			<CardDescription>Срабатывает при регистрации нового аккаунта.</CardDescription>
		</CardHeader>
		<CardContent>
			<form
				method="POST"
				action="?/setNewUserGrant"
				use:enhance={() => {
					grantSubmitting = true;
					return async ({ update }) => {
						await update();
						grantSubmitting = false;
					};
				}}
				class="space-y-4"
			>
				<input type="hidden" name="enabled" value={grantEnabled ? 'true' : 'false'} />
				<div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
					<label class="flex min-w-0 cursor-pointer items-start gap-3">
						<Switch
							bind:checked={grantEnabled}
							aria-label="Выдавать подписку новым пользователям"
						/>
						<span class="text-sm font-medium">Выдавать подписку новым пользователям</span>
					</label>
					<label class="space-y-1 text-[11px] text-muted-foreground">
						<span>Сколько дней</span>
						<Input
							name="days"
							type="number"
							min="1"
							max="36500"
							step="1"
							bind:value={grantDays}
							class="w-28"
						/>
					</label>
				</div>
				<Button type="submit" size="sm" disabled={grantSubmitting}>
					{grantSubmitting ? 'Сохраняем…' : 'Сохранить'}
				</Button>
			</form>
		</CardContent>
	</Card>

	<Card class="border-border/60">
		<CardContent class="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
			<span class="text-muted-foreground">Telegram/Discord-источники и проверка подписки</span>
			<Button href={resolve('/admin/users/integrations')} variant="outline" size="sm" class="gap-1">
				<Settings2 class="h-3.5 w-3.5" /> Настроить источники
			</Button>
		</CardContent>
	</Card>
</div>
