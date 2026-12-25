"""tools/research/nbody.py — how long the stages of the n-body project take.

Times the project's own functions, nothing is copied: moving and drawing the
10,000 dots of stage 4, then one step of stage 5 (a full force evaluation) at
doubling numbers of bodies. Each is repeated for a second and the middle one is
taken. pygame draws into memory, so no window opens. Prints one JSON line.

  python nbody.py ~/coding/progwaa/nbody
"""
import importlib.util, json, os, platform, statistics, sys, time

os.environ["SDL_VIDEODRIVER"] = "dummy"
sys.dont_write_bytecode = True
import numpy as np
import pygame

stages = os.path.join(os.path.expanduser(sys.argv[1]), "prototype", "stages")


def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(stages, name + ".py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def middle(f):  # in ms
    f(), f()
    took, begin = [], time.perf_counter()
    while time.perf_counter() - begin < 1 or len(took) < 5:
        t0 = time.perf_counter()
        f()
        took.append(time.perf_counter() - t0)
    return round(1000 * statistics.median(took), 4)


stage4, stage5 = load("stage4_n_moving"), load("stage5_nbody")
pygame.init()
screen = pygame.display.set_mode((stage4.WIDTH, stage4.HEIGHT))


def draw(pos):  # what the loop in main() does for each frame
    screen.fill((0, 0, 0))
    for sx, sy in stage4.world_to_screen(pos):
        pygame.draw.circle(screen, (255, 255, 255), (int(sx), int(sy)), 1)
    pygame.display.flip()


out = {"python": platform.python_version(), "numpy": np.__version__}
out["move_10000"] = middle(lambda: stage4.step(stage4.pos, stage4.vel, stage4.DT))
out["draw_10000"] = middle(lambda: draw(stage4.pos))
rng = np.random.default_rng(42)
for n in (100, 200, 400, 800, 1600):
    pos, vel, mass = rng.uniform(-20, 20, (n, 3)), rng.uniform(-1, 1, (n, 3)), rng.uniform(0.5, 1.5, (n,))
    acc = stage5.accelerations(pos, mass)
    out[f"gravity_{n}"] = middle(lambda: stage5.step(pos, vel, mass, acc, stage5.DT))
print(json.dumps(out))
