---
id: sw-m09
module: sw-m09
title: iOS Internals
blurb: What happens under the hood: the Swift runtime, ARC internals, Objective-C interop and dispatch, Mach-O and the launch process, the run loop and rendering pipeline, memory layout and concurrency runtime.
mins: 60
objectives: Describe how the Swift runtime, metadata and ARC refcounts work and where Objective-C interop adds dynamism | Distinguish static, vtable, witness table and message dispatch and their costs | Explain the Mach-O image, the app launch phases, the main run loop and the render pipeline | Reason about memory layout and the cooperative concurrency runtime when diagnosing performance
prereqs: sw-m08
links: Swift source and docs | https://www.swift.org/documentation/ ;; Core Animation | https://developer.apple.com/documentation/quartzcore ;; Metal | https://developer.apple.com/metal/ ;; Improving app launch | https://developer.apple.com/documentation/xcode/reducing-your-app-s-launch-time
---
## Swift runtime

Swift compiles to native machine code through LLVM; there is no virtual machine. A small **runtime library** (`libswiftCore`, included in the OS since Swift 5's ABI stability) provides what the compiler cannot inline:

- **Type metadata:** for every type, a structure describing its size, alignment, fields, protocol conformances and, for classes, a **class object** with a pointer to a superclass and a **vtable**.
- **Allocation and reference counting** (`swift_allocObject`, `swift_retain`, `swift_release`).
- **Dynamic casting** (`as?`) and protocol conformance lookup.
- **Generics support:** generic code unspecialised at compile time receives metadata and witness tables at runtime.
- **Reflection** (`Mirror`) and error handling machinery.
- **Concurrency runtime:** tasks, executors and actors.

Since Swift 5 has a stable **ABI**, the runtime ships inside iOS, so apps do not bundle it (on supported OS versions), and binary frameworks remain compatible. **Library evolution** mode lets libraries change without breaking clients. These are compile-time and runtime facts that explain app size, launch time and why some generic code is slower: unspecialised generics go through metadata lookups.

## ARC internals

A class instance in memory starts with a **header**: a pointer to its metadata (`isa`) and a **refcount word** that stores strong and unowned counts and flags, with a side table allocated when needed (for weak references).

```
Heap object:  [ metadata pointer ][ refcount (strong, unowned, flags) ][ stored properties ... ]
weak refs  ->  side table holds weak count and points to the object; weak loads check the object is alive
```

Operations: `swift_retain` and `swift_release` use **atomic** operations so counts are correct across threads, which has a measurable cost. At zero strong count, the object is **deinitialised** (`deinit` runs, properties destroyed), and memory is freed once unowned and weak users have finished. The optimiser removes many redundant retain and release pairs ("ARC optimisation"), and ownership annotations (`borrowing`, `consuming`, `~Copyable` noncopyable types in newer Swift) help express ownership explicitly to avoid copies and refcount traffic.

Practical consequences: passing class references around hot loops costs atomic operations, `weak` loads cost more than strong loads, and a long chain of deallocation (releasing a huge object graph) can take noticeable time on the releasing thread, so releasing big structures on the main thread can hitch.

## Objective-C interoperability

Swift and Objective-C coexist in one app. Objective-C is **dynamic**: objects are `NSObject` subclasses, methods are called by sending messages resolved at runtime (`objc_msgSend`), and classes are registered with the Objective-C runtime.

```swift
@objc(CartItem) final class CartItem: NSObject {            // visible to Objective-C
    @objc dynamic var quantity = 0                          // dynamic: accessed through the ObjC runtime (needed for KVO)
    @objc func increment() { quantity += 1 }
}
// Bridging header (Objective-C into Swift) or module imports; "<Module>-Swift.h" is generated for Swift into Objective-C.
```

Bridging: `String` and `NSString`, `Array` and `NSArray`, `Dictionary` and `NSDictionary` convert automatically (with copying costs in some cases), nullability annotations (`_Nullable`, `NS_ASSUME_NONNULL`) map to optionals, and `NSError **` becomes `throws`. Swift-only features (generics, structs, enums with payloads) are not visible to Objective-C. Many Apple frameworks (UIKit, Foundation) are Objective-C under the surface or have Objective-C heritage, so knowledge of this layer explains behaviours such as KVO, selectors and the responder chain. Swift also interoperates with C directly and, since Swift 5.9, with **C++** in many cases.

## Runtime behavior

Behaviour determined at runtime, as opposed to compile time, includes:

- **Dynamic casting:** `as?` consults metadata and conformance records; it is slower than a static type.
- **Existentials:** `any Protocol` values are boxed containers with a witness table pointer. Small values fit in an inline buffer (three words), larger ones are heap-allocated.
- **Generics:** unspecialised generic functions receive metadata and witness tables as hidden parameters.
- **Reflection:** `Mirror`, `type(of:)`, `Codable` synthesis (compile-time generated, not reflection) and `NSClassFromString` for Objective-C classes.
- **Exclusivity enforcement:** the runtime (and compiler) checks that overlapping accesses to the same variable do not conflict (`inout` and modifications), crashing in debug and release for dynamic cases.

```swift
var scores = [1, 2, 3]
func update(_ a: inout [Int], _ b: inout [Int]) { }
// update(&scores, &scores)   // exclusivity violation: overlapping access to scores (compile-time error here)
```

Knowing which features cost runtime work (dynamic casts, existential boxing, unspecialised generics, bridging) tells you where to look when Instruments shows time in `swift_dynamicCast`, `swift_getGenericMetadata` or `objc_msgSend`.

## Dynamic dispatch

Dynamic dispatch picks the implementation to call **at runtime**. Swift uses several mechanisms:

| Mechanism | Used for | How |
|---|---|---|
| **vtable** (virtual table) | Overridable class methods | Index into the class's table of function pointers |
| **Witness table** | Protocol requirements (existentials, unspecialised generics) | Per-conformance table of implementations |
| **Message dispatch** | `@objc dynamic` and Objective-C methods | `objc_msgSend` looks up the selector in the class's method cache and tables |

```swift
class Shape { func area() -> Double { 0 } }                      // vtable entry
final class Square: Shape { override func area() -> Double { 4 } }
let shapes: [Shape] = [Square()]
shapes.forEach { _ = $0.area() }                                // calls through the vtable

protocol Drawable { func draw() }
func render(_ d: any Drawable) { d.draw() }                      // witness table lookup
```

Dynamic dispatch prevents inlining, so the optimiser cannot specialise through it. It costs an indirect call (often a few nanoseconds), which matters in tight loops but rarely elsewhere. Mark classes `final` to enable static dispatch and use `some` or generics for monomorphised code.

## Static dispatch

**Static (direct) dispatch** binds the call at compile time, so the function can be inlined and optimised.

```swift
struct Vec { var x, y: Double; func length() -> Double { (x*x + y*y).squareRoot() } }     // direct call, inlinable
final class Parser { func parse() { } }                         // final: direct
class Base { private func helper() { } }                        // private: direct
extension Base { func util() { } }                              // extension methods without @objc: direct
```

What is static: methods on structs and enums, `final` classes or members, `private` and `fileprivate` members (the compiler can prove no overrides), methods declared in extensions, and calls on concrete generic types after **specialisation**. The compiler can also devirtualise calls when whole-module optimisation shows a class has no subclasses. Build **Release** with whole-module optimisation for these optimisations, and remember that Debug builds do little of it, which is another reason not to profile Debug.

## Method swizzling concepts

**Method swizzling** is an Objective-C runtime technique that exchanges the implementation of two selectors on a class at runtime (`method_exchangeImplementations`), so calls to the original run replacement code that can call the original.

```swift
// Conceptual illustration only: how analytics or debugging tools wrap behaviour
extension UIViewController {
    static func installTracking() {
        let original = class_getInstanceMethod(UIViewController.self, #selector(viewDidAppear(_:)))!
        let replacement = class_getInstanceMethod(UIViewController.self, #selector(tracked_viewDidAppear(_:)))!
        method_exchangeImplementations(original, replacement)
    }
    @objc func tracked_viewDidAppear(_ animated: Bool) {
        tracked_viewDidAppear(animated)                // calls the ORIGINAL implementation after the exchange
        Analytics.screenViewed(String(describing: type(of: self)))
    }
}
```

Why it works: Objective-C methods are looked up through a table keyed by selector, which can be modified at runtime. It does not work for pure Swift, statically dispatched, `final` or struct methods. Risks: global side effects, order dependence between libraries that swizzle the same method, breakage when the OS changes internals, and difficult debugging. Prefer explicit alternatives (delegates, wrappers, view modifiers, `onAppear`) and treat swizzling as something to understand because crash reporters, analytics and test tools use it, not something to adopt casually. Check App Store guidelines before using private APIs.

## Mach-O basics

iOS executables and frameworks are **Mach-O** files, the same format family used across Apple platforms.

```
Mach-O image
  Header         (CPU type, file type, load command count)
  Load commands  (segments, dylib dependencies, entry point, code signature, UUID)
  __TEXT         (code, constants, strings: read-only, executable)
  __DATA         (writable data, Swift metadata, Objective-C class lists)
  __LINKEDIT     (symbol tables, rebase and bind info, code signature)
```

Key ideas: the file is divided into **segments and sections**; the kernel maps them into memory and pages them in on demand (**demand paging**, so a page is loaded when first touched); the dynamic linker `dyld` loads dependent dynamic libraries, performs **rebase** (adjust pointers for the load address, because of ASLR) and **bind** (resolve symbols in other images), and runs initialisers. **Universal (fat)** binaries contain several architectures, and the App Store thins them per device. Tools: `otool -L` (libraries), `otool -l` (load commands), `nm` (symbols), `size -m`, `dyld_info`, `vmmap`, and `dsymutil` plus **dSYM** files for symbolication (the UUID in the binary matches the dSYM). Code signing hashes the pages, and the OS verifies them when mapped.

## App launch process

A **cold launch** proceeds roughly as:

1. **Kernel** creates the process and maps the executable; `dyld` starts.
2. **dyld** loads dependent frameworks (recursively), rebases and binds symbols, and runs static initialisers (`+load` methods and C++ constructors, which should be avoided).
3. **Runtime setup:** Objective-C and Swift runtime registration of classes and conformances.
4. **`UIApplicationMain`** (or the `@main` entry) creates the application object, loads the main storyboard if any, and calls delegate methods such as `didFinishLaunchingWithOptions`.
5. **First frame:** scenes connect, the root view is created, layout and rendering happen, and the system removes the launch screen. Apple measures launch up to the first rendered frame.

Optimisation: reduce the number of **dynamic frameworks** (static linking or merging reduces dyld work), remove `+load` and heavy static initialisers, defer non-essential work in `didFinishLaunching` (analytics, caches, SDK setup) until after the first frame, lazily create services, keep the first screen cheap and cached, and prefer prewarming-aware metrics. Note that iOS may **prewarm** apps, running part of the launch before the user taps, so measure with real-world signposts and MetricKit launch metrics. Use the App Launch instrument, `DYLD_PRINT_STATISTICS`-style tooling (check what the current OS supports) and signposts.

## Main RunLoop

A **run loop** is an event-processing loop on a thread that sleeps until there is work: input sources (touches, ports, timers), then dispatches to handlers. The **main run loop** drives the UI: it receives touch events from the system, fires timers, services `DispatchQueue.main`, processes display refresh callbacks and runs before-waiting observers where Core Animation commits changes.

```swift
Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { _ in update() }       // added in .default mode
// While the user scrolls, the run loop switches to .tracking mode and default-mode timers pause;
// add in .common modes to keep firing:
let timer = Timer(timeInterval: 1, repeats: true) { _ in update() }
RunLoop.main.add(timer, forMode: .common)
```

Run loop **modes** (default, tracking, common) decide which sources fire. Every iteration has observers: before timers, before sources, before waiting (CA commits layer changes here) and after waiting. Implications: **blocking the main thread** stops event handling and rendering (the watchdog kills an app that blocks launch for too long, and Instruments shows hangs), and long work in a single run loop turn delays the next frame. Background threads have run loops only if you create and run them.

## Rendering pipeline

Putting pixels on screen involves several processes and stages:

1. **App process (main thread):** event handling, your layout (SwiftUI/Auto Layout), view updates, and **Core Animation commit**: layer tree changes are encoded.
2. **Render server** (a separate system process, `backboardd`/render server): receives the layer tree, performs animations of layer properties itself, and renders using the **GPU**.
3. **GPU** draws layers (compositing, blending, shadows, masks), producing a frame buffer.
4. **Display** scans out the frame at its refresh rate (60 Hz, or up to 120 Hz with ProMotion).

A frame must be ready before the next VSync (about 16.7 ms at 60 Hz, about 8.3 ms at 120 Hz). A missed deadline is a **hitch**. Common causes: heavy work on the main thread in the commit phase (layout, drawing, image decoding), expensive **offscreen rendering** (shadows without `shadowPath`, masks, rounded corners with clipping on many layers), overdraw from stacked translucent layers and large images being decoded on the main thread. Instruments **Animation Hitches** and Core Animation tools show commit time and render time, and `CADisplayLink` gives frame callbacks.

## Core Animation

**Core Animation** (QuartzCore) is the layer-based compositing and animation engine beneath UIKit and SwiftUI. Each `UIView` is backed by a `CALayer` that holds contents (a bitmap), geometry and visual properties. Layer trees (model, presentation, render) separate state:

- **Model layer:** the target values you set.
- **Presentation layer:** the currently displayed, in-flight values during an animation.
- **Render tree:** private copy used by the render server.

```swift
let layer = CALayer()
layer.frame = CGRect(x: 0, y: 0, width: 100, height: 100)
layer.backgroundColor = UIColor.systemBlue.cgColor
layer.shadowPath = UIBezierPath(rect: layer.bounds).cgPath          // explicit path avoids expensive offscreen shadow calculation

let anim = CABasicAnimation(keyPath: "position.x")
anim.fromValue = 0; anim.toValue = 200; anim.duration = 0.5
layer.add(anim, forKey: "slide")           // animates without your code running each frame
layer.position.x = 200                     // update the model so it stays at the end
```

Animations of properties like position, opacity and transform are **offloaded to the render server**, so they stay smooth even if the main thread is busy, unlike animations you drive per frame in code. SwiftUI's animations ultimately produce layer changes through the same system. `shouldRasterize`, `drawsAsynchronously` and `CAMetalLayer` are advanced tools that need measurement.

## Core Graphics

**Core Graphics** (Quartz 2D) is the CPU-based 2D drawing API: paths, gradients, colour spaces, images and PDF. UIKit's `draw(_:)` and `UIGraphicsImageRenderer` use it.

```swift
func badge(text: String, size: CGSize) -> UIImage {
    UIGraphicsImageRenderer(size: size).image { ctx in
        UIColor.systemRed.setFill()
        ctx.cgContext.fillEllipse(in: CGRect(origin: .zero, size: size))
        (text as NSString).draw(at: CGPoint(x: 8, y: 6), withAttributes: [.font: UIFont.boldSystemFont(ofSize: 14), .foregroundColor: UIColor.white])
    }
}
```

Characteristics: drawing happens on the **CPU** into a bitmap (a backing store of width times height times 4 bytes at the screen scale), which consumes memory and time proportional to the pixel count, so override `draw(_:)` only when needed and invalidate the smallest rectangle (`setNeedsDisplay(_:)`). For image work, downsample with ImageIO (`CGImageSourceCreateThumbnailAtIndex`) to avoid decoding full-size images. SwiftUI's `Canvas` and `Shape` cover most custom drawing today, with Core Graphics beneath.

## Metal fundamentals

**Metal** is Apple's low-overhead GPU API for graphics and compute (games, video, ML, custom effects). Core ideas:

- `MTLDevice` (the GPU), `MTLCommandQueue` and **command buffers** which record work, **command encoders** that encode render or compute commands, and **pipeline state objects** that bundle compiled shaders and state.
- **Shaders** written in the Metal Shading Language (C++-based) run on the GPU: vertex, fragment and compute kernels.
- **Resources:** buffers and textures in memory shared or private to the GPU, with explicit synchronisation by command ordering.

```swift
guard let device = MTLCreateSystemDefaultDevice(), let queue = device.makeCommandQueue() else { fatalError("Metal unavailable") }
// Typical frame: commandBuffer = queue.makeCommandBuffer(); encoder = commandBuffer.makeRenderCommandEncoder(descriptor:)
// set pipeline state, bind buffers and textures, draw; encoder.endEncoding(); commandBuffer.present(drawable); commandBuffer.commit()
```

In SwiftUI, `MTKView` (via a representable) or `Metal` shaders through `.colorEffect`, `.layerEffect` and `.distortionEffect` modifiers (iOS 17 and later) are easier entry points. Most app developers never write Metal directly, but understanding it explains how the system composites frames and why GPU-bound effects (blur, large shadows) cost frame time. Use the Metal debugger and GPU frame capture in Xcode for diagnosis.

## Memory layout

`MemoryLayout<T>` reveals **size** (bytes occupied), **stride** (distance between elements in an array, size rounded to alignment) and **alignment**.

```swift
struct A { var a: UInt8; var b: Int64; var c: UInt8 }      // layout in declaration order
struct B { var b: Int64; var a: UInt8; var c: UInt8 }
print(MemoryLayout<A>.size, MemoryLayout<A>.stride, MemoryLayout<A>.alignment)    // 17, 24, 8 on 64-bit
print(MemoryLayout<B>.size, MemoryLayout<B>.stride, MemoryLayout<B>.alignment)    // 10, 16, 8

print(MemoryLayout<Int?>.size)         // 9: payload plus tag
print(MemoryLayout<UnsafeRawPointer>.size)
```

Swift keeps stored properties in declaration order for structs (padding for alignment), so ordering large fields first can reduce padding in memory-heavy arrays (the compiler is not required to reorder). Enums use spare bits and tags; optionals of pointers and references use no extra space (the nil value is the zero pointer). Class instances add the two-word header. An `any Protocol` existential is typically five words (three inline buffer words, metadata, witness table) on 64-bit, and a closure is a function pointer plus a context pointer to a heap box when it captures variables. Understanding layout helps interpret `vmmap` and Allocations output and decide when to use arrays of structs (contiguous, cache-friendly) versus arrays of class references (pointer chasing).

## Concurrency internals

Swift concurrency runs on a runtime layered over libdispatch:

- **Tasks** are the unit of scheduling; an `async` function compiled into a state machine with **suspension points**, so a suspended function stores its state in a heap-allocated **task frame** (not on a thread stack) and any thread can resume it.
- **Executors** run jobs. The **global concurrent executor** uses a **cooperative thread pool** sized to roughly the number of CPU cores, deliberately limited so that threads are not oversubscribed, and **actors** have **serial executors** that run one job at a time.
- **MainActor** uses the main thread's executor (the main dispatch queue).
- **Priorities and cancellation** propagate through the task tree; priority escalation can occur for awaited work.
- **Continuations** (`withCheckedThrowingContinuation`) bridge callback APIs; resuming exactly once is required.

```swift
func bridge() async throws -> Data {
    try await withCheckedThrowingContinuation { continuation in
        legacyFetch { result in continuation.resume(with: result) }      // must resume exactly once
    }
}
```

Consequences: blocking a pool thread with a semaphore or synchronous I/O reduces parallelism and can deadlock, **thread explosion** (a classic GCD problem when many blocking tasks are queued) is avoided because tasks suspend instead of blocking, actor hops between executors have a scheduling cost, and `await` on the same actor does not necessarily switch threads. Instruments' Swift Tasks instrument and the concurrency debugging options in Xcode visualise task creation and waiting. The runtime details change between releases, so rely on documented behaviour (isolation and cooperation) rather than assuming a specific thread.

## Summary

Swift compiles to native code with a small runtime for metadata, reference counting, dynamic casts, generics and concurrency, and ARC stores counts in the object header with atomic updates. Dispatch ranges from static and inlinable (structs, `final`, specialised generics) to vtables, witness tables and Objective-C message sends. Mach-O images are mapped by dyld, whose work, plus your initialisers, makes up launch time. The main run loop drives events and Core Animation commits to a render server and GPU under a strict frame budget, Core Graphics draws on the CPU, Metal on the GPU, memory layout follows alignment rules, and concurrency runs as resumable tasks on a cooperative pool and serial actor executors.

## Knowledge check

### Which Swift constructs are dispatched statically in most cases?
- Overridable class methods
- Protocol requirements called through `any`
- [x] Methods on structs and `final` classes
- `@objc dynamic` methods
Why: The compiler knows the exact implementation, so it can call directly or inline it.

### What does `dyld` do at launch?
- Renders the first frame
- Compiles Swift to machine code
- [x] Loads dependent libraries, rebases and binds symbols and runs initialisers
- Starts the push service
Why: Dynamic linking work happens before `main`, so many dynamic frameworks lengthen launch.

### Why does a default-mode `Timer` stop firing while the user scrolls?
- Timers are cancelled by UIKit
- The timer is on a background thread
- [x] Scrolling switches the run loop to tracking mode and the timer is registered only for default mode
- Timers need a delegate
Why: Add the timer to the `.common` modes if it should fire during scrolling.

### Why are Core Animation animations smooth even when the main thread is busy?
- They run on the main thread at higher priority
- They are skipped
- [x] Property animations are performed by the render server using the committed layer tree
- They use Core Graphics
Why: After the transaction is committed, the render server animates the layer properties independently.

### What is the difference between `MemoryLayout.size` and `stride`?
- They are always equal
- Stride counts only classes
- [x] Stride is the size rounded up to alignment, the spacing between array elements
- Size includes the heap header
Why: Arrays use stride, so padding affects memory use.

## Exercises

### Compute struct padding {easy}
Predict `size`, `stride` and `alignment` for `struct S { var a: Bool; var b: Int32; var c: Bool }` on a 64-bit platform, and propose a better ordering.
Input: the struct above
Expected: size 9, stride 12, alignment 4; reorder to reduce padding
Complexity: O(1).
Hint: Fields are placed in order and aligned to their own alignment.
Solution:
```swift
struct S { var a: Bool; var b: Int32; var c: Bool }
// a at offset 0 (1 byte), b aligned to 4 -> offset 4, c at offset 8 -> size 9, alignment 4, stride 12
struct T { var b: Int32; var a: Bool; var c: Bool }
// b at 0, a at 4, c at 5 -> size 6, alignment 4, stride 8
print(MemoryLayout<S>.stride, MemoryLayout<T>.stride)      // verify by running: 12 and 8
```
Explain: Putting the largest-alignment field first removes interior padding, shrinking the stride from 12 to 8 bytes, which matters for large arrays. Confirm the numbers on your toolchain with `MemoryLayout`. Reference code, not executed here.

### Find and fix an offscreen render cost {medium}
A list of 200 rows draws a shadow on each card by setting `shadowRadius` only, and scrolling hitches. Explain and fix it.
Input: `layer.shadowOpacity = 0.3; layer.shadowRadius = 8`
Expected: smoother scrolling
Complexity: O(1) per layer.
Hint: Provide the shadow's shape explicitly.
Solution:
```swift
final class CardView: UIView {
    override func layoutSubviews() {
        super.layoutSubviews()
        layer.shadowOpacity = 0.3
        layer.shadowRadius = 8
        layer.shadowOffset = CGSize(width: 0, height: 4)
        layer.shadowPath = UIBezierPath(roundedRect: bounds, cornerRadius: 12).cgPath   // known shape, no offscreen pass to compute it
    }
}
```
Explain: Without `shadowPath`, Core Animation must render the layer's alpha contents offscreen to find its outline every frame. An explicit path is cheap to rasterise. Verify with the Core Animation instrument's offscreen-rendered highlighting. Reference code, not executed here.

### Make a callback API awaitable {hard}
Wrap `func requestLocation(completion: @escaping (Result<CLLocation, Error>) -> Void)` in an async function that supports cancellation by calling `cancelRequest()` and guarantees the continuation resumes exactly once.
Input: a task cancelled while waiting
Expected: throws `CancellationError`, `cancelRequest()` called, no double resume
Complexity: O(1).
Hint: Use `withTaskCancellationHandler` and guard the continuation with a lock or actor.
Solution:
```swift
final class OnceResumer<T>: @unchecked Sendable {
    private let lock = NSLock()
    private var continuation: CheckedContinuation<T, Error>?
    func set(_ c: CheckedContinuation<T, Error>) { lock.lock(); continuation = c; lock.unlock() }
    func resume(with result: Result<T, Error>) {
        lock.lock(); let c = continuation; continuation = nil; lock.unlock()
        c?.resume(with: result)                        // nil after first resume, so a second call is ignored
    }
}

func location() async throws -> CLLocation {
    let resumer = OnceResumer<CLLocation>()
    return try await withTaskCancellationHandler {
        try await withCheckedThrowingContinuation { continuation in
            resumer.set(continuation)
            if Task.isCancelled { resumer.resume(with: .failure(CancellationError())); return }
            requestLocation { resumer.resume(with: $0) }
        }
    } onCancel: {
        cancelRequest()
        resumer.resume(with: .failure(CancellationError()))
    }
}
```
Explain: The cancellation handler may run concurrently with the callback, so the one-shot resumer ensures exactly one resume using a lock. A rare race where cancellation fires before the continuation is stored is handled by the check after `set`. Reference code, not executed here.

## Interview

### What is the difference between static and dynamic dispatch in Swift, and why does it matter? {beginner}
Short: Static dispatch binds the call at compile time (fast, inlinable); dynamic dispatch looks it up at runtime through vtables, witness tables or Objective-C messages.
Detail: Structs, `final` classes and private members are called directly. Overridable class methods use a vtable, protocol requirements on existentials use witness tables, and `@objc dynamic` uses `objc_msgSend`. Dynamic dispatch blocks inlining, so in hot paths prefer value types, `final` and generics that specialise.
Mistake: Assuming every protocol call is slow, since generic code can be specialised to direct calls.
Follow-up: What does whole-module optimisation do? | Why can extension methods be statically dispatched?

### Walk through what happens between tapping an app icon and seeing the first screen. {intermediate}
Short: The kernel starts the process, dyld loads and links libraries, the runtime and `UIApplicationMain` initialise the app, scenes connect, and the first frame is rendered.
Detail: After process creation, dyld maps the Mach-O, loads dependent frameworks, rebases and binds symbols and runs initialisers. The Swift and Objective-C runtimes register types, the application and delegate are created, the scene and root view appear, layout and Core Animation commit happen, and the render server composites the first frame. Reduce launch time by cutting dynamic frameworks, avoiding static initialisers, deferring SDK setup and keeping the first screen light.
Mistake: Initialising every SDK and loading a database synchronously in `didFinishLaunching`.
Follow-up: What is prewarming? | How would you measure launch time in production?

### A scrolling screen drops frames. How do you find out why using your knowledge of the render pipeline? {advanced}
Short: Record Animation Hitches and Time Profiler, decide whether the commit phase on the main thread or the render phase on the GPU is over budget, then fix that stage.
Detail: If the main thread is slow, find layout, view creation, image decoding or SwiftUI body work inside the commit, then reduce or move it off the main thread. If the commit is fast but the render server or GPU is slow, look for offscreen rendering, blur, large shadows, overdraw and oversized textures using the Core Animation and Metal instruments. Verify each fix by comparing hitch counts and frame durations on a real device with a release build.
Mistake: Optimising code paths without first identifying which pipeline stage missed the deadline.
Follow-up: What is offscreen rendering? | How do ProMotion displays change the budget?
