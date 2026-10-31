import { ExpoSpeechRecognitionModule } from "expo-speech-recognition"
import { Platform } from "react-native"

// The device's own recognizer, English only (V0.1 feature 15). Only the words
// are kept — they become the line; no audio is recorded or stored.

// On Android a recognizer must be on the device or picked in Settings → voice
// input; a phone with neither (GrapheneOS without Google) shows no mic rather
// than one that fails on every tap.
export function available() {
	if (!ExpoSpeechRecognitionModule.isRecognitionAvailable()) return false
	if (Platform.OS !== "android") return true
	return (
		ExpoSpeechRecognitionModule.supportsOnDeviceRecognition() ||
		ExpoSpeechRecognitionModule.getDefaultRecognitionService().packageName !== ""
	)
}

export async function startListening() {
	ExpoSpeechRecognitionModule.start({
		lang: "en-US",
		interimResults: true,
		maxAlternatives: 1,
		requiresOnDeviceRecognition: await onDeviceReady(),
	})
}

export function stopListening() {
	ExpoSpeechRecognitionModule.stop()
}

// Android 13+ recognizes on the device once its English model is installed.
// When it is not, Android is asked once per launch to fetch it (a dialog on 13,
// a download on 14+); until it lands the default service is used — which may
// send audio to Google — so the button still works on first use.
let askedForModel = false
async function onDeviceReady() {
	if (Platform.OS !== "android" || !ExpoSpeechRecognitionModule.supportsOnDeviceRecognition()) {
		return false
	}
	try {
		const { installedLocales } = await ExpoSpeechRecognitionModule.getSupportedLocales({})
		if (installedLocales.some((locale) => locale.startsWith("en"))) return true
		if (!askedForModel) {
			askedForModel = true
			ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: "en-US" }).catch(() => undefined)
		}
		return false
	} catch {
		return false
	}
}
