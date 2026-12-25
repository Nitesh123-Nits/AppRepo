---
id: sw-m02
module: sw-m02
title: SwiftUI Fundamentals
blurb: Build declarative iOS screens: views and modifiers, stacks and layout, forms and lists, navigation, sheets and alerts, and the state tools State, Binding, Observable and Environment.
mins: 60
objectives: Compose screens from small views using stacks, modifiers and standard controls | Choose the right state tool for local, shared and injected data | Navigate with NavigationStack, present sheets and alerts | Support dark mode and adaptive layout with semantic styles
prereqs: sw-m01
links: SwiftUI | https://developer.apple.com/documentation/swiftui ;; SwiftUI tutorials | https://developer.apple.com/tutorials/swiftui ;; Managing model data | https://developer.apple.com/documentation/swiftui/managing-model-data-in-your-app ;; Human Interface Guidelines | https://developer.apple.com/design/human-interface-guidelines
---
## Introduction to SwiftUI

SwiftUI is Apple's declarative UI framework: you describe **what the screen looks like for the current state**, and the framework updates it when state changes. It is the counterpart to Flutter's widgets and React's components, and it replaces the imperative UIKit approach of creating views and mutating them.

```swift
import SwiftUI

@main
struct ShopApp: App {
    var body: some Scene {
        WindowGroup { ContentView() }
    }
}

struct ContentView: View {
    @State private var count = 0
    var body: some View {
        Button("Tapped \(count) times") { count += 1 }
            .buttonStyle(.borderedProminent)
    }
}
```

The mental model: **UI = f(state)**. Views are cheap value types that are recreated often; SwiftUI diffs them and keeps the underlying rendering objects. The same code runs on iOS, iPadOS, macOS, watchOS, tvOS and visionOS with platform-adapted looks. Version support matters: some APIs in this lesson require recent OS versions (for example `NavigationStack` needs iOS 16 and `@Observable` needs iOS 17), so check the availability notes in the documentation for your deployment target.

## View protocol

A view is any type conforming to `View` with a `body`.

```swift
struct PriceTag: View {
    let amount: Int
    var body: some View {
        Text("₹\(amount)")
            .font(.headline)
            .padding(8)
            .background(.thinMaterial, in: Capsule())
    }
}
```

`some View` is an **opaque return type**: a specific but unnamed concrete type, known to the compiler, which preserves performance (no boxing). Views are lightweight structs, so splitting a screen into many small views is free. `body` must be a pure function of state and inputs, with no side effects such as network calls (use `.task` for those).

## Text and Image

```swift
VStack(alignment: .leading, spacing: 8) {
    Text("Order #1042").font(.title2.bold())
    Text("Delivered on 12 Mar").foregroundStyle(.secondary)
    Image(systemName: "shippingbox.fill")              // SF Symbols
        .imageScale(.large)
    Image("banner")                                    // from the asset catalog
        .resizable()
        .scaledToFill()
        .frame(height: 160)
        .clipped()
    AsyncImage(url: URL(string: "https://example.com/p.jpg")) { phase in
        if let image = phase.image { image.resizable().scaledToFit() }
        else if phase.error != nil { Image(systemName: "exclamationmark.triangle") }
        else { ProgressView() }
    }
}
```

Use **semantic fonts** (`.body`, `.headline`) so Dynamic Type scales text for accessibility, and SF Symbols for consistent icons. `AsyncImage` loads remote images but has no persistent caching, so for lists use a caching layer.

## VStack, HStack, ZStack

The three stacks compose layouts: `VStack` arranges vertically, `HStack` horizontally and `ZStack` overlays children front to back.

```swift
HStack(spacing: 12) {
    Image(systemName: "person.circle.fill").font(.largeTitle)
    VStack(alignment: .leading) {
        Text("Asha Rao").font(.headline)
        Text("Pune").font(.subheadline).foregroundStyle(.secondary)
    }
    Spacer()                                // pushes the next view to the trailing edge
    Image(systemName: "chevron.right")
}

ZStack(alignment: .bottomTrailing) {
    Image("photo").resizable().scaledToFit()
    Text("NEW").padding(6).background(.red).foregroundStyle(.white)
}
```

