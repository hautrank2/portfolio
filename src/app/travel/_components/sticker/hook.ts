import { useState } from "react";

export const useSticker = () => {
  const [lifted, setLifted] = useState(false);
  // Once picked up, a piece lies on top of the page, even one that began behind a letter.
  return { lifted, lift: () => setLifted(true) };
};
