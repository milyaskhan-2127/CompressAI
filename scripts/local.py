"""Start and stop this workspace's local CompressAI server on Windows."""
import argparse
import asyncio
import os
import socket
import subprocess
import sys
import time
import webbrowser
from pathlib import Path
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener
from uuid import UUID, uuid4

ROOT = Path(__file__).resolve().parents[1]
HOST = "127.0.0.1"
PORT = 8000
URL = f"http://{HOST}:{PORT}"
CONTROL = ROOT / "workspace" / "launcher"
INSTANCE = CONTROL / "instance"
LOG = CONTROL / "compressai.log"
HEALTH_HEADER = "X-CompressAI-Instance"
HTTP = build_opener(ProxyHandler({}))


def read_instance() -> str | None:
    try:
        return UUID(INSTANCE.read_text(encoding="ascii").strip()).hex
    except (OSError, ValueError):
        return None


def server_instance() -> str | None:
    try:
        with HTTP.open(f"{URL}/api/v1/health", timeout=0.6) as response:
            return response.headers.get(HEALTH_HEADER)
    except (OSError, URLError):
        return None


def port_in_use() -> bool:
    try:
        with socket.create_connection((HOST, PORT), timeout=0.3):
            return True
    except OSError:
        return False


def stop_request(instance: str) -> Path:
    return CONTROL / f"stop-{instance}"


def build_frontend():
    if not (ROOT / "frontend" / "node_modules" / "vite").is_dir():
        raise RuntimeError("Frontend dependencies are missing. Run scripts\\setup.ps1 first.")
    build = subprocess.run(
        ["cmd.exe", "/d", "/c", "npm.cmd", "run", "build"], cwd=ROOT / "frontend", check=False,
    )
    if build.returncode:
        raise RuntimeError("The frontend build failed. See the output above.")


def start(rebuild: bool, open_browser: bool):
    instance = read_instance()
    if instance and server_instance() == instance:
        if rebuild:
            raise RuntimeError("Run Stop.cmd before rebuilding.")
        print(f"CompressAI is already running at {URL}.")
    else:
        if port_in_use():
            raise RuntimeError(f"Port {PORT} is already in use. Close the process that is using it and retry.")
        if rebuild or not (ROOT / "frontend" / "dist" / "index.html").is_file():
            build_frontend()
        CONTROL.mkdir(parents=True, exist_ok=True)
        with LOG.open("ab") as log:
            process = subprocess.Popen(
                [sys.executable, "-u", str(Path(__file__).resolve()), "serve"],
                cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                creationflags=subprocess.CREATE_NO_WINDOW | subprocess.CREATE_NEW_PROCESS_GROUP,
            )
        deadline = time.monotonic() + 60
        while time.monotonic() < deadline:
            instance = read_instance()
            if instance and server_instance() == instance:
                break
            if process.poll() is not None:
                raise RuntimeError(f"The server closed during startup. See {LOG}.")
            time.sleep(0.3)
        else:
            raise RuntimeError(f"The server did not report ready within 60 seconds. See {LOG}.")
        print(f"CompressAI is running at {URL}.")
    if open_browser:
        webbrowser.open(URL)


def stop():
    instance = read_instance()
    if not port_in_use():
        print("CompressAI is already stopped.")
        return
    if not instance or server_instance() != instance:
        raise RuntimeError("Port 8000 is in use outside this launcher. If you started CompressAI manually, press Ctrl+C in that terminal.")
    stop_request(instance).touch()
    deadline = time.monotonic() + 65
    while time.monotonic() < deadline:
        if read_instance() != instance:
            print("CompressAI stopped.")
            return
        time.sleep(0.25)
    raise RuntimeError(f"Stop was requested. The server is still finishing shutdown. See {LOG}.")


async def serve():
    import uvicorn
    from app.main import app

    instance = uuid4().hex

    @app.middleware("http")
    async def identify_managed_server(request, call_next):
        response = await call_next(request)
        if request.url.path == "/api/v1/health":
            response.headers[HEALTH_HEADER] = instance
        return response

    server = uvicorn.Server(uvicorn.Config(app, host=HOST, port=PORT))
    request = stop_request(instance)

    async def watch_for_stop():
        while not request.exists():
            await asyncio.sleep(0.2)
        server.should_exit = True

    CONTROL.mkdir(parents=True, exist_ok=True)
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener:
        listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        listener.bind((HOST, PORT))
        listener.listen()
        marker = CONTROL / f"instance-{instance}"
        marker.write_text(instance, encoding="ascii")
        marker.replace(INSTANCE)
        watcher = asyncio.create_task(watch_for_stop())
        try:
            await server.serve(sockets=[listener])
        finally:
            watcher.cancel()
            await asyncio.gather(watcher, return_exceptions=True)
            request.unlink(missing_ok=True)
            if read_instance() == instance:
                INSTANCE.unlink(missing_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    subcommands = parser.add_subparsers(dest="action", required=True)
    start_command = subcommands.add_parser("start")
    start_command.add_argument("--rebuild", action="store_true")
    start_command.add_argument("--no-browser", action="store_true")
    subcommands.add_parser("stop")
    subcommands.add_parser("serve")
    args = parser.parse_args()
    try:
        if args.action == "start":
            start(args.rebuild, not args.no_browser)
        elif args.action == "stop":
            stop()
        else:
            asyncio.run(serve())
    except (OSError, RuntimeError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    os.chdir(ROOT)
    sys.exit(main())
