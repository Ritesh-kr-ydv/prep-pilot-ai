import asyncio
from dataclasses import dataclass
import re
from urllib.parse import urlparse
import httpx

from app.services.pdf_parser import ExtractedSection

ALLOWED_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx", ".java", ".go", ".rs",
    ".cpp", ".c", ".h", ".cs", ".rb", ".php", ".md", ".txt",
    ".json", ".yaml", ".yml", ".toml", ".sql", ".html", ".css",
}

IGNORED_SEGMENTS = {
    "node_modules", ".git", "dist", "build", ".next", "__pycache__",
    ".venv", "venv", "coverage", ".idea", ".vscode", "target",
}

IGNORED_FILENAMES = {
    "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "poetry.lock",
    "Cargo.lock", "composer.lock",
}

MAX_FILE_BYTES = 100_000


@dataclass
class GitHubRepoTarget:
    owner: str
    repo: str
    branch: str | None = None


def parse_github_url(repo_url: str) -> GitHubRepoTarget:
    """Parse a GitHub repository URL into owner, repo, and optional branch."""
    parsed = urlparse(str(repo_url).strip())
    if parsed.netloc.lower() not in {"github.com", "www.github.com"}:
        raise ValueError("URL must be a github.com repository URL")

    parts = [p for p in parsed.path.strip("/").split("/") if p]
    if len(parts) < 2:
        raise ValueError("GitHub URL must include owner and repository name")

    owner = parts[0]
    repo = re.sub(r"\.git$", "", parts[1])
    branch = None
    if len(parts) >= 4 and parts[2] == "tree":
        branch = "/".join(parts[3:])

    return GitHubRepoTarget(owner=owner, repo=repo, branch=branch)


def should_include_path(path: str, size: int | None = None) -> bool:
    """Return True if a repository file path is relevant code/docs within size limits."""
    if size is not None and size > MAX_FILE_BYTES:
        return False

    parts = path.split("/")
    if any(seg in IGNORED_SEGMENTS for seg in parts[:-1]):
        return False

    filename = parts[-1]
    if filename in IGNORED_FILENAMES:
        return False

    dot_idx = filename.rfind(".")
    if dot_idx == -1:
        return filename.lower() in {"readme", "dockerfile", "makefile"}

    ext = filename[dot_idx:].lower()
    return ext in ALLOWED_EXTENSIONS


async def fetch_github_repo_sections(
    repo_url: str,
    branch: str | None = None,
    max_files: int = 40,
    github_token: str = "",
) -> tuple[str, list[ExtractedSection]]:
    """Fetch filtered code and documentation files from a public GitHub repository."""
    target = parse_github_url(repo_url)
    effective_branch = branch or target.branch

    headers = {"Accept": "application/vnd.github+json", "User-Agent": "prep-companion"}
    if github_token:
        headers["Authorization"] = f"Bearer {github_token}"

    async with httpx.AsyncClient(headers=headers, timeout=20.0) as client:
        if not effective_branch:
            repo_resp = await client.get(f"https://api.github.com/repos/{target.owner}/{target.repo}")
            if repo_resp.status_code == 404:
                raise ValueError(f"Repository '{target.owner}/{target.repo}' not found or private")
            repo_resp.raise_for_status()
            effective_branch = repo_resp.json().get("default_branch", "main")

        tree_resp = await client.get(
            f"https://api.github.com/repos/{target.owner}/{target.repo}/git/trees/{effective_branch}",
            params={"recursive": "1"},
        )
        if tree_resp.status_code == 404:
            raise ValueError(f"Branch '{effective_branch}' not found in '{target.owner}/{target.repo}'")
        tree_resp.raise_for_status()

        tree_items = tree_resp.json().get("tree", [])
        candidate_paths = [
            item["path"]
            for item in tree_items
            if item.get("type") == "blob" and should_include_path(item["path"], item.get("size"))
        ]

        # Prioritize README/docs and source files, capped at max_files
        candidate_paths.sort(key=lambda p: (0 if p.lower().endswith(".md") else 1, p.count("/"), p))
        selected_paths = candidate_paths[:max_files]

        if not selected_paths:
            raise ValueError("No supported code or documentation files found in repository")

        semaphore = asyncio.Semaphore(8)

        async def fetch_raw(path: str) -> ExtractedSection | None:
            raw_url = f"https://raw.githubusercontent.com/{target.owner}/{target.repo}/{effective_branch}/{path}"
            async with semaphore:
                resp = await client.get(raw_url)
                if resp.status_code != 200:
                    return None
                text = resp.text.strip()
                if not text:
                    return None
                return ExtractedSection(text=f"# File: {path}\n\n{text}", location=path)

        results = await asyncio.gather(*(fetch_raw(p) for p in selected_paths))
        sections = [sec for sec in results if sec is not None]

    repo_label = f"{target.owner}/{target.repo}"
    return repo_label, sections
