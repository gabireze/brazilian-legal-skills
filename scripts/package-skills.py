"""Build deterministic individual upload archives for Claude web and Gemini Apps."""

import argparse
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DETERMINISTIC_DATE_TIME = (2026, 1, 1, 0, 0, 0)
LICENSE_FILES = {
    "LICENSE-APACHE-2.0.txt": ROOT / "LICENSE",
    "LICENSE-CC-BY-4.0.txt": ROOT / "LICENSE-docs",
}


def license_notice(has_assets):
    assets_line = (
        "Os modelos de saída em assets/ usam Apache License 2.0.\n"
        if has_assets
        else "Os arquivos técnicos e configurações do repositório usam Apache License 2.0.\n"
    )
    return (
        "Licenças do pacote\n\n"
        "Instruções, guias e checklists usam CC BY 4.0.\n"
        f"{assets_line}"
        "Consulte os textos completos de licença neste pacote.\n\n"
        "Projeto: https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill\n"
    )


def skill_files(skill):
    paths = [skill / "SKILL.md"]
    has_assets = False
    for directory in ("references", "assets"):
        dir_path = skill / directory
        if not dir_path.exists():
            continue
        found = [path for path in sorted(dir_path.rglob("*")) if path.is_file()]
        if directory == "assets" and found:
            has_assets = True
        paths.extend(found)
    files = {path.relative_to(skill).as_posix(): path.read_bytes() for path in paths}
    files.update({name: path.read_bytes() for name, path in LICENSE_FILES.items()})
    files["LICENCAS.txt"] = license_notice(has_assets).encode("utf-8")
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
    expected = {f"{prefix}{name}": content for name, content in sorted(files.items())}
    with NamedTemporaryFile(dir=destination.parent, suffix=".zip", delete=False) as temp:
        temporary_path = Path(temp.name)

    try:
        with ZipFile(temporary_path, "w", compression=ZIP_DEFLATED) as archive:
            for name, content in expected.items():
                info = ZipInfo(filename=name, date_time=DETERMINISTIC_DATE_TIME)
                info.compress_type = ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                archive.writestr(info, content)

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
