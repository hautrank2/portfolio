export type ExperiencePhotoModel = {
  title: string;
  description: string;
  imageUrl: string;
  /** More shots from the same moment; shown as a pile behind `imageUrl`. */
  stack?: string[];
};

export type ExperienceModel = {
  company: string;
  role: string;
  duration: string;
  href: string;
  des: string;
  photos: ExperiencePhotoModel[];
};
