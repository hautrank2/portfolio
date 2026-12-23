"use client";

import { ArrowUpRight, ChevronDown, CirclePlay } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "~/components/ui/popover";
import styles from "../../home-glass.module.css";
import { useDemoLinks } from "./hook";
import type { DemoLinksProps } from "./type";

/** One chip that opens a list of the project's demo posts. */
export const DemoLinks = ({ projectTitle, demos }: DemoLinksProps) => {
  const { open, setOpen, hoverProps, onTriggerClick, onOpenAutoFocus } = useDemoLinks();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger className={styles.demoChip} onClick={onTriggerClick} {...hoverProps}>
        <CirclePlay size={15} aria-hidden />
        {demos.length} demos
        <ChevronDown size={14} aria-hidden />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={12}
        aria-label={`${projectTitle} demos`}
        className={styles.demoPopup}
        onOpenAutoFocus={onOpenAutoFocus}
        {...hoverProps}
      >
        <p>Demos on LinkedIn</p>
        <ul>
          {demos.map((demo) => (
            <li key={demo.url}>
              <a href={demo.url} target="_blank" rel="noopener noreferrer">
                <CirclePlay size={16} aria-hidden />
                <span>{demo.title}</span>
                <ArrowUpRight size={14} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
};
