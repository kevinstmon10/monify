import AppIntents
import Foundation

// Acciones de Monify para Siri, Spotlight y la app Atajos (App Intents).
// Viven en la app (no en una librería) porque iOS solo las descubre ahí.
// Las que anotan algo abren Monify con el formulario listo; las consultas
// leen el resumen que la app deja en UserDefaults (modules/app-shortcuts).

private enum MonifyShortcut {
  static let pendingKey = "monify.shortcut.pending"

  /// Deja la ruta para que la app la abra (al arrancar o al recibir el aviso).
  static func open(_ path: String) {
    UserDefaults.standard.set(path, forKey: pendingKey)
    NotificationCenter.default.post(name: Notification.Name("MonifyShortcutPending"), object: nil)
  }

  static func txPath(type: String, amount: Double?, note: String?, scan: Bool = false) -> String {
    var c = URLComponents()
    c.path = "/tx"
    var items = [URLQueryItem(name: "type", value: type)]
    if let amount, amount > 0 { items.append(URLQueryItem(name: "amount", value: String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), amount))) }
    if let note, !note.isEmpty { items.append(URLQueryItem(name: "note", value: String(note.prefix(140)))) }
    if scan { items.append(URLQueryItem(name: "scan", value: "1")) }
    c.queryItems = items
    return c.string ?? "/tx?type=\(type)"
  }

  static func summary(_ key: String) -> String {
    UserDefaults.standard.string(forKey: "monify.shortcut.\(key)")
      ?? String(localized: "Abre Monify una vez para preparar tu resumen.")
  }
}

struct AddExpenseIntent: AppIntent {
  static let title: LocalizedStringResource = "Anotar gasto"
  static let description = IntentDescription("Abre Monify con un gasto nuevo listo para guardar.")
  static let openAppWhenRun = true

  @Parameter(title: "Monto") var amount: Double?
  @Parameter(title: "Descripción") var note: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Anotar gasto de \(\.$amount)") { \.$note }
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    MonifyShortcut.open(MonifyShortcut.txPath(type: "expense", amount: amount, note: note))
    return .result()
  }
}

/// Para la automatización de Atajos "Transacción" (Wallet/Apple Pay): guarda la compra sin abrir la app.
/// Va a la misma cola que los gastos del Apple Watch; Monify la registra al abrirse (useWatchInbox).
struct LogPurchaseIntent: AppIntent {
  static let title: LocalizedStringResource = "Registrar compra"
  static let description = IntentDescription("Guarda una compra en Monify sin abrir la app. Úsala en la automatización \"Transacción\" de Wallet.")
  static let openAppWhenRun = false

  @Parameter(title: "Monto") var amount: Double
  @Parameter(title: "Comercio") var merchant: String?
  @Parameter(title: "Tarjeta", description: "La tarjeta de Wallet; Monify la anota en la cuenta ligada a ella.") var card: String?
  @Parameter(title: "Nombre / transacción", description: "Se usa como descripción si no llega el comercio.") var name: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Registrar compra de \(\.$amount) en \(\.$merchant) con \(\.$card)") { \.$name }
  }

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    // Mismas reglas que lo que llega del reloj: monto positivo y textos cortos.
    guard amount > 0, amount < 1_000_000_000 else { return .result(dialog: "Monto no válido") }
    let value = String(format: "%.2f", locale: Locale(identifier: "en_US_POSIX"), amount)
    let shop = (merchant ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let label = (name ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    let note = String((shop.isEmpty ? label : shop).prefix(80))
    var q = UserDefaults.standard.array(forKey: "monify.watch.queue") as? [[String: Any]] ?? []
    q.append([
      "id": UUID().uuidString,
      "amount": value,
      "note": note,
      "card": String((card ?? "").trimmingCharacters(in: .whitespacesAndNewlines).prefix(60)),
      "date": Date().timeIntervalSince1970 * 1000,
    ])
    UserDefaults.standard.set(Array(q.suffix(200)), forKey: "monify.watch.queue")
    NotificationCenter.default.post(name: Notification.Name("MonifyWatchExpense"), object: nil)
    return .result(dialog: IntentDialog("Anotado en Monify: \(value)\(note.isEmpty ? "" : " · \(note)")"))
  }
}

/// Para las automatizaciones "Mensaje" y "Correo" de Atajos: guarda el texto del aviso del banco sin abrir la app.
/// Monify lo lee al abrirse (src/core/utils/bankAlert.ts); si no es un cargo o depósito claro, lo descarta.
struct LogBankAlertIntent: AppIntent {
  static let title: LocalizedStringResource = "Leer aviso del banco"
  static let description = IntentDescription("Anota en Monify el cargo o depósito de un SMS o correo de tu banco, sin abrir la app.")
  static let openAppWhenRun = false

  @Parameter(title: "Texto del aviso") var text: String

