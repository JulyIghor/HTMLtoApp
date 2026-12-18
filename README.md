# HTML to App examples

Build a tool or game in HTML, CSS and JavaScript. Run it inside [HTML to App](https://htmltoapp.app/) on iPhone, iPad or Mac. On Mac you can also export a standalone sandboxed app. The native JavaScript bridge lets your project do things that opening `index.html` in a browser can't, like add a Control Center button or put a live countdown in the Dock.

**[Browse all 63 HTML to App projects](examples/README.md)**

Browse [54 projects for iPhone and iPad](examples/README.md#iphone-and-ipad), [49 for Mac](examples/README.md#mac) and [46 for Android](#android). Of the [42 projects shared across Apple devices](examples/README.md#mac-iphone-and-ipad), 36 also run on Android.

This repository contains the editable examples, not the native app or launcher. One App Store purchase includes [iPhone and iPad](https://apps.apple.com/app/apple-store/id6796812125?pt=127627850&ct=github&mt=8&platform=ios) and [Mac](https://apps.apple.com/app/apple-store/id6796812125?pt=127627850&ct=github&mt=8&platform=mac). The apps require iOS or iPadOS 17 or later, or macOS 12 or later. [Setapp](https://setapp.com/apps/html-to-app) offers a separate Mac edition.

## Try a project in a minute

1. [Download Vision Desk](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/VisionDesk.htmltoapp). Open the `.htmltoapp` file from Files or Finder. You can also choose **Import Project** in HTML to App.
2. In **Set Up Project**, agree to copy the project to **Projects**. You can pin it or run it after setup. The downloaded file stays unchanged.
3. Run your copy. Select **Read text** and choose **Analyze** to scan the sample ferry ticket on your device. Switch to **Read QR codes and barcodes** and analyze the same ticket again.
4. In [VisionDesk/app.js](examples/VisionDesk/app.js), change the gate letter in `ticket`. Save, run and scan again. Did the QR code change too?

Every download includes a lesson in `README.md`. To start with a game instead, [download Marble Maze](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/MarbleMaze.htmltoapp) on Mac, iPhone, iPad or Android. Try the arrows, tilt or a controller, then edit [levels.js](examples/MarbleMaze/levels.js).

## Pick a feature to explore

The links below open source files. Use the [gallery index](examples/README.md) to download the whole project, including the icon, shared helpers and sample data.

### Mac, iPhone and iPad

| Try this | Read the source |
| --- | --- |
| Search for `blue` to find two birds in a local JSON file. | [Field Guide](examples/FieldGuide/app.js) and [birds.json](examples/FieldGuide/birds.json) |
| Record sightings in SQLite or save private notes and read text from ZIP archives. | [Field Ledger](examples/FieldLedger.html) and [Pocket Notes](examples/PocketNotes/app.js) |
| Compare an offline sample with an approved HTTPS request. Streaming and WebSocket examples need the mobile player. | [Live Wire](examples/LiveWire.html) |
| Analyze camera frames, graph microphone input or measure the distance between two locations. | [Light Lab](examples/LightLab/app.js), [Spectrum](examples/Spectrum/app.js) and [Waypoints](examples/Waypoints/app.js) |
| Run a bundled Core ML model, transcribe a clip or read a draft aloud. On supported devices, summarize it with Apple Intelligence. | [Print Quote](examples/PrintQuote/app.js), [Sound Journal](examples/SoundJournal/app.js) and [Draft Desk](examples/DraftDesk/app.js) |
| Read a calendar with sample dates or approved events. Take turns at tic-tac-toe from a widget. | [Yearbook](examples/Yearbook/app.js) and [XO Relay](examples/XORelay/widget.js) |
| See how a Canvas fallback works when WebGPU is unavailable. | [Particle Lab](examples/ParticleLab.html) |

**Connect two projects.** Pin [Shopping List](examples/ShoppingList.html) and [Grocery Budget](examples/GroceryBudget.html). On iPhone or iPad, open the pair in split screen and choose **Connect Projects** from the divider. On Mac, use **Project > Connect Projects** to open two previews. Send the list one way and a spending limit back. The [shared code](examples/GalleryKit/groceries.js) shows how each side handles messages. A temporary gallery trial or a standalone Mac export cannot connect to your project library.

### iPhone and iPad

- [Quick Capture](examples/QuickCapture.html) receives Safari links, text, photos and files. With an unlocked copy saved, choose **Share > HTML to App > Quick Capture** in Safari, then **Save**. Open the project's inbox to review the link. The [Share Sheet script](examples/QuickCapture/share.js) runs without opening the player. Use [Shortcuts](https://htmltoapp.app/documentation/iphone-ipad/#shortcuts-siri-and-immediate-launches) to launch the project immediately instead.
- [Nearby Lab](examples/NearbyLab.html) connects to a Bluetooth LE sensor or exchanges messages and files with a second device. For a nearby session, compare the pairing codes on both devices before approving.
- [Room Studio](examples/RoomStudio.html) places objects in augmented reality and measures distances. Room and object scanning require compatible hardware.
- [Reef Relay](examples/ReefRelay.html) turns your iPhone or iPad into a gamepad. Connect a display and choose **Play on Display** to steer a submarine, or choose **Practice Here** to play on one screen.
- [Stage Cards](examples/StageCards.html) turns another display into a presentation, an interactive scoreboard or a [separate HTML page](examples/StageCards/screen.html).
- [Touch Studio](examples/TouchStudio.html) uses native menus, a date picker and haptics. [Tea Timer](examples/TeaTimer/app.js) shows how to pair a local reminder with a Live Activity.

To give a pin its own [Home Screen icon](https://htmltoapp.app/documentation/authoring/#give-each-project-its-own-home-screen-icon), touch and hold the project in **Projects**, choose **Add to Home Screen** and follow the Shortcuts steps. The icon opens the installed project inside the player. **Export** on iPhone and iPad shares the editable project, not a standalone iOS app.

### Android

Choose **Import Project** in HTML to App for Android. Of these 46 projects, 44 share a download with Apple devices. [Field Kit and Sensor Plot](examples/README.md#android) are exclusive to Android. Each download includes Android instructions.

| Try it | Download a project |
| --- | --- |
| Plan a day or set a timer | [Meetup Card](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/MeetupCard.htmltoapp), [Focus Dial](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FocusDial.htmltoapp), [Tea Timer](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/TeaTimer.htmltoapp), [Yearbook](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/Yearbook.htmltoapp), [Desk Clock](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/DeskClock.htmltoapp) |
| Organize files and notes | [Folder Board](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FolderBoard.htmltoapp), [Pocket Notes](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PocketNotes.htmltoapp), [Text Editor](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/TextEditor.htmltoapp), [Quick Capture](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/QuickCapture.htmltoapp) |
| Clean up text and data | [CSV Cleaner](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/CSVCleaner.htmltoapp), [Text Tidy](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/TextTidy.htmltoapp), [Subtitle Repair](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/SubtitleRepair.htmltoapp) |
| Work with photos | [Camera Viewer](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/CameraViewer.htmltoapp), [Image Viewer](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/ImageViewer.htmltoapp), [Contact Sheet](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/ContactSheet.htmltoapp), [Vision Desk](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/VisionDesk.htmltoapp) |
| Draw and animate | [Color Walk](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/ColorWalk.htmltoapp), [Flipbook Studio](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FlipbookStudio.htmltoapp), [Geometry Pad](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/GeometryPad.htmltoapp), [Particle Lab](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/ParticleLab.htmltoapp) |
| Make music or play media | [Pocket Beat Pads](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PocketBeatPads.htmltoapp), [Spectrum](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/Spectrum.htmltoapp), [Audio Player](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/AudioPlayer.htmltoapp), [Video Player](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/VideoPlayer.htmltoapp) |
| Play and keep score | [Marble Maze](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/MarbleMaze.htmltoapp), [Icon Pairs](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/IconPairs.htmltoapp), [XO Relay](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/XORelay.htmltoapp), [Turn Table](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/TurnTable.htmltoapp) |
| Explore the outdoors | [Field Guide](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FieldGuide.htmltoapp), [Field Ledger](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FieldLedger.htmltoapp), [Field Kit](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FieldKit.htmltoapp), [Pocket Conservatory](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PocketConservatory.htmltoapp) |
| Try device sensors | [Motion Lab](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/MotionLab.htmltoapp), [Pocket Level](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PocketLevel.htmltoapp), [Pocket Light](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PocketLight.htmltoapp), [Light Lab](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/LightLab.htmltoapp), [Sensor Plot](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/SensorPlot.htmltoapp) |
| Explore HTTP and downloads | [Live Wire](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/LiveWire.htmltoapp), [File Drop](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FileDrop.htmltoapp), [Refresh Desk](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/RefreshDesk.htmltoapp) |
| Try Android controls | [Aquarium Launchpad](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/AquariumLaunchpad.htmltoapp), [Device Studio](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/DeviceStudio.htmltoapp), [Touch Studio](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/TouchStudio.htmltoapp) |
| Present, cook or estimate a price | [Cue Cards](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/CueCards.htmltoapp), [Foldout Recipe Stand](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FoldoutRecipeStand.htmltoapp), [Print Quote](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PrintQuote.htmltoapp) |

Android runs the main project and keeps Apple companion files when you share it. It does not run Apple widgets, Control Center actions or Apple Watch companions.

### Widgets, Control Center and Apple Watch

[Download Pocket Conservatory](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/PocketConservatory.htmltoapp) and pin it. The [garden](examples/PocketConservatory/garden.js) uses several companion scripts. Try one at a time.

| Where | What to do | Script |
| --- | --- | --- |
| Home Screen or Mac desktop | Add **Project Widget** from HTML to App, select the garden and water it. Open the journal on the same device. Mac widgets require macOS 14 or later. | [widget.js](examples/PocketConservatory/widget.js) |
| Control Center on iOS or iPadOS 18 or later | Keep the project unlocked. Add **HTML to App > Project Action**, select the garden and choose **Water plant**. Try **Project Toggle** for evening lighting. | [control.js](examples/PocketConservatory/control.js) |
| Paired Apple Watch with watchOS 10 or later | Pin the garden on iPhone and open HTML to App on the Watch. With just one compatible pin it opens directly. | [watch.js](examples/PocketConservatory/watch.js) |

These [companions](https://htmltoapp.app/documentation/widgets-watch/) use the host app, not a standalone Mac export. They describe native views and actions without loading a web page.

### Mac

- [Download Aquarium Launchpad](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/AquariumLaunchpad.htmltoapp). Enable **List Installed Apps** and **Open Installed Apps**, search for an app and click its fish. Export with a visible Dock icon to see the [Dock animation](examples/AquariumLaunchpad/dock.js).
- [Edge Shelf](examples/EdgeShelf/app.js) opens independently clickable panels on selected displays. [Menu Bar Controls](examples/MenuBarControls.html) manages a native menu and the exported app's Dock visibility.
- [Text Editor](examples/TextEditor.html) demonstrates writing back to a document with Editor access. Try it with a disposable copy. [Contact Sheet](examples/ContactSheet.html) saves a new PNG without modifying the source images.

Choose **Run** to preview an editable copy. **Export App** creates a standalone Mac app with its own storage and permissions. Embed a snapshot or link a source folder to load your edits on the next launch. Test Finder file associations and Dock artwork in the export. Re-export from the latest builder to get a newer [Mac bridge](https://htmltoapp.app/documentation/bridge/).

By default, Mac exports use ad hoc signing for local use. That's a signing choice, not a license restriction. To distribute your app, you can sign it with your own Developer ID and notarize it through the Apple Developer Program. See the [first-launch guide](https://htmltoapp.app/security/#first-launch).

## Make your own version

**Start from an example or an idea.** In the gallery, use **Try Example** for a temporary preview. Choose **Add to Projects** on mobile or **Create Editable Copy** on Mac to save your own version. You can also describe an idea in **Create with AI**. It builds a prompt locally for you to paste into a separate AI chat. No coding experience, Xcode or command line is required.

> Make a birdwatching notebook for iPhone, iPad and Mac. Save sightings in SQLite and add a widget showing today's count. Follow https://htmltoapp.app/documentation/agents.md and give me a ready-to-import .htmltoapp file.

Ask for changes in the same chat. For an update, give the chat the original source, ask it to keep the project GUID and increase the version. Review the changes before replacing your copy. See the [vibe coding walkthrough](https://htmltoapp.app/vibe-coding/).

**Edit and debug.** Both editors check HTML, CSS and JavaScript as you type. Open the built-in **JS Bridge Guide** for examples. On iPhone or iPad, use **Console** to try JavaScript, adjust CSS variables, inspect native HTTPS requests and check performance. On Mac, enable **Developer Mode** during export for a console inside the standalone app. On macOS 13.3 or later, inspect that export in Safari's **Develop** menu.

**Share source or keep editing across devices.** Use **Share Project** on Mac or **Export** on mobile. A package carries the source, artwork and companions, not saved records or permission grants.

Each GitHub download includes `htmltoapp:guid` and `htmltoapp:version` in `index.html`. To turn a download into a separate project, give it a new GUID before sharing it. For an update, keep the GUID and increase the version. When you open a trusted update with the same GUID, you can review the changes and keep your saved data. Replacing the source overwrites local edits.

To work on the same files across devices, [follow a project folder and enable two-way editing in iCloud Drive](https://htmltoapp.app/documentation/authoring/#work-on-mac-and-run-on-iphone-or-ipad). This syncs source files, not the project's private database. [Cloud Journal](examples/CloudJournal.html) demonstrates a different feature, opt-in syncing of selected records between iPhone and iPad.

## How the projects run

Each download is a ZIP with `index.html` at the root, not a native executable. Apple devices use the system WebKit engine. Android uses Android System WebView. Relative files and modules work without a web server. A browser can run ordinary web code but doesn't provide `window.HTMLtoApp`. Check individual bridge methods and capabilities before using them. Hardware, OS versions and permissions vary, and a capability flag is not consent.

Review the source before running unfamiliar projects. Approve only the files, network destinations and device access you intend to use. See the [package format](https://htmltoapp.app/documentation/authoring/), [iPhone and iPad bridge](https://htmltoapp.app/documentation/iphone-ipad/) and [security guide](https://htmltoapp.app/security/).

[Documentation](https://htmltoapp.app/documentation/) | [Release notes](https://htmltoapp.app/changelog/) | [FAQ](https://htmltoapp.app/faq/) | [Support](https://htmltoapp.app/support/) | [Maintaining the gallery](CONTRIBUTING.md)

The [MIT License](LICENSE) covers these examples, not the native builder, player or launcher.
