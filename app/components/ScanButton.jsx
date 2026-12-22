import { CameraView, useCameraPermissions } from "expo-camera"
import ScanBarcode from "lucide-react-native/icons/scan-barcode"
import { useState } from "react"
import { Modal, Pressable, View } from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { tap } from "../lib/haptics"
import { Button } from "./ui/Button"
import { Icon } from "./ui/Icon"
import { Text } from "./ui/Text"

// Point the camera at a packet. The codes on food, and only those: a QR code
// beside the barcode is a link, not a product. Android only — a browser's
// camera needs HTTPS, so on the web the digits are typed (ScanButton.web.jsx).
const FOOD_CODES = { barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"] }

export function ScanButton({ onScan }) {
	const [scanning, setScanning] = useState(false)
	const [permission, requestPermission] = useCameraPermissions()
	const insets = useSafeAreaInsets()

	async function open() {
		const { granted } = permission?.granted ? permission : await requestPermission()
		if (granted) setScanning(true)
	}
	function close() {
		setScanning(false)
	}
	function scanned({ data }) {
		// The camera reports a code on every frame it sees it; the first one closes it.
		if (!scanning) return
		close()
		tap("logged")
		onScan(data)
	}

	return (
		<>
			<Pressable
				onPress={open}
				className="rounded-full p-xs active:bg-surface-container"
				accessibilityRole="button"
				accessibilityLabel="Scan a barcode"
			>
				<Icon as={ScanBarcode} className="text-primary" />
			</Pressable>
			<Modal visible={scanning} animationType="fade" onRequestClose={close}>
				<View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
					<View className="flex-1 overflow-hidden">
						<CameraView style={FILL} barcodeScannerSettings={FOOD_CODES} onBarcodeScanned={scanned} />
					</View>
					<View className="items-center gap-sm p-md">
						<Text variant="line">Point at the packet's barcode</Text>
						<Button variant="text" onPress={close}>
							<Text>Cancel</Text>
						</Button>
					</View>
				</View>
			</Modal>
		</>
	)
}

// A native view NativeWind does not style; it fills the box around it.
const FILL = { flex: 1 }
