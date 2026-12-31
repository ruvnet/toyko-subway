import SwiftUI
import WatchKit

@main struct NextStopApp: App {
    @StateObject private var bridge = WatchBridge.shared
    var body: some Scene {
        WindowGroup {
            let info = bridge.summary
            ScrollView {
                VStack(alignment: .leading, spacing: 6) {
                    if let next = info["next"] {
                        Text(info["change"] == "1" ? "Transfer next" : "Next stop").font(.caption).foregroundStyle(.mint)
                        Text(next).font(.title3.bold())
                        Text(info["left",default:""] + " remaining").foregroundStyle(.orange)
                        Text("To " + info["end",default:""]).font(.caption)
                        if let t = Double(info["at",default:""]) {
                            Text(Date(timeIntervalSince1970:t),style:.relative).font(.caption2)
                        }
                    } else {
                        Text(info["done"] == "1" ? "Ride ended" : "Start a ride on iPhone")
                    }
                }
            }
            .onChange(of: info) { _, update in
                if update["change"] == "1" || update["left"] == "1" { WKInterfaceDevice.current().play(.notification) }
            }
        }
    }
}
