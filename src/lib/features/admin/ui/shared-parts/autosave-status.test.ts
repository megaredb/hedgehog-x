import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { autosaveStatusView } from './autosave-status';

describe('autosave status view', () => {
	it('renders nothing for idle', () => {
		assert.equal(autosaveStatusView('idle'), null);
	});

	it('maps saving and saved to progress and ok', () => {
		assert.deepEqual(autosaveStatusView('saving'), {
			variant: 'progress',
			label: 'Сохранение…',
			icon: 'spinner'
		});
		assert.deepEqual(autosaveStatusView('saved'), {
			variant: 'ok',
			label: 'Сохранено',
			icon: 'check'
		});
	});

	it('maps dirty, invalid and error to their badges', () => {
		assert.deepEqual(autosaveStatusView('dirty'), {
			variant: 'warning',
			label: 'Есть изменения…',
			icon: null
		});
		assert.deepEqual(autosaveStatusView('invalid'), {
			variant: 'warning',
			label: 'Проверьте поля',
			icon: 'alert'
		});
		assert.deepEqual(autosaveStatusView('error'), {
			variant: 'error',
			label: 'Ошибка сохранения',
			icon: 'alert'
		});
	});
});
