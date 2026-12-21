"""Build or verify the public gallery. Requires only the Python standard library."""

import argparse
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path
import plistlib
import re
import stat
import sys
from uuid import UUID
from zipfile import BadZipFile, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "examples"
DOWNLOADS = ROOT / "packages"
RAW = "https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages"

# A release can contain internal examples. Adding a public project is an explicit choice.
MAC_GALLERY = set("""
    AquariumLaunchpad AudioPlayer CSVCleaner CameraViewer ColorWalk ContactSheet CueCards
    DeskClock DeviceStudio DraftDesk EdgeShelf FieldGuide FieldLedger FileDrop FlipbookStudio
    FocusDial FolderBoard FoldoutRecipeStand GeometryPad GroceryBudget HTMLtoAppReviewNativeBridgeDemo
    IconPairs ImageViewer LightLab LiveWire MarbleMaze MeetupCard MenuBarControls NotificationsBadge
    ParticleLab PocketBeatPads PocketConservatory PocketNotes PrintQuote ScreenRuler ShoppingList
    SlideRemote SoundJournal Spectrum SubtitleRepair TeaTimer TextEditor TextTidy TracingPaper
    VideoPlayer VisionDesk Waypoints XORelay Yearbook
""".split())
MOBILE_LESSONS = set("""
    CloudJournal DuckRescue MotionLab NearbyLab PocketLevel PocketLight QuickCapture ReefRelay
    RefreshDesk RoomStudio StageCards TouchStudio TurnTable
""".split())

# Android's two standalone packages have no Catalog.plist. The other Android
# lessons use the same sources and IDs as the Apple galleries.
ANDROID_ONLY = {
    "FieldKit": dict(
        name="Field Kit", category="Device", topics=["device", "share", "files", "widget"],
        summary="Plan a walk and explore Android actions, sharing, folders and shortcuts in one project.",
        instructions="Try the map and calendar actions for a walk. Save a copy to explore the share inbox and home screen widgets.",
        sourceLesson="In [index.html](index.html), follow a button through `bind` to its Android action. Change the meeting place and check the map request."),
    "SensorPlot": dict(
        name="Sensor Plot", category="Device", topics=["device", "usb"],
        summary="Chart sample readings or connect a compatible USB sensor.",
        instructions="Choose a channel and tap Next demo. With a streaming CDC ACM sensor connected, tap Read USB for one sample.",
        sourceLesson="Edit `generate` in [index.html](index.html) to change the sample readings. Follow each new point through `add` and `render` to the chart."),
}
PUBLIC = MAC_GALLERY | MOBILE_LESSONS | ANDROID_ONLY.keys()