`Spacer` expands to fill available space, and `Group`, `ForEach` and `LazyVStack` (later lesson) complement stacks. `Grid` and `ViewThatFits` are available for more complex layouts.

## Buttons

```swift
Button("Add to cart") { cart.add(item) }
    .buttonStyle(.borderedProminent)

Button(role: .destructive) { showDeleteConfirm = true } label: {
    Label("Delete", systemImage: "trash")
}

Button { await refresh() } label: { Text("Refresh") }   // async actions: use Task { } inside
```

Roles (`.destructive`, `.cancel`) provide platform-appropriate styling and accessibility. Use `Label` for icon plus text. Provide at least a 44 by 44 point tap target. For an async action wrap in `Task { await ... }`.

## Forms

`Form` presents grouped, platform-styled settings or input screens.

```swift
Form {
    Section("Profile") {
        TextField("Name", text: $name)
        DatePicker("Birthday", selection: $birthday, displayedComponents: .date)
    }
    Section("Preferences") {
        Toggle("Notifications", isOn: $notifications)
        Picker("Theme", selection: $theme) {
            ForEach(Theme.allCases) { Text($0.title).tag($0) }
        }
        Stepper("Quantity: \(quantity)", value: $quantity, in: 1...10)
    }
}
```

The `$` prefix passes a **binding** (two-way reference) to the state. `Form` adapts to context (grouped lists on iOS) and handles keyboard avoidance for you.

## TextField

```swift
struct LoginView: View {
    @State private var email = ""
    @State private var password = ""
    @FocusState private var focused: Field?
    enum Field { case email, password }

    var body: some View {
        VStack {
            TextField("Email", text: $email)
                .keyboardType(.emailAddress)
                .textContentType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($focused, equals: .email)
                .submitLabel(.next)
                .onSubmit { focused = .password }
            SecureField("Password", text: $password)
                .textContentType(.password)
                .focused($focused, equals: .password)
        }
        .textFieldStyle(.roundedBorder)
        .padding()
    }
}
```

Set `textContentType` so AutoFill works, `@FocusState` to manage focus, and validate on submit or on change without blocking typing.

## Lists

```swift
struct Product: Identifiable { let id: UUID; var name: String; var price: Int }

List {
    ForEach(products) { product in
        HStack { Text(product.name); Spacer(); Text("₹\(product.price)") }
            .swipeActions { Button("Delete", role: .destructive) { remove(product) } }
    }
    .onDelete { offsets in products.remove(atOffsets: offsets) }
}
.listStyle(.insetGrouped)
.refreshable { await reload() }
```

Elements need stable identity: conform to `Identifiable` or pass `id: \.self` when values are unique and hashable. `List` is lazy and recycles cells, supports sections, swipe actions, selection and pull to refresh. Unstable ids (like `UUID()` created in `body`) break animations and state.

## NavigationStack

`NavigationStack` (iOS 16 and later) manages a stack of screens driven by values, replacing the older `NavigationView`.

```swift
enum Route: Hashable { case product(Product.ID), settings }

struct RootView: View {
    @State private var path: [Route] = []
    var body: some View {
        NavigationStack(path: $path) {
            List(products) { p in
                NavigationLink(value: Route.product(p.id)) { Text(p.name) }
            }
            .navigationTitle("Shop")
            .navigationDestination(for: Route.self) { route in
                switch route {
                case .product(let id): ProductDetail(id: id)
                case .settings: SettingsView()
                }
            }
            .toolbar { Button("Settings") { path.append(.settings) } }
        }
    }
}
```

Because the path is plain data, you can push programmatically, pop to root (`path.removeAll()`) and restore navigation state for deep links. Use `NavigationSplitView` for sidebar and detail layouts on iPad and Mac.

## Sheets

```swift
struct CartView: View {
    @State private var showCheckout = false
    var body: some View {
        Button("Checkout") { showCheckout = true }
            .sheet(isPresented: $showCheckout) {
                CheckoutView()
                    .presentationDetents([.medium, .large])
            }
    }
}
```

Variants: `.sheet(item: $selected)` presents based on an optional identifiable value, `.fullScreenCover` covers everything, and `@Environment(\.dismiss)` inside the sheet closes it. Detents allow resizable bottom sheets.

## Alerts

