<script lang="ts">
	import { pageTitle } from '$lib/constants/brand';
</script>

<svelte:head>
	<title>{pageTitle('Условия использования')}</title>
	<meta name="description" content="Правила использования сайта и аккаунта HEDGEHOG.INC." />
</svelte:head>

<div class="mx-auto w-full max-w-3xl px-4 py-10 sm:py-14">
	<h1 class="text-3xl font-extrabold tracking-tight sm:text-4xl">Условия использования</h1>
	<p class="mt-3 text-sm text-muted-foreground">Обновлено 7 декабря 2026 года.</p>

	<section class="mt-8 space-y-3 text-sm leading-relaxed">
		<h2 class="text-xl font-bold">Аккаунт</h2>
		<p>
			Аккаунт создаётся при входе через Telegram или Discord. Вы отвечаете за доступ к своему
			аккаунту и не должны передавать его третьим лицам. Администрация может ограничить доступ при
			нарушении правил.
		</p>
		<h2 class="text-xl font-bold">Контент</h2>
		<p>
			Аудиокниги и иллюстрации предназначены для личного прослушивания. Перепродажа, публичное
			воспроизведение и распространение файлов без разрешения правообладателя запрещены.
		</p>
		<h2 class="text-xl font-bold">Подписка</h2>
		<p>
			Подписка открывает трансляции, чат и закладки. Она привязана к аккаунту, а не к способу входа.
			Возврат и продление регулируются правилами Boosty и разовых донатов.
		</p>
		<h2 class="text-xl font-bold">Ответственность</h2>
		<p>
			Сервис предоставляется «как есть». Мы стараемся поддерживать доступность, но не гарантируем
			непрерывную работу.
		</p>
	</section>
</div>
