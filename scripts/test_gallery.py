"""Offline regression checks for the public documentation and project downloads."""

import json
import re
import unittest
from collections import Counter
from pathlib import PurePosixPath
from unittest.mock import patch
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

import gallery


class PublicGalleryTests(unittest.TestCase):
    def test_public_gallery_platform_groups(self):
        self.assertEqual(len(gallery.MAC_GALLERY), 49)
        self.assertEqual(len(gallery.MOBILE_LESSONS), 13)
        self.assertEqual(len(gallery.PUBLIC), 64)
        self.assertTrue(gallery.MAC_GALLERY.isdisjoint(gallery.MOBILE_LESSONS))
        rows = gallery.read_catalog(gallery.EXAMPLES, False)
        groups = Counter()
        for row in rows:
            stem = PurePosixPath(row["file"]).stem
            head = gallery.GalleryHead(stem, gallery.read_file(gallery.EXAMPLES, row["file"]))
            groups[frozenset(head.target_platforms())] += 1
        self.assertEqual(groups, {
            frozenset({"iphone", "ipad"}): 6,
            frozenset({"iphone", "ipad", "android"}): 7,
            frozenset({"macos", "iphone", "ipad"}): 6,
            frozenset({"macos", "iphone", "ipad", "android"}): 36,
            frozenset({"macos"}): 6,
            frozenset({"macos", "android"}): 1,
            frozenset({"android"}): 2,
        })

    def test_android_downloads_match_the_declared_platforms_and_lessons(self):
        declared = set()
        for stem in gallery.PUBLIC:
            with ZipFile(gallery.DOWNLOADS / (stem + ".htmltoapp")) as package:
                head = gallery.GalleryHead(stem, package.read("index.html"))
                if "android" in head.target_platforms():
                    declared.add(stem)
                    lesson = package.read("README.md").decode()
                    if stem in gallery.ANDROID_ONLY:
                        self.assertIn(gallery.ANDROID_ONLY[stem]["instructions"], lesson)
                        self.assertNotIn("Apple devices", lesson)
                    else:
                        self.assertIn(gallery.ANDROID_TIPS[stem], lesson)
        self.assertEqual(declared, gallery.ANDROID_TIPS.keys() | gallery.ANDROID_ONLY.keys())
        readme = (gallery.ROOT / "README.md").read_text(encoding="utf-8")
        section = readme.split("### Android\n", 1)[1].split("\n### ", 1)[0]
        links = re.findall(re.escape(gallery.RAW) + r"/(\w+)\.htmltoapp", section)
        self.assertCountEqual(links, declared)

    def test_android_import_keeps_declared_files_and_checks_the_license(self):
        row = {"file": "FieldKit.html"}
        files = {"index.html": b"source", "ProjectIcon.png": b"icon", "LICENSE": b"MIT"}
        with patch.object(gallery, "read_file", return_value=gallery.archive(files)) as read:
            self.assertEqual(gallery.android_sources("native", row, b"MIT"), {
                "index.html": ("FieldKit.html", b"source"),
                "ProjectIcon.png": ("FieldKit/ProjectIcon.png", b"icon"),
            })
            read.assert_called_once_with("native", "FieldKit.htmltoapp")
        for change in ({"LICENSE": b"different"}, {"unexpected.txt": b"extra"}):
            with patch.object(gallery, "read_file", return_value=gallery.archive({**files, **change})):
                with self.assertRaises(ValueError):
                    gallery.android_sources("native", row, b"MIT")

    def test_links_point_to_the_right_files_and_sections(self):
        index = gallery.EXAMPLES / "README.md"
        expected = {f"{name}.htmltoapp" for name in gallery.PUBLIC}
        expected.update(PurePosixPath(r["file"]).with_suffix(".htmltoapp").name for r in gallery.SINGLE_FILE_EXTRAS)
        links = re.compile(r"\[[^\]\n]+\]\(([^)\s]+)\)")
        downloads = []
        for page in (gallery.ROOT / "README.md", gallery.ROOT / "CONTRIBUTING.md", index):
            for href in links.findall(page.read_text(encoding="utf-8")):
                with self.subTest(page=page.name, href=href):
                    url = urlsplit(href)
                    if href.startswith(gallery.RAW + "/"):
                        package = href.removeprefix(gallery.RAW + "/")
                        self.assertIn(package, expected)
                        self.assertTrue((gallery.DOWNLOADS / package).is_file())
                        if page == index:
                            downloads.append(package)
                    elif not url.scheme:
                        target = page.parent / unquote(url.path) if url.path else page
                        self.assertTrue(target.exists(), href)
                        if url.fragment:
                            headings = re.findall(r"^#{1,6} (.+)$", target.read_text(encoding="utf-8"), re.M)
                            anchors = [re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings]
                            self.assertIn(url.fragment, anchors)
        self.assertCountEqual(downloads, expected)

    def test_downloads_preserve_the_published_source_identity_and_icon(self):
        rows = gallery.read_catalog(gallery.EXAMPLES, False)
        owners = {}
        for row in rows:
            stem = PurePosixPath(row["file"]).stem
            with self.subTest(project=stem), ZipFile(gallery.DOWNLOADS / (stem + ".htmltoapp")) as package:
                self.assertIsNone(package.testzip())
                self.assertEqual(len(package.namelist()), len(set(package.namelist())))
                head = gallery.GalleryHead(stem, package.read("index.html"))
                head.register_identity(owners)
                self.assertEqual(head.values["htmltoapp:author"], "Ihor July")
                self.assertEqual(head.values["htmltoapp:author-url"], "https://reverseeverything.com")
                self.assertEqual(package.read("index.html"), (gallery.EXAMPLES / row["file"]).read_bytes())
                self.assertTrue(package.read("ProjectIcon.png").startswith(b"\x89PNG\r\n\x1a\n"))
                self.assertIn(row["sourceLesson"], package.read("README.md").decode("utf-8"))
                self.assertTrue({"LICENSE", f"{stem}/LICENSE.txt"}.intersection(package.namelist()))
                for member, source in gallery.project_files(row).items():
                    self.assertEqual(package.read(member), gallery.read_file(gallery.EXAMPLES, source), member)
                for name in package.namelist():
                    self.assertFalse(PurePosixPath(name).is_absolute())
                    self.assertNotIn("..", PurePosixPath(name).parts)
                    self.assertNotIn("\\", name)
        self.assertCountEqual(owners.values(), gallery.PUBLIC)

    def test_duck_rescue_includes_both_licenses_and_offline_renderer(self):
        with ZipFile(gallery.DOWNLOADS / "DuckRescue.htmltoapp") as package:
            self.assertEqual(package.read("LICENSE"), (gallery.ROOT / "LICENSE").read_bytes())
            self.assertIn(b"three.js authors", package.read("DuckRescue/THREE-LICENSE.txt").lower())
            for name in ("three.core.js", "three.module.js", "screen.html"):
                self.assertIn("DuckRescue/" + name, package.namelist())

    def test_companions_are_installed_beside_the_entry_page(self):
        for row in gallery.read_catalog(gallery.EXAMPLES, False):
            stem = PurePosixPath(row["file"]).stem
            companions = list(row.get("widgetFiles", []))
            companions.extend(f"{kind}.js" for kind in ("watch", "control", "share") if row.get(kind))
            if not companions:
                continue
            with self.subTest(project=stem), ZipFile(gallery.DOWNLOADS / (stem + ".htmltoapp")) as package:
                for name in companions:
                    source = f"{stem}/{name}"
                    self.assertNotIn(source, package.namelist())
                    self.assertEqual(package.read(name), gallery.read_file(gallery.EXAMPLES, source))
                if "widget-assets.json" in companions:
                    for image in json.loads(package.read("widget-assets.json")):
                        self.assertIn(image, companions)
                        self.assertTrue(package.read(image))

    def test_widget_files_cannot_escape_or_replace_other_members(self):
        for names in (["../widget.js"], ["index.html"], ["widget.js", "widget.js"]):
            with self.subTest(names=names), self.assertRaises(ValueError):
                gallery.project_files({"file": "Example.html", "widgetFiles": names})

    def test_platform_groups_ignore_comments_and_body_text(self):
        mobile_tag = b'<meta name="htmltoapp:platforms" content="iphone, ipad">'
        mac_tag = b'<meta name="htmltoapp:platforms" content="macos">'
        html = b"<head><!--" + mac_tag + b"-->" + mobile_tag + b"</head><body>" + mac_tag + b"</body>"
        self.assertEqual(gallery.GalleryHead("CloudJournal", html).target_platforms(), {"iphone", "ipad"})
        for invalid in (b"<head></head><body>" + mobile_tag, b"<head>" + mobile_tag * 2, b"<head>" + mac_tag):
            with self.assertRaises(ValueError):
                gallery.GalleryHead("CloudJournal", invalid).target_platforms()