```swift
.alert("Delete order?", isPresented: $confirmDelete) {
    Button("Delete", role: .destructive) { delete() }
    Button("Cancel", role: .cancel) {}
} message: {
    Text("This cannot be undone.")
}

.confirmationDialog("Share", isPresented: $showShare) {
    Button("Copy link") { }
    Button("Message") { }
}
```

Use alerts for short, blocking decisions and confirmation dialogs (action sheets) for choices. Keep text concise and make the destructive action explicit.

## Modifiers

A **modifier** is a method that wraps a view and returns a new view. **Order matters** because each wraps the previous result.

```swift
Text("Pay")
    .padding()                  // 1. add space
    .background(.blue)          // 2. background covers text plus padding
    .foregroundStyle(.white)
    .clipShape(RoundedRectangle(cornerRadius: 12))

Text("Pay").background(.blue).padding()   // different result: padding is outside the colour

struct CardStyle: ViewModifier {
    func body(content: Content) -> some View {
        content.padding().background(.background.secondary, in: RoundedRectangle(cornerRadius: 16))
    }
}
extension View { func card() -> some View { modifier(CardStyle()) } }
```

Extract repeated modifier chains into a `ViewModifier` or a custom view so styling stays consistent. Environment-style modifiers (like `.font`) cascade to children.

## State

`@State` stores value-type state **owned by a view**. SwiftUI keeps the storage outside the struct, so it survives the struct being recreated.

```swift
struct Stepper2: View {
    @State private var count = 0          // private: owned by this view
    var body: some View {
        HStack {
            Button("-") { count -= 1 }
            Text("\(count)")
            Button("+") { count += 1 }
        }
    }
}
```

When a `@State` value changes, SwiftUI re-evaluates `body` for that view and its dependents. Mark it `private`, initialise it inline and use it for simple, view-local data (toggles, text input, selection).

## Binding

`@Binding` is a two-way reference to state owned elsewhere, so a child can read and write the parent's value without owning it.

```swift
struct FavouriteButton: View {
    @Binding var isFavourite: Bool
    var body: some View {
        Button { isFavourite.toggle() } label: {
            Image(systemName: isFavourite ? "heart.fill" : "heart")
        }
    }
}

struct ProductRow: View {
    @State private var liked = false
    var body: some View { FavouriteButton(isFavourite: $liked) }   // $ creates the binding
}
```

Single source of truth: exactly one owner holds the data; others borrow it through bindings. Create custom bindings with `Binding(get:set:)` when you need to transform values.

## Observable state

For model objects shared by several views, use the **Observation** framework (iOS 17, Swift 5.9) with the `@Observable` macro.

```swift
@Observable
final class CartModel {
    var items: [Product] = []
    var total: Int { items.reduce(0) { $0 + $1.price } }
    func add(_ p: Product) { items.append(p) }
}

struct CartView: View {
    @State private var cart = CartModel()      // view owns the model's lifetime
    var body: some View {
        VStack {
            Text("Total ₹\(cart.total)")
            Button("Add") { cart.add(sample) }
        }
    }
}
```

SwiftUI tracks **which properties each view reads** and updates only those views. For earlier OS versions use `ObservableObject` with `@Published` and the property wrappers `@StateObject` (owner), `@ObservedObject` (borrower) and `@EnvironmentObject`. Use `@Bindable` to make bindings to properties of an `@Observable` model.

## Environment

The environment passes values down the view tree without threading them through every initialiser, similar to React context or Spring's injected beans.

```swift
struct Header: View {
    @Environment(\.colorScheme) private var scheme
    @Environment(\.dismiss) private var dismiss
    @Environment(CartModel.self) private var cart        // injected @Observable (iOS 17)
    var body: some View { Text(scheme == .dark ? "Dark" : "Light") }
}

ContentView()
    .environment(CartModel())                // provide at the root
    .environment(\.locale, Locale(identifier: "en_IN"))
```

System values include `colorScheme`, `dynamicTypeSize`, `locale`, `horizontalSizeClass`, `openURL` and `dismiss`. Define custom keys with `EnvironmentKey`, and use the environment for cross-cutting dependencies like a session or a theme.

## View composition

Keep `body` small and declarative: extract subviews, pass only the data they need, and prefer many small structs to one large view.

