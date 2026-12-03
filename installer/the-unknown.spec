from pathlib import Path

from PyInstaller.utils.hooks import collect_submodules

ROOT = Path(SPECPATH).resolve().parent
NAME = "TheUnknown"
PAGE = ROOT / "frontend" / ".output" / "public"
ASSETS = ROOT / "installer" / "assets"

if not (PAGE / "index.html").is_file():
    raise SystemExit(f"The page is not built: {PAGE}. Run installer/build.py, or npm run generate in frontend/.")

DEVELOPER_ONLY = {"twenty.play", "twenty.report"}
hidden = collect_submodules("uvicorn") + [name for name in collect_submodules("twenty") if name not in DEVELOPER_ONLY] + [
    "langchain_openai", "langchain_anthropic", "langchain_google_genai", "langchain_ollama",
    "langgraph.checkpoint.sqlite", "tiktoken_ext", "tiktoken_ext.openai_public",
]

analysis = Analysis(
    [str(ROOT / "installer" / "the_unknown.py")],
    pathex=[str(ROOT)],
    datas=[(str(PAGE), "page"), (str(ASSETS), "assets")],
    hiddenimports=hidden,
    excludes=["pytest", "_pytest", "IPython", "matplotlib", "notebook", "twenty.play", "twenty.report"],
    noarchive=False,
)
archive = PYZ(analysis.pure)
program = EXE(
    archive,
    analysis.scripts,
    [],
    exclude_binaries=True,
    name=NAME,
    console=False,
    icon=str(ASSETS / "the-unknown.ico"),
    upx=False,
)
COLLECT(program, analysis.binaries, analysis.datas, name=NAME, upx=False)
