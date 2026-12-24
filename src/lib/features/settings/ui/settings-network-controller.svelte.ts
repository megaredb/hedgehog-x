import { strings } from '$lib/shared/constants';
import {
	getActiveMirrorHost,
	getMirrorPreference,
	performManualSync,
	setMirrorPreference,
	type MirrorPreference
} from '$lib/features/settings/model/settings-helpers';
import { getPairedMirrorUrl, isRuHost, mirrorOption } from '$lib/shared/lib/utils';
import type { SiteMirror } from '$lib/shared/types';

export interface SettingsNetworkControllerDeps {
	getUrl: () => URL;
	getMirrors: () => readonly SiteMirror[] | undefined;
	showToast: (message: string) => void;
}

/** Mirror preference and host switch controls of the settings page. */
export function createSettingsNetworkController(deps: SettingsNetworkControllerDeps) {
	let mirrorPref = $state<MirrorPreference>('auto');
	let isSwitchingMirror = $state(false);

	const pairedMirrorUrl = $derived(getPairedMirrorUrl(deps.getUrl().href));
	const currentHostIsRu = $derived(isRuHost(deps.getUrl().hostname));
	const mirrorOptions = $derived([
		{
			value: 'auto',
			label: strings.settings.mirrorAutoLabel,
			description: strings.settings.mirrorAutoDesc
		},
		...(deps.getMirrors() ?? []).filter((mirror) => mirror.enabled).map(mirrorOption)
	]);
	const activeHost = $derived(getActiveMirrorHost(mirrorPref));

	function handleMirrorSelect(pref: MirrorPreference) {
		mirrorPref = pref;
		setMirrorPreference(pref);
		deps.showToast(
			strings.settings.toastMirrorSelected(
				mirrorOptions.find((m) => m.value === pref)?.label ?? pref
			)
		);
	}

	async function handleSwitchWebMirror() {
		if (!pairedMirrorUrl || isSwitchingMirror) return;
		isSwitchingMirror = true;
		try {
			await performManualSync();
		} catch {
			// Best effort flush before navigating to the paired domain.
		}
		window.location.assign(pairedMirrorUrl);
	}

	function init() {
		mirrorPref = getMirrorPreference();
		if (!mirrorOptions.some((option) => option.value === mirrorPref)) {
			mirrorPref = 'auto';
			setMirrorPreference('auto');
		}
	}

	return {
		get mirrorPref() {
			return mirrorPref;
		},
		get isSwitchingMirror() {
			return isSwitchingMirror;
		},
		get pairedMirrorUrl() {
			return pairedMirrorUrl;
		},
		get currentHostIsRu() {
			return currentHostIsRu;
		},
		get mirrorOptions() {
			return mirrorOptions;
		},
		get activeHost() {
			return activeHost;
		},
		handleMirrorSelect,
		handleSwitchWebMirror,
		init
	};
}

export type SettingsNetworkController = ReturnType<typeof createSettingsNetworkController>;
