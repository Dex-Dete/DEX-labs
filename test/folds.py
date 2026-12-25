"""Exercise the renderer's pure layout function without PDF or CUPS dependencies."""
import ast
from pathlib import Path

source = Path(__file__).resolve().parents[1] / 'lib/printer/render.py'
tree = ast.parse(source.read_text(encoding='utf8'))
tree.body = [f for f in tree.body if isinstance(f, ast.FunctionDef) and f.name == 'impose']
exec(compile(tree, str(source), 'exec'))

for size in range(1, 401):
    order = list(range(size, 0, -1))
    sides = impose(order, 2, True, True, 2, True)
    assert len(sides) == 4 * ((size + 3) // 4)
    for copy in (sides[:len(sides)//2], sides[len(sides)//2:]):
        read = []
        for start in range(0, len(copy), 60):
            group = copy[start:start+60]
            # Read right fronts and left backs inward, then the other halves outward.
            read.extend(side[1-i%2] for i, side in enumerate(group))
            read.extend(side[1-i%2] for i, side in enumerate(reversed(group)))
        assert read == order + [None] * (-size % 4), size
print('Folded reading order passed for 1–400 pages, two copies each.')
