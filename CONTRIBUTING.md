# Maintaining the gallery

The public gallery covers the 55 examples from HTML to App 1.6.0. The publication lists in `scripts/gallery.py` include 40 Mac examples in `MAC_GALLERY` and 15 mobile exclusives in `MOBILE_LESSONS`. The 21 examples shared by both galleries have one public source and one download each. Keep native app code, internal demos, personal files and build artifacts out of this repository.

Each entry page needs exactly one `htmltoapp:guid` and one `htmltoapp:version` meta tag in its HTML head. Give a new example a unique lowercase UUID with hyphens and start at version `1.0`. For updates, increment that example's version and keep its GUID. The verifier checks identities across both galleries, including during a single-example refresh. It rejects changes to an existing public GUID. Publish the template, not a separately saved editable copy.

If a lesson also works on Android, add `android` alongside its supported Apple devices, include a short exercise in `ANDROID_TIPS` and link the same download in the Android section of the main README. The generator uses the Apple declarations for grouping and marks Android support separately. Check the project in both players and keep optional controls behind capability checks.

To verify a checkout, run the following from its root. No network or third-party Python packages are needed.

```sh
python3 scripts/gallery.py
python3 scripts/test_gallery.py
```

For a full refresh, use Mac and iOS products built from the 1.6.0 examples with the identity tags above. The mobile input is the assembled app's `Examples` directory, where the build has already collected shared styles and scripts. Replace the second path below with that directory. Do not use the raw mobile lessons directory on its own.

```sh
python3 scripts/gallery.py --upstream "/Applications/HTML to App.app/Contents/Resources/Examples" --mobile-upstream "/path/to/iOS/HTML to App.app/Examples" --write
python3 scripts/gallery.py --upstream "/Applications/HTML to App.app/Contents/Resources/Examples" --mobile-upstream "/path/to/iOS/HTML to App.app/Examples"
```

The second command is read-only. It compares entry pages, icons and declared resources against the releases, checks the downloads, and confirms that shared files agree byte for byte across both products. The iOS build adds `mobileTopics` to the shared catalog entries' `topics`. The verifier accounts for that difference. The index groups projects by the `htmltoapp:platforms` declaration in the HTML head.

Keep companion scripts and widget artwork in the example's source folder. The generator installs the declared `widgetFiles`, `watch.js`, `control.js` and `share.js` beside `index.html` in the download. Other resources retain their relative paths. Unlisted resources are not copied. Unexpected files are reported, not deleted.

To sync one example from a tested gallery without picking up unrelated work, use its filename without the extension.

```sh
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad --write
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad
python3 scripts/gallery.py --mobile-upstream "/path/to/iOS/HTML to App.app/Examples" --example MarbleMaze --write
```

Aquarium Launchpad keeps its original download URL. You may copy the tested gallery package to `packages/AquariumLaunchpad.htmltoapp` before refreshing. The verifier keeps that exact archive only if its complete file list and contents match the source, including the project README, artwork and license.

For a new repository-only single-file example, place its HTML in `examples/`, list it in `SINGLE_FILE_EXTRAS` and run `python3 scripts/gallery.py --write`. Its download contains only the unchanged source as `index.html`.

Before publishing, test the archives as downloads, not just the source files. Import a mobile example from Files and run it in the player. Test real flashlight, motion or haptic behavior on supported hardware if those features changed. On Mac, check a project in Preview or export it. Use the [mobile guide](https://htmltoapp.app/documentation/iphone-ipad/), [authoring guide](https://htmltoapp.app/documentation/authoring/) and [Mac bridge reference](https://htmltoapp.app/documentation/bridge/) to verify the README. Keep the existing HTML and package filenames so incoming links still work.
