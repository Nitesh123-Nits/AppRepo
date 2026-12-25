---
id: sw-m03
module: sw-m03
title: Professional UI Development
blurb: Polished SwiftUI: custom views, animation and transitions, gestures, lazy scrolling and grids, navigation architecture, UIKit interoperability, adaptive layout and accessibility.
mins: 60
objectives: Build reusable custom views and styles and animate state changes with transitions | Combine gestures and scrolling containers for lists and grids that stay smooth | Structure navigation for a multi-screen app and bridge UIKit components into SwiftUI | Make interfaces adaptive and accessible with Dynamic Type, VoiceOver and size classes
prereqs: sw-m02
links: Animations | https://developer.apple.com/documentation/swiftui/animations ;; UIViewRepresentable | https://developer.apple.com/documentation/swiftui/uiviewrepresentable ;; Accessibility in SwiftUI | https://developer.apple.com/documentation/swiftui/accessibility ;; Layout | https://developer.apple.com/documentation/swiftui/layout-fundamentals
---
## Advanced SwiftUI

Beyond the basics, professional SwiftUI relies on a few mechanisms:

- **Identity and lifetime:** a view's identity (structural position or explicit `.id`) decides whether state is preserved or reset. Changing `.id(value)` deliberately recreates a view and its state.
- **Preferences and anchors:** children pass values up to parents (`PreferenceKey`), for example to measure sizes.
- **Property wrappers and generics:** `@ViewBuilder`, `@Binding`, `@Environment` and generic container views.
- **Task-driven loading:** `.task(id:)` starts async work when a view appears and cancels it when it disappears or the id changes.
- **Performance awareness:** keep `body` cheap, avoid creating expensive objects inside it, and give views minimal inputs.

```swift
struct ProfileView: View {
    let userID: User.ID
    @State private var state: LoadState<User> = .idle

    var body: some View {
        content
            .task(id: userID) {                 // re-runs when userID changes, cancels the old task
                state = .loading
                do { state = .loaded(try await api.user(userID)) }
                catch { state = .failed(error) }
            }
    }

    @ViewBuilder private var content: some View {
        switch state {
        case .idle, .loading: ProgressView()
        case .loaded(let user): Text(user.name)
        case .failed: ContentUnavailableView("Could not load", systemImage: "wifi.slash")
        }
    }
}
```

An explicit `LoadState` enum makes loading, success and error visible in the type, which beats several boolean flags.

## Custom views

Make reusable components configurable and previewable.

```swift
struct Badge<Content: View>: View {
    let tint: Color
    @ViewBuilder var content: Content
    var body: some View {
        content
            .font(.caption.bold())
            .padding(.horizontal, 8).padding(.vertical, 4)
            .background(tint.opacity(0.15), in: Capsule())
            .foregroundStyle(tint)
    }
}

struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .frame(maxWidth: .infinity).padding()
            .background(.tint, in: RoundedRectangle(cornerRadius: 12))
            .foregroundStyle(.white)
            .opacity(configuration.isPressed ? 0.8 : 1)
    }
}

#Preview { Badge(tint: .green) { Text("Paid") } }
```

Prefer styles (`ButtonStyle`, `LabelStyle`) and `ViewModifier`s for appearance, generic containers with `@ViewBuilder` for slots, and `Shape` or `Canvas` for custom drawing. Keep a design system module with tokens (colours, spacing) so screens stay consistent.

## Animations

SwiftUI animates **state changes**: you change state inside `withAnimation` or attach `.animation(_:value:)` and the framework interpolates animatable properties.

```swift
struct ExpandableCard: View {
    @State private var expanded = false
    var body: some View {
        VStack(alignment: .leading) {
            Text("Details").font(.headline)
            if expanded { Text("More information here...").transition(.opacity.combined(with: .move(edge: .top))) }
        }
        .padding().frame(maxWidth: .infinity, alignment: .leading)
        .background(.thinMaterial, in: RoundedRectangle(cornerRadius: 16))
        .onTapGesture { withAnimation(.spring(duration: 0.4, bounce: 0.2)) { expanded.toggle() } }
    }
}

Circle().scaleEffect(pulsing ? 1.2 : 1).animation(.easeInOut(duration: 0.8).repeatForever(), value: pulsing)
```

