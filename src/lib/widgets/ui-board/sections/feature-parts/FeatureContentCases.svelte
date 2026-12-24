<script lang="ts">
	import type { SiteBenefit, SiteLink } from '$lib/shared/types';
	import {
		AboutAuthorSection,
		AboutPeopleSection,
		buildAboutPeopleSections
	} from '$lib/features/about/ui/about-parts';
	import { CommunityBenefits, CommunityChannelsGrid } from '$lib/features/about/ui/community-parts';
	import { TelegramCommentsError } from '$lib/features/comments/ui/comment-parts';
	import { ShareChapterSelect, type ShareChapterLike } from '$lib/features/share/ui/modal-parts';
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';

	// Demo props only: the components are real, the people/links/chapters below are fixtures.
	const TRANSLATORS_SECTION = buildAboutPeopleSections({
		translators: [
			{
				id: 'demo-translator-1',
				enabled: true,
				name: 'Анна Петрова',
				role: 'Перевод',
				description: 'Переводит романы цикла с 2023 года.',
				links: [
					{ enabled: true, type: 'telegram', url: 'https://t.me/demo_translator' },
					{ enabled: false, type: 'vk', url: 'https://vk.com/demo_disabled' }
				],
				userId: 'demo-user-1'
			},
			{
				id: 'demo-translator-2',
				enabled: true,
				name: 'Мария Соколова',
				role: 'Редактор',
				description: 'Вычитывает главы перед публикацией.',
				links: [{ enabled: true, type: 'website', url: 'https://example.test/maria' }],
				userId: 'demo-user-2'
			}
		],
		avatars: { 'demo-user-1': { src: null, premium: true } }
	})[0];

	const DEVELOPERS_SECTION = buildAboutPeopleSections({
		developers: [
			{
				enabled: true,
				userId: '',
				name: 'Иван Дорохов',
				role: 'Frontend',
				description: 'Собирает интерфейс плеера и каталога.',
				links: [
					{ enabled: true, type: 'github', url: 'https://github.com/demo-dev' },
					{ enabled: true, type: 'telegram', url: 'https://t.me/demo_dev' }
				]
			},
			{
				enabled: true,
				userId: '',
				name: 'Ольга Северова',
				role: 'Backend',
				description: 'Отвечает за синхронизацию прогресса и подписки.',
				links: []
			}
		]
	})[0];

	const CREDITS_SECTION = buildAboutPeopleSections({
		credits: [
			{
				enabled: true,
				userId: '',
				name: 'Дмитрий Клён',
				role: 'Бета-тест',
				description: 'Проверяет новые главы на телефоне и планшете.',
				links: [{ enabled: true, type: 'telegram', url: 'https://t.me/demo_credit' }]
			}
		]
	})[0];

	const COMMUNITY_LINKS: SiteLink[] = [
		{
			enabled: true,
			title: 'Telegram — Overlord',
			description: 'Анонсы глав, обсуждения и голосования по озвучке.',
			url: 'https://t.me/demo_channel',
			icon: 'telegram'
		},
		{
			enabled: true,
			title: 'Discord',
			description: 'Комьюнити, ветки по томам и совместные прослушивания.',
			url: 'https://discord.gg/demo',
			icon: 'discord'
		},
		{
			enabled: true,
			title: 'Boosty',
			description: 'Закрытые материалы и бонусы для подписчиков.',
			url: 'https://boosty.to/demo',
			icon: 'boosty'
		},
		{
			enabled: false,
			title: 'Скрытая площадка',
			description: 'Выключена в настройках и не должна попадать на страницу.',
			url: 'https://example.test/hidden',
			icon: 'website'
		}
	];

	const COMMUNITY_BENEFITS: SiteBenefit[] = [
		{
			enabled: true,
			title: 'Анонсы без задержек',
			description: 'Уведомления о новых главах и эфирах приходят первыми.',
			icon: 'bell'
		},
		{
			enabled: true,
			title: 'Живое общение',
			description: 'Обсуждайте сюжет и озвучку с другими слушателями.',
			icon: 'message'
		},
		{
			enabled: true,
			title: 'Эксклюзивы',
			description: 'Черновики, закадровые записи и голосования за следующий том.',
			icon: 'sparkles'
		}
	];

	const SHARE_CHAPTERS: ShareChapterLike[] = [
		{ id: 'demo-ch-1', title: 'Глава 1. Снег на пороге', chapterNumber: 1 },
		{ id: 'demo-ch-2', title: 'Глава 2. Старый маяк', chapterNumber: 2 },
		{ id: 'demo-ch-3', title: 'Глава 3. Ночной тракт', chapterNumber: 3 }
	];

	let selectedChapterId = $state('demo-ch-2');
</script>

<Specimen
	file="src/lib/features/about/ui/about-parts/AboutPeopleSection.svelte"
	provenance="real"
	note="w30 about: секционный блок «люди» с реальным PersonCard — переводчики, разработчики и благодарности; demo-props — mock (имена, роли, ссылки, аватары), данные собраны через buildAboutPeopleSections"
