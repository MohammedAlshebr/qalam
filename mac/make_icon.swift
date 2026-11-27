// Draws the Qalam app icon (blue rounded square, white page, Arabic letter ق) into an .iconset folder, and with two more
// arguments the icon Finder shows for the documents Qalam opens: make_icon <AppIcon.iconset> [<DocIcon.iconset> <EXT>]
// `make_icon --phone app/img` draws the website's home-screen icons instead (see the end of this file).
import Cocoa
let phoneIcons = CommandLine.arguments[1] == "--phone"
let out = CommandLine.arguments[phoneIcons ? 2 : 1]
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
/// The icon, px pixels wide. With bleed, for a phone's home screen: the blue fills the whole square (iOS and Android round
/// the corners themselves) and the page is bleed times as large as on the Mac.
func render(_ px: Int, bleed: CGFloat? = nil) -> Data {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let s = CGFloat(px) / 1024
    let blue = NSGradient(starting: NSColor(srgbRed: 0.25, green: 0.50, blue: 0.86, alpha: 1), ending: NSColor(srgbRed: 0.11, green: 0.30, blue: 0.57, alpha: 1))!
    if let k = bleed {
        blue.draw(in: NSRect(x: 0, y: 0, width: CGFloat(px), height: CGFloat(px)), angle: -90)
        let zoom = NSAffineTransform(); zoom.translateX(by: 512 * s, yBy: 512 * s); zoom.scale(by: k); zoom.translateX(by: -512 * s, yBy: -512 * s); zoom.concat()
    } else {
        // macOS icon grid: 824x824 body centered in 1024 canvas
        let body = NSRect(x: 100 * s, y: 100 * s, width: 824 * s, height: 824 * s)
        let shadow = NSShadow(); shadow.shadowBlurRadius = 18 * s; shadow.shadowOffset = NSSize(width: 0, height: -8 * s)
        shadow.shadowColor = NSColor.black.withAlphaComponent(0.25); shadow.set()
        blue.draw(in: NSBezierPath(roundedRect: body, xRadius: 185 * s, yRadius: 185 * s), angle: -90)
        NSShadow().set()
    }
    // page
    let pw: CGFloat = 470 * s, ph: CGFloat = 600 * s
    let px0 = 512 * s - pw / 2, py0 = 512 * s - ph / 2
    let fold: CGFloat = 120 * s
    let page = NSBezierPath()
    page.move(to: NSPoint(x: px0, y: py0))
    page.line(to: NSPoint(x: px0 + pw, y: py0))
    page.line(to: NSPoint(x: px0 + pw, y: py0 + ph - fold))
    page.line(to: NSPoint(x: px0 + pw - fold, y: py0 + ph))
    page.line(to: NSPoint(x: px0, y: py0 + ph))
    page.close()
    let ps = NSShadow(); ps.shadowBlurRadius = 12 * s; ps.shadowOffset = NSSize(width: 0, height: -6 * s); ps.shadowColor = NSColor.black.withAlphaComponent(0.25); ps.set()
    NSColor.white.setFill(); page.fill()
    NSShadow().set()
    let f = NSBezierPath()
    f.move(to: NSPoint(x: px0 + pw - fold, y: py0 + ph))
    f.line(to: NSPoint(x: px0 + pw - fold, y: py0 + ph - fold))
    f.line(to: NSPoint(x: px0 + pw, y: py0 + ph - fold))
    f.close()
    NSColor(srgbRed: 0.79, green: 0.86, blue: 0.96, alpha: 1).setFill(); f.fill()
    // letter
    let font = NSFont(name: "GeezaPro-Bold", size: 330 * s) ?? NSFont(name: "Geeza Pro", size: 330 * s) ?? NSFont.boldSystemFont(ofSize: 330 * s)
    let para = NSMutableParagraphStyle(); para.alignment = .center
    let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: NSColor(srgbRed: 0.17, green: 0.34, blue: 0.60, alpha: 1), .paragraphStyle: para]
    let str = NSAttributedString(string: "ق", attributes: attrs)
    let size = str.size()
    str.draw(in: NSRect(x: px0, y: py0 + (ph - size.height) / 2 - 30 * s, width: pw, height: size.height))
    // lines under the letter
    NSColor(srgbRed: 0.75, green: 0.82, blue: 0.93, alpha: 1).setFill()
    for i in 0..<2 { NSBezierPath(roundedRect: NSRect(x: px0 + 90 * s, y: py0 + (70 + CGFloat(i) * 45) * s, width: pw - 180 * s, height: 18 * s), xRadius: 9 * s, yRadius: 9 * s).fill() }
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])!
}
/// A document icon in the macOS style: a white page with a folded corner, the app icon on it and the file type below.
func renderDocument(_ px: Int, ext: String, appIcon: NSImage) -> Data {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    NSGraphicsContext.current?.imageInterpolation = .high
    let s = CGFloat(px) / 1024
    let r = NSRect(x: 168 * s, y: 64 * s, width: 688 * s, height: 896 * s), fold: CGFloat = 214 * s, corner: CGFloat = 40 * s
    let page = NSBezierPath()
    page.move(to: NSPoint(x: r.minX + corner, y: r.minY))
    page.line(to: NSPoint(x: r.maxX - corner, y: r.minY))
    page.appendArc(withCenter: NSPoint(x: r.maxX - corner, y: r.minY + corner), radius: corner, startAngle: 270, endAngle: 360)
    page.line(to: NSPoint(x: r.maxX, y: r.maxY - fold))
    page.line(to: NSPoint(x: r.maxX - fold, y: r.maxY))
    page.line(to: NSPoint(x: r.minX + corner, y: r.maxY))
    page.appendArc(withCenter: NSPoint(x: r.minX + corner, y: r.maxY - corner), radius: corner, startAngle: 90, endAngle: 180)
    page.line(to: NSPoint(x: r.minX, y: r.minY + corner))
    page.appendArc(withCenter: NSPoint(x: r.minX + corner, y: r.minY + corner), radius: corner, startAngle: 180, endAngle: 270)
    page.close()
    let shadow = NSShadow(); shadow.shadowBlurRadius = 16 * s; shadow.shadowOffset = NSSize(width: 0, height: -6 * s)
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.28); shadow.set()
    NSColor.white.setFill(); page.fill()
    NSShadow().set()
    NSGradient(starting: NSColor(white: 1, alpha: 1), ending: NSColor(white: 0.95, alpha: 1))!.draw(in: page, angle: -90)
    NSColor(white: 0, alpha: 0.12).setStroke(); page.lineWidth = max(1, 3 * s); page.stroke()
    // the folded corner
    let f = NSBezierPath()
    f.move(to: NSPoint(x: r.maxX - fold, y: r.maxY))
    f.line(to: NSPoint(x: r.maxX - fold, y: r.maxY - fold + corner))
    f.appendArc(withCenter: NSPoint(x: r.maxX - fold + corner, y: r.maxY - fold + corner), radius: corner, startAngle: 180, endAngle: 270)
    f.line(to: NSPoint(x: r.maxX, y: r.maxY - fold))
    f.close()
    let fs = NSShadow(); fs.shadowBlurRadius = 14 * s; fs.shadowOffset = NSSize(width: -4 * s, height: -6 * s)
    fs.shadowColor = NSColor.black.withAlphaComponent(0.22); fs.set()
    NSColor(white: 0.97, alpha: 1).setFill(); f.fill()
    NSShadow().set()
    // the app icon, and the file type under it (too small to read in the tiny sizes, so left out there)
    let iconSide: CGFloat = (px >= 64 ? 470 : 560) * s
    let iconY: CGFloat = px >= 64 ? 330 * s : 200 * s
    appIcon.draw(in: NSRect(x: 512 * s - iconSide / 2, y: iconY, width: iconSide, height: iconSide), from: .zero, operation: .sourceOver, fraction: 1)
    if px >= 64 {
        let para = NSMutableParagraphStyle(); para.alignment = .center
        let label = NSAttributedString(string: ext, attributes: [.font: NSFont.systemFont(ofSize: 118 * s, weight: .medium),
                                                                 .foregroundColor: NSColor(white: 0.55, alpha: 1), .paragraphStyle: para])
        label.draw(in: NSRect(x: r.minX, y: 130 * s, width: r.width, height: label.size().height))
    }
    NSGraphicsContext.restoreGraphicsState()
    return rep.representation(using: .png, properties: [:])!
}

// The website's home-screen icons (run by hand after changing the icon; the manifest and index.html name them):
// apple-touch-icon.png for the iPhone and iPad, its page as large as on the Mac, and icon-maskable-512.png for Android,
// its page inside the middle circle that every Android icon shape keeps.
if phoneIcons {
    try! render(180, bleed: 1024.0 / 824).write(to: URL(fileURLWithPath: "\(out)/apple-touch-icon.png"))
    try! render(512, bleed: 1).write(to: URL(fileURLWithPath: "\(out)/icon-maskable-512.png"))
    exit(0)
}
let sizes = [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128), ("128x128@2x", 256), ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)]
for (name, px) in sizes {
    try! render(px).write(to: URL(fileURLWithPath: "\(out)/icon_\(name).png"))
}
if CommandLine.arguments.count > 3 {
    let docOut = CommandLine.arguments[2], ext = CommandLine.arguments[3]
    try? FileManager.default.createDirectory(atPath: docOut, withIntermediateDirectories: true)
    let appIcon = NSImage(data: render(1024))!
    for (name, px) in sizes {
        try! renderDocument(px, ext: ext, appIcon: appIcon).write(to: URL(fileURLWithPath: "\(docOut)/icon_\(name).png"))
    }
}
