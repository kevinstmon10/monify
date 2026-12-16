import CoreSpotlight
import ExpoModulesCore
import WidgetKit

/// Guarda en el teléfono los textos que responden los Atajos ("Gasto del mes", "Saldo total").
/// Las acciones (App Intents) viven en la app y leen estas mismas claves de UserDefaults.
public class AppShortcutsModule: Module {
  static let domain = "monify.transactions"
  static let summaryKeys = ["spent", "balance", "today"]
  /// Compartido con el widget y el reloj.
  static let group = UserDefaults(suiteName: "group.com.kevinmontoya.monify")
  static let widgetKey = "monify.widget"
  private var observer: NSObjectProtocol?
  private var watchObserver: NSObjectProtocol?

  public func definition() -> ModuleDefinition {
    Name("AppShortcuts")

    /// Un atajo dejó una pantalla por abrir (ver MonifyIntents.swift).
    Events("onPending", "onWatch")

    OnCreate { WatchBridge.shared.activate() }

    OnStartObserving {
      self.observer = NotificationCenter.default.addObserver(forName: Notification.Name("MonifyShortcutPending"), object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("onPending", [:])
      }
      self.watchObserver = NotificationCenter.default.addObserver(forName: WatchBridge.received, object: nil, queue: .main) { [weak self] _ in
        self?.sendEvent("onWatch", [:])
      }
    }

    OnStopObserving {
      if let observer = self.observer { NotificationCenter.default.removeObserver(observer) }
      self.observer = nil
      if let watchObserver = self.watchObserver { NotificationCenter.default.removeObserver(watchObserver) }
      self.watchObserver = nil
    }

    /// Devuelve y borra la ruta pendiente, así se abre una sola vez.
    Function("takePending") { () -> String? in
      let defaults = UserDefaults.standard
      let path = defaults.string(forKey: "monify.shortcut.pending")
      defaults.removeObject(forKey: "monify.shortcut.pending")
      return path
    }

    /// Textos que leen las acciones de Atajos: spent, balance, today.
    Function("setSummary") { (values: [String: String]) in
      let defaults = UserDefaults.standard
      for (key, text) in values where Self.summaryKeys.contains(key) {
        defaults.set(text, forKey: "monify.shortcut.\(key)")
      }
    }

    /// Reemplaza los movimientos que Spotlight conoce. Solo texto ya formateado; nada sale del teléfono.
    AsyncFunction("indexTransactions") { (ids: [String], titles: [String], details: [String], promise: Promise) in
      let items = zip(ids, zip(titles, details)).map { id, text -> CSSearchableItem in
        let attrs = CSSearchableItemAttributeSet(contentType: .text)
        attrs.title = text.0
        attrs.contentDescription = text.1
        return CSSearchableItem(uniqueIdentifier: id, domainIdentifier: Self.domain, attributeSet: attrs)
      }
      let index = CSSearchableIndex.default()
      index.deleteSearchableItems(withDomainIdentifiers: [Self.domain]) { _ in
        guard !items.isEmpty else { return promise.resolve(nil) }
        index.indexSearchableItems(items) { error in
          if let error { promise.reject("ERR_SPOTLIGHT", error.localizedDescription) } else { promise.resolve(nil) }
        }
      }
    }

    /// Resumen para los widgets (JSON ya formateado) y recarga de sus líneas de tiempo.
    Function("setWidget") { (json: String) in
      Self.group?.set(Data(json.utf8), forKey: Self.widgetKey)
      WidgetCenter.shared.reloadAllTimelines()
      WatchBridge.shared.send(summary: json)
    }

    /// Gastos anotados en el reloj que faltan por guardar (se quitan con ackWatchExpenses al guardarlos).
    Function("takeWatchExpenses") { () -> [[String: Any]] in
      WatchBridge.shared.queue
    }

    Function("ackWatchExpenses") { (ids: [String]) in
      WatchBridge.shared.remove(ids: ids)
    }

    Function("clearSummary") {
      Self.group?.removeObject(forKey: Self.widgetKey)
      WidgetCenter.shared.reloadAllTimelines()
      CSSearchableIndex.default().deleteSearchableItems(withDomainIdentifiers: [Self.domain]) { _ in }
      for key in Self.summaryKeys { UserDefaults.standard.removeObject(forKey: "monify.shortcut.\(key)") }
    }
  }
}