# One source and download per project. Keep Apple-specific setup out of the Android lesson.
ANDROID_TIPS = {
    "AquariumLaunchpad": "Choose which Android apps to show in the aquarium. Tap a fish to open its app.",
    "AudioPlayer": "Choose local tracks, start playback and adjust the volume.",
    "CSVCleaner": "Use the sample table to trim fields and remove duplicate rows.",
    "CameraViewer": "Allow camera access to frame a shot with the grid.",
    "ColorWalk": "Pick a palette from the sample landscape or choose a photo.",
    "ContactSheet": "Arrange the sample illustrations on one sheet and change the column count.",
    "CueCards": "Edit the prompts and present one cue at a time.",
    "DeskClock": "Open the clock and compare the displayed time with your device.",
    "DeviceStudio": "Rotate the screen and check the display and battery readings.",
    "FieldGuide": "Search for blue or woodland. Edit FieldGuide/birds.json and run the project again.",
    "FieldLedger": "Save a copy and record two sightings. Filter the list and edit a count.",
    "FileDrop": "Try pausing and resuming a practice transfer before downloading the sample CSV.",
    "FlipbookStudio": "Draw two frames and play the animation.",
    "FocusDial": "Time a short break or send a timer to Clock. Save a copy before adding a Quick Settings tile or a home screen widget.",
    "FolderBoard": "Read a sample first. Save a copy to browse text files in a folder you choose. Disconnect the folder to revoke read access.",
    "FoldoutRecipeStand": "Step through the recipe and run the timer while the project stays open.",
    "GeometryPad": "Draw shapes and arrows on the canvas, then undo a stroke.",
    "IconPairs": "Turn over two cards at a time to match the icons.",
    "ImageViewer": "Choose several pictures and switch from thumbnails to actual size.",
    "LightLab": "Measure the light in the sample sunset. Allow camera access to try a live scene.",
    "LiveWire": "Compare GET and HEAD, then inspect the sample stream offline.",
    "MarbleMaze": "Hold the arrows to steer the marble to the green flag. Try a gamepad if you have one.",
    "MeetupCard": "Choose a place, check the map and draft a calendar event.",
    "MotionLab": "Choose a motion sensor and allow access, then tilt your device.",
    "ParticleLab": "Choose a shape, adjust Force and drag through the dots. The project can use Canvas without WebGPU.",
    "PocketBeatPads": "Tap the pads, record four bars and play along with your loop.",
    "PocketConservatory": "Water the plant and check the journal. Return later to see the garden you saved on this device.",
    "PocketLevel": "Calibrate the level and try a second surface. Live tilt needs a motion sensor.",
    "PocketLight": "Turn on the rear flashlight on a supported phone. Try a different brightness if available.",
    "PocketNotes": "Save a copy and import text from a folder or a ZIP archive.",
    "PrintQuote": "Compare the estimated costs of printing four and five cards.",
    "QuickCapture": "Save a copy and share text or a link to it from another app. Check the inbox.",
    "RefreshDesk": "Check refresh status and approve a network request. Android may delay scheduled work.",
    "Spectrum": "Try the sample tones, then allow microphone access for live readings.",
    "SubtitleRepair": "Move the sample captions one second earlier and replay the clip.",
    "TeaTimer": "Start a timer. Save the project and allow notifications if you want a reminder.",
    "TextEditor": "Open a text file and save a new copy to preserve the original.",
    "TextTidy": "Try removing duplicate lines. Save a copy to process selected text from another app.",
    "TouchStudio": "Prepare a meeting invitation and choose an action to open a compatible app.",
    "TurnTable": "Change the score, rotate your device and try the orientation controls.",
    "VideoPlayer": "Play a local video and change the playback speed.",
    "VisionDesk": "Decode the sample QR ticket and compare the images.",
    "XORelay": "Pass the device between two players. Take turns placing X and O until someone gets three in a row.",
    "Yearbook": "Choose Sample dates and tap a day to see its agenda. This uses sample events, not your device calendar.",
}

# Additional self-contained examples can be published here before they join a gallery.
SINGLE_FILE_EXTRAS = ()


def read_file(root, relative):
    path = root / relative
    if path.resolve() != root.resolve() / relative or not path.is_file():
        raise ValueError(f"Expected an ordinary gallery file at {path}")
    return path.read_bytes()


def read_catalog(source, upstream, names=PUBLIC):
    rows = plistlib.loads(read_file(source, "Catalog.plist"))
    filenames = {name + ".html" for name in names}
    if upstream:
        rows = [r for r in rows if r["file"] in filenames]
    if sorted(r["file"] for r in rows) != sorted(filenames):
        raise ValueError("The catalog must contain exactly one entry for every public example")
    return sorted(rows, key=lambda r: r["name"].casefold())


