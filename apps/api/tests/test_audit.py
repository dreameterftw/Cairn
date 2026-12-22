from cairn.audit import Event, seal, verify


def chain(n: int = 4) -> list[Event]:
    events: list[Event] = []
    for i in range(n):
        events.append(seal(events[-1] if events else None, "s1", "2026-01-01", "x", {"n": i}))
    return events


def test_intact_chain():
    report = verify(chain())
    assert report.intact and report.events == 4


def test_detects_edit_removal_and_reorder():
    edited = chain()
    edited[1].payload["n"] = 99
    assert verify(edited).broken_at == 2

    events = chain()
    assert verify([events[0], *events[2:]]).broken_at == 2
    assert not verify([events[1], events[0]]).intact


def test_rebuilt_chain_has_a_different_head():
    """Why the printed hash matters: a full rebuild is internally consistent."""
    original, forged = chain(), []
    for e in original:
        payload = {"n": 7} if e.seq == 2 else e.payload
        forged.append(seal(forged[-1] if forged else None, "s1", e.at, e.type, payload))
    assert verify(forged).intact
    assert verify(forged).head != verify(original).head
