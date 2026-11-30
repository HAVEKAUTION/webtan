# Board geometry and maps

## Hex coordinates
- **Pointy-top** hexes, **axial** coordinates `(q, r)`, with implied `s = -q - r`.
- Neighbour directions in fixed clockwise order starting East:
  `E(+1,0), SE(0,+1), SW(-1,+1), W(-1,0), NW(0,-1), NE(+1,-1)`. Indices 0..5.
- Pixel centre (size = circumradius): `x = size * √3 * (q + r/2)`, `y = size * 3/2 * r` (render only, never for logic).

## Exact topology without floating point

Every corner of a hex is shared by exactly three hexes (counting off-board ocean hexes). Every side is shared by two.
So we identify topology by hex coordinates alone:

- **Vertex key** = the three hex coords meeting at that corner, sorted, joined. For hex `H` the corner between
  directions `i` and `i+1 (mod 6)` is `{H, H+dir[i], H+dir[(i+1)%6]}`.
- **Edge key** = the two hex coords sharing that side, sorted. For hex `H` and direction `i`: `{H, H+dir[i]}`.

`buildTopology(landHexes)`:
1. For each land hex, generate its 6 vertex keys and 6 edge keys; dedupe via a Map → assign dense integer ids
   in deterministic order (sort keys) so ids are stable across runs.
2. Store:
   - `hexVertices[hexId] -> VertexId[6]`, `hexEdges[hexId] -> EdgeId[6]`
   - `vertexHexes[v] -> HexId[]` (land only), `vertexEdges[v] -> EdgeId[]` (2–3), `vertexNeighbors[v] -> VertexId[]`
   - `edgeVertices[e] -> [VertexId, VertexId]`, `edgeHexes[e] -> HexId[]` (land only, 1–2)
   - `edgeIsCoastal[e]` = exactly one adjacent land hex
3. Only vertices/edges touching ≥1 land hex exist. That's automatically true because we only generate from land hexes.

This works for **any** map shape (custom maps, islands, holes) with no special cases. The engine uses integer ids
only; coordinates are for map files and rendering.

Tests: classic board must produce 54 vertices, 72 edges, 30 coastal edges; every vertex has 2–3 edges; every edge
has 2 distinct vertices; adjacency is symmetric.

## Map definition format (JSON)

```jsonc
{
  "id": "classic-4p",
  "name": "Classic",
  "hexes": [
    { "q": 0, "r": -2, "terrain": "mountains", "number": 10 },
    { "q": 0, "r": 0,  "terrain": "desert" }
    // ...
  ],
  "ports": [
    // a port sits on the coastal side of a land hex: hex coord + direction index toward the sea
    { "q": 0, "r": -2, "dir": 5, "type": "any" },        // 3:1
    { "q": 2, "r": -2, "dir": 0, "type": "wool" }        // 2:1
  ],
  "robber": { "q": 0, "r": 0 }   // optional; default = first desert
}
```

Fields may be omitted to request generation: `terrain: "random"`, `number: "random"`, port `type: "random"`.

### Validation (`validateMap`)
- Coordinates unique; terrains/numbers/port types valid; every non-desert land hex has a number after generation.
- Ports on coastal edges only, no two ports sharing a vertex.
- Board connected (warn, not error, so island maps stay possible later).

## Generators

All take the game RNG so they're reproducible from the seed.

1. **classic**: the standard beginner-friendly fixed layout of terrains, numbers and ports. Write our own fixed
   arrangement; it doesn't need to match any printed layout exactly.
2. **randomConstrained** (default):
   - shuffle terrains onto the standard 19-hex shape (radius 2);
   - place numbers so that: no two red numbers (6/8) are adjacent; no identical numbers adjacent; desert gets none;
   - balance check: no single resource's total pips deviate wildly (e.g. each resource's pip share within a
     configurable band); reject and resample (cap attempts, then relax constraints in order, deterministically);
   - shuffle port types onto the 9 standard port positions.
3. **classicSpiral**: random terrain, numbers laid in the traditional spiral sequence from a random corner, skipping
   the desert.
4. **fullyRandom**: no constraints (for chaos modes later).

Generator output is a complete `MapDef`. The `GameLog` stores the *resolved* map, so replays never re-run generation.

## Longest road algorithm
For each player: build the subgraph of their road edges, then DFS from every endpoint vertex (degree 1) and also
from every vertex (to handle loops), tracking used edges. Don't continue through a vertex with an opponent building
(you may *end* at it, since the edge itself still counts). The max over all searches is the length. Max 15 edges per
player, so brute force is fine. Property test: length never exceeds the road count; adding a road never decreases
length; an opponent settlement never increases it.