class GalleryHead(HTMLParser):
    """Read declarations directly in the head, not examples in comments, templates or the body."""
    def __init__(self, stem, html):
        super().__init__()
        self.stem = stem
        self.values = {}
        self.in_head = False
        self.finished = False
        self.nested = []
        self.feed(html.decode("utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        if self.finished:
            return
        if tag in {"body", "frameset"}:
            self.finished = True
        elif tag == "head":
            self.in_head = True
        elif self.in_head and tag not in {"base", "link", "meta"}:
            self.nested.append(tag)
        elif self.in_head and not self.nested and tag == "meta":
            attributes = dict(attrs)
            name = (attributes.get("name") or "").strip().casefold()
            if len(attributes) != len(attrs):
                raise ValueError(f"{self.stem} has duplicate meta attributes")
            if name in {"htmltoapp:platforms", "htmltoapp:guid", "htmltoapp:version",
                        "htmltoapp:author", "htmltoapp:author-url"}:
                if name in self.values:
                    raise ValueError(f"{self.stem} has more than one {name} declaration")
                self.values[name] = attributes.get("content") or ""

    def handle_endtag(self, tag):
        if tag == "head":
            self.finished = True
        elif self.nested and self.nested[-1] == tag:
            self.nested.pop()

    def target_platforms(self):
        value = self.values.get("htmltoapp:platforms", "")
        platforms = set(re.split(r"[,;\s]+", value.strip().lower()))
        if not platforms <= {"macos", "iphone", "ipad", "android"}:
            raise ValueError(f"{self.stem} needs one explicit, valid platform declaration")
        if (platforms == {"android"}) != (self.stem in ANDROID_ONLY):
            raise ValueError(f"{self.stem} has inconsistent Android-only metadata")
        if ("android" in platforms) != (self.stem in ANDROID_TIPS or self.stem in ANDROID_ONLY):
            raise ValueError(f"{self.stem} has inconsistent Android support and instructions")
        if ("macos" in platforms) != (self.stem in MAC_GALLERY):
            raise ValueError(f"{self.stem} is in the wrong gallery for its platform declaration")
        return platforms

    def register_identity(self, owners, previous=None):
        value = self.values.get("htmltoapp:guid", "")
        try:
            guid = UUID(value)
        except ValueError:
            guid = None
        if not guid or not guid.int or str(guid) != value:
            raise ValueError(f"{self.stem} needs a canonical lowercase UUID in htmltoapp:guid")
        if not re.fullmatch(r"[0-9A-Za-z][0-9A-Za-z.+_-]{0,63}", self.values.get("htmltoapp:version", "")):
            raise ValueError(f"{self.stem} needs a valid htmltoapp:version")
        if value in owners:
            raise ValueError(f"{self.stem} and {owners[value]} share GUID {value}")
        # The first refresh can add an identity, but later ones must preserve it.
        if previous is not None:
            old = GalleryHead(self.stem, previous).values.get("htmltoapp:guid")
            if old is not None and old != value:
                raise ValueError(f"{self.stem} changed its published GUID from {old} to {value}")
        owners[value] = self.stem


def project_files(row):
    """Map the native gallery layout to one independent, editable project."""
    stem = Path(row["file"]).stem
    files = {"index.html": row["file"], "ProjectIcon.png": f"{stem}/ProjectIcon.png"}
    for group, key in [(stem, "resources"), ("GalleryKit", "sharedResources")]:
        for name in row.get(key, []):
            if name not in {"LICENSE.txt", "THREE-LICENSE.txt", "three.core.js", "three.module.js"} and not re.fullmatch(
                    r"[\w-]+\.(?:html|css|js|json|csv|svg|srt|mp4|png)", name, re.ASCII):
                raise ValueError(f"Unexpected gallery resource {name!r}")
            path = f"{group}/{name}"
            if path in files:
                raise ValueError(f"Duplicate resource {path}")
            files[path] = path
    # The native gallery stores companions with the artwork but installs them beside index.html.
    for name in row.get("widgetFiles", []):
        if name not in {"widget.js", "widget-assets.json"} and not re.fullmatch(
                r"widget-[\w-]+\.(?:png|jpe?g)", name, re.ASCII):
            raise ValueError(f"Unexpected widget file {name!r}")
        if name in files:
            raise ValueError(f"Duplicate widget file {name}")
        files[name] = f"{stem}/{name}"
    for kind in ("watch", "control", "share"):
        if row.get(kind) is True:
            files[f"{kind}.js"] = f"{stem}/{kind}.js"
    return files


def mobile_record(row):
    """Match the platform-specific topic filtering in build_mobile_gallery.py."""
    record = row.copy()
    record["topics"] = [t for t in row["topics"] if t not in ("dock", "windows")]
    if "mobileTopics" in record:
        record["topics"] = record["topics"] + record.pop("mobileTopics")
    return record


def readme(row, platforms):
    tips = row["instructions"]
    if "setappInstructions" in row:
        tips = f"**Mac App Store edition**\n\n{tips}\n\n**Setapp edition**\n\n{row['setappInstructions']}"
    editing = []
    if "android" in platforms:
        android = ("On Android, import the package, open **Source files** in your saved project, "
                   "save your edits and choose **Run**.")
        if platforms != {"android"}:
            tips = f"**Android**\n\n{ANDROID_TIPS[Path(row['file']).stem]}\n\n**Apple devices**\n\n{tips}"
            android += " Apple companion scripts stay in the package."
        editing.append(android)
    if platforms & {"iphone", "ipad"}:
        editing.append("On iPhone or iPad, open your copy in **Projects**. Save your edits and choose **Run**. "
                       "Pin the project for quick access or use **Export** to share the editable source.")
    if "macos" in platforms:
        editing.append("On Mac, edit your copy in **Projects**, save and choose **Run**. "
                       "Choose **Export App** to review access and create a standalone Mac app.")
    steps = "\n\n".join(editing)
    return (f"# {row['name']}\n\n{row['summary']}\n\n## Try it\n\n{tips}\n\n"
            f"## Explore the source\n\n{row['sourceLesson']}\n\n"
            f"## Make it yours\n\n{steps}\n\n"
            "The project icon is `ProjectIcon.png` beside `index.html`. "
            "[Project authoring guide](https://htmlto.app/documentation/authoring/).\n").encode()


def archive(members):
    # Stored entries and fixed metadata produce the same bytes across OS and zlib versions.
    # Most of the payload is already compressed PNG or media. No native binary is included.
    result = BytesIO()
    with ZipFile(result, "w") as z:
        for path, data in sorted(members.items()):
            entry = ZipInfo(path, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            z.writestr(entry, data)
    return result.getvalue()


def gallery_download(filename, members):
    """Keep the tested gallery ZIP itself if every file still matches, regardless of compression."""
    if (DOWNLOADS / filename).is_file():
        data = read_file(DOWNLOADS, filename)
        folders = {str(parent) + "/" for name in members for parent in Path(name).parents if parent != Path(".")}
        try:
            with ZipFile(BytesIO(data)) as z:
                entries = z.infolist()
                files = [e for e in entries if not e.is_dir()]
                if (len(entries) == len(set(z.namelist()))
                    and all(e.filename in folders and not e.file_size and stat.S_ISDIR(e.external_attr >> 16)
                            for e in entries if e.is_dir())
                    and {e.filename for e in files} == members.keys()
                    and all(stat.S_ISREG(e.external_attr >> 16) and not e.flag_bits & 1
                            and e.file_size == len(members[e.filename]) and z.read(e) == members[e.filename]
                            for e in files)):
                    return data
        except (BadZipFile, NotImplementedError):
            pass
    return archive(members)


def project_table(rows, platforms=None):
    entries = ["| Example source | What you can try | Project |", "| --- | --- | --- |"]
    for row in rows:
        stem = Path(row["file"]).stem
        source = f"[{row['name']}]({row['file']})"
        if platforms and platforms[row["file"]] > {"android"}:
            source += "<br>Also on Android"
        companions = []
        if "widget.js" in row.get("widgetFiles", []):
            companions.append(f"[Widget]({stem}/widget.js)")
        for key, label in (("watch", "Watch"), ("control", "Control Center"), ("share", "Share Sheet")):
            if row.get(key):
                companions.append(f"[{label}]({stem}/{key}.js)")
        if companions:
            source += "<br>" + " · ".join(companions)
        entries.append(f"| {source} | {row['summary']} | [Download]({RAW}/{stem}.htmltoapp) |")
    return "\n".join(entries)


def index(rows, platforms):
    intro = f"""# Example gallery

Choose **Download** to open any of the {len(rows)} projects in [HTML to App](https://htmlto.app/). Select a name to read its HTML or a companion link to see how it works outside the player. Every package includes a lesson in `README.md` with an edit you can try.

Want to see only projects for your device? Filter by platform in the [HTML to App Community](https://community.htmlto.app/). Choose **View Source** on a project page to inspect its files before downloading.

[iPhone and iPad](#iphone-and-ipad) | [Mac, iPhone and iPad](#mac-iphone-and-ipad) | [Mac](#mac) | [Android](#android)

**Also on Android** means you can import that same file in the Android player. Its README includes separate Android instructions. Apple companion scripts only run on supported Apple devices.

Open the downloaded file in HTML to App. Review **Set Up Project**, agree to copy the files to Projects and choose whether to pin or run your copy. Check the access each feature requests. A platform warning means the project doesn't list your device and some features may not work.

Each GitHub download includes a permanent GUID and a project version in `index.html`. Keep the GUID for updates. Use a new GUID if you turn an example into a separate project. [How to share a project or review an update](../README.md#share-a-project-or-install-an-update).

## iPhone and iPad

Save a download to Files, then tap it or choose **Projects > Import Project**. In the built-in **Gallery**, **Try Example** uses a temporary copy. Choose **Add to Projects** or **Add & Pin** for features that need a saved project. For example, save Quick Capture, then share a link from Safari to HTML to App and select Quick Capture. Open it later to see the link.

"""
    shared_intro = """## Mac, iPhone and iPad

Use the same download on all three devices. Some features depend on the player or hardware. To try a widget, pin Pocket Conservatory, add **Project Widget** from HTML to App and select your saved project. Water the plant from the widget and check its journal in the project. See the [companion guide](https://htmlto.app/documentation/widgets-watch/) for setup.
"""
    mac_intro = """## Mac

Double-click a download in Finder and finish setup. Choose **Run** to preview your copy or **Export App** to make a standalone Mac app. The built-in **Example Gallery** also offers **Try Example** and **Create Editable Copy**.

In [Aquarium Launchpad](AquariumLaunchpad.html), enable **List Installed Apps** to see your own apps and **Open Installed Apps** to launch one. A regular browser shows sample fish instead. Read [aquarium.js](AquariumLaunchpad/aquarium.js) for search and launching, [swimming.js](AquariumLaunchpad/swimming.js) for the school, and [dock.js](AquariumLaunchpad/dock.js) for the animated Dock icon.
"""
    end = """

## How the source is organized

Each download is a ZIP containing the example's HTML as `index.html`, its `ProjectIcon.png`, lesson, license and required assets. The companion scripts and widget artwork move from the example's folder to the package root. Other resources keep their relative paths, including shared [GalleryKit](GalleryKit/) styles and scripts. Download a single project, not the entire repository ZIP.

You can read the [public catalog](Catalog.plist) to see the built-in examples' titles, instructions and resource lists. The [vibe coding guide](https://htmlto.app/vibe-coding/) shows how to ask a browser chat for a new project or an updated copy.
"""
    extras = ""
    if SINGLE_FILE_EXTRAS:
        extras = ("\n\n## Single-file examples from GitHub\n\nThese downloads wrap one editable "
                  "HTML file as `index.html`. Their artwork is embedded in the HTML.\n\n"
                  + project_table(SINGLE_FILE_EXTRAS))
    apple = {name: devices - {"android"} for name, devices in platforms.items()}

    def table_for(devices):
        return project_table([r for r in rows if apple[r["file"]] == devices], platforms)

    android_intro = """## Android

These two projects are exclusive to Android. See [all Android downloads](../README.md#android) for projects that also work on Apple devices."""
    groups = [{"iphone", "ipad"}, {"macos", "iphone", "ipad"}, {"macos"}, set()]
    if any(devices not in groups for devices in apple.values()):
        raise ValueError("Add a gallery heading for the new combination of supported devices")
    sections = [intro.rstrip(), table_for(groups[0]), shared_intro.strip(), table_for(groups[1]),
                mac_intro.strip(), table_for(groups[2]), android_intro, table_for(groups[3])]
    return ("\n\n".join(sections) + extras + end).encode()


def check_inventory(folder, expected):
    # Do not delete stale files when refreshing. Make the maintainer review them.
    actual = {p.relative_to(folder).as_posix() for p in folder.rglob("*")
              if (p.is_file() or p.is_symlink()) and p.name != ".DS_Store"}
    if actual - expected:
        raise ValueError(f"Unexpected files in {folder.name}: {sorted(actual - expected)}")


def output(path, data, write):
    if path.is_symlink() or path.parent.resolve() != path.parent:
        raise ValueError(f"Refusing a symlink at {path}")
    if path.is_file() and path.read_bytes() == data:
        return
    if not write:
        raise ValueError(f"{path.relative_to(ROOT)} is missing or out of date")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)


def android_sources(origin, row, license_text):
    """Read only declared files, even if the Android gallery contains Apple previews."""
    stem = Path(row["file"]).stem
    with ZipFile(BytesIO(read_file(origin, stem + ".htmltoapp"))) as package:
        files = project_files(row)
        expected = [*files, "LICENSE"]
        if stem not in ANDROID_ONLY:
            expected.append("README.md")
        if sorted(package.namelist()) != sorted(expected) or package.read("LICENSE") != license_text:
            raise ValueError(f"Review Android package contents and license for {stem}")
        return {dest: (src, package.read(dest)) for dest, src in files.items()}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, metavar="EXAMPLES", help="compare with a released gallery or use it as the source with --write")
    parser.add_argument("--mobile-upstream", type=Path, metavar="EXAMPLES", help="the assembled iPhone and iPad app's Examples directory, including shared resources")
    parser.add_argument("--android-upstream", type=Path, metavar="GALLERY", help="import Android-only packages and verify all shared Android files")
    parser.add_argument("--example", choices=sorted(PUBLIC), metavar="NAME", help="sync only this upstream example, keeping other public projects unchanged")
    parser.add_argument("--write", action="store_true", help="refresh public sources from upstream if supplied, the index and packages")
    args = parser.parse_args()
    origins = {stem: EXAMPLES for stem in PUBLIC}
    for names, upstream in [(MAC_GALLERY, args.upstream), (MOBILE_LESSONS, args.mobile_upstream),
                            (ANDROID_ONLY, args.android_upstream)]:
        if upstream:
            for stem in names:
                if not args.example or stem == args.example:
                    origins[stem] = upstream.resolve()
    if args.example and origins[args.example] == EXAMPLES:
        parser.error("--example requires the upstream gallery for that example")
    rows = []
    for origin in sorted(set(origins.values())):
        names = {name for name, directory in origins.items() if directory == origin}
        if origin != EXAMPLES:
            rows.extend(dict(file=stem + ".html", **ANDROID_ONLY[stem]) for stem in sorted(names & ANDROID_ONLY.keys()))
            names -= ANDROID_ONLY.keys()
        if names:
            rows.extend(read_catalog(origin, origin != EXAMPLES or names != PUBLIC, names))
    rows.sort(key=lambda row: row["name"].casefold())
    files, packages, platforms = {}, {}, {}
    guid_owners = {}
    license_text = (ROOT / "LICENSE").read_bytes()
    for row in rows:
        stem = Path(row["file"]).stem
        origin = origins[stem]
        if origin != EXAMPLES and stem in ANDROID_ONLY:
            sources = android_sources(origin, row, license_text)
        else:
            sources = {dest: (src, read_file(origin, src)) for dest, src in project_files(row).items()}
        head = GalleryHead(stem, sources["index.html"][1])
        devices = platforms[row["file"]] = head.target_platforms()
        previous = None
        if origin != EXAMPLES and (EXAMPLES / row["file"]).is_file():
            previous = read_file(EXAMPLES, row["file"])
        head.register_identity(guid_owners, previous)
        if args.mobile_upstream and stem in MAC_GALLERY and devices & {"iphone", "ipad"} and (not args.example or args.example == stem):
            mobile_row, = read_catalog(args.mobile_upstream, True, {stem})
            if mobile_record(row) != mobile_row or any(read_file(args.mobile_upstream, src) != data for src, data in sources.values()):
                raise ValueError(f"Mac and mobile releases disagree on the shared example {stem}")
        if (args.android_upstream and stem in ANDROID_TIPS and (not args.example or args.example == stem)
                and android_sources(args.android_upstream, row, license_text) != sources):
            raise ValueError(f"Android and Apple releases disagree on the shared example {stem}")
        # Aquarium Launchpad carries its MIT license in its own resource folder.
        mirror_download = stem == "AquariumLaunchpad"
        members = {"README.md": readme(row, devices)}
        if not mirror_download:
            members["LICENSE"] = license_text
        for dest, (src, content) in sources.items():
            if src in files and files[src] != content:
                raise ValueError(f"Shared resource differs between galleries: {src}")
            files[src] = members[dest] = content
        filename = stem + ".htmltoapp"
        packages[filename] = gallery_download(filename, members) if mirror_download else archive(members)
    for extra in SINGLE_FILE_EXTRAS:
        name = extra["file"]
        download = Path(name).stem + ".htmltoapp"
        if name in files or download in packages:
            raise ValueError(f"Duplicate gallery example {name}")
        # GitHub serves bare HTML as text. Zip it as index.html for a usable download.
        files[name] = read_file(EXAMPLES, name)
        GalleryHead(Path(name).stem, files[name]).register_identity(guid_owners)
        packages[download] = archive({"index.html": files[name]})
    files.update({"Catalog.plist": plistlib.dumps(rows, sort_keys=False), "README.md": index(rows, platforms)})
    outputs = [(EXAMPLES, files), (DOWNLOADS, packages)]
    for directory, expected in outputs:
        check_inventory(directory, set(expected))
    for directory, expected in outputs:
        for name, data in expected.items():
            output(directory / name, data, args.write)
    print(f"{'Refreshed' if args.write else 'Verified'} the public gallery, its index and downloads.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, BadZipFile) as error:
        sys.exit(str(error))
