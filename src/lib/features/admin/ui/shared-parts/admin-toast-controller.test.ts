import { describe, it, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createAdminToastController, type AdminToastMessage } from './admin-toast-controller';

function setup() {
	const seen: (AdminToastMessage | null)[] = [];
	const controller = createAdminToastController((message) => seen.push(message));
	return { seen, controller };
}

describe('admin toast controller', () => {
	it('auto-dismisses a success toast after its timeout', (t) => {
		mock.timers.enable({ apis: ['setTimeout'] });
		t.after(() => mock.timers.reset());
		const { seen, controller } = setup();

		controller.success('Сохранено');
		assert.deepEqual(seen.at(-1), { kind: 'success', text: 'Сохранено' });
		mock.timers.tick(4999);
		assert.deepEqual(seen.at(-1), { kind: 'success', text: 'Сохранено' });
		mock.timers.tick(1);
		assert.equal(seen.at(-1), null);
	});

	it('keeps an error until it is dismissed', (t) => {
		mock.timers.enable({ apis: ['setTimeout'] });
		t.after(() => mock.timers.reset());
		const { seen, controller } = setup();

		controller.error('Не удалось');
		mock.timers.tick(60_000);
		assert.deepEqual(seen.at(-1), { kind: 'error', text: 'Не удалось' });

		controller.dismiss();
		assert.equal(seen.at(-1), null);
	});

	it('supports an explicit show timeout', (t) => {
		mock.timers.enable({ apis: ['setTimeout'] });
		t.after(() => mock.timers.reset());
		const { seen, controller } = setup();

		controller.show('success', 'Коротко', 100);
		mock.timers.tick(99);
		assert.notEqual(seen.at(-1), null);
		mock.timers.tick(1);
		assert.equal(seen.at(-1), null);
	});

	it('cancels the previous success timer when an error replaces it', (t) => {
		mock.timers.enable({ apis: ['setTimeout'] });
		t.after(() => mock.timers.reset());
		const { seen, controller } = setup();

		controller.success('Было');
		mock.timers.tick(4000);
		controller.error('Стало');
		mock.timers.tick(2000);
		assert.deepEqual(seen.at(-1), { kind: 'error', text: 'Стало' });
	});

	it('restarts the timeout for the next success toast', (t) => {
		mock.timers.enable({ apis: ['setTimeout'] });
		t.after(() => mock.timers.reset());
		const { seen, controller } = setup();

		controller.success('Первый');
		mock.timers.tick(4000);
		controller.success('Второй');
		mock.timers.tick(4000);
		assert.deepEqual(seen.at(-1), { kind: 'success', text: 'Второй' });
		mock.timers.tick(1000);
		assert.equal(seen.at(-1), null);
	});

	it('dismiss cancels a pending auto-dismiss', (t) => {
		mock.timers.enable({ apis: ['setTimeout'] });
		t.after(() => mock.timers.reset());
		const { seen, controller } = setup();

		controller.success('Сейчас');
		controller.dismiss();
		const afterDismiss = seen.length;
		mock.timers.tick(5000);
		assert.equal(seen.length, afterDismiss);
		assert.equal(seen.at(-1), null);
	});
});