Useful tools: spring, easeInOut, `matchedGeometryEffect` for shared-element transitions, `phaseAnimator` and `keyframeAnimator` for multi-step sequences (newer OS versions), and `contentTransition(.numericText())` for changing numbers. Respect the **Reduce Motion** setting (`@Environment(\.accessibilityReduceMotion)`) by shortening or removing movement.

## Transitions

A **transition** defines how a view appears and disappears when inserted or removed, and it needs an animation to run.

```swift
if showBanner {
    BannerView()
        .transition(.asymmetric(insertion: .move(edge: .top).combined(with: .opacity),
                                removal: .opacity))
}
// elsewhere: withAnimation { showBanner.toggle() }

struct Hero: View {
    @Namespace private var ns
    @State private var detail = false
    var body: some View {
        if detail { Image("cover").matchedGeometryEffect(id: "cover", in: ns).onTapGesture { withAnimation { detail = false } } }
        else { Image("cover").resizable().frame(width: 80, height: 80).matchedGeometryEffect(id: "cover", in: ns).onTapGesture { withAnimation { detail = true } } }
    }
}
```

Built-ins: `.opacity`, `.slide`, `.scale`, `.move(edge:)`, `.push`, plus custom `Transition` types in recent versions. For navigation transitions between screens, NavigationStack provides defaults, and newer OS versions offer zoom transitions; check availability for your deployment target.

## Gestures

```swift
struct DraggableCard: View {
    @State private var offset: CGSize = .zero
    @GestureState private var isPressing = false

    var body: some View {
        RoundedRectangle(cornerRadius: 16).fill(.blue)
            .frame(width: 200, height: 120)
            .scaleEffect(isPressing ? 0.96 : 1)
            .offset(offset)
            .gesture(
                DragGesture()
                    .onChanged { offset = $0.translation }
                    .onEnded { value in
                        withAnimation(.spring) { offset = abs(value.translation.width) > 150 ? CGSize(width: 600, height: 0) : .zero }
                    }
            )
            .simultaneousGesture(LongPressGesture(minimumDuration: 0.3).updating($isPressing) { current, state, _ in state = current })
    }
}
```

Gestures: tap, long press, drag, magnify, rotate. Compose with `.simultaneousGesture`, `.highPriorityGesture` and `.sequenced(before:)`. `@GestureState` resets automatically when the gesture ends. Gestures should not be the only way to perform an action, so offer buttons or accessibility actions as well.

## ScrollView

```swift
ScrollView(.vertical) {
    VStack(spacing: 16) {
        ForEach(items) { ItemCard(item: $0) }
    }
    .padding()
}
.scrollIndicators(.hidden)
.scrollTargetBehavior(.viewAligned)           // snapping (iOS 17+)
.refreshable { await reload() }
.scrollPosition(id: $currentID)               // programmatic position (iOS 17+)
```

A plain `VStack` inside `ScrollView` creates **all** children eagerly, which is fine for dozens of items but not thousands. Use `ScrollViewReader` or `scrollPosition` to jump to items, and `safeAreaInset` for pinned bars. Many scrolling APIs arrived in iOS 17 and later, so check availability.

## LazyVStack and LazyHStack

Lazy stacks create views **only when they are about to appear**.

```swift
ScrollView {
    LazyVStack(spacing: 12, pinnedViews: [.sectionHeaders]) {
        ForEach(sections) { section in
            Section {
                ForEach(section.items) { RowView(item: $0) }
            } header: {
                Text(section.title).font(.headline).frame(maxWidth: .infinity, alignment: .leading).background(.bar)
            }
        }
    }
}
ScrollView(.horizontal, showsIndicators: false) {
    LazyHStack { ForEach(banners) { BannerView(banner: $0) } }
}
```

Use lazy stacks for long or unbounded content; use `List` when you want built-in cell recycling, swipe actions and separators. Lazy containers do not unload views already created in all cases, so keep rows light and images cached and downsampled.

## Grid layouts

```swift
let columns = [GridItem(.adaptive(minimum: 120), spacing: 12)]

ScrollView {
    LazyVGrid(columns: columns, spacing: 12) {
        ForEach(photos) { photo in
            AsyncImage(url: photo.thumbnail) { $0.resizable().scaledToFill() } placeholder: { Color.gray.opacity(0.2) }
                .frame(height: 120).clipShape(RoundedRectangle(cornerRadius: 8))
        }
    }.padding()
}

Grid(alignment: .leading, horizontalSpacing: 12, verticalSpacing: 8) {      // small, fixed tables
    GridRow { Text("Subtotal"); Text("₹900") }
    GridRow { Text("Tax"); Text("₹162") }
}
```

