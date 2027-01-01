# Pipeline Lab

[Simulator](https://cicdcplay.vercel.app/#simulation) · [Real builds](https://cicdcplay.vercel.app/#real)

## Run on GitHub without installing anything

1. Fork this public repository with the default branch named main. Open Actions in your fork and enable workflows if prompted.
2. Select Node.js, Python or Android in Real builds. Enter your fork URL. Choose the workflow and use Run workflow on GitHub to establish a baseline.
3. Change the YAML in the playground. Copy it to the matching workflow file in your fork, review it and commit to main. Editing in the playground alone does not trigger a build.
4. Refresh status to read public run metadata. For full logs, open the GitHub run. Sign in to download successful artifacts within three days.
5. Practice debugging by changing the increment from + 1 to + 2 in your fork. Commit the regression, inspect the failed test, and correct it.

| Project | Workflow | Test and build | Artifact |
|---|---|---|---|
| [Cart](labs/node) | [Node](.github/workflows/node.yml) | Node test runner and static HTML build | cart-web |
| [Queue](labs/python) | [Python](.github/workflows/python.yml) | unittest and pip wheel | queue-wheel |
| [Counter](labs/android) | [Android](.github/workflows/android.yml) | Gradle JVM tests, lint and debug assembly | pocket-counter |

Only pushes touching the matching lab or workflow trigger a build automatically. Each job has read-only contents permission, no project secrets and a time limit. Use public practice code only. Never add credentials or run unreviewed commands. The site reads GitHub public metadata without a token, subject to GitHub API limits. The latest run is per workflow on main, not necessarily the draft in your browser.

## Simulator and site maintenance

Simulator mode works offline with local browser storage and modeled commands for five stacks. Opening index.html does not run GitHub jobs. Real builds use separate drafts. The website deploys from main through Vercel. After editing Actions YAML, run node bundle.cjs and commit workflows.js with the workflow to update the examples. The bundled js-yaml parser is distributed under the MIT license in LICENSE.
