<script lang="ts">
	import Specimen from '../../parts/Specimen.svelte';
	import StateCell from '../../parts/StateCell.svelte';
	import { Button } from '$lib/shared/ui/button';
	import DateTimePicker from '$lib/shared/ui/date-time-picker.svelte';
	import {
		DateTimePickerCalendar,
		DateTimePickerTimePanel
	} from '$lib/shared/ui/date-time-picker-parts';
	import { ImageLightbox } from '$lib/shared/ui/lightbox';
	import TimecodeInput from '$lib/shared/ui/TimecodeInput.svelte';
	import MarqueeText from '$lib/shared/ui/MarqueeText.svelte';

	// Demo values only: real components from shared/ui, dates/texts are fixtures.
	const TODAY = new Date(2026, 11, 24);
	const CALENDAR_MIN = new Date(2026, 11, 15);
	const TIME_MIN = new Date(2026, 11, 24, 15, 44);

	let dateValue = $state('');
	let dateTimeValue = $state('2026-12-24T18:30');
	let boundsValue = $state('2027-01-05T12:30');

	let calendarYear = $state(2026);
	let calendarMonth = $state(11);
	let calendarDraft = $state(new Date(2026, 11, 24, 18, 30));
	let minCalendarYear = $state(2026);
	let minCalendarMonth = $state(11);
	let minCalendarDraft = $state(new Date(2026, 11, 18, 18, 30));

	let timeDraft = $state(new Date(2026, 11, 24, 18, 30));
	let minTimeDraft = $state(new Date(2026, 11, 24, 15, 50));

	let timecode = $state(125);
	let longTimecode = $state(3725);

	let lightboxOpen = $state(false);

	const LONG_TITLE =
		'Главы, которые не помещаются в одну строку: длинный заголовок книги в компактной шапке плеера';
</script>

<Specimen
	file="src/lib/shared/ui/date-time-picker.svelte"
	provenance="real"
	note="w32 shared-complex: пикер после разложения на field/calendar/time/footer — пустая дата, datetime со значением, label + min. demo-props — mock (значения 2026/2027), значение обновляет локальный state; клик открывает настоящий BaseModal"
>
	<div class="ub-state-grid">
		<StateCell state="date · пусто → плейсхолдер" provenance="real">
			<div class="w-[260px] max-w-full">
				<DateTimePicker mode="date" name="demo-date" bind:value={dateValue} />
			</div>
		</StateCell>
		<StateCell state="datetime · 24.12.2026, 18:30" provenance="real">
			<div class="w-[260px] max-w-full">
				<DateTimePicker name="demo-start" bind:value={dateTimeValue} />
			</div>
		</StateCell>
		<StateCell state="label + min · 05.01.2027, 12:30" provenance="real">
			<div class="w-[260px] max-w-full">
				<DateTimePicker
					label="Начало эфира"
					name="demo-bounded"
					min="2027-01-01T00:00"
					bind:value={boundsValue}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/date-time-picker-parts/DateTimePickerCalendar.svelte"
	provenance="real"
	note="w32 shared-complex: новая сетка месяца (пн–вс) с навигацией, выбранным днём, today и disabled по minDate. demo-props — mock (декабрь 2026), стрелки месяцев меняют локальный state"
>
	<div class="ub-state-grid">
		<StateCell state="декабрь 2026 · выбран 24, today 24" provenance="real">
			<div class="w-[300px] max-w-full">
				<DateTimePickerCalendar
					bind:viewYear={calendarYear}
					bind:viewMonth={calendarMonth}
					bind:draft={calendarDraft}
					minDate={null}
					mode="datetime"
					today={TODAY}
				/>
			</div>
		</StateCell>
		<StateCell state="min 15.12 · прошлые дни disabled" provenance="real">
			<div class="w-[300px] max-w-full">
				<DateTimePickerCalendar
					bind:viewYear={minCalendarYear}
					bind:viewMonth={minCalendarMonth}
					bind:draft={minCalendarDraft}
					minDate={CALENDAR_MIN}
					mode="datetime"
					today={TODAY}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/date-time-picker-parts/DateTimePickerTimePanel.svelte"
	provenance="real"
	note="w32 shared-complex: новая панель времени — две колонки (часы/минуты) с автопрокруткой, активной строкой и блокировкой по minDate. demo-props — mock (18:30 и min 15:44), «Сейчас» сбрасывает локальный draft"
