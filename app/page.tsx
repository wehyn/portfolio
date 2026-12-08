import NavBar from "@/components/ui/NavBar";
import RevealObserver from "@/components/ui/RevealObserver";
import HorizontalStory from "@/components/layout/HorizontalStory";
import Hero from "@/components/sections/Hero";
import Projects from "@/components/sections/Projects";
import Skills from "@/components/sections/Skills";
import Certifications from "@/components/sections/Certifications";
import Contact from "@/components/sections/Contact";

export default function Home() {
  return (
    <>
      <NavBar />
      <RevealObserver />
      <main id="main-content">
        <HorizontalStory>
          <Hero />
          <Projects />
          <Skills />
          <Certifications />
          <Contact />
        </HorizontalStory>
      </main>
    </>
  );
}
