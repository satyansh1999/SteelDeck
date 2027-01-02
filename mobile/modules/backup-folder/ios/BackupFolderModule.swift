import ExpoModulesCore

/// The folder for the automatic backups. iOS gives an app access to a picked folder only until the app
/// closes. What lasts is a bookmark of it: each function takes the bookmark and opens the folder anew.
/// Nothing here lists what is in the folder.
public final class BackupFolderModule: Module {
  private var picker: FolderPicker?

  public func definition() -> ModuleDefinition {
    Name("BackupFolder")

    // The bookmark and the name of the folder, and whether it is the one of `previous`. nil if the picker
    // was closed without a choice.
    AsyncFunction("pick") { (previous: String, promise: Promise) in
      guard picker == nil, let screen = appContext?.utilities?.currentViewController() else {
        promise.reject(PickerUnavailableException())
        return
      }
      let next = FolderPicker(previous: previous) { [weak self] result in
        self?.picker = nil
        switch result {
        case .success(let folder): promise.resolve(folder)
        case .failure(let error): promise.reject(error)
        }
      }
      picker = next
      next.show(on: screen)
    }
    .runOnQueue(.main)

    // Throws ERR_FOLDER_LOST. The answer has a new bookmark if the old one should be replaced.
    AsyncFunction("check") { (bookmark: String) -> [String: String?] in
      let folder = try OpenFolder(bookmark)
      return ["name": folder.name, "bookmark": folder.newBookmark]
    }

    // Makes an empty file and returns its name, which has a number if there is one with this name.
    AsyncFunction("create") { (bookmark: String, name: String) -> String in
      try OpenFolder(bookmark).create(name)
    }

    // In bytes, or nil if there is no such file.
    AsyncFunction("size") { (bookmark: String, name: String) -> Int? in
      try OpenFolder(bookmark).size(name)
    }

    AsyncFunction("write") { (bookmark: String, name: String, text: String) in
      try OpenFolder(bookmark).write(name, text)
    }

    AsyncFunction("read") { (bookmark: String, name: String) -> String in
      try OpenFolder(bookmark).read(name)
    }

    AsyncFunction("remove") { (bookmark: String, name: String) in
      try OpenFolder(bookmark).remove(name)
    }
  }
}

internal final class PickerUnavailableException: Exception, @unchecked Sendable {
  override var reason: String { "The folder picker can't be shown now" }
}
