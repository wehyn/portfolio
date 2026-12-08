import NavBar from "@/components/ui/NavBar";
import RevealObserver from "@/components/ui/RevealObserver";
import InteractionEffects from "@/components/ui/InteractionEffects";
import HorizontalStory from "@/components/layout/HorizontalStory";
import Hero from "@/components/sections/Hero";
import Work from "@/components/sections/Work";
import Skills from "@/components/sections/Skills";
import Certifications from "@/components/sections/Certifications";
import Contact from "@/components/sections/Contact";

export default function Home() {
  return (
    <>
      <InteractionEffects />
      <NavBar />
      <RevealObserver />
      <main id="main-content">
        <HorizontalStory>
          <Hero />
          <Work />
          <Skills />
          <Certifications />
          <Contact />
        </HorizontalStory>
      </main>
    </>
  );
}
