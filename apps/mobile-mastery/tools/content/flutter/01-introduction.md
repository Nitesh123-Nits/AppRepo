---
id: f-m01
module: f-m01
title: Introduction to Flutter
blurb: What Flutter is, how it is built and renders, how it compares with native and React Native, and how to run your first app.
mins: 30
objectives: Explain the three layers of Flutter's architecture and what each one does | Describe how a widget tree becomes pixels on screen | Compare Flutter with native development and with React Native for a real project | Install the SDK, create an app and run it on an emulator and a physical device
prereqs: none
links: Flutter architectural overview | https://docs.flutter.dev/resources/architectural-overview ;; Install Flutter | https://docs.flutter.dev/get-started/install ;; Dart language tour | https://dart.dev/language
---
## What Flutter is

Flutter is an open-source UI toolkit from Google for building apps for Android, iOS, web, Windows, macOS and Linux from a single Dart codebase. It is not a wrapper around a web page and it does not translate your code into platform widgets. It ships its own rendering engine and draws every pixel itself.

That one decision explains most of Flutter's character. Your UI looks the same on every device because the same code draws it. Animations are cheap to build because you own the canvas. The cost is that a Flutter app carries its engine with it, and when a platform introduces a new native control, Flutter has to implement an equivalent before you can use it.

> [!NOTE] Coming from Spring Boot: think of Flutter as a framework with its own runtime, like the JVM plus a UI toolkit. The code you write is a description of the UI; the runtime decides how to realise it.

## Architecture: framework, engine, embedder

Flutter is a layered system, and each layer can be replaced without touching the ones above it.

| Layer | Written in | Responsibility |
|---|---|---|
| Framework | Dart | Widgets, layout, painting, animation, gestures. This is the code you call. |
| Engine | C++ | The renderer (Impeller, with Skia on older paths), text layout, the Dart runtime, and the plumbing for platform channels. |
| Embedder | Per platform (Kotlin/Java and C++ on Android, Objective-C/Swift on iOS, and so on) | Hosts the engine inside a native app: creates the surface, forwards input events, runs the event loop. |

The framework is itself layered. From the bottom: foundation and animation, then painting and gestures, then rendering (layout and paint), then widgets, then the Material and Cupertino design-language libraries on top. You mostly live in the widgets layer, but knowing the rest exists makes performance work in later modules far less mysterious.

## How Flutter renders UI

Widgets are immutable descriptions of part of the UI. When state changes, Flutter calls `build()` again and gets a new, cheap-to-create tree of widgets. It then compares that tree with the previous one and updates only what changed. Three parallel trees do the work:

- **Widget tree**: the immutable configuration you write.
- **Element tree**: the long-lived instances that hold state and decide whether an old element can be reused for a new widget.
- **RenderObject tree**: the objects that do layout and painting.

Each frame goes through build, layout, paint and compositing, then the engine rasterises the result on the GPU thread. The default renderer is Impeller, which pre-compiles its shaders so animations do not stutter the first time they run. Impeller is the default on iOS and on modern Android devices; older Android devices fall back to Skia, so check the Impeller page in the official docs for the current status before you rely on it. On the web, Flutter renders with CanvasKit or WebAssembly (skwasm).

Module 13 returns to this pipeline in depth. For now, remember the sentence: **widgets describe, elements remember, render objects draw.**

## The Dart and Flutter relationship

Flutter uses Dart because Dart can be compiled two ways. In development it runs on a JIT-compiled virtual machine, which is what makes stateful hot reload possible: new code is injected into the running app in under a second. For release builds it is compiled ahead of time to native ARM or x64 machine code, so there is no interpreter at runtime. For the web, Dart compiles to JavaScript or WebAssembly.

Dart is also designed around UI work: it has a single-threaded event loop with `async`/`await`, cheap short-lived object allocation (important because Flutter rebuilds widgets constantly), and sound null safety. You will learn the language properly in the next module.

## Flutter vs native vs React Native

| Question | Native (Kotlin / Swift) | Flutter | React Native |
|---|---|---|---|
| Codebases | One per platform | One | One |
| UI | The platform's own controls | Drawn by Flutter's engine | Platform controls driven from JavaScript |
| Look and feel | Perfectly native | Consistent everywhere; native look is imitated | Native look by default |
| New OS features | Day one | After a plugin or framework update | After a library update |
| Language | Kotlin and Swift | Dart | TypeScript or JavaScript |
| Hiring pool | Large per platform | Smaller than React's | Largest, shares skills with React web |

Choose native when you need the newest platform APIs on day one, deep system integration, or the smallest possible binary. Choose Flutter when a branded, animation-rich UI that is identical on every platform matters and one team should own all of them. Choose React Native when your team already writes React and TypeScript, or you want to share logic with a React web app. The full comparison is in the Compare section of this app.

## SDK installation and editor setup

Follow the install guide for your operating system in the official docs, because the exact steps change between releases. The shape is always the same: download the SDK, add `flutter/bin` to your `PATH`, then let the doctor tell you what is missing.

