import yaml
from pathlib import Path


def load_context(path: str = "context.yaml") -> dict:
    p = Path(path)
    if not p.exists():
        raise FileNotFoundError(
            "context.yaml not found. Copy context.template.yaml to context.yaml and fill in your details."
        )
    with open(p) as f:
        return yaml.safe_load(f)
