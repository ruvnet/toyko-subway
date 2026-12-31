import SwiftUI
import WidgetKit
import ActivityKit

@main struct TokyoIsland: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: Ride.self) { ctx in
            VStack(alignment: .leading) {
                Text(ctx.isStale ? "Check station signs" : ctx.state.station).font(.headline)
                Text("Next · " + ctx.state.next)
                Text("To " + ctx.attributes.destination).font(.caption)
            }.padding()
        } dynamicIsland: { ctx in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Image(systemName: "tram.fill") }
                DynamicIslandExpandedRegion(.trailing) { Text(String(ctx.state.remaining)) }
                DynamicIslandExpandedRegion(.bottom) { Text(ctx.isStale ? "Check station signs" : "Next · " + ctx.state.next) }
            } compactLeading: { Image(systemName: "tram.fill") }
              compactTrailing: { Text(ctx.isStale ? "?" : String(ctx.state.remaining)) }
              minimal: { Image(systemName: "tram.fill") }
        }
    }
}
