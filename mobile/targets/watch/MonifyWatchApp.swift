import SwiftUI
import WatchConnectivity

private let es = Locale.current.language.languageCode?.identifier == "es"
private func L(_ es_: String, _ en: String) -> String { es ? es_ : en }

/// Último resumen que mandó el iPhone (mismo JSON que los widgets) y envío de gastos nuevos.
final class Phone: NSObject, ObservableObject, WCSessionDelegate {
  struct Summary: Codable {
    var todayLabel = L("Puedes gastar hoy", "Safe to spend today")
    var today = "—"
    var todayOver = false
    var balanceLabel = L("Saldo", "Balance")
    var balance = "—"
    var updated = ""
  }

  @Published var summary = Summary()
  private let key = "monify.watch.summary"

  override init() {
    super.init()
    if let data = UserDefaults.standard.data(forKey: key), let s = try? JSONDecoder().decode(Summary.self, from: data) { summary = s }
    if WCSession.isSupported() {
      WCSession.default.delegate = self
      WCSession.default.activate()
    }
  }

  private func apply(_ context: [String: Any]) {
    guard let json = context["summary"] as? String, let data = json.data(using: .utf8),
          let s = try? JSONDecoder().decode(Summary.self, from: data) else { return }
    UserDefaults.standard.set(data, forKey: key)
    DispatchQueue.main.async { self.summary = s }
  }

  /// Se encola aunque el iPhone no esté cerca: iOS lo entrega cuando vuelve a haber conexión.
  func send(amount: String, note: String) {
    WCSession.default.transferUserInfo([
      "id": UUID().uuidString,
      "amount": amount,
      "note": String(note.prefix(80)),
      "date": Date().timeIntervalSince1970 * 1000,
    ])
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    apply(session.receivedApplicationContext)
  }

  func session(_ session: WCSession, didReceiveApplicationContext context: [String: Any]) { apply(context) }
}

@main
struct MonifyWatchApp: App {
  @StateObject private var phone = Phone()
  var body: some Scene {
    WindowGroup { NavigationStack { HomeView() }.environmentObject(phone) }
  }
}

struct HomeView: View {
  @EnvironmentObject var phone: Phone
  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 8) {
        Text(phone.summary.todayLabel).font(.footnote).foregroundStyle(.secondary)
        Text(phone.summary.today).font(.title2.bold()).foregroundStyle(phone.summary.todayOver ? Color("expense") : Color("brand"))
          .minimumScaleFactor(0.5).lineLimit(1)
        Text("\(phone.summary.balanceLabel): \(phone.summary.balance)").font(.footnote).lineLimit(1).minimumScaleFactor(0.6)
        NavigationLink { AddExpenseView() } label: { Label(L("Anotar gasto", "Add expense"), systemImage: "plus") }
          .tint(Color("brand"))
        if !phone.summary.updated.isEmpty {
          Text(L("Actualizado \(phone.summary.updated)", "Updated \(phone.summary.updated)")).font(.caption2).foregroundStyle(.tertiary)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
    .navigationTitle("Monify")
  }
}

/// Teclado para el monto (hasta 2 decimales) y una descripción opcional (dictado o Scribble).
struct AddExpenseView: View {
  @EnvironmentObject var phone: Phone
  @Environment(\.dismiss) private var dismiss
  @State private var amount = ""
  @State private var note = ""
  @State private var sent = false

  private var valid: Bool { (Double(amount) ?? 0) > 0 }

  private func press(_ key: String) {
    switch key {
    case "⌫": if !amount.isEmpty { amount.removeLast() }
    case ".": if !amount.contains(".") { amount += amount.isEmpty ? "0." : "." }
    default:
      if let dot = amount.firstIndex(of: "."), amount.distance(from: dot, to: amount.endIndex) > 2 { return }
      if amount.count < 9 { amount = amount == "0" ? key : amount + key }
    }
  }

  var body: some View {
    if sent {
      VStack(spacing: 8) {
        Image(systemName: "checkmark.circle.fill").font(.largeTitle).foregroundStyle(Color("brand"))
        Text(L("Enviado al iPhone", "Sent to iPhone")).multilineTextAlignment(.center)
      }
      .task {
        try? await Task.sleep(for: .seconds(1.2))
        dismiss()
      }
    } else {
      ScrollView {
        VStack(spacing: 6) {
          Text(amount.isEmpty ? "0" : amount).font(.title2.monospacedDigit().bold()).frame(maxWidth: .infinity, alignment: .trailing)
          Grid(horizontalSpacing: 4, verticalSpacing: 4) {
            ForEach([["1", "2", "3"], ["4", "5", "6"], ["7", "8", "9"], [".", "0", "⌫"]], id: \.self) { row in
              GridRow {
                ForEach(row, id: \.self) { k in
                  Button(k) { press(k) }.buttonStyle(.bordered).accessibilityLabel(k == "⌫" ? L("Borrar", "Delete") : k)
                }
              }
            }
          }
          TextField(L("Descripción", "Description"), text: $note)
          Button(L("Guardar", "Save")) {
            phone.send(amount: amount, note: note)
            sent = true
          }
          .buttonStyle(.borderedProminent).tint(Color("brand")).disabled(!valid)
        }
      }
      .navigationTitle(L("Gasto", "Expense"))
    }
  }
}
