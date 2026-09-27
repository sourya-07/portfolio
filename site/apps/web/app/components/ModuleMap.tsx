import { MAP_NOTE, type MapNode, type ModuleMap as MapData } from "@portfolio/content";

// A module map (phase 6i; the snapshot's maps.html(), design/demo/src/extras.js): the core box in the middle column,
// the other boxes split over the two side columns, an SVG for the lines (drawn by lib/moduleMap.client.ts) and, when
// the scroll plays it (Projects chapters), the job token. Rendered into the built HTML, so without JavaScript the boxes
// are all there (no lines). A box's place in the draw-in order comes from its data-n (styles/maps.css), not a style
// attribute.

function Node({ node: [title, line], n, core = false }: { node: MapNode; n: number; core?: boolean }) {
  return (
    <div className={core ? "mm-node mm-core" : "mm-node"} data-n={n} role="listitem">
      <b>{title}</b>
      {line ? <span>{line}</span> : null}
    </div>
  );
}

// Read as a list of boxes (the core first): the columns are only layout. `label` names the figure (project pages).
export function ModuleMap({
  map,
  dark = false,
  play = false,
  note = false,
  label,
}: {
  map: MapData;
  dark?: boolean;
  play?: boolean;
  note?: boolean;
  label?: string;
}) {
  const [core, ...rest] = map.nodes;
  const half = Math.ceil(rest.length / 2);
  const cls = ["mm", dark && "mm-dark", play && "mm-play", "wait"].filter(Boolean).join(" ");
  return (
    <figure className={cls} data-shape={map.shape} aria-label={label}>
      <div className="mm-grid" role="list">
        {core ? <Node node={core} n={0} core /> : null}
        <div className="mm-col" role="presentation">
          {rest.slice(0, half).map((nd, i) => (
            <Node node={nd} n={i + 1} key={nd[0]} />
          ))}
        </div>
        <div className="mm-col" role="presentation">
          {rest.slice(half).map((nd, i) => (
            <Node node={nd} n={half + i + 1} key={nd[0]} />
          ))}
        </div>
        <svg className="mm-lines" aria-hidden="true"></svg>
        {play ? <i className="mm-tok" aria-hidden="true"></i> : null}
      </div>
      {note ? <figcaption className="mm-note">{MAP_NOTE}</figcaption> : null}
    </figure>
  );
}
