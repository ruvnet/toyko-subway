import ActivityKit
struct Ride: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        let station: String
        let next: String
        let remaining: Int
    }
    let destination: String
}
