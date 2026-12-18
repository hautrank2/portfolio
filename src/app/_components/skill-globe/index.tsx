"use client";

import type { CSSProperties } from "react";
import { cn } from "~/lib/utils";
import { frameStyle, useSkillGlobe } from "./hook";
import styles from "./skill-globe.module.css";
import type { SkillGlobeProps } from "./type";

/** Spreads group colours around the hue wheel, starting from the page's violet. */
const groupHue = (index: number) => (285 + index * 47) % 360;

/**
 * Skill chips laid out on a sphere that spins on its own and can be dragged.
 * Picking a legend group turns that group's chips to the front and lights them.
 */
export const SkillGlobe = ({ items, groups, label, className }: SkillGlobeProps) => {
  const { stageRef, itemRefs, initialFrames, activeGroup, toggleGroup } = useSkillGlobe({ items });

  return (
    <div className={cn(styles.root, className)}>
      <div className={styles.legend} role="group" aria-label="Filter skills by group">
        <p className={styles.legendTitle}>Skill groups</p>
        <button type="button" className={styles.legendItem} aria-pressed={activeGroup === null} onClick={() => toggleGroup(null)}>
          <span className={styles.legendDot} style={{ "--hue": 285 } as CSSProperties} />
          All
          <small>{items.length}</small>
        </button>
        {groups.map((group, index) => (
          <button
            type="button"
            key={group}
            className={styles.legendItem}
            aria-pressed={activeGroup === group}
            onClick={() => toggleGroup(group)}
          >
            <span className={styles.legendDot} style={{ "--hue": groupHue(index) } as CSSProperties} />
            {group}
            <small>{items.filter((item) => item.group === group).length}</small>
          </button>
        ))}
      </div>

      <div className={styles.globe} data-filtered={activeGroup !== null || undefined}>
        <div className={styles.shell} aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <ul ref={stageRef} className={styles.stage} aria-label={label}>
          {items.map((item, index) => {
            const initial = initialFrames[index];
            const groupIndex = groups.indexOf(item.group);
            return (
              <li
                key={item.id}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                className={styles.item}
                data-active={activeGroup === item.group || undefined}
                style={{ ...(initial ? frameStyle(initial) : {}), "--hue": groupHue(groupIndex) } as CSSProperties}
              >
                {item.node}
              </li>
            );
          })}
        </ul>
        <p className={styles.hint}>Drag to spin · pick a group</p>
      </div>
    </div>
  );
};
