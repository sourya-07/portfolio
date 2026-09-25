import { About } from "../components/sections/About";
import { Areas } from "../components/sections/Areas";
import { Contact } from "../components/sections/Contact";
import { Experience } from "../components/sections/Experience";
import { Hero } from "../components/sections/Hero";
import { Projects } from "../components/sections/Projects";
import { Run } from "../components/sections/Run";
import { Skills } from "../components/sections/Skills";
import { Daylight } from "../components/Daylight";
import { Rail } from "../components/Rail";
import { Stage } from "../components/Stage";
import { homeMeta } from "../lib/seo";
import { useEntrances } from "../lib/useEntrances";

// phase 9b: title, description, canonical link, share tags and the JSON-LD Person (lib/seo.ts)
export const meta = () => homeMeta();

// <Stage /> mounts the 3D canvas after hydration (client only; renders nothing on the server).
// Sections in the demo's order (design/demo/src/body.html). Words come from @portfolio/content.
// Phase 6g: the step rail (fixed, decoration) and background A "Daylight" under the light sections.
export default function Home() {
  useEntrances();
  return (
    <>
      <Stage />
      <Rail />
      <main id="main" tabIndex={-1}>
        <Hero />
        <Daylight>
          <About />
          <Areas />
          <Experience />
          <Projects />
          <Skills />
        </Daylight>
        <Run />
        <Contact />
      </main>
    </>
  );
}
