# Maintaining the gallery

The public examples mirror selected projects from the app's gallery. A project can be published here before it appears in an installed release. Keep the native builder, internal demos, personal files and build artifacts out of this repository. The allowlists in `scripts/gallery.py` are intentional.

To verify a checkout, run the following from its root. No network or third-party Python packages are needed.

```sh
python3 scripts/gallery.py
```

For a full refresh, use a release containing all the examples in the public catalog.

```sh
python3 scripts/gallery.py --upstream "/Applications/HTML to App.app/Contents/Resources/Examples" --write
python3 scripts/gallery.py --upstream "/Applications/HTML to App.app/Contents/Resources/Examples"
```

The second command is read-only. It compares the entry pages, artwork and declared resources against the release and verifies the downloadable projects. Unlisted resources are not copied. Unexpected files are reported, not deleted.

To sync one example from a tested gallery without picking up unrelated work, use its filename without the extension.

```sh
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad --write
python3 scripts/gallery.py --upstream /path/to/Examples --example AquariumLaunchpad
```

Aquarium Launchpad keeps its original download URL. You may copy the tested gallery package to `packages/AquariumLaunchpad.htmltoapp` before refreshing. The verifier keeps that exact archive only if its complete file list and contents match the source, including the project README, artwork and license.

For a new repository-only single-file example, place its HTML in `examples/`, list it in `SINGLE_FILE_EXTRAS` and run `python3 scripts/gallery.py --write`. Its download contains only the unchanged source as `index.html`.

Before publishing, open the downloads with the matching HTML to App release, check representative projects in Preview and review the README against the [authoring guide](https://htmltoapp.app/documentation/authoring/) and [public bridge reference](https://htmltoapp.app/documentation/bridge/). Keep the existing HTML filenames so incoming links still work.
