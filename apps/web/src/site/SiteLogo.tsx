import { Armchair } from "lucide-react";
import Link from "next/link";

export function SiteLogo({ href = "/" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2 text-lg font-extrabold text-ink"
    >
      <span className="flex size-8 items-center justify-center rounded-sm bg-primary text-white">
        <Armchair size={20} aria-hidden />
      </span>
      <span className="max-[450px]:sr-only">gagufit</span>
    </Link>
  );
}
