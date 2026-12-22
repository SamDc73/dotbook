import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition"
import Mic from "lucide-react-native/icons/mic"
import { useRef, useState } from "react"
import { available, startListening, stopListening } from "../voice/recognizer"
import { IconButton } from "./ui/IconButton"

// Tap to start, tap to stop. Not hold-to-talk: the recognizer ends on its own
// after the final result, and a release outside the button is not reliably
// delivered on web, which would leave the microphone open.
//
// `onTranscript` fires as words arrive, so the composer shows what was heard;
// `onDone` fires once with the final transcript. Only the words are kept.
export function MicButton({ onTranscript, onDone }) {
	const [listening, setListening] = useState(false)
	// What has been heard so far — not state, nothing renders from it.
	const heard = useRef("")

	useSpeechRecognitionEvent("start", () => setListening(true))
	useSpeechRecognitionEvent("result", (event) => {
		heard.current = event.results[0]?.transcript ?? ""
		onTranscript(heard.current)
	})
	useSpeechRecognitionEvent("end", () => {
		setListening(false)
		// No speech heard: nothing is written and nothing nags.
		if (heard.current) onDone(heard.current)
		heard.current = ""
	})

	if (!available()) return null

	async function toggle() {
		if (listening) {
			stopListening()
			return
		}
		const { granted } = await ExpoSpeechRecognitionModule.requestPermissionsAsync()
		if (!granted) return
		heard.current = ""
		await startListening()
	}

	return (
		<IconButton
			as={Mic}
			label={listening ? "Stop recording" : "Record a voice note"}
			onPress={toggle}
			className={listening ? "-my-xs -mr-xs bg-error-container" : "-my-xs -mr-xs"}
			iconClassName={listening ? "text-on-error-container" : "text-outline"}
		/>
	)
}
