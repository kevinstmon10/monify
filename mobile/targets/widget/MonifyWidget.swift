import SwiftUI
import WidgetKit

/// Lo que la app deja en el App Group (textos ya traducidos y formateados; con modo discreto, sin montos).
struct Summary: Codable {
  var todayLabel = "Puedes gastar hoy"
  var today = "—"
  var todayOver = false
  var balanceLabel = "Saldo"
  var balance = "—"
  var spentLabel = "Gastado este mes"
  var spent = "—"
  var budgetLabel = "Presupuestos"
  var budget = "—"
  var budgetRatio: Double?
  var updated = ""

  static let group = "group.com.kevinmontoya.monify"

  static func load() -> Summary {
    guard let data = UserDefaults(suiteName: group)?.data(forKey: "monify.widget"),
          let s = try? JSONDecoder().decode(Summary.self, from: data) else { return Summary() }
    return s
  }
}

struct Entry: TimelineEntry {
  let date: Date
  let summary: Summary
}

struct Provider: TimelineProvider {
  func placeholder(in context: Context) -> Entry { Entry(date: .now, summary: Summary(today: "$450.00", balance: "$12,340.00", spent: "$8,120.00", budget: "$8,120 / $10,000", budgetRatio: 0.81)) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : Entry(date: .now, summary: .load()))
  }
  /// La app pide recargar cada vez que cambian los datos; aparte, una vez por hora.
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    completion(Timeline(entries: [Entry(date: .now, summary: .load())], policy: .after(.now.addingTimeInterval(3600))))
  }
}

struct MonifyWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: Entry
  var s: Summary { entry.summary }
  var todayColor: Color { s.todayOver ? Color("expense") : Color("brand") }

  var body: some View {
    content
      .widgetURL(URL(string: "monify://"))
      .containerBackground(.fill.tertiary, for: .widget)
  }

  @ViewBuilder var content: some View {
    switch family {
    case .accessoryInline:
      Text("\(s.todayLabel): \(s.today)")
    case .accessoryCircular:
      if let r = s.budgetRatio {
        Gauge(value: min(r, 1)) { Image(systemName: "chart.pie") } currentValueLabel: { Text("\(Int((r * 100).rounded()))") }
          .gaugeStyle(.accessoryCircularCapacity)
      } else {
        Image(systemName: "dollarsign.circle").font(.title)
      }
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 1) {
        Text(s.todayLabel).font(.caption).widgetAccentable()
        Text(s.today).font(.headline).minimumScaleFactor(0.6).lineLimit(1)
        Text("\(s.balanceLabel): \(s.balance)").font(.caption2).lineLimit(1)
      }
    case .systemMedium:
      HStack(alignment: .top, spacing: 16) {
        VStack(alignment: .leading, spacing: 4) {
          Text(s.todayLabel).font(.caption).foregroundStyle(.secondary)
          Text(s.today).font(.title2.bold()).foregroundStyle(todayColor).minimumScaleFactor(0.5).lineLimit(1)
          Spacer()
          Text(s.updated).font(.caption2).foregroundStyle(.tertiary)
        }
        VStack(alignment: .leading, spacing: 6) {
          row(s.balanceLabel, s.balance)
          row(s.spentLabel, s.spent)
          VStack(alignment: .leading, spacing: 2) {
            row(s.budgetLabel, s.budget)
            if let r = s.budgetRatio {
              ProgressView(value: min(r, 1)).tint(r > 1 ? Color("expense") : Color("brand"))
            }
          }
        }
      }
    default:
      VStack(alignment: .leading, spacing: 4) {
        Text(s.todayLabel).font(.caption).foregroundStyle(.secondary)
        Text(s.today).font(.title2.bold()).foregroundStyle(todayColor).minimumScaleFactor(0.5).lineLimit(1)
        Spacer()
        Text(s.balanceLabel).font(.caption2).foregroundStyle(.secondary)
        Text(s.balance).font(.subheadline.weight(.semibold)).minimumScaleFactor(0.6).lineLimit(1)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }

  func row(_ label: String, _ value: String) -> some View {
    VStack(alignment: .leading, spacing: 0) {
      Text(label).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
      Text(value).font(.subheadline.weight(.semibold)).minimumScaleFactor(0.6).lineLimit(1)
    }
  }
}

struct MonifyWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "MonifyWidget", provider: Provider()) { MonifyWidgetView(entry: $0) }
      .configurationDisplayName("Monify")
      .description("Lo que puedes gastar hoy, tu saldo y tus presupuestos.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryInline, .accessoryCircular, .accessoryRectangular])
  }
}

@main
struct MonifyWidgets: WidgetBundle {
  var body: some Widget { MonifyWidget() }
}