`GridItem(.adaptive(minimum:))` fits as many columns as space allows (responsive on iPad), `.flexible` and `.fixed` give control. `Grid` is **not lazy**, so use it for small aligned layouts, and `LazyVGrid` for large collections.

## Navigation architecture

For multi-screen apps, treat navigation as **state** owned by a coordinator-like object.

```swift
@Observable final class Router {
    var path: [Route] = []
    var presentedSheet: Sheet?
    func push(_ route: Route) { path.append(route) }
    func popToRoot() { path.removeAll() }
}

struct AppRoot: View {
    @State private var router = Router()
    var body: some View {
        TabView {
            Tab("Home", systemImage: "house") {
                NavigationStack(path: $router.path) {
                    HomeView().navigationDestination(for: Route.self) { destination(for: $0) }
                }
            }
            Tab("Profile", systemImage: "person") { ProfileView() }
        }
        .environment(router)
        .sheet(item: $router.presentedSheet) { SheetView(sheet: $0) }
    }
}
```

Principles: one `NavigationStack` per tab with its own path, routes as `Hashable` enums with minimal payload (ids, not whole models), a router object for programmatic and deep-link navigation, and a separate presentation path for modals. The `Tab` initialiser requires recent OS versions, and older code uses `.tabItem`. This is the SwiftUI equivalent of the Coordinator pattern, covered later.

## UIKit interoperability

UIKit is still essential: mature components (`WKWebView`, `PHPickerViewController`, `MKMapView`, camera sessions), existing code bases and APIs without SwiftUI equivalents. Interop works in both directions: host SwiftUI in UIKit with `UIHostingController`, and wrap UIKit in SwiftUI with representable protocols.

```swift
// SwiftUI inside UIKit
let host = UIHostingController(rootView: SettingsView())
navigationController?.pushViewController(host, animated: true)
```

For gradual migration, new screens can be SwiftUI hosted in an existing UIKit navigation flow, while UIKit screens are wrapped when a SwiftUI app needs them. Take care of data flow across the boundary (pass models or closures) and lifecycle.

## UIViewRepresentable

Wrap a `UIView` subclass for use in SwiftUI.

```swift
struct WebView: UIViewRepresentable {
    let url: URL
    @Binding var isLoading: Bool

    func makeUIView(context: Context) -> WKWebView {
        let view = WKWebView()
        view.navigationDelegate = context.coordinator
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        if view.url != url { view.load(URLRequest(url: url)) }
    }
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, WKNavigationDelegate {
        let parent: WebView
        init(_ parent: WebView) { self.parent = parent }
        func webView(_ w: WKWebView, didStartProvisionalNavigation n: WKNavigation!) { parent.isLoading = true }
        func webView(_ w: WKWebView, didFinish n: WKNavigation!) { parent.isLoading = false }
    }
}
```

The contract: `makeUIView` creates once, `updateUIView` syncs new SwiftUI state into the view (called often, must be cheap and idempotent), and the **Coordinator** receives delegate callbacks and sends changes back through bindings.

## UIViewControllerRepresentable

The same idea for view controllers, such as pickers and share sheets.

```swift
struct ImagePicker: UIViewControllerRepresentable {
    @Binding var image: UIImage?
    @Environment(\.dismiss) private var dismiss

    func makeUIViewController(context: Context) -> PHPickerViewController {
        var config = PHPickerConfiguration()
        config.filter = .images
        config.selectionLimit = 1
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = context.coordinator
        return picker
    }
    func updateUIViewController(_ vc: PHPickerViewController, context: Context) {}
    func makeCoordinator() -> Coordinator { Coordinator(self) }

    final class Coordinator: NSObject, PHPickerViewControllerDelegate {
        let parent: ImagePicker
        init(_ parent: ImagePicker) { self.parent = parent }
        func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
            parent.dismiss()
            guard let provider = results.first?.itemProvider, provider.canLoadObject(ofClass: UIImage.self) else { return }
            provider.loadObject(ofClass: UIImage.self) { object, _ in
                DispatchQueue.main.async { self.parent.image = object as? UIImage }
            }
        }
    }
}
```

`PHPickerViewController` does not require photo library permission for selection, which is better for privacy. SwiftUI also offers `PhotosPicker` for the common case, so wrap only when you need the extra control. Remember to hop to the main thread before changing UI state.

## Adaptive interfaces

