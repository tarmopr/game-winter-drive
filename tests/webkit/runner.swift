import Cocoa
import WebKit
let args = CommandLine.arguments
let out = args[1], width = Double(args[2])!, height = Double(args[3])!, stepsPath = args[4]
class Runner: NSObject, WKNavigationDelegate, WKScriptMessageHandler {
  var web: WKWebView!; var window: NSWindow!; var steps: [String] = []; var index = 0; let started = Date()
  func start() {
    let config = WKWebViewConfiguration(); config.websiteDataStore = .nonPersistent()
    config.userContentController.add(self, name: "log")
    config.userContentController.addUserScript(WKUserScript(source: "for(const k of ['error','warn'])console[k]=(...a)=>webkit.messageHandlers.log.postMessage(k+': '+a.join(' ').slice(0,900));addEventListener('error',e=>webkit.messageHandlers.log.postMessage('PAGEERR '+e.message+' '+e.filename+':'+e.lineno));addEventListener('unhandledrejection',e=>webkit.messageHandlers.log.postMessage('REJECT '+(e.reason?.stack||e.reason)));", injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: NSRect(x: 0, y: 0, width: width, height: height), configuration: config)
    web.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.2 Mobile/15E148 Safari/604.1"
    window = NSWindow(contentRect: NSRect(x: 40, y: 40, width: width, height: height), styleMask: [.borderless], backing: .buffered, defer: false)
    window.contentView = web; window.level = .normal; window.orderBack(nil)
    web.navigationDelegate = self
    steps = try! String(contentsOfFile: stepsPath, encoding: .utf8).components(separatedBy: "\n---\n")
    web.load(URLRequest(url: URL(string: "http://127.0.0.1:8937/")!))
    DispatchQueue.main.asyncAfter(deadline: .now() + 110) { print("TIMEOUT"); exit(1) }
  }
  func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { print("LOG", m.body) }
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) { next() }
  func next() {
    guard index < steps.count else { exit(0) }
    let step = steps[index]; index += 1
    web.callAsyncJavaScript(step, arguments: [:], in: nil, in: .page) { result in
      switch result { case .success(let v): print("[\(self.index)] \(String(format: "%.1f", Date().timeIntervalSince(self.started)))s", v)
      case .failure(let e): print("[\(self.index)] FAILED", (e as NSError).userInfo["WKJavaScriptExceptionMessage"] ?? e) }
      let shot = WKSnapshotConfiguration(); shot.afterScreenUpdates = true
      self.web.takeSnapshot(with: shot) { image, _ in
        if let image, let tiff = image.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff) { try? rep.representation(using: .jpeg, properties: [.compressionFactor: 0.9])?.write(to: URL(fileURLWithPath: "\(out)\(self.index).jpg")) }
        self.next()
      }
    }
  }
}
setvbuf(stdout, nil, _IONBF, 0)
let app = NSApplication.shared; app.setActivationPolicy(.accessory)
let runner = Runner(); runner.start(); app.run()
