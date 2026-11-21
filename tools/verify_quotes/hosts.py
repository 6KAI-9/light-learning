"""Hosts we accept as official sources (ROADMAP §8.1). A subdomain of a listed host also counts."""

from urllib.parse import urlsplit

OFFICIAL_HOSTS = (
    "scholarships.gov.in",  # National Scholarship Portal
    "education.gov.in",  # Ministry of Education
    "aicte.gov.in",  # AICTE
    "aicte-india.org",  # AICTE
    "apprenticeshipindia.gov.in",  # National Apprenticeship Promotion Scheme
    "msde.gov.in",  # Ministry of Skill Development and Entrepreneurship
    "dgt.gov.in",  # Directorate General of Training
    "ncvtmis.gov.in",  # National Council for Vocational Training
    "skillindiadigital.gov.in",  # Skill India Digital Hub
    "pminternship.mca.gov.in",  # PM Internship Scheme
    "sbtet.ap.gov.in",  # AP State Board of Technical Education and Training
    "polycetap.nic.in",  # AP POLYCET
    "iti.ap.gov.in",  # AP ITI admissions
    "jnanabhumi.ap.gov.in",  # AP scholarships
    "cets.apsche.ap.gov.in",  # AP Council of Higher Education CETs (EAPCET, ECET)
    "itiadmissions.ap.gov.in",  # AP ITI admissions
    "polycet.ap.gov.in",  # AP POLYCET
    "diksha.gov.in",  # DIKSHA
    "swayam.gov.in",  # SWAYAM
    "depwd.gov.in",  # Department of Empowerment of Persons with Disabilities (UDID)
)


def is_official_url(url: str) -> bool:
    """True for an http(s) URL whose host is on the allowlist or under a listed host."""
    try:
        parts = urlsplit(url.strip())
        host = (parts.hostname or "").lower().rstrip(".")
    except ValueError:
        return False
    if parts.scheme not in ("http", "https"):
        return False
    return any(host == known or host.endswith(f".{known}") for known in OFFICIAL_HOSTS)
