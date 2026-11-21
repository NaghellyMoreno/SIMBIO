"""Extrae requisitos SIMBIO y sus referencias sin cargar el documento entero."""
import argparse
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
STORIES = Path("doc/contexto-app-historias-de-usuario.md")
DECISIONS = Path("doc/decisiones/04-software-firmware-y-datos.md")
STORY = re.compile(r"^\*\*(HU-\d{3})\b")
ROW = re.compile(r"^\|\s*(RNF-\d{3}|S\d+)\s*\|")
HEADING = re.compile(r"^#{1,6}\s")


def entries():
    result = {}
    for path in (STORIES, DECISIONS):
        lines = (ROOT / path).read_text(encoding="utf-8").splitlines()
        for index, line in enumerate(lines):
            story = STORY.match(line)
            row = ROW.match(line)
            match = story or row
            if not match:
                continue
            end = index + 1
            if story:
                while end < len(lines) and not (
                    STORY.match(lines[end]) or HEADING.match(lines[end])
                    or lines[end].strip() == "---"
                ):
                    end += 1
            key = match[1]
            if key in result:
                raise ValueError(f"ID duplicado: {key}")
            result[key] = (path, index + 1, "\n".join(lines[index:end]).rstrip())
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="+", help="Ejemplo: HU-001 RNF-003 S5")
    parser.add_argument("--validar", action="store_true",
                        help="Confirma que los IDs existen sin imprimir su contenido.")
    args = parser.parse_args()
    try:
        index = entries()
    except (OSError, ValueError) as error:
        parser.exit(1, f"{error}\n")
    ids = list(dict.fromkeys(value.upper() for value in args.ids))
    missing = [key for key in ids if key not in index]
    if missing:
        parser.error("IDs desconocidos: " + ", ".join(missing))
    if args.validar:
        print(f"{len(ids)} referencias válidas.")
        return
    for key in ids:
        path, line, excerpt = index[key]
        print(f"{path}:{line}\n{excerpt}\n")


if __name__ == "__main__":
    main()
