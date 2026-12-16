import ExpoModulesCore
import PDFKit
import Vision

/// Reconocimiento de texto de Apple (Vision). Todo ocurre en el teléfono: la foto no sale a internet.
public class ReceiptTextModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ReceiptText")

    AsyncFunction("recognizePdf") { (uri: URL, promise: Promise) in
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          promise.resolve(try Self.pdfRows(uri))
        } catch {
          promise.reject("E_PDF", error.localizedDescription)
        }
      }
    }

    /// Devuelve los renglones de texto de la imagen, de arriba abajo.
    AsyncFunction("recognize") { (uri: URL, promise: Promise) in
      guard let data = try? Data(contentsOf: uri), let image = UIImage(data: data)?.cgImage else {
        promise.reject("E_IMAGE", "No se pudo leer la imagen")
        return
      }
      let request = VNRecognizeTextRequest { req, error in
        if let error = error {
          promise.reject("E_OCR", error.localizedDescription)
          return
        }
        promise.resolve(Self.rows(req.results as? [VNRecognizedTextObservation] ?? []))
      }
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false
      request.recognitionLanguages = ["es-ES", "en-US"]
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
        } catch {
          promise.reject("E_OCR", error.localizedDescription)
        }
      }
    }
  }

  /// Renglones de un PDF (estado de cuenta), página por página. Se renderiza cada página y se lee
  /// con Vision: así funciona igual con PDFs escaneados y con tablas en columnas.
  private static let maxPages = 30

  private static func pdfRows(_ url: URL) throws -> [String] {
    guard let doc = PDFDocument(url: url) else { throw NSError(domain: "ReceiptText", code: 1, userInfo: [NSLocalizedDescriptionKey: "No se pudo abrir el PDF"]) }
    var out: [String] = []
    for i in 0..<min(doc.pageCount, maxPages) {
      guard let page = doc.page(at: i) else { continue }
      let bounds = page.bounds(for: .mediaBox)
      let scale = min(3.0, 2400.0 / max(bounds.width, bounds.height))
      let size = CGSize(width: bounds.width * scale, height: bounds.height * scale)
      guard let image = page.thumbnail(of: size, for: .mediaBox).cgImage else { continue }
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = false
      request.recognitionLanguages = ["es-ES", "en-US"]
      try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
      out += rows(request.results ?? [])
    }
    return out
  }

  /// Vision separa en bloques lo que está en columnas ("TOTAL" … "67.28"). Se unen los bloques
  /// que comparten altura en un solo renglón, de izquierda a derecha.
  private static func rows(_ obs: [VNRecognizedTextObservation]) -> [String] {
    var rows: [(midY: Double, height: Double, items: [(x: Double, text: String)])] = []
    for o in obs.sorted(by: { $0.boundingBox.midY > $1.boundingBox.midY }) {
      guard let text = o.topCandidates(1).first?.string else { continue }
      let box = o.boundingBox
      if let i = rows.firstIndex(where: { abs($0.midY - Double(box.midY)) < min($0.height, Double(box.height)) * 0.6 }) {
        rows[i].items.append((Double(box.minX), text))
      } else {
        rows.append((Double(box.midY), Double(box.height), [(Double(box.minX), text)]))
      }
    }
    return rows.map { $0.items.sorted(by: { $0.x < $1.x }).map(\.text).joined(separator: " ") }
  }
}