>
	<div class="ub-state-grid">
		<StateCell state="translators · 2 человека, premium-аватар" provenance="real">
			<div class="w-[900px] max-w-full">
				<AboutPeopleSection section={TRANSLATORS_SECTION} />
			</div>
		</StateCell>
		<StateCell state="developers · 2 человека, ветка с глоу" provenance="real">
			<div class="w-[900px] max-w-full">
				<AboutPeopleSection section={DEVELOPERS_SECTION} />
			</div>
		</StateCell>
		<StateCell state="credits · 1 человек" provenance="real">
			<div class="w-[900px] max-w-full">
				<AboutPeopleSection section={CREDITS_SECTION} />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/about/ui/about-parts/AboutAuthorSection.svelte"
	provenance="real"
	note="w30 about: блок автора контента — обложка-логотип, имя и описание; demo-props — mock (имя, текст), логотип — статический /logo.webp"
>
	<div class="ub-state-grid">
		<StateCell state="author · логотип и описание" provenance="real">
			<div class="w-[900px] max-w-full">
				<AboutAuthorSection
					name="HEDGEHOG.INC"
					logoUrl="/logo.webp"
					content="Аудиокниги, которые хочется слушать целиком: авторские версии озвучки, иллюстрации и музыка."
				/>
			</div>
		</StateCell>
		<StateCell state="author · пустое описание" provenance="real">
			<div class="w-[900px] max-w-full">
				<AboutAuthorSection name="HEDGEHOG.INC" logoUrl="/logo.webp" content="" />
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/about/ui/community-parts/CommunityChannelsGrid.svelte"
	provenance="real"
	note="w30 community: сетка каналов и площадок — 3 включённые карточки, выключенная ссылка отфильтрована; demo-props — mock (названия, описания, URL), SocialIcon берёт реальные бренд-иконки"
>
	<div class="ub-state-grid">
		<StateCell state="channels · 3 видимые ссылки из 4" provenance="real">
			<div class="w-[900px] max-w-full">
				<CommunityChannelsGrid links={COMMUNITY_LINKS} />
			</div>
		</StateCell>
		<StateCell state="empty · все ссылки выключены → секция скрыта" provenance="real">
			<div class="w-[900px] max-w-full">
				<CommunityChannelsGrid
					links={COMMUNITY_LINKS.map((item) => ({ ...item, enabled: false }))}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/about/ui/community-parts/CommunityBenefits.svelte"
	provenance="real"
	note="w30 community: блок «Почему стоит подписаться?» — три тона и иконки benefit; demo-props — mock (заголовки и описания), тексты заголовков из strings"
>
	<div class="ub-state-grid">
		<StateCell state="benefits · bell + message + sparkles" provenance="real">
			<div class="w-[900px] max-w-full">
				<CommunityBenefits benefits={COMMUNITY_BENEFITS} />
			</div>
		</StateCell>
		<StateCell state="empty · все benefits выключены → секция скрыта" provenance="real">
			<div class="w-[900px] max-w-full">
				<CommunityBenefits
					benefits={COMMUNITY_BENEFITS.map((item) => ({ ...item, enabled: false }))}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/comments/ui/comment-parts/TelegramCommentsError.svelte"
	provenance="real"
	note="w30 comments: состояние ошибки виджета Telegram — с кнопкой открытия обсуждения и без ссылки, плюс edge-to-edge вариант для drawer; demo-props — mock (URL обсуждения), onRetry — no-op"
>
	<div class="ub-state-grid">
		<StateCell state="error · есть прямая ссылка" provenance="real">
			<div class="w-[640px] max-w-full">
				<TelegramCommentsError directUrl="https://t.me/demo_channel/123" onRetry={() => {}} />
			</div>
		</StateCell>
		<StateCell state="error · без ссылки, только «Повторить»" provenance="real">
			<div class="w-[640px] max-w-full">
				<TelegramCommentsError directUrl={null} onRetry={() => {}} />
			</div>
		</StateCell>
		<StateCell state="error · edge-to-edge drawer" provenance="real">
			<div class="w-[640px] max-w-full">
				<TelegramCommentsError
					directUrl="https://t.me/demo_channel/123"
					edgeToEdge={true}
					onRetry={() => {}}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/features/share/ui/modal-parts/ShareChapterSelect.svelte"
	provenance="real"
	note="w30 share: выбор главы для шаринга — чипы при 2 главах, select при 3+, пустой список; demo-props — mock (главы и id), выбор меняет только локальный state доски"
>
	<div class="ub-state-grid">
		<StateCell state="chips · 2 главы" provenance="real">
			<div class="w-[420px] max-w-full">
				<ShareChapterSelect
					chapters={SHARE_CHAPTERS.slice(0, 2)}
					{selectedChapterId}
					onSelect={(id) => (selectedChapterId = id)}
				/>
			</div>
		</StateCell>
		<StateCell state="select · 3 главы" provenance="real">
			<div class="w-[420px] max-w-full">
				<ShareChapterSelect
					chapters={SHARE_CHAPTERS}
					{selectedChapterId}
					onSelect={(id) => (selectedChapterId = id)}
				/>
			</div>
		</StateCell>
		<StateCell state="empty · глав нет" provenance="real">
			<div class="w-[420px] max-w-full">
				<ShareChapterSelect
					chapters={[]}
					{selectedChapterId}
					onSelect={(id) => (selectedChapterId = id)}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>