class GalleryIdentityTests(unittest.TestCase):
    guid = b"be9cbcd2-66f9-4a19-9cbe-b87a93f654ff"
    guid_tag = b'<meta name="htmltoapp:guid" content="' + guid + b'">'
    version_tag = b'<meta name="htmltoapp:version" content="1.0">'
    tags = guid_tag + version_tag
    page = b"<head>" + tags + b"</head>"

    def test_only_direct_head_declarations_count(self):
        decoys = (b"<!--" + self.tags + b"--><template>" + self.tags +
                  b"</template><script>" + self.tags + b"</script>")
        body = b"</head><body>" + self.tags + b"</body>"
        owners = {}
        gallery.GalleryHead("Example", b"<head>" + decoys + self.tags + body).register_identity(owners)
        self.assertEqual(owners, {self.guid.decode(): "Example"})
        with self.assertRaises(ValueError):
            gallery.GalleryHead("Example", b"<head>" + decoys + body).register_identity({})

    def test_missing_duplicate_or_invalid_declarations_are_rejected(self):
        invalid = [
            self.guid_tag, self.version_tag, self.tags + self.guid_tag, self.tags + self.version_tag,
            self.tags.replace(b'content="1.0"', b'content="2.0" content="1.0"'),
        ]
        for value in (self.guid.upper(), self.guid.replace(b"-", b""), b"not-a-uuid",
                      b"00000000-0000-0000-0000-000000000000"):
            invalid.append(self.tags.replace(self.guid, value))
        for version in (b"", b"1 beta", b".1", b"1" * 65):
            invalid.append(self.tags.replace(b"1.0", version))
        for tags in invalid:
            with self.subTest(tags=tags), self.assertRaises(ValueError):
                gallery.GalleryHead("Example", b"<head>" + tags + b"</head>").register_identity({})

    def test_guid_is_unique_across_galleries_and_stable_on_refresh(self):
        owners = {}
        mac = gallery.GalleryHead("DeskClock", self.page)
        mac.register_identity(owners, previous=b"<head></head>")
        update = gallery.GalleryHead("DeskClock", self.page.replace(b"1.0", b"1.1"))
        update.register_identity({}, previous=self.page)
        with self.assertRaisesRegex(ValueError, "MarbleMaze and DeskClock"):
            gallery.GalleryHead("MarbleMaze", self.page).register_identity(owners)
        with self.assertRaisesRegex(ValueError, "changed its published GUID"):
            mac.register_identity({}, previous=self.page.replace(self.guid, b"f4640031-1e19-4b93-94b8-beb5742a282b"))


if __name__ == "__main__":
    unittest.main()
