import CoreSpotlight
import ExpoModulesCore

/// Al tocar un movimiento en Spotlight, deja su ruta pendiente para que la app la abra
/// (el mismo camino que usan los Atajos, ver AppShortcutsModule.takePending).
public class SpotlightAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([any UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    guard userActivity.activityType == CSSearchableItemActionType,
          let id = userActivity.userInfo?[CSSearchableItemActivityIdentifier] as? String,
          id.range(of: "^[A-Za-z0-9_-]{1,64}$", options: .regularExpression) != nil
    else { return false }
    UserDefaults.standard.set("/tx?id=\(id)", forKey: "monify.shortcut.pending")
    NotificationCenter.default.post(name: Notification.Name("MonifyShortcutPending"), object: nil)
    return true
  }
}
