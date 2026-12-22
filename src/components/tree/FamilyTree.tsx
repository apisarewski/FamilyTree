"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import ReactFlow, {
  MiniMap,
  ReactFlowProvider,
  useNodesInitialized,
  useReactFlow,
  useStore,
  useStoreApi,
  type Node,
  type NodeTypes,
} from "reactflow";
import "reactflow/dist/style.css";
import { PersonNode, type PersonNodeData } from "./PersonNode";
import { UnionNode, type UnionNodeData } from "./UnionNode";
import { PersonPanel } from "./PersonPanel";
import { MobileFamily } from "./MobileFamily";
import { buildFamily, descendantsOf, mostConnected, relativesOf, unfoldFor, visiblePersons, type Family } from "@/lib/family";
import { buildTreeLayout, initialFolds, CARD_HEIGHT, CARD_WIDTH } from "@/lib/tree-layout";
import { fullName } from "@/lib/utils";
import type { Person, Relationship } from "@/types";

function BandNode({ data }: { data: { width: number; height: number; label: string } }) {
  return (
    <div style={{ width: data.width, height: data.height }} className="rounded bg-brume-clair p-4 text-sm text-ardoise">
      {data.label}
    </div>
  );
}

const nodeTypes: NodeTypes = { person: PersonNode, union: UnionNode, band: BandNode };
const LARGE_TREE = 40;

interface TreeProps {
  family: Family;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function Zoom() {
  const { zoomIn, zoomOut, fitView } = useReactFlow();
  const zoom = useStore((s) => s.transform[2]);
  const button = "h-11 min-w-11 px-3 text-encre hover:bg-brume-clair";
  return (
    <div className="absolute bottom-5 right-6 z-10 flex items-center rounded bg-white shadow-md">
      <button type="button" aria-label="Dézoomer" onClick={() => zoomOut()} className={`${button} text-xl`}>
        −
      </button>
      <span className="min-w-14 text-center text-sm">{Math.round(zoom * 100)} %</span>
      <button type="button" aria-label="Zoomer" onClick={() => zoomIn()} className={`${button} text-xl`}>
        +
      </button>
      <button type="button" onClick={() => fitView({ padding: 0.04 })} className={`${button} border-l border-brume text-sm`}>
        Tout voir
      </button>
    </div>
  );
}

function Tree({ family, selectedId, onSelect }: TreeProps) {
  const { setCenter, getZoom } = useReactFlow();
  const store = useStoreApi();
  const ready = useNodesInitialized();
  const [folded, setFolded] = useState<ReadonlySet<string>>(() => initialFolds(family));

  // Une personne choisie dans la recherche ou la fiche doit toujours être visible.
  const effective = useMemo(
    () => (selectedId ? unfoldFor(family, folded, selectedId) : folded),
    [family, folded, selectedId]
  );

  const layout = useMemo(() => buildTreeLayout(family, visiblePersons(family, effective)), [family, effective]);

  const toggle = useCallback(
    (unionId: string) => {
      const next = new Set(effective);
      if (!next.delete(unionId)) {
        next.add(unionId);
        const union = family.unions.find((u) => u.id === unionId)!;
        if (selectedId && !visiblePersons(family, next).has(selectedId)) onSelect(union.parentIds[0]);
      }
      setFolded(next);
    },
    [effective, family, selectedId, onSelect]
  );

  const nodes = useMemo<Node[]>(() => {
    const near = selectedId ? relativesOf(family, selectedId) : new Set<string>();
    const base = { draggable: false, selectable: false, connectable: false, focusable: false };
    return [
      ...layout.bands.map((b, i) => ({
        ...base, id: `band-${i}`, type: "band", position: { x: b.x, y: 0 }, data: b, zIndex: 0,
        style: { width: b.width, height: b.height },
      })),
      ...layout.unions.map((shape): Node<UnionNodeData> => ({
        ...base, id: `union-${shape.union.id}`, type: "union", position: { x: shape.x, y: shape.y }, zIndex: 1,
        style: { width: shape.width, height: shape.height },
        data: {
          shape,
          parentNames: shape.union.parentIds.map((id) => fullName(family.persons.get(id)!)).join(" et "),
          hiddenCount: effective.has(shape.union.id) ? descendantsOf(family, shape.union).size : null,
          onToggle: toggle,
        },
      })),
      ...layout.cards.map((c): Node<PersonNodeData> => ({
        ...base, id: c.id, type: "person", position: { x: c.x, y: c.y }, zIndex: 2,
        style: { width: CARD_WIDTH, height: CARD_HEIGHT },
        data: {
          person: family.persons.get(c.id)!,
          state: c.id === selectedId ? "selected" : near.has(c.id) ? "near" : "other",
          onSelect,
        },
      })),
    ];
  }, [family, layout, selectedId, effective, toggle, onSelect]);

  useEffect(() => {
    if (!ready || !selectedId) return;
    const card = layout.cards.find((c) => c.id === selectedId);
    if (!card) return;
    const { transform, width, height } = store.getState();
    const [tx, ty, zoom] = transform;
    const [x, y] = [card.x * zoom + tx, card.y * zoom + ty];
    const inView = x >= 0 && y >= 0 && x + CARD_WIDTH * zoom <= width && y + CARD_HEIGHT * zoom <= height;
    if (inView) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCenter(card.x + CARD_WIDTH / 2, card.y + CARD_HEIGHT / 2, { zoom: getZoom(), duration: still ? 0 : 500 });
  }, [ready, selectedId, layout, store, setCenter, getZoom]);

  const large = layout.cards.length > LARGE_TREE;

  return (
    <div className="absolute inset-0">
      <ReactFlow
        nodes={nodes}
        edges={[]}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.04, maxZoom: 1, minZoom: large ? 0.75 : 0.3 }}
        minZoom={0.02}
        maxZoom={2}
        nodesDraggable={false}
        nodesConnectable={false}
        nodesFocusable={false}
        elementsSelectable={false}
        zoomOnDoubleClick={false}
        onlyRenderVisibleElements={large}
      >
        {large && (
          <MiniMap
            pannable
            position="bottom-left"
            ariaLabel="Vue d’ensemble de l’arbre"
            nodeColor={(n) => (n.type !== "person" ? "transparent" : n.id === selectedId ? "#C26A00" : "#5B7286")}
            nodeStrokeWidth={0}
            maskColor="rgba(16,38,59,0.12)"
          />
        )}
      </ReactFlow>
      <Zoom />
    </div>
  );
}

