import hashlib
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "python"))

from dqgrid import dqGrid  # noqa: E402


class PythonPackageTest(unittest.TestCase):
    def test_fluent_api_and_safe_inline_html(self):
        payload = "</script><img src=x onerror=alert(1)>"
        html = (
            dqGrid([{"name": payload, "amount": 10}])
            .theme("fluent", "teal")
            .group_by("name")
            .summary({"amount": "sum"})
            .to_html(grid_id=payload, inline=True)
        )
        self.assertIn('data-dqgrid-css="1"', html)
        self.assertNotIn("</script><img", html)
        self.assertIn("\\u003c/script\\u003e", html)

    def test_assets_match_javascript_distribution(self):
        dist = ROOT / "dist"
        assets = ROOT / "python" / "dqgrid" / "assets"
        for name in ("dqgrid-core.js", "dqgrid.js", "dqgrid.css", "jquery.min.js"):
            dist_hash = hashlib.sha256((dist / name).read_bytes()).hexdigest()
            python_hash = hashlib.sha256((assets / name).read_bytes()).hexdigest()
            self.assertEqual(dist_hash, python_hash, name)


if __name__ == "__main__":
    unittest.main()
