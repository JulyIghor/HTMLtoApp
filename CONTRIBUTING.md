# Maintaining the gallery

The public examples mirror selected projects from the released Mac and mobile galleries. Keep native app code, internal demos, personal files and build artifacts out of this repository. `MAC_GALLERY` and `MOBILE_LESSONS` in `scripts/gallery.py` are explicit publication lists. A project that ships on both platforms has one public source and one download.

To verify a checkout, run the following from its root. No network or third-party Python packages are needed.

```sh
python3 scripts/gallery.py
python3 scripts/test_gallery.py
```

For a full refresh, use the Mac and iOS products from the same release. The mobile input is the assembled app's `Examples` directory, where the build has already collected shared styles and scripts. Replace the second path below with that directory. Do not use the raw mobile lessons directory on its own.

```sh
python3 scripts/gallery.py --upstream "/Applications/HTML to App.app/Contents/Resources/Examples" --mobile-upstream "/path/to/iOS/HTML to App.app/Examples" --write
python3 scripts/gallery.py --upstream "/Applications/HTML to App.app/Contents/Resources/Examples" --mobile-upstream "/path/to/iOS/HTML to App.app/Examples"
```

The second command is read-only. It compares entry pages, icons and declared resources against the releases, checks the downloads, and confirms that shared examples agree byte for byte across both products. The index groups projects by the `htmltoapp:platforms` declaration in the actual HTML head. Unlisted resources are not copied. Unexpected files are reported, not deleted.

To sync one example from a tested gallery without picking up unrelated work, use its filename without the extension.

```sh
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad --write
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad
python3 scripts/gallery.py --mobile-upstream "/path/to/iOS/HTML to App.app/Examples" --example MarbleMaze --write
```

Aquarium Launchpad keeps its original download URL. You may copy the tested gallery package to `packages/AquariumLaunchpad.htmltoapp` before refreshing. The verifier keeps that exact archive only if its complete file list and contents match the source, including the project README, artwork and license.

For a new repository-only single-file example, place its HTML in `examples/`, list it in `SINGLE_FILE_EXTRAS` and run `python3 scripts/gallery.py --write`. Its download contains only the unchanged source as `index.html`.

Before publishing, test the archives as downloads, not just the source files. Import a mobile example from Files and run it in the player. Test real flashlight, motion or haptic behavior on supported hardware if those features changed. On Mac, check a project in Preview or export it. Use the [mobile guide](https://htmltoapp.app/documentation/iphone-ipad/), [authoring guide](https://htmltoapp.app/documentation/authoring/) and [Mac bridge reference](https://htmltoapp.app/documentation/bridge/) to verify the README. Keep the existing HTML and package filenames so incoming links still work.
