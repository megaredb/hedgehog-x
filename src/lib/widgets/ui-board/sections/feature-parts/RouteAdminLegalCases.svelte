<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { AdminNavBar, AdminShell, AdminShellHeader } from '$lib/features/admin/ui/shell-parts';
	import {
		LegalPage,
		buildPrivacyDocument,
		buildTermsDocument
	} from '$lib/features/about/ui/legal-parts';
	import { SupportPage, SupportPageHeader } from '$lib/features/support/ui/support-page-parts';
	import { DEFAULT_SUPPORT_SETTINGS, type SiteSupportSettings } from '$lib/shared/types';
	import type { SupportPageData } from '$lib/server/support-page';

	// Demo props only: real components, mock page data for the board.
	const demoSupport: SiteSupportSettings = {
		...DEFAULT_SUPPORT_SETTINGS,
		cards: [],
		wallets: [],
		telegramWalletEnabled: false,
		telegramWalletAddress: ''
	};

	const supportPageData: SupportPageData = {
		page: {
			key: 'support',
			title: 'Поддержать автора',
			intro: 'Поддержка помогает выпускать новые главы и оплачивать озвучку.',
			content: 'Выберите удобный способ — Boosty или банковская карта.',
			data: { support: demoSupport }
		},
		tonConnectManifestUrl: ''
	};

	const supportPageWithoutSupport: SupportPageData = {
		page: { ...supportPageData.page, data: {} },
		tonConnectManifestUrl: ''
	};

	const privacyDoc = buildPrivacyDocument();
	const termsDoc = buildTermsDocument();
</script>

<Specimen
	file="src/lib/features/admin/ui/shell-parts/AdminShellHeader.svelte"
	provenance="real"
	note="w31 route-admin-legal: шапка админки — adminTitle(), бейдж состояния R2 и ссылка на сайт. demo-props: r2Configured=true/false — обе настоящие ветки компонента."
>
	<div class="ub-state-grid">
		<StateCell state="R2 подключён" provenance="real">
			<div class="w-[1040px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<AdminShellHeader r2Configured={true} />
			</div>
		</StateCell>
		<StateCell state="R2 не настроен" provenance="real">
			<div class="w-[1040px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<AdminShellHeader r2Configured={false} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/shell-parts/AdminNavBar.svelte + AdminNavMoreMenu.svelte"
	provenance="real"
	note="w31 route-admin-legal: компактная навигация админки с активным пунктом, бейджем заявок, градиентами scroll-краёв и меню «Ещё». demo-props: pathname и pendingMomentsCount — mock-контекст; узкие контейнеры включают настоящий overflow, меню «Ещё» открывает dropdown по клику."
>
	<div class="ub-state-grid">
		<StateCell state="ширина 1120 · активен /admin/content" provenance="real">
			<div class="w-[1120px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<AdminNavBar pathname="/admin/content" />
			</div>
		</StateCell>
		<StateCell state="ширина 720 · /admin/moments + 3 заявки" provenance="real">
			<div class="w-[720px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<AdminNavBar pathname="/admin/moments" pendingMomentsCount={3} />
			</div>
		</StateCell>
		<StateCell state="ширина 360 · /admin" provenance="real">
			<div class="w-[360px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<AdminNavBar pathname="/admin" />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/admin/ui/shell-parts/AdminShell.svelte + AdminFormToastSync.svelte"
	provenance="real"
	note="w31 route-admin-legal: вся admin-оболочка layout — AdminShellHeader, AdminNavBar, контент, AdminToastHost и синхронизация form-тоста. demo-props: pathname='/admin/moments', pendingMomentsCount=3, form=null (тост не показывается), r2Configured=true; children — статичный demo-текст. На доске оболочка обрезана по высоте."
>
	<StateCell state="shell · /admin/moments, 3 заявки" provenance="real">
		<div
			class="max-h-[520px] w-[1120px] max-w-full overflow-hidden rounded-xl border border-border/60"
		>
			<AdminShell r2Configured={true} pendingMomentsCount={3} pathname="/admin/moments" form={null}>
				<div class="space-y-2">
					<h2 class="text-xl font-semibold">Демо-раздел админки</h2>
					<p class="text-sm text-muted-foreground">
						children-сниппет доски; форма не отправляется и мутаций нет.
					</p>
				</div>
			</AdminShell>
		</div>
	</StateCell>
</Specimen>

<Specimen
	file="src/lib/features/about/ui/legal-parts/LegalPage.svelte + LegalSection.svelte"
	provenance="real"
	note="w31 route-admin-legal: общий LegalPage shell для /privacy и /terms — meta/title, h1, дата обновления и LegalSection с заголовками и абзацами. demo-props: docs собраны buildPrivacyDocument()/buildTermsDocument() из тех же strings, что у маршрутов; контактная ссылка privacy — как в route."
>
	<div class="ub-state-grid">
		<StateCell state="privacy · 4 секции + контактная ссылка" provenance="real">
			<div class="w-[760px] max-w-full rounded-xl border border-border/60">
				<LegalPage doc={privacyDoc} />
			</div>
		</StateCell>
		<StateCell state="terms · 4 секции" provenance="real">
			<div class="w-[760px] max-w-full rounded-xl border border-border/60">
				<LegalPage doc={termsDoc} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/support-page-parts/SupportPageHeader.svelte"
	provenance="real"
	note="w31 route-admin-legal: шапка /support — h1, intro и необязательный content из SSR-страницы. demo-props: заголовок, intro и content — mock-текст (боевые строки приходят из loadSitePage)."
>
	<div class="ub-state-grid">
		<StateCell state="с content" provenance="real">
			<div class="w-[720px] max-w-full rounded-xl border border-border/60 p-4">
				<SupportPageHeader
					title="Поддержать автора"
					intro="Поддержка помогает выпускать новые главы и оплачивать озвучку."
					content="Выберите удобный способ — Boosty или банковская карта."
				/>
			</div>
		</StateCell>
		<StateCell state="без content" provenance="real">
			<div class="w-[720px] max-w-full rounded-xl border border-border/60 p-4">
				<SupportPageHeader
					title="Поддержать автора"
					intro="Поддержка помогает выпускать новые главы и оплачивать озвучку."
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/support/ui/support-page-parts/SupportPage.svelte"
	provenance="real"
	note="w31 route-admin-legal: /support-страница целиком — SupportPageHeader + SupportBlock. demo-props: SupportPageData — mock (тексты выше, support только Boosty без кошельков, поэтому TON Connect не монтируется); SSR-загрузка не вызывается."
>
	<div class="ub-state-grid">
		<StateCell state="полная · Boosty" provenance="real">
			<div class="w-[980px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<SupportPage data={supportPageData} />
			</div>
		</StateCell>
		<StateCell state="без support → только шапка" provenance="real">
			<div class="w-[980px] max-w-full overflow-hidden rounded-xl border border-border/60">
				<SupportPage data={supportPageWithoutSupport} />
			</div>
		</StateCell>
	</div>
</Specimen>