const phone = "(max-width: 767px)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(phone);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

interface FamilyTreeProps {
  persons: Person[];
  relationships: Relationship[];
  canEdit: boolean;
}

export function FamilyTree({ persons, relationships, canEdit }: FamilyTreeProps) {
  const family = useMemo(() => buildFamily(persons, relationships), [persons, relationships]);
  const fallback = useMemo(() => mostConnected(family), [family]);
  const requested = useSearchParams().get("personne");
  const selectedId = requested && family.persons.has(requested) ? requested : fallback;
  const isPhone = useSyncExternalStore(subscribe, () => window.matchMedia(phone).matches, () => false);

  const select = useCallback((id: string) => {
    if (new URLSearchParams(window.location.search).get("personne") === id) return;
    window.history.pushState(null, "", `/dashboard?personne=${id}`);
  }, []);

  if (!selectedId) return null;
  if (isPhone) return <MobileFamily family={family} selectedId={selectedId} onSelect={select} canEdit={canEdit} />;

  return (
    <div className="flex min-h-0 flex-1">
      <section aria-label="Arbre" className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-baseline gap-x-4 px-8 pb-1 pt-5">
          <h1 className="font-titre text-[28px] font-semibold leading-tight">Arbre de la famille</h1>
          <p className="text-ardoise">{persons.length > 1 ? `${persons.length} personnes` : "1 personne"}</p>
        </div>
        <div className="relative flex-1">
          <ReactFlowProvider>
            <Tree family={family} selectedId={selectedId} onSelect={select} />
          </ReactFlowProvider>
        </div>
      </section>
      <PersonPanel key={selectedId} family={family} personId={selectedId} onSelect={select} canEdit={canEdit} />
    </div>
  );
}
