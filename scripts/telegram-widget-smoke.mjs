#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const DEFAULT_HTML = [
	'<div style="padding:16px;font-family:sans-serif">',
	'<b>HEDGEHOG.INC</b><div>Локальная проверка HTML-виджета Telegram</div>',
	'</div>'
].join('');

const { values } = parseArgs({
	options: {
		'chat-id': { type: 'string' },
		'html-file': { type: 'string' },
		'allow-queries': { type: 'boolean', default: false }
	}
});

const token = process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN;
const chatId = values['chat-id'] || process.env.WIDGETS_TEST_CHAT_ID;
if (!token || !chatId) {
	console.error(
		'Нужны TELEGRAM_BOT_TOKEN (или BOT_TOKEN) в окружении и --chat-id / WIDGETS_TEST_CHAT_ID'
	);
	process.exit(2);
}

const html = values['html-file'] ? await readFile(values['html-file'], 'utf8') : DEFAULT_HTML;
const response = await fetch(`https://api.telegram.org/bot${token}/sendWidget`, {
	method: 'POST',
	headers: { 'content-type': 'application/json' },
	body: JSON.stringify({ chat_id: chatId, html, allow_queries: values['allow-queries'] })
});
const result = await response.json().catch(() => null);
if (result?.ok) {
	console.log(`sendWidget ok: message_id=${result.result?.message_id}`);
} else {
	console.error(
		`sendWidget failed: HTTP ${response.status} ${result?.description ?? 'unknown error'}`
	);
	if (result?.description?.includes('INPUT_MEDIA_WIDGET_NOT_ALLOWED')) {
		console.error(
			'Telegram сейчас не разрешает HTML-виджеты для обычных ботов. Это ответ платформы, не ошибка кода; повтори позже.'
		);
	}
	process.exitCode = 1;
}
