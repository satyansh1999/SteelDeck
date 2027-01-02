import ExpoModulesCore
import UIKit
import UniformTypeIdentifiers

/// The picker of Files for one folder, also in iCloud Drive. Answers once.
internal final class FolderPicker: NSObject, UIDocumentPickerDelegate, UIAdaptivePresentationControllerDelegate {
  private var answer: ((Result<[String: Any]?, Error>) -> Void)?

  /// The folder used so far, if it is still there. Two bookmarks of one folder can differ, their places can't.
  private let previous: URL?

  init(previous: String, answer: @escaping (Result<[String: Any]?, Error>) -> Void) {
    self.previous = try? OpenFolder(previous).url
    self.answer = answer
  }

  func show(on screen: UIViewController) {
    let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.folder])
    picker.delegate = self
    picker.directoryURL = previous
    picker.presentationController?.delegate = self
    screen.present(picker, animated: true)
  }

  func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    guard let url = urls.first else { return finish(.success(nil)) }
    // The bookmark can only be made while the app has access.
    let accessed = url.startAccessingSecurityScopedResource()
    defer { if accessed { url.stopAccessingSecurityScopedResource() } }
    finish(Result {
      [
        "bookmark": try OpenFolder.bookmark(of: url),
        "name": FileManager.default.displayName(atPath: url.path),
        "same": url.resolvingSymlinksInPath().path == previous?.resolvingSymlinksInPath().path,
      ]
    })
  }

  func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    finish(.success(nil))
  }

  /// Pulled down instead of closed.
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    finish(.success(nil))
  }

  private func finish(_ result: Result<[String: Any]?, Error>) {
    let answer = self.answer
    self.answer = nil
    answer?(result)
  }
}
