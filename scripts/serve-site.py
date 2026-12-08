#!/usr/bin/env python3
"""Owned, loopback-only static server for concurrent browser verification."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class TestServer(ThreadingHTTPServer):
    # Browser pages can request many modules and portraits together. The default
    # listen backlog caused connection resets during the debate 309 preflight.
    request_queue_size = 128
    daemon_threads = True


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        # Keep real HTTP errors, without flooding the test log with every asset.
        if args and str(args[1] if len(args) > 1 else "").startswith(("4", "5")):
            super().log_message(format, *args)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=4181)
    parser.add_argument("--directory", default=".")
    args = parser.parse_args()
    directory = Path(args.directory).resolve(strict=True)
    if not directory.is_dir():
        parser.error("--directory must be a directory")
    with TestServer(("127.0.0.1", args.port), partial(Handler, directory=str(directory))) as server:
        print(f"Serving {directory} at http://127.0.0.1:{server.server_port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