```swift
struct OrderScreen: View {
    let order: Order
    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                OrderHeader(order: order)
                OrderItems(items: order.items)
                OrderTotals(order: order)
            }.padding()
        }
    }
}
```

Guidelines: split by responsibility (not just length), give subviews minimal inputs so they re-render rarely, use `@ViewBuilder` for slot-style parameters, and move logic into a view model or model type that you can unit test. Separate view code from business logic the same way you separate controllers from services in Spring.

## Layout systems

SwiftUI layout is a negotiation: the parent **proposes** a size, the child **chooses** its own size, and the parent **positions** the child.

```swift
Text("Hello")
    .frame(maxWidth: .infinity, alignment: .leading)    // take the proposed width
    .padding(.horizontal)

HStack {
    Text("Name").layoutPriority(1)                      // keeps its space when tight
    Text("A very long value that may truncate").lineLimit(1)
}

ViewThatFits { WideLayout(); CompactLayout() }          // choose what fits
```

Key tools: `frame`, `padding`, `Spacer`, `alignment` guides, `GeometryReader` (use sparingly, it can disrupt layout), `Grid`, and `Layout` protocol for custom layouts. Size classes (`horizontalSizeClass`) and Dynamic Type drive adaptive designs.

## Dark mode

Use **semantic colours and materials** and the system adapts automatically.

```swift
Text("Balance").foregroundStyle(.primary)
RoundedRectangle(cornerRadius: 12).fill(.background.secondary)
Color("BrandAccent")                // asset catalog colour with light and dark variants

ContentView().preferredColorScheme(.dark)   // force for a preview or a specific screen

#Preview("Dark") { ContentView().preferredColorScheme(.dark) }
```

Define colours in the asset catalog with appearances for light and dark, avoid hard-coded black and white, check contrast, and test both modes plus increased-contrast and large text settings with previews.

## Summary

SwiftUI is declarative: views are lightweight structs whose `body` describes the UI for the current state. Stacks, modifiers (order matters) and standard controls build screens; `NavigationStack` with value-based routes handles navigation and `sheet`, `alert` and `confirmationDialog` handle presentation. Use `@State` for owned local values, `@Binding` to share them down, `@Observable` models with `@State` or the environment for shared data, and semantic colours and fonts so dark mode and Dynamic Type just work.

## Knowledge check

### What does the `$` prefix on a `@State` property produce?
- A copy of the value
- A string description
- [x] A Binding, a two-way reference to the state
- A publisher
Why: `$count` yields `Binding<Int>`, letting a child control read and write the owner's value.

### Why does modifier order matter?
- Modifiers run in parallel
- The compiler reorders them randomly
- [x] Each modifier wraps the view produced by the previous one
- Only the last modifier is applied
Why: `.padding().background(...)` colours the padded area, while `.background(...).padding()` leaves the padding uncoloured.

### Which tool should own a model object created by a view in iOS 17 and later?
- A global variable
- @Binding
- [x] @State holding an @Observable model
- @Environment without a value
Why: `@State` preserves the model across view recreation, and `@Observable` tracks which properties each view reads.

### What is the main benefit of `NavigationStack(path:)`?
- It removes the need for views
- It only works with sheets
- [x] Navigation state is plain data you can push, pop and restore programmatically
- It disables the back button
Why: A path array makes deep links and programmatic navigation straightforward.

### Which is the best way to support dark mode?
- Hard-code white backgrounds
- Create separate screens for each mode
- [x] Use semantic colours, materials and asset-catalog colours with appearance variants
- Disable dark mode in Info.plist for every app
Why: Semantic styles adapt automatically, so you do not duplicate views.

## Exercises

### Toggle with a custom binding {easy}
Write a view with a `Toggle` that shows "Notifications on" or "Notifications off" below it, using `@State`.
Input: toggle switched on
Expected: text reads "Notifications on"
Complexity: O(1).
Hint: `Toggle("...", isOn: $flag)`.
Solution:
```swift
struct NotificationToggle: View {
    @State private var enabled = false
    var body: some View {
        VStack(alignment: .leading) {
            Toggle("Notifications", isOn: $enabled)
            Text(enabled ? "Notifications on" : "Notifications off")
                .foregroundStyle(.secondary)
        }
        .padding()
    }
}
```
Explain: `@State` owns the Boolean, and the toggle writes to it through the binding. Changing it re-evaluates `body`, so the text updates. Reference code, not executed here.

