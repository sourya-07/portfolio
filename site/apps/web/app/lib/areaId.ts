/** A card's id, from its title: "area-ai-and-machine-learning" (the demo's areaId()). */
export const areaId = (title: string): string =>
  "area-" +
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
