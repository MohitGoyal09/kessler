"""Name normalisation, so the same thing written two ways becomes one graph node."""
from __future__ import annotations

import re

_WS = re.compile(r"\s+")
_KEEP_S = ("ss", "us", "is", "gas", "lens", "harness", "chassis", "series", "apparatus", "bellows", "optics",
           "avionics", "electronics", "thermostatics", "pyrotechnics", "mechanics", "dynamics", "physics")
_COMPONENT_ALIASES = {
    "o ring": "o-ring", "oring": "o-ring", "wiring harness": "wire harness", "cable harness": "wire harness",
    "electrical connector": "connector", "electrical wiring": "wiring", "wire": "wiring",
    "printed circuit board": "circuit board", "pcb": "circuit board", "printed wiring board": "circuit board",
    "circuit card": "circuit board", "circuit card assembly": "circuit board",
    "gse": "ground support equipment", "software": "flight software", "fsw": "flight software",
    "pyrotechnic device": "pyrotechnic", "pyro": "pyrotechnic", "bolt": "fastener", "screw": "fastener",
    "batteries": "battery", "lithium-ion battery": "battery", "li-ion battery": "battery",
}
_MISSION_ALIASES = {
    "shuttle": "Space Shuttle", "space shuttle program": "Space Shuttle", "sts": "Space Shuttle",
    "space shuttle orbiter": "Space Shuttle", "orbiter": "Space Shuttle",
    "iss": "International Space Station", "international space station program": "International Space Station",
    "space station": "International Space Station", "space station freedom": "Space Station Freedom",
    "hst": "Hubble Space Telescope", "hubble": "Hubble Space Telescope",
    "jwst": "James Webb Space Telescope", "webb": "James Webb Space Telescope",
    "mco": "Mars Climate Orbiter", "mpl": "Mars Polar Lander", "constellation program": "Constellation",
    "msl": "Mars Science Laboratory", "curiosity": "Mars Science Laboratory", "mer": "Mars Exploration Rover",
}
_SHUTTLE = re.compile(r"^(sts[- ]?\d|space shuttle (columbia|challenger|atlantis|discovery|endeavour)|"
                      r"(columbia|challenger|atlantis|discovery|endeavour)$|shuttle )", re.I)
_SUFFIX = re.compile(r"\s+(program|programme|project|mission|spacecraft|satellite|observatory mission)$", re.I)


def _singular(word: str) -> str:
    if word.endswith(_KEEP_S) or len(word) <= 3:
        return word
    if word.endswith("ies"):
        return word[:-3] + "y"
    if word.endswith(("ches", "shes", "xes", "sses")):
        return word[:-2]
    return word[:-1] if word.endswith("s") else word


def component_name(raw: str) -> str:
    s = _WS.sub(" ", (raw or "").strip().lower().strip(".,;:()"))
    if not s or len(s) > 40 or any(ch.isdigit() for ch in s):
        return ""
    words = s.split(" ")
    s = " ".join(words[:-1] + [_singular(words[-1])])
    return _COMPONENT_ALIASES.get(s, s)


def mission_name(raw: str) -> str:
    s = _WS.sub(" ", (raw or "").strip())
    if not s or len(s) > 60:
        return ""
    if _SHUTTLE.match(s):
        return "Space Shuttle"
    s = _SUFFIX.sub("", s)
    return _MISSION_ALIASES.get(s.lower(), s)


def kind_of(component: str, known: set[str]) -> str:
    """'check valve' -> 'valve' when 'valve' is itself a component: a cheap IS-A hierarchy."""
    words = component.split(" ")
    for i in range(1, len(words)):
        tail = " ".join(words[i:])
        if tail in known:
            return tail
    return ""


if __name__ == "__main__":
    assert component_name("Wiring Harnesses") == "wire harness"
    assert component_name("O Rings") == "o-ring"
    assert component_name("check valves") == "check valve"
    assert component_name("J3 connector 12") == ""
    assert mission_name("STS-131") == "Space Shuttle"
    assert mission_name("Space Shuttle Columbia") == "Space Shuttle"
    assert mission_name("Constellation Program") == "Constellation"
    assert mission_name("Mars Climate Orbiter") == "Mars Climate Orbiter"
    assert kind_of("check valve", {"valve", "check valve"}) == "valve"
    assert kind_of("valve", {"valve"}) == ""
    print("ok")
