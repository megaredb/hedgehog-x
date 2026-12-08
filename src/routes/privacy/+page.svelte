<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
</script>

<svelte:head>
	<title>{pageTitle('Политика конфиденциальности')}</title>
	<meta
		name="description"
		content="Какие данные собирает HEDGEHOG.INC, где они хранятся и как удалить аккаунт."
	/>
</svelte:head>

<div class="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">Политика конфиденциальности</h1>
	<p class="mt-3 text-sm text-muted-foreground">Обновлено 7 декабря 2026 года.</p>

	<section class="mt-8 space-y-3 text-sm leading-relaxed">
		<h2 class="text-xl font-bold">Какие данные мы получаем</h2>
		<p>
			При входе через Telegram мы получаем идентификатор, имя, username и фото профиля. При входе
			через Discord — идентификатор, имя, username, аватар и адрес электронной почты, если он
			доступен. Эти данные нужны для аккаунта, синхронизации прогресса и отображения имени.
		</p>
		<p>
			Прогресс прослушивания, закладки, лайки и история хранятся локально в браузере (IndexedDB) и
			синхронизируются с сервером после входа. Скачанные главы хранятся в приватном хранилище
			браузера (OPFS) и не загружаются на сервер.
		</p>

		<h2 class="text-xl font-bold">Куда данные передаются</h2>
		<p>
			Данные аккаунта и подписки хранятся в PostgreSQL на нашем сервере. Медиафайлы — в Cloudflare
			R2. Платёжные данные обрабатываются Boosty и блокчейн-сетью TON; мы не храним номера карт и
			приватные ключи. Аналитика посещений — Umami без рекламных трекеров.
		</p>

		<h2 class="text-xl font-bold">Сроки и удаление</h2>
		<p>
			Данные аккаунта хранятся, пока аккаунт существует. Удалить аккаунт можно в разделе
			«Настройки»: профиль обезличивается, история прослушивания и донаты сохраняются в обезличенном
			виде для статистики. Локальные данные (IndexedDB, OPFS, кеши) удаляются на устройстве.
		</p>

		<h2 class="text-xl font-bold">Контакты</h2>
		<p>
			По вопросам данных напишите в <a
				class="underline"
				href="https://t.me/hedgehoginc"
				rel="noreferrer"
				target="_blank">Telegram</a
			>.
		</p>
	</section>
</div>
