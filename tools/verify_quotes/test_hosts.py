"""The official-host allowlist."""

import pytest

from tools.verify_quotes.hosts import is_official_url


@pytest.mark.parametrize(
    "url",
    [
        "https://scholarships.gov.in/fake/page",
        "https://www.scholarships.gov.in/fake/page",
        "https://SCHOLARSHIPS.GOV.IN/fake",
        "http://aicte.gov.in/fake.pdf",
        "https://cets.apsche.ap.gov.in/EAPCET/PDF/fake.pdf",
        "https://itiadmissions.ap.gov.in/iti/",
        "https://polycet.ap.gov.in/DefaultPage.aspx",
        "https://depwd.gov.in/en/udid-scheme/",
    ],
)
def test_listed_hosts_and_their_subdomains_are_official(url: str) -> None:
    assert is_official_url(url)


@pytest.mark.parametrize(
    "url",
    [
        "https://example.com/fake",
        "https://scholarships.gov.in.example.com/fake",
        "https://fakescholarships.gov.in/fake",
        "https://scholarships.gov.in@example.com/fake",
        "https://example.com/scholarships.gov.in",
        "https://apsche.ap.gov.in/fake",
        "https://ap.gov.in/fake",
        "https://cets.apsche.ap.gov.in.example.com/fake",
        "ftp://scholarships.gov.in/fake",
        "file:///scholarships.gov.in/fake",
        "scholarships.gov.in/fake",
        "",
    ],
)
def test_everything_else_is_refused(url: str) -> None:
    assert not is_official_url(url)