An app should work on iPhone sizes, iPad multitasking windows, landscape and larger text.

```swift
struct AdaptiveDashboard: View {
    @Environment(\.horizontalSizeClass) private var hSize
    var body: some View {
        if hSize == .compact {
            VStack { Summary(); Charts() }
        } else {
            HStack(alignment: .top) { Summary().frame(width: 320); Charts() }
        }
    }
}

ViewThatFits(in: .horizontal) {
    HStack { Label("Orders", systemImage: "bag"); Label("Returns", systemImage: "arrow.uturn.left") }
    VStack(alignment: .leading) { Label("Orders", systemImage: "bag"); Label("Returns", systemImage: "arrow.uturn.left") }
}
```

Rely on size classes and available space, not device models. Use `NavigationSplitView` for iPad and Mac, `safeAreaInset` for notches and the home indicator, `@ScaledMetric` so spacing scales with Dynamic Type, and test with previews on multiple devices, split view and landscape.

## Accessibility

Accessibility is a requirement, and SwiftUI supplies much automatically.

```swift
Button { toggleFavourite() } label: { Image(systemName: isFav ? "heart.fill" : "heart") }
    .accessibilityLabel(isFav ? "Remove from favourites" : "Add to favourites")
    .accessibilityHint("Double tap to change")

HStack { Text(item.name); Spacer(); Text("₹\(item.price)") }
    .accessibilityElement(children: .combine)           // read as one item

Text("Total").font(.body)                               // scales with Dynamic Type
Image("decorative").accessibilityHidden(true)

.accessibilityAction(named: "Delete") { delete(item) }   // alternative to swipe
```

Checklist: labels for icon-only controls, sensible reading order and grouping, Dynamic Type up to the largest accessibility sizes (layouts that reflow rather than clip), sufficient colour contrast and not relying on colour alone, Reduce Motion and Reduce Transparency support, 44 point targets, and testing with VoiceOver, Voice Control and the Accessibility Inspector. Add `accessibilityIdentifier` for UI tests.

## Summary

Professional SwiftUI builds reusable views and styles, animates state with `withAnimation`, transitions and `matchedGeometryEffect`, and composes gestures carefully. Use lazy stacks and grids for large content, model navigation as state with a router and one stack per tab, and bridge UIKit with `UIViewRepresentable` or `UIViewControllerRepresentable` and a Coordinator. Adapt to size classes and Dynamic Type, and treat accessibility labels, grouping, Reduce Motion and contrast as part of the definition of done.

## Knowledge check

### Why use `LazyVStack` instead of `VStack` inside a long `ScrollView`?
- It supports more alignments
- It animates faster
- [x] It creates child views only when they are about to appear
- It is required for scrolling
Why: A plain VStack builds every child immediately, which is costly for thousands of items.

### What is the role of the Coordinator in a `UIViewRepresentable`?
- It lays out the SwiftUI view
- It creates the UIView
- [x] It receives UIKit delegate callbacks and communicates changes back to SwiftUI
- It manages the app lifecycle
Why: UIKit delegates are classes, so the coordinator is a reference type that forwards events and updates bindings.

### What does `.task(id: userID)` do when `userID` changes?
- Nothing
- It crashes the view
- [x] It cancels the running task and starts a new one with the new id
- It runs on a background process
Why: The task is tied to the view's lifetime and the id, which provides automatic cancellation.

### Which setting should animations respect for accessibility?
- Dark mode
- Locale
- [x] Reduce Motion
- Low Power Mode
Why: Users sensitive to motion enable Reduce Motion, so apps should tone down or remove movement.

### Why avoid depending on the device model for layout?
- Device models are secret
- Layouts cannot change at runtime
- [x] iPad multitasking, split view and Dynamic Type change the available space regardless of the device
- Size classes are deprecated
Why: Size classes and available space reflect the real window, so the layout adapts correctly.

## Exercises

### Animated expand and collapse {easy}
Create a row that expands to show extra text when tapped, with a spring animation.
Input: tap the row
Expected: details appear and disappear smoothly
Complexity: O(1).
Hint: Toggle state inside `withAnimation`.
Solution:
```swift
struct ExpandRow: View {
    @State private var open = false
    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Shipping").font(.headline)
            if open { Text("Arrives in 3 to 5 days.").transition(.opacity.combined(with: .move(edge: .top))) }
        }
        .padding().frame(maxWidth: .infinity, alignment: .leading)
        .contentShape(Rectangle())
        .onTapGesture { withAnimation(.spring(duration: 0.35)) { open.toggle() } }
        .accessibilityAddTraits(.isButton)
        .accessibilityHint(open ? "Collapses details" : "Expands details")
    }
}
```
Explain: The transition describes insertion and removal and the animation block provides timing. `contentShape` makes the whole row tappable, and accessibility traits communicate that it acts like a button. Reference code, not executed here.

