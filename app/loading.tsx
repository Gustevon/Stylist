import { LoaderCircle } from "lucide-react";
import StylistLogo from "@/features/stylist/stylist-logo";

export default function Loading() {
  return (
    <main className="app-grain grid min-h-screen place-items-center bg-[#08090a] text-[#f1f0f4]">
      <div role="status" className="flex flex-col items-center gap-5 text-sm text-[#a3a2ad]">
        <StylistLogo className="h-12 w-auto border-0 bg-transparent object-contain shadow-none mix-blend-screen" priority />
        <span className="flex items-center gap-3">
          <LoaderCircle size={19} className="animate-spin text-[#c6ff3d]" />
          Carregando seu espaço...
        </span>
      </div>
    </main>
  );
}