from dataclasses import dataclass, field
from time import monotonic

from identity import Identity


@dataclass
class Credential:
    key: str = field(repr=False)
    started: float
    active: float


class Store:
    """Access only on the single worker's event loop."""

    def __init__(self, clock=monotonic):
        self.clock = clock
        self.entries: dict[Identity, Credential] = {}
        self.pending: dict[Identity, object] = {}

    def begin(self, owner):
        ticket = object()
        self.pending[owner] = ticket
        return ticket

    def finish(self, owner, ticket, key=None):
        # Disconnect or a newer replacement supersedes an in-flight check.
        if self.pending.get(owner) is not ticket:
            return False
        del self.pending[owner]
        if key:
            now = self.clock()
            self.entries[owner] = Credential(key, now, now)
        return True

    def remove(self, owner):
        self.pending.pop(owner, None)
        self.entries.pop(owner, None)

    def get(self, owner, *, study_action=False):
        item = self.entries.get(owner)
        if not item:
            return None
        now = self.clock()
        if now - item.active >= 3600 or now - item.started >= 8 * 3600:
            del self.entries[owner]
            return None
        if study_action:
            item.active = now
        return item.key

    def sweep(self):
        for owner in list(self.entries):
            self.get(owner)
