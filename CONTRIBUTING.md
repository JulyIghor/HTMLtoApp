# Maintaining the gallery

The public gallery contains 63 projects. The lists in `scripts/gallery.py` cover 49 Mac projects, 12 additional mobile lessons and two Android exclusives. Of the 46 Android projects, 44 share the same files and GUID with an Apple project. The Android player also offers previews of some Apple projects. Only add Android support when the source declares it. Keep native app code, internal demos, personal files and build artifacts out of this repository.

Each entry page needs exactly one `htmltoapp:guid`, `htmltoapp:version`, `htmltoapp:platforms`, `htmltoapp:author` and `htmltoapp:author-url` tag in its HTML head. Give a new example a unique lowercase UUID with hyphens and start at version `1.0`. For updates, increment that example's version and keep its GUID. The verifier checks identities across all galleries, including during a single-example refresh. It rejects changes to an existing public GUID. Publish the template, not a separately saved editable copy.

If a lesson also works on Android, add `android` alongside its supported Apple devices, include a short exercise in `ANDROID_TIPS` and link the same download in the Android section of the main README. The generator uses the Apple declarations for grouping and marks Android support separately. Check the project in both players and keep optional controls behind capability checks.

To verify a checkout, run the following from its root. No network or third-party Python packages are needed.

```sh
python3 scripts/gallery.py
python3 scripts/test_gallery.py
```

For a full refresh, use the Mac gallery, the assembled iOS product's `Examples` directory and the Android gallery assets from the same release. The raw mobile lessons directory is missing shared styles and scripts.

```sh
mac="/Applications/HTML to App.app/Contents/Resources/Examples"
mobile="/path/to/iOS/HTML to App.app/Examples"
android="/path/to/Android/app/src/main/assets/gallery"
python3 scripts/gallery.py --upstream "$mac" --mobile-upstream "$mobile" --android-upstream "$android" --write
python3 scripts/gallery.py --upstream "$mac" --mobile-upstream "$mobile" --android-upstream "$android"
```

The second command compares the entry pages, icons, companions and resources across the native products. The iOS build omits Mac Dock and window topics and adds `mobileTopics`. Shared Android downloads use the same project files with a platform-specific lesson. For Android exclusives, keep the catalog entry in `ANDROID_ONLY` aligned with the native gallery.

Keep companion scripts and widget artwork in the example's source folder. The generator installs the declared `widgetFiles`, `watch.js`, `control.js` and `share.js` beside `index.html` in the download. Other resources retain their relative paths. Unlisted resources are not copied. Unexpected files are reported, not deleted.

To sync one example from a tested gallery without picking up unrelated work, use its filename without the extension.

```sh
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad --write
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad
python3 scripts/gallery.py --mobile-upstream "/path/to/iOS/HTML to App.app/Examples" --example MarbleMaze --write
```

Aquarium Launchpad keeps its original download URL and the MIT license in its resource folder. The verifier preserves an existing ZIP only when all members match, including the lesson for both Mac and Android.

For a new repository-only single-file example, place its HTML in `examples/`, list it in `SINGLE_FILE_EXTRAS` and run `python3 scripts/gallery.py --write`. Its download contains only the unchanged source as `index.html`.

Before publishing, test the archives as downloads, not just the source files. Import a mobile example from Files and run it in the player. Test real flashlight, motion or haptic behavior on supported hardware if those features changed. On Mac, check a project in Preview or export it. Use the [mobile guide](https://htmltoapp.app/documentation/iphone-ipad/), [authoring guide](https://htmltoapp.app/documentation/authoring/) and [Mac bridge reference](https://htmltoapp.app/documentation/bridge/) to verify the README. Keep the existing HTML and package filenames so incoming links still work.
