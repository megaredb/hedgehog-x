<script lang="ts">
	import { MessageCircle, Send, ThumbsUp } from '@lucide/svelte';

	let messages = $state([
		{
			id: 1,
			author: 'Марина',
			initials: 'М',
			time: '2 часа назад',
			text: 'Финал главы 7 — это что-то. Слушала на одном дыхании.',
			likes: 12,
			liked: false
		},
		{
			id: 2,
			author: 'Дмитрий',
			initials: 'Д',
			time: 'вчера',
			text: 'Атмосфера океана и озвучка идеально совпали.',
			likes: 7,
			liked: false
		}
	]);
	let draft = $state('');
	let nextId = 3;

	function toggleLike(message: (typeof messages)[number]) {
		message.liked = !message.liked;
		message.likes += message.liked ? 1 : -1;
	}

	function send() {
		const text = draft.trim();
		if (!text) return;
		messages.push({
			id: nextId++,
			author: 'Вы',
			initials: 'В',
			time: 'сейчас',
			text,
			likes: 0,
			liked: false
		});
		draft = '';
	}
</script>

<section class="dp" aria-label="discussion-panel preview">
	<header class="dp-head">
		<span><MessageCircle size={12} aria-hidden="true" /> Обсуждение</span>
		<small>{messages.length} сообщения</small>
	</header>
	<div class="dp-list">
		{#each messages as message (message.id)}
			<article class="dp-msg" data-seed-message={message.id}>
				<span class="dp-ava">{message.initials}</span>
				<div class="dp-body">
					<div class="dp-meta"><strong>{message.author}</strong><small>{message.time}</small></div>
					<p>{message.text}</p>
					<button
						type="button"
						class="dp-like"
						class:dp-like--on={message.liked}
						aria-pressed={message.liked}
						onclick={() => toggleLike(message)}
					>
						<ThumbsUp size={10} aria-hidden="true" />
						{message.likes}
					</button>
				</div>
			</article>
		{/each}
	</div>
	<form
		class="dp-form"
		onsubmit={(event) => {
			event.preventDefault();
			send();
		}}
	>
		<input
			bind:value={draft}
			type="text"
			placeholder="Написать сообщение…"
			aria-label="Сообщение в обсуждении"
		/>
		<button type="submit" aria-label="Отправить сообщение" disabled={!draft.trim()}>
			<Send size={12} aria-hidden="true" />
		</button>
	</form>
</section>

<style>
	.dp {
		display: flex;
		flex-direction: column;
		gap: 10px;
		color: var(--foreground);
	}
	.dp-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}
	.dp-head span {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font: 600 10px/1 var(--ub-mono);
	}
	.dp-head small {
		font: 500 8.5px/1 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.dp-list {
		display: flex;
		flex-direction: column;
		gap: 7px;
	}
	.dp-msg {
		display: flex;
		gap: 7px;
	}
	.dp-ava {
		display: grid;
		place-items: center;
		width: 24px;
		height: 24px;
		flex: none;
		border-radius: 50%;
		background: color-mix(in oklab, var(--primary) 22%, var(--background));
		font: 700 9px/1 var(--ub-mono);
	}
	.dp-body {
		display: flex;
		flex-direction: column;
		gap: 3px;
		min-width: 0;
		flex: 1;
		padding: 7px 8px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
	}
	.dp-meta {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.dp-meta strong {
		font-size: 9.5px;
	}
	.dp-meta small {
		font-size: 8px;
		color: var(--muted-foreground);
	}
	.dp-body p {
		margin: 0;
		font-size: 9.5px;
		line-height: 1.45;
		color: var(--muted-foreground);
		overflow-wrap: anywhere;
	}
	.dp-like {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		align-self: flex-start;
		padding: 2px 5px;
		border: 0;
		border-radius: 5px;
		background: transparent;
		color: var(--muted-foreground);
		font: 600 8px/1 var(--ub-mono);
		cursor: pointer;
	}
	.dp-like:hover {
		background: var(--accent);
	}
	.dp-like--on {
		color: var(--primary);
	}
	.dp-form {
		display: flex;
		gap: 5px;
	}
	.dp-form input {
		flex: 1;
		min-width: 0;
		height: 30px;
		padding: 0 9px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--foreground);
		font: 500 9.5px/1 var(--ub-mono);
	}
	.dp-form input:focus {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
	.dp-form button {
		display: grid;
		place-items: center;
		width: 30px;
		height: 30px;
		flex: none;
		border: 0;
		border-radius: 8px;
		background: var(--primary);
		color: var(--primary-foreground);
		cursor: pointer;
	}
	.dp-form button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.dp-form button:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
</style>
