import pytest
from app.services.github_fetcher import parse_github_url, should_include_path


def test_parse_github_url_standard_and_branch():
    target = parse_github_url("https://github.com/tiangolo/fastapi")
    assert target.owner == "tiangolo"
    assert target.repo == "fastapi"
    assert target.branch is None

    branched = parse_github_url("https://github.com/tiangolo/fastapi/tree/feature/test")
    assert branched.owner == "tiangolo"
    assert branched.repo == "fastapi"
    assert branched.branch == "feature/test"


def test_parse_github_url_rejects_non_github():
    with pytest.raises(ValueError, match="github.com"):
        parse_github_url("https://gitlab.com/user/repo")


def test_should_include_path_filters_noise():
    assert should_include_path("src/app/main.py", 1500) is True
    assert should_include_path("README.md", 500) is True
    assert should_include_path("node_modules/react/index.js", 500) is False
    assert should_include_path("package-lock.json", 500) is False
    assert should_include_path("assets/logo.png", 500) is False
    assert should_include_path("src/huge.py", 200_000) is False