>
	<div class="ub-state-grid">
		<StateCell state="18:30 · без ограничений" provenance="real">
			<div class="w-[360px] max-w-full rounded-lg border border-border/60 p-3">
				<DateTimePickerTimePanel
					bind:draft={timeDraft}
					minDate={null}
					mode="datetime"
					disallowPast={false}
					onnow={() => (timeDraft = new Date(2026, 11, 24, 18, 30))}
				/>
			</div>
		</StateCell>
		<StateCell state="min 15:44 · часы < 15 и минуты < 44 disabled" provenance="real">
			<div class="w-[360px] max-w-full rounded-lg border border-border/60 p-3">
				<DateTimePickerTimePanel
					bind:draft={minTimeDraft}
					minDate={TIME_MIN}
					mode="datetime"
					disallowPast={false}
					onnow={() => (minTimeDraft = new Date(2026, 11, 24, 15, 44))}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/lightbox/ImageLightbox.svelte"
	provenance="real"
	note="w32 shared-complex: лайтбокс после разложения на LightboxStage/LightboxToolbar/LightboxCaption — portal dialog, zoom/pan/pinch, фокус-ловушка. demo-props — mock src /img/overlord.webp; кнопка открывает настоящий просмотр"
>
	<div class="ub-state-grid">
		<StateCell state="закрыт · кнопка открывает портал" provenance="real">
			<div class="flex flex-col items-start gap-2 p-4">
				<Button type="button" size="sm" variant="outline" onclick={() => (lightboxOpen = true)}>
					Открыть просмотр
				</Button>
				<p class="text-xs text-muted-foreground">
					zoom колесом/кнопками, pan при увеличении, Escape закрывает и возвращает фокус
				</p>
			</div>
			<ImageLightbox
				bind:open={lightboxOpen}
				src="/img/overlord.webp"
				alt="Обложка Overlord"
				caption="Overlord · 1920×1080 — zoom и перетаскивание при увеличении"
			/>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/TimecodeInput.svelte"
	provenance="real"
	note="w32 shared-complex: TimecodeInput на Label/Input/Button — label-ассоциация, aria-label, без дублей onchange. demo-props — mock (2:05 и 1:02:05), onchange обновляет локальный state"
>
	<div class="ub-state-grid">
		<StateCell state="2:05 · label + id, step 10" provenance="real">
			<div class="w-[220px] max-w-full">
				<TimecodeInput
					id="shared-complex-timecode"
					label="Таймкод"
					value={timecode}
					max={600}
					step={10}
					onchange={(seconds) => (timecode = seconds)}
				/>
			</div>
		</StateCell>
		<StateCell state="1:02:05 · без label, aria-label по умолчанию" provenance="real">
			<div class="w-[220px] max-w-full">
				<TimecodeInput
					value={longTimecode}
					max={5000}
					step={1}
					onchange={(seconds) => (longTimecode = seconds)}
				/>
			</div>
		</StateCell>
	</div>
</Specimen>

<Specimen
	file="src/lib/shared/ui/MarqueeText.svelte"
	provenance="real"
	note="w32 shared-complex: MarqueeText — ellipsis без переполнения и бегущая строка с измерением ResizeObserver, паузой на hover и reduced-motion. demo-props — mock (короткий и длинный заголовок)"
>
	<div class="ub-state-grid">
		<StateCell state="короткий текст · ellipsis без анимации" provenance="real">
			<div class="w-[220px] max-w-full rounded-md border border-border/60 p-3">
				<MarqueeText text="Короткий заголовок" class="text-sm font-medium" />
			</div>
		</StateCell>
		<StateCell state="длинный заголовок · бегущая строка" provenance="real">
			<div class="w-[260px] max-w-full rounded-md border border-border/60 p-3">
				<MarqueeText text={LONG_TITLE} class="text-sm font-medium" />
			</div>
		</StateCell>
	</div>
</Specimen>
