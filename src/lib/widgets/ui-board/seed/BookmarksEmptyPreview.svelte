<script lang="ts">
	import { BookmarkPlus, Bookmark } from '@lucide/svelte';

	let added = $state(false);
</script>

<div class="be" aria-label="bookmarks-empty preview">
	<span class="be-icon"><Bookmark size={22} aria-hidden="true" /></span>
	<strong>{added ? 'Закладка добавлена' : 'Закладок пока нет'}</strong>
	<p>
		{added
			? 'Вернитесь к этой главе позже — она появится в списке закладок.'
			: 'Нажмите на закладку во время прослушивания, чтобы вернуться к любимому месту.'}
	</p>
	<button type="button" class="be-btn" onclick={() => (added = !added)}>
		<BookmarkPlus size={12} aria-hidden="true" />
		{added ? 'Убрать закладку' : 'Добавить закладку'}
	</button>
</div>

<style>
	.be {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		padding: 18px 14px;
		border: 1px dashed var(--border);
		border-radius: 12px;
		text-align: center;
		color: var(--muted-foreground);
	}
	.be-icon {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: var(--muted);
		color: var(--muted-foreground);
	}
	.be strong {
		color: var(--foreground);
		font-size: 13px;
	}
	.be p {
		margin: 0;
		max-width: 36ch;
		font-size: 9.5px;
		line-height: 1.5;
	}
	.be-btn {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		height: 30px;
		margin-top: 3px;
		padding: 0 11px;
		border: 1px solid var(--border);
		border-radius: 8px;
		background: var(--background);
		color: var(--foreground);
		font: 600 9px/1 var(--ub-mono);
		cursor: pointer;
	}
	.be-btn:hover {
		background: var(--accent);
	}
	.be-btn:focus-visible {
		outline: 2px solid var(--ring);
		outline-offset: 1px;
	}
</style>
