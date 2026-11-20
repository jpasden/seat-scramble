"""Serve Seat Scramble locally and save roster edits to data/rosters.js."""
import argparse
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import NamedTemporaryFile

ROOT = Path(__file__).resolve().parent.parent


def roster_bundle(classes):
    if not isinstance(classes, list) or not 0 <= len(classes) <= 100:
        raise ValueError('Invalid classes')
    class_ids = set()
    for c in classes:
        if not isinstance(c, dict) or not isinstance(c.get('id'), str) or c['id'] in class_ids or not isinstance(c.get('name'), str):
            raise ValueError('Invalid class')
        class_ids.add(c['id'])
        students = c.get('students')
        if not isinstance(students, list) or not 1 <= len(students) <= 500:
            raise ValueError('Invalid students')
        ids = set()
        for p in students:
            if not isinstance(p, dict) or not isinstance(p.get('id'), str) or p['id'] in ids or not isinstance(p.get('name'), str) or not p['name'].strip() or len(p['name']) > 100:
                raise ValueError('Invalid student')
            ids.add(p['id'])
    return '// Saved by Seat Scramble. Original imported .txt files are unchanged.\nwindow.SEAT_ROSTERS = ' + json.dumps(classes, ensure_ascii=False, indent=2) + ';\n'


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def do_PUT(self):
        expected = f'127.0.0.1:{self.server.server_port}'
        # Only the app on this exact local origin may modify the fixed bundle path.
        if self.path != '/api/rosters' or self.headers.get('Host') != expected or self.headers.get('Origin') != f'http://{expected}' or self.headers.get('Content-Type') != 'application/json':
            self.send_error(403)
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 10_000_000:
                raise ValueError('Invalid body size')
            content = roster_bundle(json.loads(self.rfile.read(length)))
        except (ValueError, TypeError):
            self.send_error(400, 'Invalid roster data')
            return
        temporary = None
        try:
            with NamedTemporaryFile(mode='w', encoding='utf-8', dir=ROOT / 'data', delete=False) as out:
                temporary = out.name
                out.write(content)
            os.replace(temporary, ROOT / 'data' / 'rosters.js')
        except OSError:
            if temporary:
                Path(temporary).unlink(missing_ok=True)
            self.send_error(500, 'Could not save roster bundle')
            return
        self.send_response(204)
        self.end_headers()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--port', type=int, default=8765)
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), Handler)
    print(f'Open http://127.0.0.1:{server.server_port} (Ctrl+C to stop)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
