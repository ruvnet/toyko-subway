#if os(iOS) || os(watchOS)
import Foundation
import WatchConnectivity
import Combine

final class WatchBridge: NSObject, ObservableObject, WCSessionDelegate {
    static let shared = WatchBridge()
    @Published private(set) var summary = [String: String]()
    private var outgoing = [String: String]()
    override init() {
        super.init()
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }
    func session(_ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async {
            #if os(iOS)
            self.flush()
            #else
            if let snapshot = session.receivedApplicationContext as? [String:String] { self.summary = snapshot }
            #endif
        }
    }
    #if os(iOS)
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { session.activate() }
    func publish(_ snapshot: [String:String]) {
        outgoing = snapshot
        flush()
    }
    private func flush() {
        guard WCSession.isSupported(), !outgoing.isEmpty else { return }
        let session = WCSession.default
        guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled else { return }
        try? session.updateApplicationContext(outgoing)
    }
    #else
    func session(_ session: WCSession, didReceiveApplicationContext context: [String:Any]) {
        guard let snapshot = context as? [String:String] else { return }
        DispatchQueue.main.async { self.summary = snapshot }
    }
    #endif
}
#endif
