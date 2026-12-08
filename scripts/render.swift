// Renders HTML pages to PNG files with macOS's built-in WebKit. No browser needed.
//
//   swift scripts/render.swift <read-access-root> "<page.html>|<out.png>|<width>|<height>[|transparent]" ...
//
// Used by scripts/store-images.sh. Each output is exactly <width> × <height> pixels.
import AppKit
import WebKit
import CoreImage

struct Job {
    let page: URL
    let out: URL
    let width: Int
    let height: Int
    let transparent: Bool
}

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data("error: \(message)\n".utf8))
    exit(1)
}

let args = Array(CommandLine.arguments.dropFirst())
guard args.count >= 2 else { fail("usage: render.swift <root> \"page|out|w|h[|transparent]\" ...") }
let root = URL(fileURLWithPath: args[0])
let jobs: [Job] = args.dropFirst().map { spec in
    let p = spec.split(separator: "|").map(String.init)
    guard p.count >= 4, let w = Int(p[2]), let h = Int(p[3]) else { fail("bad job: \(spec)") }
    return Job(page: URL(fileURLWithPath: p[0]), out: URL(fileURLWithPath: p[1]),
               width: w, height: h, transparent: p.count > 4 && p[4] == "transparent")
}

final class Renderer: NSObject, WKNavigationDelegate {
    private var queue: [Job]
    private var window: NSWindow?
    private var webView: WKWebView?

    init(_ jobs: [Job]) { queue = jobs }

    func next() {
        guard let job = queue.first else { exit(0) }
        let frame = NSRect(x: 0, y: 0, width: job.width, height: job.height)
        let window = NSWindow(contentRect: frame, styleMask: [.borderless], backing: .buffered, defer: false)
        let webView = WKWebView(frame: frame, configuration: WKWebViewConfiguration())
        webView.setValue(!job.transparent, forKey: "drawsBackground")
        webView.navigationDelegate = self
        window.contentView = webView
        self.window = window
        self.webView = webView
        webView.loadFileURL(job.page, allowingReadAccessTo: root)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // Give fonts, images and the page's own script a moment to settle.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { self.snapshot() }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        fail("\(queue.first?.page.lastPathComponent ?? "page"): \(error.localizedDescription)")
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        fail("\(queue.first?.page.lastPathComponent ?? "page"): \(error.localizedDescription)")
    }

    private func snapshot() {
        let job = queue.removeFirst()
        let config = WKSnapshotConfiguration()
        config.rect = NSRect(x: 0, y: 0, width: job.width, height: job.height)
        webView?.takeSnapshot(with: config) { image, error in
            guard let image, let source = image.cgImage(forProposedRect: nil, context: nil, hints: nil)
            else { fail("\(job.out.lastPathComponent): \(error?.localizedDescription ?? "no image")") }
            // On Retina screens the snapshot is 2×. Downscale with Lanczos (sharpest standard
            // filter) to exactly width × height pixels, instead of plain bilinear smoothing.
            let scale = Double(job.width) / Double(source.width)
            var output = CIImage(cgImage: source)
            if abs(scale - 1) > 0.001 {
                let lanczos = CIFilter(name: "CILanczosScaleTransform")!
                lanczos.setValue(output, forKey: kCIInputImageKey)
                lanczos.setValue(scale, forKey: kCIInputScaleKey)
                lanczos.setValue(1.0, forKey: kCIInputAspectRatioKey)
                output = lanczos.outputImage!
            }
            let rect = CGRect(x: 0, y: 0, width: job.width, height: job.height)
            let context = CIContext(options: [.workingColorSpace: CGColorSpace(name: CGColorSpace.sRGB)!])
            guard let scaled = context.createCGImage(output, from: rect, format: .RGBA8,
                                                     colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
            else { fail("could not scale \(job.out.lastPathComponent)") }
            let rep = NSBitmapImageRep(cgImage: scaled)
            guard rep.pixelsWide == job.width, rep.pixelsHigh == job.height
            else { fail("\(job.out.lastPathComponent) came out \(rep.pixelsWide)x\(rep.pixelsHigh)") }
            guard let png = rep.representation(using: .png, properties: [:]) else { fail("PNG encoding failed") }
            do { try png.write(to: job.out) } catch { fail("\(job.out.path): \(error.localizedDescription)") }
            print("  \(job.out.lastPathComponent) (\(job.width)x\(job.height))")
            self.next()
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited) // no Dock icon, no window on screen
let renderer = Renderer(jobs)
DispatchQueue.main.async { renderer.next() }
DispatchQueue.main.asyncAfter(deadline: .now() + 60) { fail("timed out after 60 s") }
app.run()
