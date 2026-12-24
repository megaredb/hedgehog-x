<div class="bc">
	<div class="bc-cover" aria-label="BookCover preview">
		<span class="bc-spine"></span>
		<span class="bc-mark">HEDGEHOG.INC</span>
		<span class="bc-title">Тихий<br />океан</span>
		<span class="bc-author">Алексей Ветров</span>
		<span class="bc-orbit"></span>
	</div>
	<div class="bc-caption"><span>BookCover</span><em>entities · обложка + корешок</em></div>
</div>

<style>
	.bc {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.bc-cover {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 5px;
		min-height: 280px;
		padding: 16px 16px 16px 26px;
		border-radius: 10px;
		background:
			radial-gradient(120% 80% at 85% 12%, rgb(45 212 191 / 40%), transparent 55%),
			linear-gradient(155deg, #115e59 0%, #0c4a6e 48%, #1e1b4b 100%);
		color: #ecfeff;
		box-shadow: 0 16px 30px rgb(0 0 0 / 28%);
		overflow: hidden;
	}
	.bc-spine {
		position: absolute;
		inset: 0 auto 0 0;
		width: 17px;
		background: linear-gradient(90deg, rgb(0 0 0 / 40%), rgb(255 255 255 / 10%));
	}
	.bc-mark {
		position: absolute;
		top: 14px;
		left: 26px;
		font: 700 7px/1 var(--ub-mono);
		letter-spacing: 0.14em;
		opacity: 0.72;
	}
	.bc-title {
		font-size: 32px;
		line-height: 0.92;
		font-weight: 850;
		letter-spacing: -0.04em;
	}
	.bc-author {
		font-size: 10px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		opacity: 0.84;
	}
	.bc-orbit {
		position: absolute;
		right: -46px;
		top: 28px;
		width: 150px;
		height: 150px;
		border: 1px solid rgb(255 255 255 / 24%);
		border-radius: 50%;
	}
	.bc-orbit::after {
		content: '';
		position: absolute;
		inset: 24px;
		border: 1px solid rgb(255 255 255 / 16%);
		border-radius: 50%;
	}
	.bc-caption {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		font: 600 9px/1.3 var(--ub-mono);
		color: var(--muted-foreground);
	}
	.bc-caption span {
		color: var(--foreground);
		font-weight: 700;
	}
	.bc-caption em {
		font-style: normal;
	}
</style>
