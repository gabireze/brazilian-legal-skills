"""Build deterministic upload archives for Claude web, Gemini Apps and Agensi."""

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from tempfile import NamedTemporaryFile, TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
DETERMINISTIC_DATE_TIME = (2026, 1, 1, 0, 0, 0)
PLATFORMS = ("claude-web", "gemini-apps", "agensi")
AGENSI_ZIP_LIMIT = 50_000_000
LICENSE_FILES = {
    "LICENSE-APACHE-2.0.txt": ROOT / "LICENSE",
    "LICENSE-CC-BY-4.0.txt": ROOT / "LICENSE-docs",
}
AGENSI_PACK_README = (
    "# Brazilian Legal Skills\n\n"
    "Seis Agent Skills em português para direito do consumidor, privacidade e conformidade de produtos digitais no Brasil.\n"
)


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
        "Projeto: https://github.com/gabireze/brazilian-legal-skills\n"
    )


def skill_files(skill):
    if skill.is_symlink() or (hasattr(skill, "is_junction") and skill.is_junction()):
        raise ValueError(f"Symlink não permitido: {skill}")
    paths = []
    for path in sorted(skill.rglob("*")):
        if path.is_symlink() or (hasattr(path, "is_junction") and path.is_junction()):
            raise ValueError(f"Symlink ou junção não permitida: {path}")
        parts = path.relative_to(skill).parts
        if any(not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9_.-]*", part) or part.endswith(".")
               or re.fullmatch(r"(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\..*)?", part, re.I)
               for part in parts):
            raise ValueError(f"Nome de recurso incompatível com os clientes: {path}")
        if path.is_dir() and parts[0] in {"references", "assets", "agents"}:
            continue
        if not path.is_file() or path.suffix.lower() not in {".md", ".txt", ".json", ".yaml", ".yml"}:
            raise ValueError(f"Entrada inesperada: {path}")
        if parts == ("agents", "openai.yaml"):
            continue
        if parts != ("SKILL.md",) and (len(parts) < 2 or parts[0] not in {"references", "assets"}):
            raise ValueError(f"Entrada inesperada: {path}")
        paths.append(path)
    files = {path.relative_to(skill).as_posix(): path.read_bytes() for path in paths}
    if len({name.casefold() for name in files}) != len(files):
        raise ValueError(f"Nomes de recursos conflitantes: {skill}")
    if "SKILL.md" not in files:
        raise ValueError(f"SKILL.md ausente: {skill}")
    files.update({name: path.read_bytes() for name, path in LICENSE_FILES.items()})
    files["LICENCAS.txt"] = license_notice(any(name.startswith("assets/") for name in files)).encode("utf-8")
    return files


def check_gemini_limits(files):
    # Estes pacotes contêm apenas instruções, referências de texto, modelos e licenças.
    supported_extensions = {".md", ".txt", ".json"}
    unsupported = [name for name in files if Path(name).suffix.lower() not in supported_extensions]
    if unsupported:
        raise ValueError(f"Arquivos fora dos formatos de texto do pacote: {', '.join(unsupported)}")
    if len(files) > 100 or sum(map(len, files.values())) > 100_000_000:
        raise ValueError("O pacote Gemini excede 100 arquivos ou 100 MB.")
    if len(files["SKILL.md"]) > 10_000_000:
        raise ValueError("SKILL.md excede 10 MB.")


