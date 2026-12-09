# HTML to App examples

[HTML to App](https://htmltoapp.app/) lets you open, edit and run local HTML projects on Mac, iPhone and iPad. On Mac you can also export a project as a standalone sandboxed app. This repository contains the editable web source and ready-to-import downloads for public examples from **HTML to App 1.2.1**. It does not contain the native apps or launcher source.

[Mobile gallery](examples/README.md#iphone-and-ipad) | [Cross-platform gallery](examples/README.md#mac-iphone-and-ipad) | [Mac gallery](examples/README.md#mac)

One App Store purchase includes [iPhone and iPad](https://apps.apple.com/app/apple-store/id6796812125?pt=127627850&ct=github&mt=8&platform=ios) and [Mac](https://apps.apple.com/app/apple-store/id6796812125?pt=127627850&ct=github&mt=8&platform=mac). The mobile player requires iOS or iPadOS 17 or later. The Mac app requires macOS 12 or later. [Setapp](https://setapp.com/apps/html-to-app) provides a separate Mac edition.

## Play Marble Maze on iPhone or iPad

1. [Download Marble Maze](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/MarbleMaze.htmltoapp) to Files. In HTML to App, open **Projects > Import Project** and pick the download. The game opens in the player.
2. Hold the arrows to roll the marble to the green flag. On a device with an accelerometer, choose **Use tilt** to steer by moving the device instead. The arrows still work if you decline motion access.
3. To change a level, open your copy in **Projects**, edit [MarbleMaze/levels.js](examples/MarbleMaze/levels.js), save, and choose **Run**. **Pin Project** adds a shortcut inside HTML to App. **Export** saves the editable source as a new `.htmltoapp` package, not as a separately installed iOS app.

Prefer to start inside the app? Open **Gallery**, tap **Marble Maze**, then **Run**. This creates a local copy and leaves the gallery original unchanged. The [iPhone and iPad guide](https://htmltoapp.app/documentation/iphone-ipad/) walks through editing, pinning and sharing.

## Try Field Guide on your Mac

1. With HTML to App installed, [download Field Guide](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/FieldGuide.htmltoapp) and double-click the file in Finder. This opens the converter. It does not run the project or add it to your library.
2. Choose **Export with Defaults**, or **Customize** to review the name, icon and permissions first. Field Guide needs no optional permissions. Save the app and open it.
3. Search for `blue`. You should see the Great Blue Heron and Belted Kingfisher. The search runs against the included JSON and SVG files, without an HTTP server or an internet connection.

To edit the download, use **File > Import Project**. Change a field mark in [FieldGuide/birds.json](examples/FieldGuide/birds.json), save and choose **Run**. In the Mac gallery, **Try Example** previews the original without creating a project and **Create Project** gives you your own editable copy. The same Field Guide download also runs on iPhone and iPad.

## Start with an idea instead of a project

The [vibe coding guide](https://htmltoapp.app/vibe-coding/) shows how to make a tool in an ordinary AI chat, including free Claude without Claude Code. Tell the chat which devices to target. You can import a compatible project on your phone or send it to your Mac. No Xcode, Terminal or local coding agent is required.

Give the chat the [complete project-authoring guide](https://htmltoapp.app/documentation/agents.md) and ask for an editable `.htmltoapp` file, not an executable. For example, ask for an offline sketchbook for iPhone and iPad that can save a drawing as a PNG. Use sample data in prompts because anything you send to the chat is shared with that provider.

For a Mac example, [download Aquarium Launchpad](https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages/AquariumLaunchpad.htmltoapp). Search for an installed app by name and click its fish to launch it. Enable **List Installed Apps** and **Open Installed Apps** to use your own apps. The [HTML](examples/AquariumLaunchpad.html) and [commented scripts and artwork](examples/AquariumLaunchpad/) show how it works, including the swimming fish in the Dock.

## Pick an example by what you want to learn

| If you want to | Start here | Try this |
| --- | --- | --- |
| Draw with touch | [Flipbook Studio](examples/FlipbookStudio.html) on iPhone or iPad | Draw two frames, play them, and save a PNG strip. |
| Use motion or the flashlight | [Pocket Level](examples/PocketLevel.html) or [Pocket Light](examples/PocketLight.html) on iPhone or iPad | Set a reference angle, or adjust the rear LED on supported hardware. Pocket Level also has practice sliders. |
| Adapt to a changing screen | [Device Studio](examples/DeviceStudio.html) or [Foldout Recipe Stand](examples/FoldoutRecipeStand.html) on iPhone or iPad | Rotate or resize the player. A supported folding screen can also report a hinge or reserved regions. |
| Work with your own files | [CSV Cleaner](examples/CSVCleaner.html) or [Contact Sheet](examples/ContactSheet.html) | Clean a sample CSV without changing the original, or turn pictures into a labeled PNG. |
| Build a document editor | [Text Editor](examples/TextEditor.html) | Drop a disposable text file and use Save to write back to that specific file. |
| Put a tool in the menu bar | [Menu Bar Controls](examples/MenuBarControls.html) | Export it, choose **Show Dock icon**, then click the icon to see a reopen event in the log. Hide the icon again without hiding the window. |
| Draw in the Dock | [Desk Clock](examples/DeskClock.html) or [Focus Dial](examples/FocusDial.html) | Export with a visible Dock icon to see the clock face or remaining minutes and seconds update there. |
| Work across displays | [Edge Shelf](examples/EdgeShelf.html) or [Screen Ruler](examples/ScreenRuler.html) | Pin a shelf to a display edge or position a shaped ruler without covering the area you want to measure. |
| Use local media or the camera | [Video Player](examples/VideoPlayer.html) or [Camera Viewer](examples/CameraViewer.html) | Open a movie from Finder or capture a still after granting camera access. |

The links in this table show the HTML source. Use the [gallery download index](examples/README.md) for complete projects with their icons, stylesheets, scripts and sample files.

## Bring your own project

A `.htmltoapp` file can be a self-contained UTF-8 HTML document or a ZIP with `index.html` and its local assets. The downloads here use ZIP so the source, icon, and sample files travel together. They contain no native executable.

- **Convert without a project.** Use **Convert HTML to App** in the main window, or select a file or folder in Finder and choose **Services > Convert HTML to App**. Choose the whole folder if the entry page uses neighboring files.
- **Edit and preview.** On Mac, add a folder containing `index.html` or import a package. On iPhone and iPad, import an editable copy from Files. Both editors highlight HTML, CSS and JavaScript and offer **Format Code**. Both let you change the project icon and pin frequently used projects. Relative ES module imports and local JSON fetches work without a development server.
- **Check or debug on Mac.** **Checks** shows project diagnostics and **Run Log** shows console messages. Review included files and requested permissions before export. Select **Enable Developer Mode** during export for a searchable JavaScript console and failed resource loads in the standalone app. On macOS 13.3 or later you can also attach Safari Web Inspector from Safari's **Develop** menu.
- **Embed or link.** Embed a snapshot to keep web files inside the exported app. Link a source folder to load its current contents after a reload or relaunch. A portable `.htmltoapp` document always exports with embedded files.
- **Share and update.** Use **Project > Share Project** on Mac or **Export** in a mobile project's file list. Share the resulting file through AirDrop or Files. A package carries source and artwork, not saved records, pins or permission grants. There is no automatic sync. On mobile, reimporting makes an independent copy with its own saved data. On Mac, Preview and exports have separate stores. When replacing a recognized export you can keep its data, create a fresh copy, or confirm a reset.

## Which features work where?

Projects declare their targets with `htmltoapp:platforms` in the head of `index.html`. See [Field Guide](examples/FieldGuide.html) for a project targeting `macos, iphone, ipad`. A declaration does not grant permission or make a missing device feature available.

The iPhone and iPad player loads local assets in system WebKit. It supports file picking, project fullscreen, device and layout information, and, on supported hardware, the flashlight, motion sensors and haptics. Listen for layout changes and check device capabilities before offering a hardware action. Remote page navigation and resources, live camera or microphone capture, installed-app launching, the macOS Dock and independent desktop windows are not available there. See the [mobile bridge and its limits](https://htmltoapp.app/documentation/iphone-ipad/).

On Mac, these examples demonstrate the desktop bridge.

| Capability | What to expect |
| --- | --- |
| Windows and displays | Preview and exports can open independent windows and floating panels on selected displays. Each can load its own local page and exchange messages with the others. Edge Shelf demonstrates independently clickable panels. Projects can also query the Dock's display and edge. |
| Dock and menu bar | Try menu bar controls in Preview. Set `htmltoapp:dock-visible` to `false` to start without flashing a Dock icon. An export can change its Dock visibility while the window stays open. Hiding its only window does not quit it. Reopen it from Finder or its visible Dock icon. Test live artwork and reopen events in an export. |
| Finder and files | An exported viewer or editor can receive compatible files and folders from Finder or its Dock icon. The bridge uses scoped opened items. Writing back requires Editor access to the item, while saving a new copy can use an ordinary download and save panel. |
| Installed apps | Listing apps and opening them are separate permissions. An allowed project can request icons for its list. Launching an app needs a user action and is subject to the user's confirmation choice. |
| Camera, microphone and location | Mac App Store Preview does not request these. Enable what you need on export and ask on a user action. Setapp Preview can request capabilities it advertises. Neither project metadata nor export settings grant macOS consent. |
| Notifications and badges | The gallery example leaves the builder's notification settings and Dock badge alone in Preview. Try notifications and badges in the exported app under its own identity. |

The [JavaScript bridge reference](https://htmltoapp.app/documentation/bridge/) gives the method signatures, events, permission checks and Preview differences. The [package guide](https://htmltoapp.app/documentation/authoring/) covers metadata, icons and file layout. Returning to an old export? Re-export from the current builder to get its newer launcher.

## What runs on your Mac

The builder and its exported launcher run in Apple's App Sandbox on macOS 12 or later. Export copies a fixed, precompiled launcher. Both the mobile player and Mac exports use Apple's system WebKit, not Electron or a bundled Chromium engine. Available web APIs depend on the installed WebKit version. Packaging does not run project build scripts or start a local server. There is no shell bridge or bundled Node.js, Python or PHP backend.

Your project is not uploaded to package it. Project code can still make network requests. Exports have read-only access to Downloads by default, plus access to locations and capabilities authorized for them. [Review the security boundaries](https://htmltoapp.app/security/#permissions).

Mac exports are ad hoc signed for local use by default. This is a signing configuration, not a license restriction. To distribute a Mac app under your own identity, you can sign it with a Developer ID certificate and notarize it through the Apple Developer Program. To share editable source instead, send the `.htmltoapp` package. If macOS asks about your own trusted export, the Mac App Store edition offers manual approval or an optional bundled open-source script. Setapp uses a bundled service instead. Those helpers run outside the sandbox and do not grant privacy permissions. [Read the first-launch guide](https://htmltoapp.app/security/#first-launch).

[Documentation](https://htmltoapp.app/documentation/) | [Release notes](https://htmltoapp.app/changelog/) | [FAQ](https://htmltoapp.app/faq/) | [Support](https://htmltoapp.app/support/)

The examples are available under the [MIT License](LICENSE). This does not license the native builder or its launcher.
