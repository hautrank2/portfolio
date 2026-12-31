import { usePathname } from "next/navigation";

/** Full-screen 3D pages: the room on `/` and the book on `/about-2`. */
const immersivePaths = ["/", "/about-2"];

const standalonePaths = ["/travel", "/me/travel/dalat", "/root-2", "/me/model"];

export const useSiteFrame = () => {
  const pathname = usePathname();
  return {
    roomHome: pathname === "/" || pathname === "/root-test",
    immersive: immersivePaths.includes(pathname),
    // The admin panel is a work tool with its own sidebar; the site footer is noise there.
    admin: pathname === "/admin" || pathname.startsWith("/admin/"),
    // These bring their own header and footer.
    standalone: standalonePaths.some((path) => pathname === path || pathname.startsWith(`${path}/`)),
  };
};