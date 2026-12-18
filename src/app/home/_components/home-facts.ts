import { collectionRows, figureList } from "~/app/_components/room/collection";
import { customDemoData, demoData } from "~/data/demos";
import type { HomeFactsModel } from "~/types";
import { getPosts, getTracks } from "~/utils/blog";
import { getAllRecipes } from "~/utils/recipes";

/**
 * Reads the blog, the recipes and the room's shelf at build time. Server only:
 * the loaders touch the file system, so pages pass the result down as props.
 */
export const getHomeFacts = (): HomeFactsModel => {
  const tracks = getTracks()
    .filter((track) => track.kind !== "planned")
    .map((track) => ({
      title: track.title,
      href: track.href,
      done: track.progress.done,
      total: track.progress.total,
      sections: track.children
        .filter((child) => child.kind !== "planned")
        .map((child) => ({ title: child.title, href: child.href, done: child.progress.done, total: child.progress.total })),
    }));
  const posts = getPosts().map((post) => ({ title: post.title, href: post.href }));

  return {
    figures: figureList.length,
    series: collectionRows.map((row) => ({ title: row.title, accent: row.accent, count: row.figures.length })),
    tracks,
    posts,
    notes: tracks.reduce((sum, track) => sum + track.done, 0) + posts.length,
    recipes: getAllRecipes().map((recipe) => ({
      title: recipe.title,
      href: recipe.href,
      category: recipe.category,
      minutes: (recipe.prepTime ?? 0) + (recipe.cookTime ?? 0) || undefined,
    })),
    demos: [...demoData, ...customDemoData].map((demo) => ({ title: demo.title, href: `/demo/${demo.slug}` })),
  };
};