```bash
flutter --version
flutter doctor
flutter doctor --android-licenses   # accept the Android SDK licences once
```

`flutter doctor` checks the toolchain for each platform: the Android SDK and command-line tools, Xcode and CocoaPods (macOS only, required for iOS), Chrome for web, and your editors. Fix every red item for the platforms you target.

The Android Studio and VS Code setup is short. Use either of these:

- **VS Code** with the official Flutter extension, which also installs the Dart extension. Light and fast, with excellent hot-reload support.
- **Android Studio** with the Flutter and Dart plugins. Heavier, but it bundles the Android emulator manager and the Android SDK tools.

Many developers use VS Code for writing code and Android Studio only for the emulator and SDK manager.

## Your first application

Create a project and run it:

```bash
flutter create hello_flutter
cd hello_flutter
flutter run
```

`flutter create` generates a working counter app. Open `lib/main.dart` and you will see the entry point:

```dart
import 'package:flutter/material.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return const MaterialApp(
      home: Scaffold(body: Center(child: Text('Hello, Flutter'))),
    );
  }
}
```

`runApp` inflates the given widget and attaches it to the screen. `MyApp` describes the app, `MaterialApp` provides the app-level plumbing (theme, navigation, localisation), `Scaffold` is the basic page layout and `Center` positions its child.

> [!WARN] Version note: as of Flutter 3.50 the Material and Cupertino libraries bundled with the SDK are formally deprecated in favour of the standalone `material_ui` and `cupertino_ui` packages. `package:flutter/material.dart`, used throughout this track, still works, and the official migration guide covers moving over with `dart fix`. Check the release notes for the Flutter version you install.

## Understanding the project structure

| Path | What it is |
|---|---|
| `lib/` | Your Dart code. `lib/main.dart` is the entry point. |
| `pubspec.yaml` | The project manifest: name, SDK constraints, dependencies, assets, fonts. Closest to `pom.xml`. |
| `pubspec.lock` | Resolved dependency versions. Commit it for apps. |
| `test/` | Unit and widget tests (`flutter test`). |
| `android/`, `ios/`, `web/`, `windows/`, `macos/`, `linux/` | The thin native host projects, one per platform. You open `android/` in Android Studio or `ios/` in Xcode only for native work. |
| `analysis_options.yaml` | Lint rules for `flutter analyze`. |
| `.metadata` | Flutter tooling bookkeeping. Do not edit. |

Add a package with `flutter pub add <name>`, fetch dependencies with `flutter pub get`, and see what is outdated with `flutter pub outdated`.

## Running on emulators and physical devices

List every target Flutter can see, then pick one:

```bash
flutter devices
flutter run -d chrome          # web
flutter run -d emulator-5554   # an Android emulator
flutter run -d <device-id>     # a physical phone
```

- **Android emulator**: create a virtual device in Android Studio's Device Manager, start it, and it appears in `flutter devices`.
- **Android phone**: enable Developer options, turn on USB debugging, connect by cable and accept the prompt on the phone.
- **iOS simulator and iPhone**: macOS only. You need Xcode, and a physical iPhone also needs a signing team set in Xcode's Signing & Capabilities for the `ios/Runner` project.

While `flutter run` is active, press `r` for hot reload (keeps state), `R` for hot restart (resets state), and `q` to quit. Use hot reload for UI changes; use hot restart when you change `main()`, global state, or static initialisers.

## Summary

Flutter draws its own UI with a C++ engine, driven by a Dart framework, hosted by a thin per-platform embedder. Widgets are immutable descriptions; elements and render objects do the lasting work. Dart's JIT makes hot reload possible, and its AOT compiler makes release builds fast. Flutter trades day-one access to new native controls for one consistent codebase and total control of the canvas. `flutter doctor` is your first stop whenever the toolchain misbehaves, and `lib/main.dart`, `pubspec.yaml` and the platform folders are the three things to recognise in any project.

## Knowledge check

### Which layer of Flutter contains the renderer and the Dart runtime?
- The framework layer
- [x] The engine layer
- The embedder layer
- The widgets layer
Why: The engine, written in C++, contains the renderer (Impeller, with Skia on older paths), text layout and the Dart runtime. The framework is Dart code on top of it, and the embedder hosts the engine in each platform.

### Why can Flutter hot reload during development but still ship fast release builds?
- It interprets Dart bytecode in release mode
- [x] Dart runs on a JIT VM in development and is compiled ahead of time to native code for release
- Hot reload recompiles the whole app in the background
- Release builds are written in Kotlin and Swift
Why: Debug builds run on the Dart VM with a JIT compiler, which can inject changed code into a running app. Release builds are AOT-compiled to native machine code, so there is no interpreter.

