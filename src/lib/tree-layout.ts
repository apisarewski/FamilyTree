import type { Family, Union } from "@/lib/family";

export const CARD_WIDTH = 184;
export const CARD_HEIGHT = 56;
const STEP = CARD_HEIGHT + 8;
const UNIT_GAP = 28;
const FAMILY_GAP = 72;
const TOP = 56;
const BAND_PAD = 16;
const MIN_GUTTER = 88;
const TRUNK_OFFSET = 52;
const LANE = 14;
const RADIUS = 8;

export interface UnionShape {
  union: Union;
  x: number;
  y: number;
  width: number;
  height: number;
  bar: { top: number; bottom: number } | null;
  anchor: number;
  paths: string[];
}

export interface TreeLayout {
  cards: { id: string; x: number; y: number }[];
  bands: { x: number; width: number; height: number; label: string }[];
  unions: UnionShape[];
}

function connect(ids: Iterable<string>, neighbours: (id: string) => Iterable<string>): string[][] {
  const seen = new Set<string>();
  const groups: string[][] = [];
  for (const start of ids) {
    if (seen.has(start)) continue;
    seen.add(start);
    const group = [start];
    for (let i = 0; i < group.length; i++) {
      for (const n of neighbours(group[i])) {
        if (!seen.has(n)) {
          seen.add(n);
          group.push(n);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

/**
 * Colonne de chaque personne. Les partenaires partagent une colonne et les parents
 * précèdent toujours leurs enfants, au plus près d'eux.
 */
export function computeGenerations(family: Family, ids: string[]): Map<string, number> {
  const visible = new Set(ids);
  const parents = (id: string) => (family.parentsOf.get(id) ?? []).filter((p) => visible.has(p));

  const attempt = (groups: string[][]): Map<string, number> | null => {
    const groupOf = new Map<string, number>();
    groups.forEach((g, i) => g.forEach((id) => groupOf.set(id, i)));
    const children = groups.map(() => new Set<number>());
    const waiting = groups.map(() => 0);
    for (const id of ids) {
      for (const p of parents(id)) {
        const from = groupOf.get(p)!;
        const to = groupOf.get(id)!;
        if (from === to) return null;
        if (!children[from].has(to)) {
          children[from].add(to);
          waiting[to]++;
        }
      }
    }
    const level = groups.map(() => 0);
    const order = groups.map((_, i) => i).filter((i) => waiting[i] === 0);
    for (let i = 0; i < order.length; i++) {
      for (const c of children[order[i]]) {
        level[c] = Math.max(level[c], level[order[i]] + 1);
        if (--waiting[c] === 0) order.push(c);
      }
    }
    if (order.length < groups.length) return null;
    for (const i of order.reverse()) {
      if (children[i].size) level[i] = Math.min(...[...children[i]].map((c) => level[c])) - 1;
    }
    const min = level.reduce((a, b) => Math.min(a, b), Infinity);
    return new Map(ids.map((id) => [id, level[groupOf.get(id)!] - min]));
  };

  const partners = (id: string) =>
    (family.unionsOf.get(id) ?? []).flatMap((u) => u.parentIds).filter((x) => visible.has(x));

  return (
    attempt(connect(ids, partners)) ??
    // Union entre générations différentes : on ne garde que l'ordre parent, enfant.
    attempt(ids.map((id) => [id])) ??
    new Map(ids.map((id) => [id, 0]))
  );
}

interface Unit {
  gen: number;
  members: string[];
  y: number;
}

function orderPartners(group: string[], partners: (id: string) => string[]): string[] {
  const hub = group.reduce((a, b) => (partners(b).length > partners(a).length ? b : a));
  const line = [hub];
  const side = new Map<string, "top" | "bottom">();
  const queue = [hub];
  const seen = new Set([hub]);
  while (queue.length) {
    const id = queue.shift()!;
    partners(id).forEach((p, i) => {
      if (seen.has(p)) return;
      seen.add(p);
      const s = side.get(id) ?? (i % 2 === 0 && partners(id).length > 1 ? "top" : "bottom");
      side.set(p, s);
      if (s === "top") line.unshift(p);
      else line.push(p);
      queue.push(p);
    });
  }
  return line;
}

const height = (u: Unit) => u.members.length * STEP - (STEP - CARD_HEIGHT);

/** Positions les plus proches des valeurs souhaitées, sans chevauchement et sans changer l'ordre. */
function settle(column: Unit[], wanted: number[]) {
  const blocks: { sum: number; count: number }[] = [];
  const offsets: number[] = [];
  let offset = 0;
  column.forEach((u, i) => {
    offsets.push(offset);
    blocks.push({ sum: wanted[i] - offset, count: 1 });
    offset += height(u) + UNIT_GAP;
    while (blocks.length > 1) {
      const last = blocks[blocks.length - 1];
      const prev = blocks[blocks.length - 2];
      if (prev.sum / prev.count <= last.sum / last.count) break;
      blocks.pop();
      prev.sum += last.sum;
      prev.count += last.count;
    }
  });
  let i = 0;
  for (const b of blocks) {
    for (let k = 0; k < b.count; k++, i++) column[i].y = b.sum / b.count + offsets[i];
  }
}

function layoutFamily(family: Family, ids: string[]) {
  const visible = new Set(ids);
  const gens = computeGenerations(family, ids);
  const partners = (id: string) => [
    ...new Set(
      (family.unionsOf.get(id) ?? [])
        .flatMap((u) => u.parentIds)
        .filter((x) => x !== id && visible.has(x) && gens.get(x) === gens.get(id))
    ),
  ];

  const unitOf = new Map<string, Unit>();
  const units = connect(ids, partners).map((group) => {
    const unit: Unit = { gen: gens.get(group[0])!, members: orderPartners(group, partners), y: 0 };
    group.forEach((id) => unitOf.set(id, unit));
    return unit;
  });

  const unions = family.unions.filter((u) => u.parentIds.every((p) => visible.has(p)));
  const kidsOf = new Map(unions.map((u) => [u.id, u.childIds.filter((c) => visible.has(c))]));
  const mid = (id: string) => {
    const unit = unitOf.get(id)!;
    return unit.y + unit.members.indexOf(id) * STEP + CARD_HEIGHT / 2;
  };
  const anchor = (u: Union) => {
    const gen = Math.max(...u.parentIds.map((p) => gens.get(p)!));
    const mids = u.parentIds.filter((p) => gens.get(p) === gen).map(mid);
    return mids.reduce((a, b) => a + b, 0) / mids.length;
  };

  const columns: Unit[][] = Array.from({ length: Math.max(...gens.values()) + 1 }, () => []);
  const placed = new Set<Unit>();
  const visit = (unit: Unit) => {
    if (placed.has(unit)) return;
    placed.add(unit);
    columns[unit.gen].push(unit);
    const seen = new Set<string>();
    for (const m of unit.members) {
      for (const u of family.unionsOf.get(m) ?? []) {
        if (seen.has(u.id)) continue;
        seen.add(u.id);
        for (const c of kidsOf.get(u.id) ?? []) visit(unitOf.get(c)!);
      }
    }
  };
  [...units].sort((a, b) => a.gen - b.gen).forEach(visit);

  const pack = () => {
    for (const col of columns) {
      let y = 0;
      for (const u of col) {
        u.y = y;
        y += height(u) + UNIT_GAP;
      }
    }
  };

  const pulls = (unit: Unit, up: boolean, down: boolean): number[] => {
    const tops: number[] = [];
    unit.members.forEach((m, i) => {
      const own = i * STEP + CARD_HEIGHT / 2;
      const birth = family.birthUnionOf.get(m);
      if (up && birth && kidsOf.has(birth.id)) tops.push(anchor(birth) - own);
    });
    if (down) {
      for (const u of unions) {
        const kids = kidsOf.get(u.id)!;
        if (!kids.length || !u.parentIds.some((p) => unitOf.get(p) === unit)) continue;
        const ys = kids.map(mid);
        tops.push((Math.min(...ys) + Math.max(...ys)) / 2 - (anchor(u) - unit.y));
      }
    }
    return tops;
  };
  const mean = (xs: number[], fallback: number) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : fallback;

  const segments = unions.flatMap((u) =>
    kidsOf.get(u.id)!.map((c) => ({ u, c, from: Math.max(...u.parentIds.map((p) => gens.get(p)!)) }))
  );
  const crossings = () => {
    const byGen = new Map<number, { a: number; b: number }[]>();
    for (const s of segments) {
      byGen.set(s.from, [...(byGen.get(s.from) ?? []), { a: anchor(s.u), b: mid(s.c) }]);
    }
    let n = 0;
    for (const list of byGen.values()) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if ((list[i].a - list[j].a) * (list[i].b - list[j].b) < 0) n++;
        }
      }
    }
    return n;
  };

  const relax = (rounds: number) => {
    for (let r = 0; r < rounds; r++) {
      const order = r % 2 ? columns : [...columns].reverse();
      for (const col of order) settle(col, col.map((u) => mean(pulls(u, true, true), u.y)));
    }
  };
  const turn = (unit: Unit) => {
    const linked = unit.members.flatMap((m, i) => {
      const birth = family.birthUnionOf.get(m);
      return birth && kidsOf.has(birth.id) ? [{ i, y: anchor(birth) }] : [];
    });
    if (linked.length > 1 && linked[0].y > linked[linked.length - 1].y) unit.members.reverse();
  };

  pack();
  relax(8);
  const snapshot = () => ({ cols: columns.map((c) => [...c]), members: units.map((u) => [...u.members]) });
  let best = snapshot();
  let bestCount = crossings();
  for (let round = 0; round < 8 && bestCount > 0; round++) {
    const down = round % 2 === 0;
    for (const col of down ? columns : [...columns].reverse()) {
      if (down) col.forEach(turn);
      const key = new Map(col.map((u) => [u, mean(pulls(u, down, !down), u.y)]));
      col.sort((a, b) => key.get(a)! - key.get(b)!);
      settle(col, col.map((u) => key.get(u)!));
    }
    relax(4);
    const count = crossings();
    if (count < bestCount) {
      bestCount = count;
      best = snapshot();
    }
  }
  best.cols.forEach((c, i) => (columns[i] = c));
  units.forEach((u, i) => (u.members = best.members[i]));
  const stretch = () => {
    let total = 0;
    for (const u of unions) {
      const ys = kidsOf.get(u.id)!.map(mid);
      if (ys.length) total += Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - anchor(u));
    }
    return total;
  };

  pack();
  relax(60);
  const relaxed = { ys: units.map((u) => u.y), cols: columns.map((c) => [...c]), stretch: stretch() };

  // Autre candidat : chaque descendance forme un bloc compact, centré sur ses parents.
  const rank = new Map(columns.flatMap((c) => c.map((u, i) => [u, i] as const)));
  const owned = new Map<Unit, Unit[]>();
  const claimed = new Set<Unit>();
  const own = (unit: Unit) => {
    if (owned.has(unit)) return;
    const kids = new Set<Unit>();
    for (const u of unions) {
      if (!u.parentIds.some((p) => unitOf.get(p) === unit)) continue;
      for (const c of kidsOf.get(u.id)!) {
        const kid = unitOf.get(c)!;
        if (kid !== unit && !claimed.has(kid)) kids.add(kid);
      }
    }
    kids.forEach((k) => claimed.add(k));
    const list = [...kids].sort((a, b) => a.gen - b.gen || rank.get(a)! - rank.get(b)!);
    owned.set(unit, list);
    list.forEach(own);
  };
  const roots = [...units].sort((a, b) => a.gen - b.gen || rank.get(a)! - rank.get(b)!);
  roots.forEach(own);

  type Block = { units: Unit[]; edges: Map<number, { top: number; bottom: number }> };
  const extend = (block: Block, unit: Unit) => {
    const edge = block.edges.get(unit.gen);
    const [top, bottom] = [unit.y, unit.y + height(unit)];
    block.edges.set(unit.gen, {
      top: edge ? Math.min(edge.top, top) : top,
      bottom: edge ? Math.max(edge.bottom, bottom) : bottom,
    });
    block.units.push(unit);
  };
  const append = (block: Block, other: Block) => {
    let shift = block.units.length ? -Infinity : 0;
    for (const [gen, edge] of other.edges) {
      const above = block.edges.get(gen);
      if (above) shift = Math.max(shift, above.bottom + UNIT_GAP - edge.top);
    }
    if (shift === -Infinity) shift = 0;
    for (const u of other.units) {
      u.y += shift;
      extend(block, u);
    }
  };
  const assemble = (unit: Unit): Block => {
    const block: Block = { units: [], edges: new Map() };
    for (const kid of owned.get(unit)!) append(block, assemble(kid));
    unit.y = 0;
    if (block.units.length) {
      const mine = new Set(owned.get(unit));
      const tops = unions.flatMap((u) => {
        const ys = kidsOf.get(u.id)!.filter((c) => mine.has(unitOf.get(c)!)).map(mid);
        return ys.length && u.parentIds.some((p) => unitOf.get(p) === unit)
          ? [(Math.min(...ys) + Math.max(...ys)) / 2 - anchor(u)]
          : [];
      });
      unit.y = mean(tops, 0);
    }
    extend(block, unit);
    return block;
  };
  const all: Block = { units: [], edges: new Map() };
  const loose = roots.filter((u) => !claimed.has(u) && !owned.get(u)!.length);
  for (const u of roots) if (!claimed.has(u) && owned.get(u)!.length) append(all, assemble(u));
  // Les beaux-parents dont l'enfant est déjà placé se rangent en face de lui.
  loose.forEach((u) => (u.y = mean(pulls(u, false, true), 0)));
  for (const col of columns) {
    col.sort((a, b) => a.y - b.y);
    settle(col, col.map((u) => u.y));
  }
  if (stretch() > relaxed.stretch) {
    units.forEach((u, i) => (u.y = relaxed.ys[i]));
    relaxed.cols.forEach((c, i) => (columns[i] = c));
  }

  const top = Math.min(...units.map((u) => u.y));
  units.forEach((u) => (u.y = Math.round(u.y - top)));
  const bottom = Math.max(...units.map((u) => u.y + height(u)));
  return { gens, unions, kidsOf, mid, unitOf, bottom };
}

function elbow(x0: number, y0: number, trunk: number, x1: number, y1: number): string {
  const d = y1 - y0;
  if (Math.abs(d) <= 2) return `M${x0} ${y0}H${x1}`;
  const r = Math.min(RADIUS, Math.abs(d) / 2);
  const s = Math.sign(d);
  return `M${x0} ${y0}H${trunk - r}Q${trunk} ${y0} ${trunk} ${y0 + s * r}V${y1 - s * r}Q${trunk} ${y1} ${trunk + r} ${y1}H${x1}`;
}

function birthLabel(family: Family, ids: string[]): string {
  const years = ids
    .map((id) => family.persons.get(id)?.birthDate?.slice(0, 4))
    .filter((y): y is string => !!y)
    .sort();
  if (!years.length) return "Dates inconnues";
  const [first, last] = [years[0], years[years.length - 1]];
  return first === last ? `Naissance en ${first}` : `Naissances de ${first} à ${last}`;
}

export function buildTreeLayout(family: Family, visible: ReadonlySet<string>): TreeLayout {
  const ids = [...family.persons.keys()].filter((id) => visible.has(id));
  if (!ids.length) return { cards: [], bands: [], unions: [] };

  const links = (id: string) =>
    [
      ...(family.parentsOf.get(id) ?? []),
      ...(family.unionsOf.get(id) ?? []).flatMap((u) => [...u.parentIds, ...u.childIds]),
    ].filter((x) => visible.has(x));

  let offset = TOP;
  const at = new Map<string, { gen: number; y: number }>();
  const pending: { union: Union; gen: number; mids: number[]; kids: string[]; lane: number }[] = [];
  const groups = connect(ids, links).sort((a, b) => b.length - a.length);

  for (const group of groups) {
    const part = layoutFamily(family, group);
    for (const id of group) {
      at.set(id, { gen: part.gens.get(id)!, y: part.mid(id) - CARD_HEIGHT / 2 + offset });
    }
    for (const union of part.unions) {
      const gen = Math.max(...union.parentIds.map((p) => part.gens.get(p)!));
      pending.push({
        union,
        gen,
        mids: union.parentIds
          .filter((p) => part.gens.get(p) === gen)
          .map((p) => part.mid(p) + offset)
          .sort((a, b) => a - b),
        kids: part.kidsOf.get(union.id)!,
        lane: 0,
      });
    }
    offset += part.bottom + FAMILY_GAP;
  }

  const lastGen = Math.max(...[...at.values()].map((p) => p.gen));
  const lanes = Array<number>(lastGen + 1).fill(1);
  const cardMid = (id: string) => at.get(id)!.y + CARD_HEIGHT / 2;
  const anchorOf = (p: (typeof pending)[number]) => (p.mids[0] + p.mids[p.mids.length - 1]) / 2;

  for (let gen = 0; gen <= lastGen; gen++) {
    const laneEnds: number[] = [];
    pending
      .filter((p) => p.gen === gen && p.kids.length)
      .map((p) => {
        const ys = [anchorOf(p), ...p.kids.map(cardMid)];
        return { p, top: Math.min(...ys), bottom: Math.max(...ys) };
      })
      .sort((a, b) => a.top - b.top)
      .forEach(({ p, top, bottom }) => {
        let lane = laneEnds.findIndex((end) => end + 4 <= top);
        if (lane < 0) lane = laneEnds.length;
        laneEnds[lane] = bottom;
        p.lane = lane;
      });
    lanes[gen] = Math.max(1, laneEnds.length);
  }

  const xs = [BAND_PAD];
  for (let gen = 0; gen < lastGen; gen++) {
    xs.push(xs[gen] + CARD_WIDTH + Math.max(MIN_GUTTER, TRUNK_OFFSET + lanes[gen] * LANE + 24));
  }

  const cards = ids.map((id) => ({ id, x: xs[at.get(id)!.gen], y: at.get(id)!.y }));
  const bottom = Math.max(...cards.map((c) => c.y)) + CARD_HEIGHT + 32;
  const bands = xs.map((x, gen) => ({
    x: x - BAND_PAD,
    width: CARD_WIDTH + 2 * BAND_PAD,
    height: bottom,
    label: birthLabel(family, ids.filter((id) => at.get(id)!.gen === gen)),
  }));

  const unions = pending
    .filter((p) => p.mids.length > 1 || p.union.childIds.length > 0)
    .map((p): UnionShape => {
      const x = xs[p.gen] + CARD_WIDTH;
      const y = anchorOf(p);
      const isPair = p.mids.length > 1;
      const ends = p.kids.map((id) => ({ x: xs[at.get(id)!.gen], y: cardMid(id) }));
      const ys = [y - 16, y + 16, ...p.mids, ...ends.map((e) => e.y)];
      const top = Math.min(...ys) - 2;
      const trunk = TRUNK_OFFSET + p.lane * LANE;
      return {
        union: p.union,
        x,
        y: top,
        width: Math.max(72, ...ends.map((e) => e.x - x)),
        height: Math.max(...ys) + 2 - top,
        bar: isPair ? { top: p.mids[0] + 4 - top, bottom: p.mids[p.mids.length - 1] - 4 - top } : null,
        anchor: y - top,
        paths: ends.map((e) => elbow(0, y - top, trunk, e.x - x, e.y - top)),
      };
    });

  return { cards, bands, unions };
}

/** Grande famille : n'ouvre au départ que les générations qui tiennent dans une vue lisible. */
export function initialFolds(family: Family, comfortable = 130): Set<string> {
  const ids = [...family.persons.keys()];
  if (ids.length <= comfortable) return new Set();
  const gens = computeGenerations(family, ids);
  const genOf = (u: Union) => Math.max(...u.parentIds.map((p) => gens.get(p)!));
  let shown = 0;
  let last = 0;
  for (let gen = 0; ; gen++) {
    const count = ids.filter((id) => gens.get(id) === gen).length;
    if (!count || (gen > 1 && shown + count > comfortable)) break;
    shown += count;
    last = gen;
  }
  return new Set(family.unions.filter((u) => u.childIds.length > 0 && genOf(u) >= last).map((u) => u.id));
}
