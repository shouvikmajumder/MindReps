from store import Store


def test_status_does_not_extend_idle_window():
    now = 0
    store = Store(lambda: now)
    store.finish("a", store.begin("a"), "fake")
    now = 3599
    assert store.get("a")
    now = 3600
    assert store.get("a") is None


def test_activity_cannot_extend_absolute_limit():
    now = 0
    store = Store(lambda: now)
    store.finish("a", store.begin("a"), "fake")
    for now in range(1800, 28800, 1800):
        assert store.get("a", study_action=True)
    now = 28800
    store.sweep()
    assert not store.entries


def test_disconnect_during_check():
    store = Store()
    ticket = store.begin("a")
    store.remove("a")
    assert not store.finish("a", ticket, "fake")
    assert store.get("a") is None


def test_newest_verification_wins():
    store = Store()
    store.finish("a", store.begin("a"), "initial")
    first = store.begin("a")
    second = store.begin("a")
    assert store.finish("a", second, "replacement")
    assert not store.finish("a", first, "stale")
    assert store.get("a") == "replacement"
