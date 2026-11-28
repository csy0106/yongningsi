from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import webbrowser
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
Handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
for port in range(8176, 8196):
    url = f"http://127.0.0.1:{port}/"
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    except OSError:
        try:
            with urlopen(url + "src/spec.js", timeout=1) as response:
                matches = response.read() == (ROOT / "src" / "spec.js").read_bytes()
            if matches:
                if "--no-browser" not in sys.argv:
                    webbrowser.open(url)
                print(url, flush=True)
                break
        except OSError:
            pass
        continue
    print(url, flush=True)
    if "--no-browser" not in sys.argv:
        webbrowser.open(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
    break
else:
    raise SystemExit("No free port between 8176 and 8195")
