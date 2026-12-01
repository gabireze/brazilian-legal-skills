"""Build individual upload archives for Claude web and Gemini Apps."""

import argparse
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
LICENSE_FILES = {
    "LICENSE-APACHE-2.0.txt": ROOT / "LICENSE",
    "LICENSE-CC-BY-4.0.txt": ROOT / "LICENSE-docs",
}
LICENSE_NOTICE = """Licenças do pacote

Instruções, guias e checklists usam CC BY 4.0.
Os modelos de saída em assets/ usam Apache License 2.0.
Consulte os textos completos de licença neste pacote.

Projeto: https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill
"""


def skill_files(skill):
    paths = [skill / "SKILL.md"]
    for directory in ("references", "assets"):
        paths.extend(path for path in sorted((skill / directory).rglob("*")) if path.is_file())
    files = {path.relative_to(skill).as_posix(): path.read_bytes() for path in paths}
    files.update({name: path.read_bytes() for name, path in LICENSE_FILES.items()})
    files["LICENCAS.txt"] = LICENSE_NOTICE.encode("utf-8")
    return files


def check_gemini_limits(files):
    # Estes pacotes contêm apenas instruções, referências de texto, modelos e licenças.
    supported_extensions = {".md", ".txt"}
    unsupported = [name for name in files if Path(name).suffix.lower() not in supported_extensions]
    if unsupported:
        raise ValueError(f"Arquivos fora dos formatos de texto do pacote: {', '.join(unsupported)}")
    if len(files) > 100 or sum(map(len, files.values())) > 100_000_000:
        raise ValueError("O pacote Gemini excede 100 arquivos ou 100 MB.")
    if len(files["SKILL.md"]) > 10_000_000:
        raise ValueError("SKILL.md excede 10 MB.")


def build_zip(destination, files, prefix):
    expected = {f"{prefix}{name}": content for name, content in files.items()}
    with NamedTemporaryFile(dir=destination.parent, suffix=".zip", delete=False) as temp:
        temporary_path = Path(temp.name)

    try:
        with ZipFile(temporary_path, "w", compression=ZIP_DEFLATED) as archive:
            for name, content in expected.items():
                archive.writestr(name, content)

        with ZipFile(temporary_path) as archive:
            entries = archive.namelist()
            if len(entries) != len(expected) or set(entries) != set(expected):
                raise ValueError(f"Layout inesperado em {destination.name}")
            for name, content in expected.items():
                if archive.read(name) != content:
                    raise ValueError(f"Conteúdo alterado no ZIP: {name}")

        temporary_path.replace(destination)
    finally:
        temporary_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "skills")
    args = parser.parse_args()

    skills = sorted(path for path in (ROOT / "skills").iterdir() if path.is_dir())
    if not skills:
        parser.error("Nenhuma pasta de skill encontrada.")

    web_directories = {
        platform: args.output / platform for platform in ("claude-web", "gemini-apps")
    }
    for directory in web_directories.values():
        directory.mkdir(parents=True, exist_ok=True)

    for skill in skills:
        files = skill_files(skill)
        check_gemini_limits(files)
        for platform, directory in web_directories.items():
            prefix = f"{skill.name}/" if platform == "claude-web" else ""
            destination = directory / f"{skill.name}.zip"
            build_zip(destination, files, prefix)
            print(f"{platform}: {destination.name}")


if __name__ == "__main__":
    main()
