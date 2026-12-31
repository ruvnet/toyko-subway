import SwiftUI
import CoreLocation
import CoreMotion
import ActivityKit
import UserNotifications
import VisionKit
import AVFoundation
import UIKit

struct Stop: Decodable {
    let id, en, ja: String
    let lat, lon: Double
    let codes: [String]
    var label: String { en + "  " + ja }
    var location: CLLocation { CLLocation(latitude: lat, longitude: lon) }
}
@MainActor final class Trip: NSObject, ObservableObject, CLLocationManagerDelegate {
    let stops: [Stop] = (try? JSONDecoder().decode([Stop].self, from: Data(contentsOf: Bundle.main.url(forResource: "stops", withExtension: "json")!))) ?? []
    @Published var path: [Stop] = []
    @Published var index = 0
    @Published var message = "Open a planned subway route, then choose iPhone."
    @Published var sensor = "No motion readings"
    @Published var active = false
    @Published var scanResult = ""
    let gps = CLLocationManager(), motion = CMMotionManager(), altitude = CMAltimeter()
    var activity: Activity<Ride>?
    @Published var voice = false
    @Published var haptics = true
    let speaker = AVSpeechSynthesizer()
    var transfers = Set<String>()
    var candidate: Date?
    var pressure = 0.0
    var features = [Double]()
    @Published var learn = false
    override init() { super.init(); gps.delegate = self }
    func open(_ url: URL) {
        guard !active, url.scheme == "tokyoride", url.host == "trip",
              let raw = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first(where: {$0.name=="stops"})?.value else { return }
        let ids = raw.split(separator: ",").map(String.init)
        let route = ids.compactMap { id in stops.first(where: {$0.id==id}) }
        guard ids.count == route.count, (2...100).contains(route.count) else {message="Invalid route";return}
        let changeList = URLComponents(url:url,resolvingAgainstBaseURL:false)?.queryItems?.first(where:{$0.name=="changes"})?.value ?? ""
        transfers=Set(changeList.split(separator:",").map(String.init))
        path=route;index=0;message="Confirm you are at " + route[0].label
    }
    var snapshot: ActivityContent<Ride.ContentState> {
        let state = Ride.ContentState(station:path[index].label,next:index+1<path.count ? path[index+1].label : "Destination",remaining:path.count-index-1)
        return ActivityContent(state:state,staleDate:Date().addingTimeInterval(180))
    }
    private func publishRide(){
        guard active, index + 1 < path.count, let end = path.last else {return}
        let next = path[index + 1]
        WatchBridge.shared.publish(["next":next.label, "left":String(path.count-index-1),
            "end":end.label,"change":transfers.contains(next.id) ? "1":"0",
            "at":String(Date().timeIntervalSince1970)])
    }
    func start() {
        guard !active, index+1<path.count else {return}
        active=true;candidate=nil;features=[];message="Tracking · confirm signs underground"
        publishRide()
        gps.requestWhenInUseAuthorization()
        gps.allowsBackgroundLocationUpdates=true;gps.showsBackgroundLocationIndicator=true
        gps.desiredAccuracy=kCLLocationAccuracyBest;gps.distanceFilter=kCLDistanceFilterNone;gps.startUpdatingLocation()
        Task { _ = try? await UNUserNotificationCenter.current().requestAuthorization(options:[.alert,.sound]) }
        if ActivityAuthorizationInfo().areActivitiesEnabled {
            activity=try? Activity.request(attributes:Ride(destination:path.last!.label),content:snapshot,pushType:nil)
        }
        if CMAltimeter.isRelativeAltitudeAvailable(){
            altitude.startRelativeAltitudeUpdates(to:.main){ [weak self] sample,_ in
                if let p=sample?.pressure.doubleValue {self?.pressure=p}
            }
        }
        motion.deviceMotionUpdateInterval=0.2
        motion.startDeviceMotionUpdates(using:.xArbitraryCorrectedZVertical,to:.main){ [weak self] sample,_ in
            guard let self, self.active, let m=sample else {return}
            let a=m.userAcceleration,r=m.rotationRate,h=m.magneticField.field
            let rms=sqrt(a.x*a.x+a.y*a.y+a.z*a.z), spin=sqrt(r.x*r.x+r.y*r.y+r.z*r.z)
            let mag=sqrt(h.x*h.x+h.y*h.y+h.z*h.z)
            self.sensor=String(format:"%.2f g · %.1f rad/s · %.1f µT · %.2f kPa",rms,spin,mag,self.pressure)
            guard self.learn, spin<1.5, mag>0, self.pressure>0, self.features.count<4500 else {return}
            self.features += [rms,mag,self.pressure]
        }
    }
    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard active,index+1<path.count,let f=locations.last,abs(f.timestamp.timeIntervalSinceNow)<12,
              f.horizontalAccuracy>0,f.horizontalAccuracy<45,f.speed<4 else {candidate=nil;return}
        let nearest=path[index...].map{($0.id,f.distance(from:$0.location))}.sorted{$0.1<$1.1}
        guard nearest.count>1,nearest[0].0==path[index+1].id,nearest[0].1<85,
              nearest[1].1-nearest[0].1>2*f.horizontalAccuracy else {candidate=nil;return}
        if let t=candidate, f.timestamp.timeIntervalSince(t)>4, f.timestamp.timeIntervalSince(t)<24 {advance(manual:false)}
        else if candidate==nil || f.timestamp.timeIntervalSince(candidate!)>=24 {candidate=f.timestamp}
    }
    func locationManager(_ manager: CLLocationManager,didFailWithError error: Error){candidate=nil;message="GPS unavailable · confirm the station manually"}
    func advance(manual:Bool){
        guard active,index+1<path.count else {return}
        if manual && learn && features.count>=90 {
            var vector=[Double]()
            let frames=features.count/3
            for i in 0..<10 {
                let range=(i*frames/10)..<((i+1)*frames/10)
                for j in 0..<3 {
                    let avg=range.reduce(0.0){$0+features[3*$1+j]}/Double(range.count)
                    vector.append(j==2 ? (avg-features[2])*10 : (j==1 ? avg/100:avg))
                }
            }
            let key=path[index].id+">"+path[index+1].id
            var records=(UserDefaults.standard.dictionary(forKey:"fingerprints") as? [String:[Double]]) ?? [:]
            if let previous=records[key] {
                let delta=zip(previous,vector).reduce(0.0){$0+pow($1.0-$1.1,2)}
                sensor=String(format:"Repeat segment RMS difference %.3f",sqrt(delta/30))
            }
            records[key]=vector;UserDefaults.standard.set(records,forKey:"fingerprints")
        }
        features=[];candidate=nil;index+=1
        let left=path.count-index-1
        message=(manual ? "Confirmed · ":"Possible stop · ")+path[index].label
        let change = transfers.contains(path[index].id)
        let upcoming = left > 0 && transfers.contains(path[index+1].id)
        if left<=1 || change || upcoming {
            let c=UNMutableNotificationContent();c.title=left==0 ? "Check for arrival" : change ? "Check transfer" : upcoming ? "Transfer at next stop" : "One stop remaining"
            c.body=message;c.sound = .default
            if UIApplication.shared.applicationState == .active {
                if haptics { UINotificationFeedbackGenerator().notificationOccurred(.warning) }
                if voice { speaker.speak(AVSpeechUtterance(string:c.title + ". " + path[index].en)) }
            }
            UNUserNotificationCenter.current().add(UNNotificationRequest(identifier:UUID().uuidString,content:c,trigger:nil))
        }
        publishRide()
        if left==0 { stop() } else if let activity {let s=snapshot;Task { await activity.update(s) }}
    }
    func stop(){
        gps.stopUpdatingLocation();motion.stopDeviceMotionUpdates();altitude.stopRelativeAltitudeUpdates()
        active=false;features=[]
        WatchBridge.shared.publish(["done":"1"])
        if let a=activity {let s=snapshot;Task{await a.end(s,dismissalPolicy:.immediate)};activity=nil}
    }
    func recognize(_ value:String){
        let q=value.trimmingCharacters(in:.whitespacesAndNewlines).uppercased().replacingOccurrences(of:" ",with:"")
        scanResult=stops.first(where:{$0.ja==q || $0.ja+"駅"==q || $0.codes.contains(where:{$0.uppercased()==q})})?.label ?? "Tap a station name or line code"
    }
}
struct Lens: UIViewControllerRepresentable {
    let onRead:(String)->Void
    class Delegate:NSObject,DataScannerViewControllerDelegate {
        let read:(String)->Void
        init(_ f:@escaping(String)->Void){read=f}
        func dataScanner(_ dataScanner: DataScannerViewController,didTapOn item:RecognizedItem){
            if case .text(let t)=item {read(t.transcript)}
        }
    }
    func makeCoordinator()->Delegate{Delegate(onRead)}
    func makeUIViewController(context:Context)->DataScannerViewController{
        let camera=DataScannerViewController(recognizedDataTypes:[.text(languages:["ja-JP","en-US"])],qualityLevel:.accurate,recognizesMultipleItems:true,isHighlightingEnabled:true)
        camera.delegate=context.coordinator;try? camera.startScanning();return camera
    }
    func updateUIViewController(_ uiViewController:DataScannerViewController,context:Context){}
    static func dismantleUIViewController(_ vc:DataScannerViewController,coordinator:Delegate){vc.stopScanning()}
}
@main struct TokyoRideApp:App {
    @StateObject var trip=Trip()
    @State var lens=false
    var body:some Scene {
        WindowGroup {
            NavigationStack {
                List {
                    Section("Current journey"){
                        Text(trip.message)
                        if trip.index+1<trip.path.count {Text("Next · "+trip.path[trip.index+1].label).bold()}
                        if trip.active {
                            Button("Confirm next station"){trip.advance(manual:true)}
                            Button("End tracking",role:.destructive){trip.stop()}
                        } else if trip.index+1<trip.path.count {
                            Button("Confirm start and track"){trip.start()}
                        }
                        Link("Open subway planner",destination:URL(string:"https://tokyo-subway-explorer-ruv.ruv.chatgpt.site/")!)
                    }
                    Section("Ride alerts"){
                        Toggle("Spoken alerts in foreground",isOn:$trip.voice)
                        Toggle("Haptics in foreground",isOn:$trip.haptics)
                        Text("For locked screen alerts, enable notifications. Check platform signs before changing trains.")
                    }
                    Section("Sensors"){
                        Text(trip.sensor)
                        Toggle("Learn manually confirmed segments locally",isOn:$trip.learn).disabled(trip.active)
                        Button("Erase learned segments",role:.destructive){UserDefaults.standard.removeObject(forKey:"fingerprints")}.disabled(trip.active)
                        Text("Motion fingerprints are experimental. Only location fixes or your confirmation advance the ride.")
                    }
                    if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
                        Button("Scan station sign"){lens=true}
                    }
                    ForEach(trip.path.indices,id:\.self){i in Text(trip.path[i].label)}
                }.navigationTitle("Tokyo Ride").onOpenURL{trip.open($0)}
                .sheet(isPresented:$lens){VStack{Lens(onRead:trip.recognize);Text(trip.scanResult);Button("Close"){lens=false}}}
            }
        }
    }
}