### Responsive photo grid {medium}
Display photos in a grid that fits as many 100 point wide columns as possible, with a navigation destination for each.
Input: iPhone portrait and iPad landscape
Expected: 3 columns on a small phone, more on the iPad
Complexity: O(visible items) for creation.
Hint: `GridItem(.adaptive(minimum:))` and `LazyVGrid`.
Solution:
```swift
struct PhotoGrid: View {
    let photos: [Photo]
    private let columns = [GridItem(.adaptive(minimum: 100), spacing: 8)]
    var body: some View {
        NavigationStack {
            ScrollView {
                LazyVGrid(columns: columns, spacing: 8) {
                    ForEach(photos) { photo in
                        NavigationLink(value: photo) {
                            AsyncImage(url: photo.thumbnailURL) { $0.resizable().scaledToFill() } placeholder: { Color.secondary.opacity(0.2) }
                                .frame(height: 100).clipped()
                                .accessibilityLabel(photo.title)
                        }
                    }
                }.padding(8)
            }
            .navigationDestination(for: Photo.self) { PhotoDetail(photo: $0) }
        }
    }
}
```
Explain: Adaptive columns recompute the column count from available width, so the same code serves phones and tablets. The lazy grid builds only visible cells. Reference code, not executed here.

### Wrap a UIKit share sheet {hard}
Create `ShareSheet`, a `UIViewControllerRepresentable` around `UIActivityViewController`, and present it from SwiftUI with `.sheet`.
Input: items `[URL]`
Expected: the system share sheet appears
Complexity: O(1).
Hint: There is no delegate, so a Coordinator is not needed.
Solution:
```swift
struct ShareSheet: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}

struct ReportView: View {
    @State private var sharing = false
    let reportURL: URL
    var body: some View {
        Button("Share report") { sharing = true }
            .sheet(isPresented: $sharing) { ShareSheet(items: [reportURL]) }
    }
}
```
Explain: When the wrapped controller has no delegate callbacks you need no coordinator. SwiftUI's `ShareLink` covers the common case, so wrap UIKit only for options it lacks. Reference code, not executed here.

## Interview

### How do you embed a UIKit component in SwiftUI? {beginner}
Short: Wrap it in `UIViewRepresentable` or `UIViewControllerRepresentable` and use a Coordinator for delegates.
Detail: Implement `makeUIView`, `updateUIView` and `makeCoordinator`. The update method synchronises SwiftUI state into UIKit, and the Coordinator bridges delegate callbacks back via bindings or closures. Use `UIHostingController` for the opposite direction.
Mistake: Recreating expensive UIKit state inside `updateUIView`, which runs on every update.
Follow-up: When is `dismantleUIView` useful? | How do you pass data back from the wrapped view?

### How would you structure navigation in a large SwiftUI app? {intermediate}
Short: Route enums, a `NavigationStack` path per tab, and a router object injected via the environment.
Detail: Routes are `Hashable` values with ids, destinations are registered with `navigationDestination(for:)`, modals use a separate presentation state, and a router exposes push, pop and deep-link entry points. This keeps views decoupled and makes navigation testable and restorable. Feature modules expose route types and destination builders rather than concrete screens.
Mistake: Passing full model objects in routes, which makes state restoration and deep links brittle.
Follow-up: How do you handle a deep link into a nested screen? | How do you test navigation logic?

### How do you keep a SwiftUI list of thousands of items smooth? {advanced}
Short: Use lazy containers, stable identity, light rows, cached and downsampled images, and measure with Instruments.
Detail: Prefer `List` or `LazyVStack`, ensure `ForEach` ids are stable and cheap, avoid expensive work or formatters created in `body`, pass minimal data to rows, downsample images before display, paginate data, and profile with the SwiftUI instrument and Time Profiler to find excess body evaluations. Diff updates should preserve identity to avoid recreating rows.
Mistake: Using `id: \.self` on non-unique values or generating new ids on every render.
Follow-up: What causes a view to re-evaluate unnecessarily? | How would you paginate?
