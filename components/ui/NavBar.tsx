import LetsTalkButton from "@/components/ui/LetsTalkButton";

export default function NavBar() {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-4 sm:px-6">
      <LetsTalkButton />
    </header>
  );
}
