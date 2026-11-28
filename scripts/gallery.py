"""Build or verify the public gallery. Requires only the Python standard library."""

import argparse
from io import BytesIO
from pathlib import Path
import plistlib
import re
import stat
import sys
from zipfile import BadZipFile, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = ROOT / "examples"
DOWNLOADS = ROOT / "packages"
RAW = "https://raw.githubusercontent.com/JulyIghor/HTMLtoApp/main/packages"

# A release can contain internal examples. Adding a public project is an explicit choice.
PUBLIC = set("""
    AquariumLaunchpad AudioPlayer CSVCleaner CameraViewer ContactSheet CueCards DeskClock EdgeShelf FieldGuide
    FocusDial FolderBoard GeometryPad IconPairs ImageViewer MenuBarControls NotificationsBadge
    ScreenRuler SubtitleRepair TextEditor TracingPaper VideoPlayer
""".split())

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


def project_files(row):
    """Map the native gallery layout to one independent, editable project."""
    stem = Path(row["file"]).stem
    files = {"index.html": row["file"], "ProjectIcon.png": f"{stem}/ProjectIcon.png"}
    for group, key in [(stem, "resources"), ("GalleryKit", "sharedResources")]:
        for name in row.get(key, []):
            if name != "LICENSE.txt" and not re.fullmatch(r"[\w-]+\.(?:css|js|json|csv|svg|srt|mp4|png)", name, re.ASCII):
                raise ValueError(f"Unexpected gallery resource {name!r}")
            path = f"{group}/{name}"
            if path in files:
                raise ValueError(f"Duplicate resource {path}")
            files[path] = path
    return files


def readme(row):
    tips = row["instructions"]
    if "setappInstructions" in row:
        tips = f"**Mac App Store edition**\n\n{tips}\n\n**Setapp edition**\n\n{row['setappInstructions']}"
    return (f"# {row['name']}\n\n{row['summary']}\n\n## Try it\n\n{tips}\n\n"
            "## Make it yours\n\nOpen this folder with **Add Project Folder** in HTML to App. "
            "Edit the source, save, then choose **Run** to preview it. "
            "Choose **Export App** to review access and try it as a standalone Mac app.\n\n"
            "The project icon is `ProjectIcon.png` beside `index.html`. "
            "[Project authoring guide](https://htmltoapp.app/documentation/authoring/).\n").encode()


def gallery_readme(row):
    """English README written by Create Project for an editable gallery copy."""
    return (f"# {row['name']}\n\n{row['summary']}\n\n## Try it\n\n{row['instructions']}\n\n## Make it yours\n\n"
            "Open this folder in HTML to App. Edit index.html in Source, save your changes, and choose Run. "
            "Use Export App to create a standalone app bundle. Open With and permission recommendations "
            "come from the example's HTML metadata.\n\n"
            "This is your own copy. Changes here do not modify the bundled example.\n").encode()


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


def project_table(rows):
    entries = ["| Example source | What you can try | Project |", "| --- | --- | --- |"]
    entries.extend(f"| [{r['name']}]({r['file']}) | {r['summary']} | "
                   f"[Download]({RAW}/{Path(r['file']).stem}.htmltoapp) |" for r in rows)
    return "\n".join(entries)


def index(rows):
    intro = """# Example gallery

Each download is an editable project for HTML to App 1.1.1. Click **Download**, then double-click the saved `.htmltoapp` file in Finder. Choose **Export with Defaults** to try it, or **Customize** to review its settings first.

## Gallery projects

Choose **Create Project** in the app's Example Gallery to make an editable copy. If your version doesn't list an example yet, use its download below. To edit a download, duplicate it, rename the copy to `.zip`, expand it and choose **Add Project Folder** on the folder containing `index.html`.

In [Aquarium Launchpad](AquariumLaunchpad.html), enable **List Installed Apps** to see your own apps and **Open Installed Apps** to launch one. A regular browser shows sample fish instead. Read [aquarium.js](AquariumLaunchpad/aquarium.js) for search and launching, [swimming.js](AquariumLaunchpad/swimming.js) for the school, and [dock.js](AquariumLaunchpad/dock.js) for the animated Dock icon.

"""
    end = """

## How the source is organized

The examples keep their original gallery filenames here. Their ZIP downloads contain an `index.html`, a `ProjectIcon.png` and the resources each example needs. Some import modules, load local JSON or use the shared [GalleryKit](GalleryKit/) styles and file helpers. Download the complete package, not just the HTML source or the entire repository ZIP.

You can read the [public catalog](Catalog.plist) to see the built-in examples' titles, instructions and resource lists. The [vibe coding guide](https://htmltoapp.app/vibe-coding/) shows how to ask a browser chat for a new project or an updated copy.
"""
    extras = ""
    if SINGLE_FILE_EXTRAS:
        extras = ("\n\n## Single-file examples from GitHub\n\nThese downloads wrap one editable "
                  "HTML file as `index.html`. Their artwork is embedded in the HTML.\n\n"
                  + project_table(SINGLE_FILE_EXTRAS))
    return (intro + project_table(rows) + extras + end).encode()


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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--upstream", type=Path, metavar="EXAMPLES", help="compare with a released gallery or use it as the source with --write")
    parser.add_argument("--example", choices=sorted(PUBLIC), metavar="NAME", help="sync only this upstream example, keeping other public projects unchanged")
    parser.add_argument("--write", action="store_true", help="refresh public sources from upstream if supplied, the index and packages")
    args = parser.parse_args()
    source = args.upstream or EXAMPLES
    if args.example:
        if not args.upstream:
            parser.error("--example requires --upstream")
        rows = read_catalog(source, True, {args.example}) + read_catalog(EXAMPLES, True, PUBLIC - {args.example})
        rows.sort(key=lambda row: row["name"].casefold())
    else:
        rows = read_catalog(source, args.upstream is not None)
    files = {"Catalog.plist": plistlib.dumps(rows, sort_keys=False), "README.md": index(rows)}
    packages = {}
    license_text = (ROOT / "LICENSE").read_bytes()
    for row in rows:
        stem = Path(row["file"]).stem
        origin = EXAMPLES if args.example and stem != args.example else source
        # The Aquarium download is also distributed directly from the gallery. Keep the
        # gallery README and its declared license so both channels deliver the same files.
        mirror_download = stem == "AquariumLaunchpad"
        members = {"README.md": gallery_readme(row)} if mirror_download else {"README.md": readme(row), "LICENSE": license_text}
        for dest, src in project_files(row).items():
            content = read_file(origin, src)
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
        packages[download] = archive({"index.html": files[name]})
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
    except (OSError, ValueError, KeyError) as error:
        sys.exit(str(error))
