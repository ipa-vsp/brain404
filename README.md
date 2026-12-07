# Brain404

[Open the day-to-day engineering guide](https://ipa-vsp.github.io/brain404/) or browse the [Markdown guides](docs/index.md). The [project checklist](implementation.md) tracks additions.

## Preview locally

From the repository root, with Python 3 and `venv` installed:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/mkdocs serve --strict
```

Open [the local preview](http://127.0.0.1:8000/). To run the same site check as CI:

```bash
.venv/bin/mkdocs build --strict
```

The [Pages workflow](.github/workflows/pages.yml) builds on pull requests and deploys after a successful build on `main`. In **Settings → Pages**, set the source to **GitHub Actions**.
