"""Measure externally hosted Midway review rooms with one HTTPS connection per seat."""
import argparse
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPSConnection
import json
import math
from time import monotonic, sleep
from urllib.parse import urlsplit
from urllib.request import getproxies, proxy_bypass
from uuid import uuid4


class Client:
    def __init__(self, host):
        proxy = urlsplit(getproxies().get("https", ""))
        if proxy.hostname and not proxy_bypass(host):
            self.connection = HTTPSConnection(proxy.hostname, proxy.port, timeout=25)
            self.connection.set_tunnel(host, 443)
        else:
            self.connection = HTTPSConnection(host, timeout=25)

    def post(self, api, **message):
        self.connection.request("POST", "/api/" + api, json.dumps(message),
                                {"Content-Type": "application/json"})
        response = self.connection.getresponse()
        body = response.read()
        if response.status >= 300:
            # Preserve attribution evidence without logging room tokens or arbitrary bodies.
            names = ("Server", "Via", "Retry-After", "X-Railway-Request-Id",
                     "X-RateLimit-Limit", "X-RateLimit-Remaining", "Content-Type")
            headers = {name: response.getheader(name) for name in names
                       if response.getheader(name) is not None}
            raise RuntimeError(f"{message['action']} on /api/{api} returned HTTP "
                               f"{response.status}, response headers {headers!r}")
        return json.loads(body)


def run(host, game):
    teacher = Client(host)
    students = [Client(host) for _ in range(30)]
    try:
        room = teacher.post("multiplayer", action="create", game="midway-mayhem",
                            bank="demo", teams=4, rounds=1, reviewGame=game)
        code = room["state"]["code"]

        def join(index):
            return students[index].post("multiplayer", action="join", code=code,
                                        name=f"Runner{index}", characterId="fox", joinId=str(uuid4()))

        with ThreadPoolExecutor(8) as pool:
            seats = list(pool.map(join, range(len(students))))
        teacher.post("multiplayer", action="start", code=code, token=room["token"])
        state = teacher.post("mayhem", action="state", code=code, token=room["token"])["state"]
        actors = "boats" if game == "bumper-boats" else "magnets"
        ids = [s["state"]["player"]["miniPlayerId"] for s in seats]
        assert len(set(ids)) == 30 and set(ids) == {p["id"] for p in state["minigame"][actors]}

        def steer(index):
            timings = []
            for seq in range(1, 9):
                start = monotonic()
                frame = students[index].post("mayhem", code=code, token=seats[index]["token"],
                    action="mini-input", phase="mini", since=state["since"], compactMini=True,
                    packet=dict(seq=seq, x=1 if seq == 1 else -1, y=0, lease=True,
                                boost=True, attract=True))
                timings.append((monotonic() - start) * 1000)
                actor = next(p for p in frame["state"]["minigame"][actors] if p["id"] == ids[index])
                assert actor["seq"] == seq
            return timings

        with ThreadPoolExecutor(30) as pool:
            times = sorted(t for batch in pool.map(steer, range(len(students))) for t in batch)
        print(game, len(times), "acknowledgments, p50/p95/p99 ms",
              [round(times[math.ceil(len(times)*p)-1]) for p in (.5, .95, .99)], flush=True)
        for _ in range(35):
            final = teacher.post("mayhem", action="state", code=code, token=room["token"])["state"]
            if final["phase"] == "finished":
                break
            sleep(2)
        assert final["phase"] == "finished"

        def read(index):
            return students[index].post("mayhem", action="state", code=code,
                                        token=seats[index]["token"])["state"]

        scores = [team["score"] for team in state["teams"]]
        with ThreadPoolExecutor(8) as pool:
            for view in pool.map(read, range(len(students))):
                assert view["phase"] == "finished" and view["teams"] == final["teams"]
                scores[view["player"]["team"]] += view["player"]["lastAward"]
        assert scores == [team["score"] for team in final["teams"]]
        print("All 30 students agree with teacher standings", scores)
    finally:
        for client in [teacher, *students]:
            client.connection.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("game", choices=["magnet-mayhem", "bumper-boats"])
    args = parser.parse_args()
    run("flagship-scale-40-review-review.up.railway.app", args.game)