def build_zip(destination, files, prefix, platform, validate_links):
    expected = {f"{prefix}{name}": content for name, content in sorted(files.items())}
    if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", destination.stem):
        raise ValueError(f"Identificador de skill inválido: {destination.stem}")
    with NamedTemporaryFile(dir=destination.parent, suffix=".zip", delete=False) as temp:
        temporary_path = Path(temp.name)

    try:
        if platform == "agensi" and len(files) > 201:
            raise ValueError("O pacote excede os 200 arquivos de apoio entregues ao agente Agensi.")
        if platform == "agensi" and sum(len(content.decode("utf-8")) for content in files.values()) > 6_000_000:
            raise ValueError("O pacote excede os 6 milhões de caracteres entregues ao agente Agensi.")
        with ZipFile(temporary_path, "w", compression=ZIP_DEFLATED) as archive:
            for name, content in expected.items():
                info = ZipInfo(filename=name, date_time=DETERMINISTIC_DATE_TIME)
                info.compress_type = ZIP_DEFLATED
                info.external_attr = 0o644 << 16
                archive.writestr(info, content)

        if platform == "agensi" and temporary_path.stat().st_size >= AGENSI_ZIP_LIMIT:
            raise ValueError("O ZIP Agensi deve ter menos de 50 MB.")
        with ZipFile(temporary_path) as archive:
            entries = archive.namelist()
            if len(entries) != len(expected) or set(entries) != set(expected):
                raise ValueError(f"Layout inesperado em {destination.name}")
            for name, content in expected.items():
                if archive.read(name) != content:
                    raise ValueError(f"Conteúdo alterado no ZIP: {name}")

            if validate_links:
                with TemporaryDirectory() as extracted:
                    archive.extractall(extracted)
                    subprocess.run(
                        ["node", str(ROOT / "scripts" / "validate-skills.mjs"),
                         "--package", str(Path(extracted) / prefix)],
                        check=True,
                    )

        manifest = {
            "archive": destination.name,
            "sha256": hashlib.sha256(temporary_path.read_bytes()).hexdigest(),
            "files": [
                {"path": name, "bytes": len(content), "sha256": hashlib.sha256(content).hexdigest()}
                for name, content in expected.items()
            ],
        }
        with NamedTemporaryFile(dir=destination.parent, suffix=".json", delete=False) as temp:
            manifest_path = Path(temp.name)
        try:
            manifest_path.write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n",
            )
            temporary_path.replace(destination)
            manifest_path.replace(destination.with_suffix(".manifest.json"))
        finally:
            manifest_path.unlink(missing_ok=True)
    finally:
        temporary_path.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist" / "skills")
    distribution = parser.add_mutually_exclusive_group()
    distribution.add_argument("--target", choices=PLATFORMS, action="append")
    distribution.add_argument("--agensi-pack", action="store_true", help="ZIP com o pacote completo para a Agensi")
    parser.add_argument("--skill", action="append", help="ID de uma skill; pode repetir")
    args = parser.parse_args()

    skills = sorted(path for path in (ROOT / "skills").iterdir() if path.is_dir())
    if not skills:
        parser.error("Nenhuma pasta de skill encontrada.")

    if args.skill:
        if args.agensi_pack:
            parser.error("--agensi-pack inclui todas as skills e não aceita --skill.")
        unknown = set(args.skill) - {skill.name for skill in skills}
        if unknown:
            parser.error(f"Skill desconhecida: {', '.join(sorted(unknown))}")
        skills = [skill for skill in skills if skill.name in args.skill]
    if args.agensi_pack:
        directory = args.output / "agensi"
        directory.mkdir(parents=True, exist_ok=True)
        destination = directory / "brazilian-legal-skills-agensi-pack.zip"
        files = {"README.md": AGENSI_PACK_README.encode("utf-8")}
        for skill in skills:
            files.update({f"skills/{skill.name}/{name}": content for name, content in skill_files(skill).items()})
        build_zip(destination, files, "", "agensi", validate_links=False)
        print(f"agensi: {destination.name}")
        return
    platforms = dict.fromkeys(args.target or PLATFORMS[:2])
    web_directories = {platform: args.output / platform for platform in platforms}
    for directory in web_directories.values():
        directory.mkdir(parents=True, exist_ok=True)

    for skill in skills:
        files = skill_files(skill)
        if "gemini-apps" in platforms:
            check_gemini_limits(files)
        for index, (platform, directory) in enumerate(web_directories.items()):
            prefix = f"{skill.name}/" if platform == "claude-web" else ""
            destination = directory / f"{skill.name}.zip"
            build_zip(destination, files, prefix, platform, validate_links=index == 0)
            print(f"{platform}: {destination.name}")


if __name__ == "__main__":
    main()
