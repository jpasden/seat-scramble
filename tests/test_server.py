"""Run with python3 -m unittest discover -s tests -p 'test_*.py'."""
import importlib.util
import io
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('seat_server', Path(__file__).resolve().parents[1] / 'scripts/serve.py')
server = importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)


class RosterFileTests(unittest.TestCase):
    def request(self, root, classes, origin='http://127.0.0.1:8765'):
        handler = object.__new__(server.Handler)
        handler.path = '/api/rosters'
        handler.server = SimpleNamespace(server_port=8765)
        body = json.dumps(classes).encode()
        handler.headers = {'Host': '127.0.0.1:8765', 'Origin': origin, 'Content-Type': 'application/json', 'Content-Length': str(len(body))}
        handler.rfile = io.BytesIO(body)
        statuses = []
        handler.send_error = lambda code, *args: statuses.append(code)
        handler.send_response = lambda code: statuses.append(code)
        handler.end_headers = lambda: None
        with patch.object(server, 'ROOT', root):
            handler.do_PUT()
        return statuses

    def test_name_edit_writes_bundle_only_and_preserves_ids(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / 'data').mkdir()
            (root / 'rosters').mkdir()
            source = root / 'rosters/Class.txt'
            source.write_text('Original\n')
            classes = [{'id': 'class', 'name': 'Class', 'students': [{'id': 'stable-id', 'name': 'Edited 名', 'rules': {'front': True, 'apart': 0, 'together': 0}}]}]
            self.assertEqual(self.request(root, classes), [204])
            bundle = (root / 'data/rosters.js').read_text()
            parsed = json.loads(bundle.split('window.SEAT_ROSTERS = ', 1)[1].removesuffix(';\n'))
            self.assertEqual(parsed, classes)
            self.assertEqual(source.read_text(), 'Original\n')
            self.assertEqual(self.request(root, classes, 'https://example.com'), [403])
            self.assertEqual((root / 'data/rosters.js').read_text(), bundle)
            classes[0]['students'][0]['name'] = ' '
            self.assertEqual(self.request(root, classes), [400])
            self.assertEqual((root / 'data/rosters.js').read_text(), bundle)