  static var parameterSummary: some ParameterSummary {
    Summary("Leer aviso del banco \(\.$text)")
  }

  @MainActor
  func perform() async throws -> some IntentResult & ProvidesDialog {
    let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !body.isEmpty else { return .result(dialog: "Aviso vacío") }
    var q = UserDefaults.standard.array(forKey: "monify.watch.queue") as? [[String: Any]] ?? []
    q.append([
      "id": UUID().uuidString,
      "amount": "",
      "note": "",
      "alert": String(body.prefix(500)),
      "date": Date().timeIntervalSince1970 * 1000,
    ])
    UserDefaults.standard.set(Array(q.suffix(200)), forKey: "monify.watch.queue")
    NotificationCenter.default.post(name: Notification.Name("MonifyWatchExpense"), object: nil)
    return .result(dialog: "Aviso recibido en Monify")
  }
}

struct AddIncomeIntent: AppIntent {
  static let title: LocalizedStringResource = "Anotar ingreso"
  static let description = IntentDescription("Abre Monify con un ingreso nuevo listo para guardar.")
  static let openAppWhenRun = true

  @Parameter(title: "Monto") var amount: Double?
  @Parameter(title: "Descripción") var note: String?

  static var parameterSummary: some ParameterSummary {
    Summary("Anotar ingreso de \(\.$amount)") { \.$note }
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    MonifyShortcut.open(MonifyShortcut.txPath(type: "income", amount: amount, note: note))
    return .result()
  }
}

struct ScanReceiptIntent: AppIntent {
  static let title: LocalizedStringResource = "Escanear ticket"
  static let description = IntentDescription("Abre la cámara de Monify para leer un ticket.")
  static let openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    MonifyShortcut.open(MonifyShortcut.txPath(type: "expense", amount: nil, note: nil, scan: true))
    return .result()
  }
}

struct MonthSpendingIntent: AppIntent {
  static let title: LocalizedStringResource = "Gasto del mes"
  static let description = IntentDescription("Dice cuánto llevas gastado este mes, sin abrir Monify.")

  func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
    let text = MonifyShortcut.summary("spent")
    return .result(value: text, dialog: IntentDialog("\(text)"))
  }
}

struct SafeToSpendIntent: AppIntent {
  static let title: LocalizedStringResource = "Puedes gastar hoy"
  static let description = IntentDescription("Dice cuánto puedes gastar hoy sin quedarte corto este mes, sin abrir Monify.")

  func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
    let text = MonifyShortcut.summary("today")
    return .result(value: text, dialog: IntentDialog("\(text)"))
  }
}

struct BalanceIntent: AppIntent {
  static let title: LocalizedStringResource = "Saldo total"
  static let description = IntentDescription("Dice el saldo de todas tus cuentas, sin abrir Monify.")

  func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
    let text = MonifyShortcut.summary("balance")
    return .result(value: text, dialog: IntentDialog("\(text)"))
  }
}

/// Frases de Siri listas para usar, sin armar el atajo a mano.
@available(iOS 17.0, *)
struct MonifyShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: AddExpenseIntent(),
      phrases: ["Anota un gasto en \(.applicationName)", "Nuevo gasto en \(.applicationName)", "Add an expense in \(.applicationName)"],
      shortTitle: "Anotar gasto",
      systemImageName: "minus.circle"
    )
    AppShortcut(
      intent: AddIncomeIntent(),
      phrases: ["Anota un ingreso en \(.applicationName)", "Nuevo ingreso en \(.applicationName)", "Add income in \(.applicationName)"],
      shortTitle: "Anotar ingreso",
      systemImageName: "plus.circle"
    )
    AppShortcut(
      intent: ScanReceiptIntent(),
      phrases: ["Escanea un ticket con \(.applicationName)", "Scan a receipt with \(.applicationName)"],
      shortTitle: "Escanear ticket",
      systemImageName: "doc.text.viewfinder"
    )
    AppShortcut(
      intent: MonthSpendingIntent(),
      phrases: ["¿Cuánto llevo gastado en \(.applicationName)?", "Gasto del mes en \(.applicationName)", "How much did I spend in \(.applicationName)"],
      shortTitle: "Gasto del mes",
      systemImageName: "chart.bar"
    )
    AppShortcut(
      intent: SafeToSpendIntent(),
      phrases: ["¿Cuánto puedo gastar hoy en \(.applicationName)?", "Puedo gastar hoy en \(.applicationName)", "How much can I spend today in \(.applicationName)"],
      shortTitle: "Puedes gastar hoy",
      systemImageName: "wallet.pass"
    )
    AppShortcut(
      intent: BalanceIntent(),
      phrases: ["¿Cuál es mi saldo en \(.applicationName)?", "Saldo total en \(.applicationName)", "What's my balance in \(.applicationName)"],
      shortTitle: "Saldo total",
      systemImageName: "banknote"
    )
  }
}
