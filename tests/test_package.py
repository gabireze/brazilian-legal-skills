import hashlib
import importlib.util
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("package_skills", ROOT / "scripts/package-skills.py")
PACKAGE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PACKAGE)


class PackageTest(unittest.TestCase):
    def test_deterministic_layouts_and_manifest(self):
        with tempfile.TemporaryDirectory() as scratch:
            out = Path(scratch)
            cmd = ["python", str(ROOT / "scripts/package-skills.py"), "--output", str(out),
                   "--skill", "cdc-consumo-br", "--target", "claude-web",
                   "--target", "gemini-apps", "--target", "agensi"]
            subprocess.run(cmd, check=True, capture_output=True)
            first = {path: path.read_bytes() for path in out.rglob("*.zip")}
            self.assertEqual(len(first), 3)
            subprocess.run(cmd, check=True, capture_output=True)
            for path, original in first.items():
                self.assertEqual(path.read_bytes(), original)
                prefix = "cdc-consumo-br/" if path.parent.name == "claude-web" else ""
                manifest = json.loads(path.with_suffix(".manifest.json").read_text(encoding="utf-8"))
                self.assertEqual(manifest["sha256"], hashlib.sha256(original).hexdigest())
                with ZipFile(path) as archive:
                    self.assertIn(prefix + "SKILL.md", archive.namelist())
                    self.assertEqual(set(archive.namelist()), {item["path"] for item in manifest["files"]})
                    for entry in manifest["files"]:
                        self.assertEqual(hashlib.sha256(archive.read(entry["path"])).hexdigest(), entry["sha256"])

    def test_agensi_pack_has_all_skills_and_reuses_upload_files(self):
        with tempfile.TemporaryDirectory() as scratch:
            out = Path(scratch)
            subprocess.run(["python", str(ROOT / "scripts/package-skills.py"), "--output", str(out), "--agensi-pack"],
                           check=True, capture_output=True)
            pack = out / "agensi" / "brazilian-legal-skills-agensi-pack.zip"
            manifest = json.loads(pack.with_suffix(".manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["sha256"], hashlib.sha256(pack.read_bytes()).hexdigest())
            with ZipFile(pack) as archive:
                expected = {f"skills/{skill.name}/{name}": data
                            for skill in (ROOT / "skills").iterdir() if skill.is_dir()
                            for name, data in PACKAGE.skill_files(skill).items()}
                self.assertIn("README.md", archive.namelist())
                self.assertEqual(set(archive.namelist()) - {"README.md"}, set(expected))
                for name, content in expected.items():
                    self.assertEqual(archive.read(name), content)

    def test_rejects_symlink(self):
        with tempfile.TemporaryDirectory() as scratch:
            skill = Path(scratch)
            target = skill / "target.md"
            target.write_text("# Test", encoding="utf-8")
            try:
                (skill / "SKILL.md").symlink_to(target)
            except OSError as error:
                self.skipTest(str(error))
            with self.assertRaisesRegex(ValueError, "Symlink"):
                PACKAGE.skill_files(skill)
