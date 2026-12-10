"""Serve the prebuilt offline course with Python's standard library."""
import argparse
import functools
import http.server
import urllib.request
import urllib.error
import webbrowser
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--port", type=int, default=8736)
parser.add_argument("--open", action="store_true")
options = parser.parse_args()
dist = Path(__file__).resolve().parents[1] / "dist"
if not (dist / "index.html").exists():
    parser.exit(1, "请先在项目目录运行 npm run build。\n")
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(dist))
class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
try:
    server = Server(("127.0.0.1", options.port), handler)
except OSError as err:
    url = f"http://127.0.0.1:{options.port}/"
    if options.open:
        try:
            with urllib.request.urlopen(url, timeout=2) as response:
                if "概统图谱".encode() in response.read(2000):
                    webbrowser.open(url)
                    raise SystemExit(0)
        except (urllib.error.URLError, TimeoutError):
            pass
    parser.exit(1, f"端口 {options.port} 不可用。可指定 --port 8737。{err}\n")
with server:
    url = f"http://127.0.0.1:{server.server_port}/"
    print(f"概统图谱已启动  {url}", flush=True)
    if options.open:
        webbrowser.open(url)
    server.serve_forever()

