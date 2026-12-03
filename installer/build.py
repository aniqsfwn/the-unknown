import argparse
import os
import re
import shutil
import stat
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INSTALLER = ROOT / "installer"
BUILD = ROOT / "build"
DIST = ROOT / "dist"
NAME = "TheUnknown"
APPIMAGETOOL_URL = "https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-x86_64.AppImage"
KEY_PATTERN = re.compile(rb"sk-[A-Za-z0-9_-]{20,}")
INNO_PATHS = [
    Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Inno Setup 6" / "ISCC.exe",
    Path(os.environ.get("ProgramFiles(x86)", "")) / "Inno Setup 6" / "ISCC.exe",
    Path(os.environ.get("ProgramFiles", "")) / "Inno Setup 6" / "ISCC.exe",
]


def run(command: list, cwd: Path = ROOT, env: dict | None = None) -> None:
    print("+", " ".join(str(part) for part in command), flush=True)
    subprocess.run([str(part) for part in command], cwd=cwd, check=True, env={**os.environ, **(env or {})})


def tool(name: str) -> str:
    found = shutil.which(name)
    if not found:
        raise SystemExit(f"{name} was not found. Install it and run this again.")
    return found


def build_page() -> None:
    npm = tool("npm")
    for folder, script in ((ROOT / "unknown", "build"), (ROOT / "frontend", "generate")):
        run([npm, "ci"], cwd=folder)
        run([npm, "run", script], cwd=folder)


def bundle() -> Path:
    run([sys.executable, "-m", "PyInstaller", INSTALLER / "the-unknown.spec", "--noconfirm", "--clean",
         "--distpath", BUILD / "dist", "--workpath", BUILD / "work"])
    return BUILD / "dist" / NAME


def check_clean(target: Path) -> None:
    files = [target] if target.is_file() else [path for path in target.rglob("*") if path.is_file()]
    for path in files:
        if path.name == ".env" or path.name.startswith(".env."):
            raise SystemExit(f"Refusing to ship {path}: a .env file must never be inside the installer.")
        if KEY_PATTERN.search(path.read_bytes()):
            raise SystemExit(f"Refusing to ship {path}: it contains something that looks like an API key.")
    print(f"Checked {len(files)} file(s) in {target.name}: no .env and no API key.", flush=True)


def inno_compiler() -> str:
    for candidate in [os.environ.get("ISCC", ""), shutil.which("ISCC") or "", *map(str, INNO_PATHS)]:
        if candidate and Path(candidate).is_file():
            return candidate
    raise SystemExit("Inno Setup 6 (ISCC.exe) was not found. Install it from https://jrsoftware.org/isinfo.php.")


def windows_installer(folder: Path, version: str) -> Path:
    run([inno_compiler(), f"/DAppVersion={version}", f"/DSourceDir={folder}", f"/DOutputDir={DIST}",
         INSTALLER / "windows" / "the-unknown.iss"])
    return DIST / f"{NAME}-Setup-{version}.exe"


def appimagetool() -> Path:
    given = os.environ.get("APPIMAGETOOL")
    if given:
        return Path(given)
    path = BUILD / "appimagetool"
    if not path.is_file():
        print(f"Downloading appimagetool from {APPIMAGETOOL_URL}", flush=True)
        urllib.request.urlretrieve(APPIMAGETOOL_URL, path)
    path.chmod(path.stat().st_mode | stat.S_IEXEC)
    return path


def linux_installer(folder: Path, version: str) -> Path:
    appdir = BUILD / "AppDir"
    shutil.rmtree(appdir, ignore_errors=True)
    shutil.copytree(folder, appdir / "usr" / "lib" / "the-unknown")
    for name in ("AppRun", "the-unknown.desktop"):
        shutil.copy(INSTALLER / "linux" / name, appdir / name)
    shutil.copy(INSTALLER / "assets" / "the-unknown.png", appdir / "the-unknown.png")
    shutil.copy(INSTALLER / "assets" / "the-unknown.png", appdir / ".DirIcon")
    (appdir / "AppRun").chmod(0o755)
    (appdir / "usr" / "lib" / "the-unknown" / NAME).chmod(0o755)
    target = DIST / f"{NAME}-{version}.AppImage"
    run([appimagetool(), appdir, target], env={"ARCH": "x86_64", "APPIMAGE_EXTRACT_AND_RUN": "1"})
    return target


def version_from(value: str | None) -> str:
    raw = value or os.environ.get("GITHUB_REF_NAME") or "1.0.0"
    version = raw.removeprefix("v")
    if not re.fullmatch(r"\d+\.\d+\.\d+([.-][0-9A-Za-z.-]+)?", version):
        raise SystemExit(f"{raw!r} is not a version like 1.0.0 or v1.0.0.")
    return version


def main() -> None:
    parser = argparse.ArgumentParser(prog="python installer/build.py",
                                     description="Build the player installer for the operating system this runs on.")
    parser.add_argument("--version", help="for example 1.0.0 (default: the git tag, or 1.0.0)")
    parser.add_argument("--skip-page", action="store_true", help="reuse the page already built in frontend/.output/public")
    options = parser.parse_args()
    version = version_from(options.version)
    DIST.mkdir(parents=True, exist_ok=True)
    BUILD.mkdir(parents=True, exist_ok=True)
    if not options.skip_page:
        build_page()
    folder = bundle()
    check_clean(folder)
    if sys.platform == "win32":
        installer = windows_installer(folder, version)
    elif sys.platform.startswith("linux"):
        installer = linux_installer(folder, version)
    else:
        raise SystemExit("Installers are built on Windows or Linux.")
    check_clean(installer)
    print(f"\nBuilt {installer}", flush=True)


if __name__ == "__main__":
    main()
