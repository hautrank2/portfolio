import Link from "next/link";
import type { ComponentProps } from "react";

import { isExternal } from "./record";

type SmartLinkProps = Omit<ComponentProps<typeof Link>, "href"> & { href: string };

/** A link that opens a new tab only when it leaves the site for another page. */
export const SmartLink = (props: SmartLinkProps) =>
  isExternal(props.href) && props.href.startsWith("http")
    ? <Link target="_blank" rel="noopener noreferrer" {...props} />
    : <Link {...props} />;
