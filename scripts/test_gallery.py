"""Offline regression checks for the public documentation and project downloads."""

import re
import unittest
from pathlib import PurePosixPath
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

import gallery


class PublicGalleryTests(unittest.TestCase):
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

    def test_downloads_include_the_published_source_and_icon(self):
        rows = gallery.read_catalog(gallery.EXAMPLES, False)
        for row in rows:
            stem = PurePosixPath(row["file"]).stem
            with self.subTest(project=stem), ZipFile(gallery.DOWNLOADS / (stem + ".htmltoapp")) as package:
                self.assertIsNone(package.testzip())
                self.assertEqual(len(package.namelist()), len(set(package.namelist())))
                self.assertTrue(package.read("ProjectIcon.png").startswith(b"\x89PNG\r\n\x1a\n"))
                for member, source in gallery.project_files(row).items():
                    self.assertEqual(package.read(member), gallery.read_file(gallery.EXAMPLES, source), member)
                for name in package.namelist():
                    self.assertFalse(PurePosixPath(name).is_absolute())
                    self.assertNotIn("..", PurePosixPath(name).parts)
                    self.assertNotIn("\\", name)

    def test_platform_groups_ignore_comments_and_body_text(self):
        mobile_tag = b'<meta name="htmltoapp:platforms" content="iphone, ipad">'
        mac_tag = b'<meta name="htmltoapp:platforms" content="macos">'
        html = b"<head><!--" + mac_tag + b"-->" + mobile_tag + b"</head><body>" + mac_tag + b"</body>"
        self.assertEqual(gallery.target_platforms("MarbleMaze", html), {"iphone", "ipad"})
        for invalid in (b"<head></head><body>" + mobile_tag, b"<head>" + mobile_tag * 2, b"<head>" + mac_tag):
            with self.assertRaises(ValueError):
                gallery.target_platforms("MarbleMaze", invalid)


if __name__ == "__main__":
    unittest.main()
