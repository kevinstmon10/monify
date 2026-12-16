import Foundation
import WatchConnectivity

/// Puente con el Apple Watch: manda el resumen y guarda en cola los gastos anotados en el reloj
/// hasta que la app (JS) los registre y confirme (ver takeWatchExpenses / ackWatchExpenses).
final class WatchBridge: NSObject, WCSessionDelegate {
  static let shared = WatchBridge()
  static let queueKey = "monify.watch.queue"
  static let received = Notification.Name("MonifyWatchExpense")
  private var pendingSummary: String?

  func activate() {
    guard WCSession.isSupported(), WCSession.default.delegate == nil else { return }
    WCSession.default.delegate = self
    WCSession.default.activate()
  }

  func send(summary json: String) {
    pendingSummary = json
    let s = WCSession.default
    guard WCSession.isSupported(), s.activationState == .activated, s.isPaired, s.isWatchAppInstalled else { return }
    try? s.updateApplicationContext(["summary": json])
  }

  var queue: [[String: Any]] { UserDefaults.standard.array(forKey: Self.queueKey) as? [[String: Any]] ?? [] }

  func remove(ids: [String]) {
    UserDefaults.standard.set(queue.filter { !ids.contains($0["id"] as? String ?? "") }, forKey: Self.queueKey)
  }

  func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    if let json = pendingSummary { DispatchQueue.main.async { self.send(summary: json) } }
  }

  func sessionDidBecomeInactive(_ session: WCSession) {}
  func sessionDidDeactivate(_ session: WCSession) { session.activate() }

  /// Solo se aceptan campos con la forma esperada: lo que llega del reloj no decide nada más.
  func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
    guard let id = userInfo["id"] as? String, id.count <= 64,
          let amount = userInfo["amount"] as? String, amount.range(of: #"^\d{1,9}(\.\d{1,2})?$"#, options: .regularExpression) != nil,
          let date = userInfo["date"] as? Double else { return }
    let note = String((userInfo["note"] as? String ?? "").prefix(80))
    DispatchQueue.main.async {
      var q = self.queue
      guard !q.contains(where: { $0["id"] as? String == id }) else { return }
      q.append(["id": id, "amount": amount, "note": note, "date": date])
      UserDefaults.standard.set(Array(q.suffix(200)), forKey: Self.queueKey)
      NotificationCenter.default.post(name: Self.received, object: nil)
    }
  }
}
