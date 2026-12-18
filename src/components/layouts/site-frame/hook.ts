import { usePathname } from "next/navigation";

export const useSiteFrame = () => {
  const pathname = usePathname();
  return {
    roomHome: pathname === "/" || pathname === "/root-test",
    standalone: pathname === "/me/travel/dalat" || pathname.startsWith("/me/travel/dalat/"),
  };
};