### Searchable list with navigation {medium}
Show a list of products with a search field, and navigate to a detail screen when a row is tapped, using `NavigationStack` and value-based links.
Input: typing "pen" in the search field
Expected: only matching products appear, and tapping opens the detail
Complexity: O(n) per filter.
Hint: `.searchable(text:)`, `NavigationLink(value:)` and `.navigationDestination(for:)`.
Solution:
```swift
struct Product: Identifiable, Hashable { let id: Int; let name: String }

struct ProductList: View {
    let products: [Product]
    @State private var query = ""
    private var filtered: [Product] {
        query.isEmpty ? products : products.filter { $0.name.localizedCaseInsensitiveContains(query) }
    }
    var body: some View {
        NavigationStack {
            List(filtered) { p in
                NavigationLink(p.name, value: p)
            }
            .navigationTitle("Products")
            .navigationDestination(for: Product.self) { p in Text("Detail for \(p.name)") }
            .searchable(text: $query)
        }
    }
}
```
Explain: The filtered array is derived from state, not stored separately, so it can never get out of sync. Value-based links keep navigation decoupled from the destination view. Reference code, not executed here.

### Shared cart model across screens {hard}
Create an `@Observable` `Cart` provided through the environment, an "Add" button on one view and a badge count on another, so both update together.
Input: tapping Add three times
Expected: the badge shows 3
Complexity: O(1) per add.
Hint: `.environment(cart)` at the root and `@Environment(Cart.self)` in children.
Solution:
```swift
@Observable final class Cart {
    private(set) var count = 0
    func add() { count += 1 }
}

struct AddButton: View {
    @Environment(Cart.self) private var cart
    var body: some View { Button("Add") { cart.add() } }
}

struct Badge: View {
    @Environment(Cart.self) private var cart
    var body: some View { Text("Cart: \(cart.count)") }
}

struct RootView: View {
    @State private var cart = Cart()
    var body: some View {
        VStack { AddButton(); Badge() }
            .environment(cart)
    }
}
```
Explain: One instance is owned by the root view and injected, so every reader sees the same data. Observation tracks that `Badge` reads `count`, so only views reading it update. This requires iOS 17 or later; use `ObservableObject` for older targets. Reference code, not executed here.

## Interview

### What is the difference between @State, @Binding and @Environment? {beginner}
Short: State owns local data, Binding borrows someone else's state, and Environment passes values implicitly down the tree.
Detail: `@State` is for value-type data owned by the view. `@Binding` gives a child read and write access to the parent's state without owning it. `@Environment` injects system or custom values (colour scheme, dismiss action, an observable model) without passing them through every initialiser.
Mistake: Creating two separate `@State` copies of the same data in parent and child, so they go out of sync.
Follow-up: When would you use @Bindable? | How is @Environment different from a singleton?

### Why are SwiftUI views structs and how does SwiftUI know when to re-render? {intermediate}
Short: Views are cheap descriptions; SwiftUI stores state outside them and re-evaluates `body` when tracked dependencies change.
Detail: Because views are values, creating them often is cheap, and SwiftUI diffs the resulting tree against the previous one. State lives in storage managed by the framework, so it persists across recreation. With Observation, a view's `body` registers the properties it reads and is re-evaluated only when those change; with `ObservableObject`, any published change invalidates observers.
Mistake: Doing network calls or heavy computation in `body`, which can run many times.
Follow-up: What is view identity? | How would you reduce unnecessary body evaluations?

### How would you architect state for a medium-size SwiftUI app? {advanced}
Short: Local UI state in `@State`, shared domain state in `@Observable` models, dependencies injected through the environment, and navigation as data.
Detail: Keep view state (focus, sheet visibility, text input) in the view, put business logic and async work in view models or services behind protocols, inject them at the root so previews and tests can swap fakes, and model navigation with route enums in a `NavigationStack` path. Avoid massive environment objects that cause wide invalidation; split models by feature.
Mistake: One giant global observable object that every screen reads.
Follow-up: How do you test a view model? | How would you restore navigation after relaunch?
