import ExpoModulesCore

/// The folder of a bookmark. The app may use it as long as this object lives.
internal final class OpenFolder {
  let url: URL
  /// Set if the folder was moved or the system wants a new bookmark for another reason.
  let newBookmark: String?
  private let accessed: Bool

  init(_ bookmark: String) throws {
    guard let data = Data(base64Encoded: bookmark) else { throw FolderLostException() }
    var stale = false
    let folder: URL
    do {
      folder = try URL(resolvingBookmarkData: data, options: [], relativeTo: nil, bookmarkDataIsStale: &stale)
    } catch {
      throw FolderLostException().causedBy(error)
    }
    let accessed = folder.startAccessingSecurityScopedResource()
    var isDirectory: ObjCBool = false
    let there = FileManager.default.fileExists(atPath: folder.path, isDirectory: &isDirectory)
    // The bookmark follows a deleted folder into "Recently Deleted", where the backups would vanish with it.
    if !there || !isDirectory.boolValue || folder.pathComponents.contains(".Trash") {
      if accessed { folder.stopAccessingSecurityScopedResource() }
      throw FolderLostException()
    }
    url = folder
    newBookmark = stale ? try? OpenFolder.bookmark(of: folder) : nil
    self.accessed = accessed
  }

  deinit {
    if accessed { url.stopAccessingSecurityScopedResource() }
  }

  /// Needs access to the folder.
  static func bookmark(of url: URL) throws -> String {
    try url.bookmarkData(options: .minimalBookmark, includingResourceValuesForKeys: nil, relativeTo: nil).base64EncodedString()
  }

  var name: String { FileManager.default.displayName(atPath: url.path) }

  func create(_ name: String) throws -> String {
    let wanted = name as NSString
    for number in 0..<100 {
      let free = number == 0 ? name : "\(wanted.deletingPathExtension) (\(number)).\(wanted.pathExtension)"
      do {
        try coordinate(writing: free, options: []) { try Data().write(to: $0, options: .withoutOverwriting) }
        return free
      } catch CocoaError.fileWriteFileExists {
        continue
      }
    }
    throw CocoaError(.fileWriteFileExists)
  }

  func size(_ name: String) throws -> Int? {
    // iCloud Drive may have taken the content off the phone. Its size is still known, and nothing is downloaded.
    var size: Int?
    try coordinate(reading: name, options: .immediatelyAvailableMetadataOnly) { file in
      guard (try? file.checkPromisedItemIsReachable()) == true else { return }
      size = try file.promisedItemResourceValues(forKeys: [.fileSizeKey]).fileSize ?? -1
    }
    return size
  }

  func write(_ name: String, _ text: String) throws {
    try coordinate(writing: name, options: []) { file in
      // Not atomic: that needs a second file in the folder, which could be left behind.
      let handle = try FileHandle(forWritingTo: file)
      defer { try? handle.close() }
      try handle.truncate(atOffset: 0)
      try handle.write(contentsOf: Data(text.utf8))
      try handle.synchronize()
    }
  }

  func read(_ name: String) throws -> String {
    var text = ""
    try coordinate(reading: name, options: []) { text = try String(contentsOf: $0, encoding: .utf8) }
    return text
  }

  func remove(_ name: String) throws {
    try coordinate(writing: name, options: .forDeleting) { try FileManager.default.removeItem(at: $0) }
  }

  // iCloud Drive and other apps work on the same files: the coordinator makes them wait for each other.

  private func coordinate(reading name: String, options: NSFileCoordinator.ReadingOptions, _ work: (URL) throws -> Void) throws {
    let file = try self.file(name)
    var refused: NSError?
    var result = Result<Void, Error>.success(())
    NSFileCoordinator().coordinate(readingItemAt: file, options: options, error: &refused) { url in
      result = Result { try work(url) }
    }
    try finish(result, refused)
  }

  private func coordinate(writing name: String, options: NSFileCoordinator.WritingOptions, _ work: (URL) throws -> Void) throws {
    let file = try self.file(name)
    var refused: NSError?
    var result = Result<Void, Error>.success(())
    NSFileCoordinator().coordinate(writingItemAt: file, options: options, error: &refused) { url in
      result = Result { try work(url) }
    }
    try finish(result, refused)
  }

  private func file(_ name: String) throws -> URL {
    guard !name.isEmpty, !name.contains("/"), name != ".", name != ".." else { throw CocoaError(.fileNoSuchFile) }
    return url.appendingPathComponent(name, isDirectory: false)
  }

  private func finish(_ result: Result<Void, Error>, _ refused: NSError?) throws {
    do {
      if let refused { throw refused }
      try result.get()
    } catch {
      throw isStorageFull(error) ? StorageFullException().causedBy(error) : error
    }
  }
}

private func isStorageFull(_ error: Error) -> Bool {
  let error = error as NSError
  if error.domain == NSCocoaErrorDomain && error.code == NSFileWriteOutOfSpaceError { return true }
  if error.domain == NSPOSIXErrorDomain && (error.code == Int(ENOSPC) || error.code == Int(EDQUOT)) { return true }
  guard let cause = error.userInfo[NSUnderlyingErrorKey] as? Error else { return false }
  return isStorageFull(cause)
}

internal final class FolderLostException: Exception, @unchecked Sendable {
  override var code: String { "ERR_FOLDER_LOST" }
  override var reason: String { "The folder can't be used any more" }
}

internal final class StorageFullException: Exception, @unchecked Sendable {
  override var code: String { "ERR_STORAGE_FULL" }
  override var reason: String { "The storage is full" }
}
