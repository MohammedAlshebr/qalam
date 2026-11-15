// Draws the Qalam app icon (blue rounded square, white page, Arabic letter ق) into an .iconset folder.
import Cocoa
let out = CommandLine.arguments[1]
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
func render(_ px: Int) -> Data {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: px, pixelsHigh: px, bitsPerSample: 8, samplesPerPixel: 4,
                               hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
    let s = CGFloat(px) / 1024
    // macOS icon grid: 824x824 body centered in 1024 canvas
    let body = NSRect(x: 100 * s, y: 100 * s, width: 824 * s, height: 824 * s)
    let shadow = NSShadow(); shadow.shadowBlurRadius = 18 * s; shadow.shadowOffset = NSSize(width: 0, height: -8 * s)
    shadow.shadowColor = NSColor.black.withAlphaComponent(0.25); shadow.set()
    let rr = NSBezierPath(roundedRect: body, xRadius: 185 * s, yRadius: 185 * s)
    NSGradient(starting: NSColor(srgbRed: 0.25, green: 0.50, blue: 0.86, alpha: 1), ending: NSColor(srgbRed: 0.11, green: 0.30, blue: 0.57, alpha: 1))!.draw(in: rr, angle: -90)
    NSShadow().set()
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
for (name, px) in [("16x16", 16), ("16x16@2x", 32), ("32x32", 32), ("32x32@2x", 64), ("128x128", 128), ("128x128@2x", 256), ("256x256", 256), ("256x256@2x", 512), ("512x512", 512), ("512x512@2x", 1024)] {
    try! render(px).write(to: URL(fileURLWithPath: "\(out)/icon_\(name).png"))
}
