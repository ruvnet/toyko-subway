# Tokyo Ride for iOS 17+

Uncompiled source prototype. Install XcodeGen on a Mac and run xcodegen generate in this directory. Open TokyoRide.xcodeproj. Use your own signing team and unique bundle identifiers on all three targets, including WKCompanionAppBundleIdentifier. Build for a physical iPhone. Camera, motion and location require permission. Test whether the scanner starts after the prompt and reopen it if needed.

From a planned route in the web app, choose iPhone. The custom scheme passes only station and transfer IDs. Inspect the route before starting. Always check platform signs. Use manual confirmation when satellite reception is weak. This prototype has no guaranteed background delivery, guaranteed transfer warnings, timetable feed or calibrated indoor positioning. iOS may suspend sensors. Pressure, rotation and magnetic readings require supported hardware. The optional training switch retains one 30 element summary per manually confirmed directed segment in app preferences. It does not infer the next station. End tracking before erasing. No network telemetry.

Acceptance requires signed device tests including denial of each permission, screen lock, stale fixes, two stations close together, termination, end ride, deletion, Dynamic Island updates and repeated field rides on separate days. No performance or accuracy claims yet.

Station centers derived from MLIT Railway Data N02 2025, CC BY 4.0. https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html

The watchOS 10 target mirrors the next station, destination, remaining count and update age over WatchConnectivity. It receives no coordinates. Watch delivery may be delayed. Haptics require a view update. Test pairing, disconnection, transfer, manual advancement and ending a ride on real devices before distribution.