### Which statement about Flutter and native controls is correct?
- Flutter wraps each platform's native buttons and text fields
- Flutter renders a web view for every screen
- [x] Flutter draws its own widgets, so a new native control needs a Flutter equivalent before you can use it
- Flutter uses a different language per platform
Why: Flutter owns the rendering surface and paints widgets itself. That gives identical visuals everywhere, but new platform controls are not available until Flutter or a package implements them.

### Which command lists the devices and emulators Flutter can run your app on?
- flutter doctor
- flutter create
- [x] flutter devices
- flutter pub get
Why: `flutter devices` lists connected devices, running emulators and available targets such as Chrome. `flutter doctor` diagnoses the toolchain instead.

### In the project structure, which file declares your dependencies?
- main.dart
- [x] pubspec.yaml
- analysis_options.yaml
- .metadata
Why: `pubspec.yaml` is the manifest for name, SDK constraints, dependencies, assets and fonts. `analysis_options.yaml` only configures lint rules.

## Exercises

### Read an unfamiliar project {easy}
Run `flutter create inspect_me`, then without running it, write down for each of these five paths what it is and whether you would commit it to Git: `lib/main.dart`, `pubspec.yaml`, `pubspec.lock`, `android/`, `.metadata`.
Hint: Ask whether the file is hand-written, generated, or owned by tooling.
Hint: For an application, the lock file records exactly what you tested against.
Solution:
```text
lib/main.dart      your code            commit
pubspec.yaml       manifest             commit
pubspec.lock       resolved versions    commit (applications)
android/           native host project  commit (you will edit it for permissions and signing)
.metadata          tooling bookkeeping  commit, but never edit
```
Explain: All five are normally committed. The build output (`build/`) and `.dart_tool/` are the generated folders the template already excludes through `.gitignore`. Libraries published to pub.dev usually do not commit `pubspec.lock`, but applications should.

### Change the counter step {easy}
The generated counter app increases by 1 on each tap. Change it to increase by 2, and display the current count in the app bar title as well as the body. Use hot reload to confirm the change without losing the count.
Input: Tap the floating button three times.
Expected: The body and the app bar both show 6.
Hint: The increment lives in a method inside the `State` class.
Hint: The title takes a widget, so interpolate the count in a `Text`.
Solution:
```dart
class _MyHomePageState extends State<MyHomePage> {
  int _counter = 0;

  void _incrementCounter() {
    setState(() {
      _counter += 2;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text('Count: $_counter')),
      body: Center(child: Text('$_counter')),
      floatingActionButton: FloatingActionButton(
        onPressed: _incrementCounter,
        child: const Icon(Icons.add),
      ),
    );
  }
}
```
Explain: `setState` marks the widget dirty so Flutter calls `build` again. Both places read `_counter` in the same build, so they always agree. Because only code inside methods changed, hot reload keeps the existing `_counter` value. This is non-executable reference code: run it in a Flutter project to confirm the behaviour.

## Interview

### What are the three layers of Flutter's architecture? {beginner}
Short: The framework (Dart), the engine (C++), and the platform embedder.
Detail: The framework provides widgets, rendering, animation and gestures. The engine supplies the renderer (Impeller or Skia), text layout, the Dart runtime and platform channels. The embedder is platform-specific code that hosts the engine in a native app, creating the rendering surface and forwarding input. Because the layers are separate, Flutter can add a new platform by writing a new embedder, and the renderer can change from Skia to Impeller without app code changing.
Mistake: Describing Flutter as a wrapper that maps widgets to native controls. It draws its own pixels.
Follow-up: What happens on each frame between build and pixels? | Why did Flutter move from Skia to Impeller?

### Why does Flutter use Dart? {intermediate}
Short: Dart supports both JIT for fast development and AOT for fast release builds, and it suits UI work.
Detail: JIT compilation gives stateful hot reload during development, while AOT compilation produces native machine code with no interpreter in release builds. Dart also has fast allocation for the many short-lived widget objects a UI creates, sound null safety, a single-threaded event loop with `async`/`await`, and isolates for parallelism without shared memory. Compiling to JavaScript and WebAssembly lets the same code run on the web.
Mistake: Saying Dart is used because it is "like JavaScript". The compile-mode flexibility is the real reason.
Follow-up: What does hot reload keep, and what does hot restart reset? | Why do isolates not share memory?

### When would you not choose Flutter for a project? {advanced}
Short: When native fidelity, day-one platform features, a content-heavy SEO website, or an existing React team outweigh a consistent custom UI.
Detail: A banking app that must adopt each new iOS feature the week it ships, an app built mostly from system components such as widgets and extensions, or a content site that depends on search indexing are better served by native code or a web framework. A team that already ships React and TypeScript will move faster with React Native and can share code with its web app. Flutter fits best when a branded, animation-heavy UI should be identical on every platform and one team owns all of them. Decide with a short spike on the riskiest feature before committing.
Mistake: Choosing a framework from a popularity chart without prototyping the hardest requirement first.
Follow-up: How would you measure the cost of a missing native feature in Flutter? | How do platform channels reduce that risk?
